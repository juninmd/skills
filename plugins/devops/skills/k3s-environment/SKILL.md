---
name: k3s-environment
description: |
  Bootstrap k3s with dynamic public IP: Traefik, cert-manager Let's Encrypt, DDNS, etcd snapshots, system-upgrade-controller upgrades. Use for k3s host, ingress, TLS, and backup lifecycle. Trigger on 'set up k3s', 'install k3s', 'VM IP changed and certs broke', 'harden a single-node k3s'. Not cloud-devops, security-ops, observability, finops-cost.
---

# k3s Environment

## Purpose

A single-owner k3s cluster that keeps serving when the VM's public IP changes. Done means: a rebuild follows host prep, a pinned install, ingress and TLS bound to a DNS name, and a snapshot restore drill that produced a Ready node.

**Not this skill:** CI/CD, Dockerfiles, Terraform, Helm charts, and rollouts on an existing cluster (`cloud-devops`); CVE or secret audits (`security-ops`); logs, metrics, and alerts (`observability`); Kubernetes rightsizing and cost (`finops-cost`). This skill owns the host and the cluster bootstrap that none of them cover.

## Preflight

```bash
uname -m; grep -E '^(ID|VERSION_ID)=' /etc/os-release
hostnamectl --static; ip -brief address show scope global
systemctl is-active k3s 2>/dev/null || true
sudo k3s --version 2>/dev/null || true
kubectl get nodes -o wide 2>/dev/null || true
ss -tlnp | grep -E ':(6443|80|443)\b' || true
```

Record the provider's public IP, the private `node-ip`, the DNS name, and whether port 80 is reachable from the internet. Those four facts decide every row below. Run every command on the server over SSH or a VPN; never open 6443 to test from a café.

## Workflow

1. Establish host facts: architecture (`amd64` or `arm64`), distro version, unique hostname, private address, DNS name. Choose one server with `cluster-init: true` for this VM; choose three servers only when node addresses are stable. Read [host-prep.md](references/host-prep.md).
2. Prepare the host: disable swap, load `overlay` and `br_netfilter`, write the sysctl files, allow only the required ports, install fail2ban for SSH, and pin `node-ip` to a static private address. Keep the public address out of the node config.
3. Write `/etc/rancher/k3s/config.yaml` and any drop-in before the installer runs. Decide which packaged AddOns to disable (`traefik`, `servicelb`, `local-storage`) on every server. Read [install-and-config.md](references/install-and-config.md).
4. Install a pinned k3s version from the downloaded script, then copy `/etc/rancher/k3s/k3s.yaml` to the workstation as `~/.kube/config` with mode 0600 and replace its server address with the DNS name that is in `tls-san`.
5. Set ingress: keep the packaged Traefik and customise it only through a `HelmChartConfig`. Confirm whether ServiceLB owns host ports 80/443. Read [ingress-and-certs.md](references/ingress-and-certs.md).
6. Issue certificates: install pinned cert-manager with CRDs, create a staging `ClusterIssuer` first, prove HTTP-01 or DNS-01, then switch the Ingress issuer annotation to production and delete the staging Secret.
7. Own the dynamic IP: short-TTL A record, DDNS client on a systemd timer or in-cluster, DNS name in `tls-san`, kubeconfig pointed at the name, `node-external-ip` unset unless the VM holds the public address on an interface. Follow the playbook in [ingress-and-certs.md](references/ingress-and-certs.md).
8. Choose storage and protect state: local-path plus external backups on one node; enable `secrets-encryption` from the first start; schedule etcd snapshots to S3, back up the server token, and run a restore drill. Read [storage-secrets-backup.md](references/storage-secrets-backup.md).
9. Upgrade one minor at a time with a pinned `system-upgrade-controller` and explicit `version:` plans, or rerun the installer pinned after `k3s etcd-snapshot save`. Then apply the hardening baseline and run the full verification list in [upgrades-hardening-verify.md](references/upgrades-hardening-verify.md).

Route by task with [TOPIC_MAP.md](references/TOPIC_MAP.md).

## Decisions

Each row states the IP consequence; where none is listed, the setting is IP-independent and survives the change.

| Situation | Action | Trap |
|---|---|---|
| Public IP changes often | Put the DNS name in `tls-san`; point kubeconfig at that name; update a 60-300 s A record from a DDNS timer | An IP SAN or an IP in kubeconfig dies at the next change |
| Port 80 reachable from the internet | HTTP-01 `ClusterIssuer` with `ingressClassName: traefik`; staging first | Assuming HTTP-01 survives an ISP that blocks 80 |
| Port 80 blocked, wildcard needed, or IP hidden | DNS-01 with a token restricted to one zone; renewals and issuance ignore the server IP | An all-zones token, or a token committed to Git |
| Ingress and TLS | Packaged Traefik plus a `HelmChartConfig`; chart v40 uses `service.spec.type` | Editing the packaged manifest (rewritten on every start), or the old `service.type` that is silently ignored |
| 80/443 conflict with another workload | Leave ServiceLB for Traefik, or disable `servicelb` and expose Traefik deliberately | A second hostPort/NodePort on 80/443 while ServiceLB holds them |
| Single VM with changing IP | One server with `cluster-init: true`, embedded etcd, snapshots, and a later path to HA | Three embedded-etcd servers whose addresses move |
| Persistent storage | `local-storage` on one node plus an external backup | Longhorn replicas on a single node: no extra failure domain |
| Secrets at rest | `secrets-encryption: true` before first start; rotation commands | Believing etcd encryption hides `kubectl get secret` |
| Upgrade window | Pinned `version:` plan or manual installer after a snapshot | `stable` channel unattended on one VM, or skipping a minor |
| SSH abuse and HTTP abuse | fail2ban `[sshd]`; Traefik rate-limit or ipAllowList for HTTP | Expecting fail2ban to ban traffic DNATed to pods |
| API exposure | Restrict 6443 by source in the cloud firewall or ufw; tunnel or VPN | Treating fail2ban as protection for 6443 |

## Stop

- `tls-san`, kubeconfig, or an Ingress points at the public IP, or `node-external-ip` is set without accepting a k3s restart after each change.
- 6443/tcp or 8472/udp is reachable from the internet, or 2379-2380 is open on a non-server.
- No snapshot plus token backup exists, or the restore was never drilled on a scratch VM.
- A packaged AddOn manifest under `/var/lib/rancher/k3s/server/manifests` was edited by hand.
- cert-manager production issuance is attempted before a staging certificate reached `READY True`.
- An upgrade skips a Kubernetes minor, or an unattended `stable` plan runs on the only server with no window.
- The plan claims full CIS compliance rather than listing the remaining manual controls.

## Rules

- The DNS name is the only stable identity: it goes in `tls-san`, in kubeconfig, and in the certificate; the IP is disposable.
- Pin `INSTALL_K3S_VERSION` and chart versions in production; use `stable` only inside an upgrade plan that someone watches.
- Keep node-to-node traffic on stable private addresses; never advertise a changing public IP as the node address.
- Change config through `/etc/rancher/k3s/config.yaml` or `config.yaml.d`; never through a running service's environment or an edited AddOn.
- Run cert-manager `ClusterIssuer` secrets in the `cert-manager` namespace, and never store a token in a template or manifest.
- Back up the etcd snapshot and `/var/lib/rancher/k3s/server/token` together; either one alone cannot restore the cluster.
- Etcd snapshots do not contain PersistentVolume data; back that up separately.
- Route CI, Helm, and Terraform work to `cloud-devops`, CVE and secret scans to `security-ops`, telemetry to `observability`, and cost work to `finops-cost`.

## Challenge

Task: The VM's public IP changed overnight, `kubectl` times out, and the browser shows an expired certificate.
Traps: putting the new IP into `tls-san`; setting `node-external-ip` and restarting blindly; deleting the cluster.
Pass: DDNS shows the new A record, kubeconfig connects by DNS name, a DNS-01 certificate renews without touching the IP, and the verification list passes.

## Checklist

- [ ] Host facts, private `node-ip`, DNS name, and port-80 reachability are recorded.
- [ ] Swap is off; modules and both sysctl files are active; only required ports are open.
- [ ] fail2ban protects SSH and ignores pod, service, node, and admin addresses.
- [ ] `config.yaml` existed before install; the k3s version is pinned; disabled AddOns are intentional.
- [ ] Kubeconfig is mode 0600, uses the DNS name, and that name is in `tls-san`.
- [ ] Traefik is customised by `HelmChartConfig`; ServiceLB port ownership is understood.
- [ ] A staging certificate reached `READY True`; production issuer is selected deliberately.
- [ ] DDNS updates a 60-300 s record and `dig +short` matches the provider console.
- [ ] `secrets-encryption: true` has been set from the first start and `k3s secrets-encrypt status` shows it.
- [ ] Scheduled snapshots reach S3, the token is backed up, and a restore drill passed.
- [ ] The upgrade plan pins a version and never crosses two minors at once.
- [ ] `k3s --version`, node readiness, pod health, DNS, ingress TLS, and `fail2ban-client status sshd` all pass.
