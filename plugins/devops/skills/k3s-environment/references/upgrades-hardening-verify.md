# Upgrades, hardening, and verification

## Contents

- Version policy
- system-upgrade-controller
- Plans for server and agent
- Single VM upgrade window
- Hardening baseline
- NetworkPolicy and Pod Security
- Verification list
- Dynamic IP checks
- Wrong -> right
- Sources

## Version policy

- Pin an exact k3s version in production. On 2026-12-05 that was `v1.37.3+k3s1`; re-read the channel before reusing it.
- `stable` is for an auto-upgrade plan someone watches, not for a server with no rollback.
- Never skip a Kubernetes minor. Go from `v1.36.x` to `v1.37.x`, stop, and verify.
- Take a snapshot and copy the token before the first server restarts.

```bash
curl -fsSL https://update.k3s.io/v1-release/channels
```

## system-upgrade-controller

Install at a pinned release, not `latest`:

```bash
kubectl apply -f https://github.com/rancher/system-upgrade-controller/releases/download/v0.21.1/crd.yaml -f https://github.com/rancher/system-upgrade-controller/releases/download/v0.21.1/system-upgrade-controller.yaml
kubectl -n system-upgrade get pods
```

`v0.21.1` was current on 2026-11-14. The controller watches `Plan` objects in its own namespace; a Plan in `default` is ignored.

## Plans for server and agent

Apply [upgrade-plans.yaml](../templates/upgrade-plans.yaml). The server plan selects `node-role.kubernetes.io/control-plane` with `Exists`, uses `concurrency: 1`, `cordon: true`, `serviceAccountName: system-upgrade`, `upgrade.image: rancher/k3s-upgrade`, and an explicit `version: v1.37.3+k3s1`.

The agent plan uses the inverse selector, `operator: DoesNotExist`, and a `prepare` step that waits for `server-plan`:

```yaml
  prepare:
    args:
      - prepare
      - server-plan
    image: rancher/k3s-upgrade
```

```bash
kubectl apply -f templates/upgrade-plans.yaml
kubectl -n system-upgrade get plan
kubectl -n system-upgrade get jobs
```

A plan with `version:` jumps straight to that version. Two minors in one jump is a skip; apply one plan per minor and verify between them. If the cluster is imported into Rancher, Rancher manages these plans; do not duplicate them.

## Single VM upgrade window

An unattended upgrade on the only server means API downtime and a reboot window. Either schedule the plan and accept the outage, or upgrade by hand:

```bash
sudo k3s etcd-snapshot save --name pre-upgrade
sudo INSTALL_K3S_VERSION=v1.37.3+k3s1 sh ./install-k3s.sh server
sudo systemctl status k3s --no-pager
kubectl get nodes -o wide
```

The manual path keeps the operator in the loop and makes the snapshot timing explicit. The Plan path is better once there are agents and a maintenance window.

## Hardening baseline

The CIS guide is a baseline, not a certificate. Apply these controls, then keep the remaining manual controls on a written list.

```yaml
protect-kernel-defaults: true
secrets-encryption: true
kube-apiserver-arg:
  - enable-admission-plugins=NodeRestriction,EventRateLimit
  - admission-control-config-file=/var/lib/rancher/k3s/server/psa.yaml
  - audit-log-path=/var/lib/rancher/k3s/server/audit.log
  - audit-policy-file=/var/lib/rancher/k3s/server/audit-policy.yaml
  - audit-log-maxage=30
  - audit-log-maxbackup=10
  - audit-log-maxsize=100
kube-controller-manager-arg:
  - terminated-pod-gc-threshold=100
kubelet-arg:
  - streaming-connection-idle-timeout=5m
```

- `protect-kernel-defaults: true` needs `vm.overcommit_memory=1`, `kernel.panic=10`, and `kernel.panic_on_oops=1` in `/etc/sysctl.d/90-kubelet.conf`.
- `secrets-encryption: true` should be present from the first start; see [storage-secrets-backup.md](storage-secrets-backup.md).
- The admission config and audit policy files must exist before the restart; a missing file leaves the API server unable to start, so create both first and verify on the host.
- Add a restricted `tls-cipher-suites` kubelet argument only when the workload clients support it; retest ingress after the change.

## NetworkPolicy and Pod Security

Opting into NetworkPolicy and Pod Security Standards restricts behavior; apply policies and test workloads or legitimate traffic stops.

```yaml
apiVersion: networking.k8s.io/v1
kind: NetworkPolicy
metadata:
  name: default-deny
  namespace: app
spec:
  podSelector: {}
  policyTypes: [Ingress, Egress]
```

k3s ships a network policy controller; `disable-network-policy` turns it off. Default-deny egress also blocks DNS until an allow rule for `kube-system` on 53 exists. Pod Security Admission is configured through `admission-control-config-file`; set `enforce`, `audit`, and `warn` levels and exempt only namespaces that truly need it. Do not claim full CIS compliance: the guide lists controls that remain manual.

## Verification list

Run these on the server and record real output. Nodes must be `Ready`; Pods must be `Running` or `Completed`; addons must be present.

```bash
sudo k3s --version
systemctl is-active k3s
kubectl get nodes -o wide
kubectl get pods -A
kubectl -n kube-system get addon
kubectl run dns-check --rm -it --restart=Never --image=busybox:1.37 -- nslookup kubernetes.default
kubectl get certificate -A
openssl s_client -connect app.example.com:443 -servername app.example.com </dev/null 2>/dev/null | openssl x509 -noout -issuer -dates
sudo k3s etcd-snapshot ls
sudo k3s secrets-encrypt status
sudo ss -tlnp
sudo fail2ban-client status sshd
dig +short k3s.example.com
kubectl --kubeconfig "$HOME/.kube/config" get nodes
```

Ingress end to end, with a disposable workload:

```bash
kubectl create deployment web --image=nginx:1.29
kubectl expose deployment web --port=80 --target-port=80
kubectl create ingress web --class=traefik --rule="app.example.com/=web:80" --tls=web-example-com-tls --annotation=cert-manager.io/cluster-issuer=letsencrypt-staging --dry-run=client -o yaml | kubectl apply -f -
curl -I https://app.example.com
```

The issuer line contains `(STAGING)` while a staging issuer is in use; a production certificate does not. Every certificate must report `READY True`, and `openssl x509 -dates` must show a future `notAfter`, not the old expiry. Review the provider firewall too: 6443 only from the admin source, 8472 never public. Record the last restore drill's snapshot name and elapsed time in the runbook.

## Dynamic IP checks

- `dig +short k3s.example.com` matches the provider console, and the TTL is 60-300 seconds.
- `kubectl --kubeconfig "$HOME/.kube/config" get nodes` connects by name with no IP in the file.
- `openssl s_client` returns a certificate for the DNS name, not the previous public IP.
- `kubectl -n kube-system get service traefik -o wide` still has endpoints; if `node-external-ip` was set, confirm the restart finished.
- A staging reissue after deleting the Secret reaches `READY True` without an IP-specific edit.

## Wrong -> right

| Wrong | Right |
|---|---|
| Applying a `stable` plan and walking away | Explicit `version:` or a watched window |
| Jumping `v1.35.x` to `v1.37.x` | One minor per upgrade, verify, continue |
| Upgrading without a snapshot | `k3s etcd-snapshot save --name pre-upgrade` |
| Plan in `default` | Plan in `system-upgrade` |
| `protect-kernel-defaults` without the kubelet sysctl file | Three values in `/etc/sysctl.d/90-kubelet.conf` |
| Default-deny egress with no DNS allowance | Allow 53 to `kube-system`, then test |
| "CIS compliant" in the report | Baseline applied plus a manual-controls list |

## Sources

- k3s automated upgrades - https://docs.k3s.io/upgrades/automated - controller install, plan shape, server and agent examples.
- k3s hardening guide - https://docs.k3s.io/security/hardening-guide - admission, audit, kernel defaults, NetworkPolicy.
- system-upgrade-controller - https://github.com/rancher/system-upgrade-controller - release artifacts and Plan namespace.
- k3s source and releases - https://github.com/k3s-io/k3s - version and packaged component behavior.
- kubeconform - https://github.com/yannh/kubeconform - offline schema validation for rendered manifests.
