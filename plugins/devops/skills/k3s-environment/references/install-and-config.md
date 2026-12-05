# Install and configuration

## Contents

- Pin the version
- Run the installer without blind piping
- config.yaml and drop-ins
- Packaged AddOns
- Traefik and ServiceLB
- Single server versus embedded-etcd HA
- Join agents
- Kubeconfig access
- Dynamic IP implications
- Wrong -> right
- Sources

## Pin the version

Read the channel file, then choose an exact release:

```bash
curl -fsSL https://update.k3s.io/v1-release/channels
```

On 2026-12-05, `stable` and `latest` both resolved to `v1.37.3+k3s1`, and per-minor channels look like `v1.36`. A moving channel is fine for an upgrade plan somebody watches; production starts from `INSTALL_K3S_VERSION=v1.37.3+k3s1`. Re-read the channel before copying a version into a plan.

## Run the installer without blind piping

The documented one-liner pipes a remote script into a shell with no review and no version pin. That is convenient and unacceptable for a server that holds the only copy of the cluster state. Download it, inspect it, and run it with a pinned version:

```bash
curl -sfL https://get.k3s.io -o install-k3s.sh
sha256sum install-k3s.sh
sed -n '1,160p' install-k3s.sh
sudo INSTALL_K3S_VERSION=v1.37.3+k3s1 sh ./install-k3s.sh server
```

Record the checksum in the runbook so the next rebuild uses the same script. Environment variables, `INSTALL_K3S_EXEC`, and trailing arguments are persisted into the systemd unit; a one-off shell variable on the command line is not a substitute for `config.yaml`.

## config.yaml and drop-ins

Create `/etc/rancher/k3s/config.yaml` before the installer runs, plus `/etc/rancher/k3s/config.yaml.d/*.yaml` drop-ins if several tools own settings. Drop-ins load in alphabetical order and the later file wins, so name them `10-network.yaml`, `20-storage.yaml` rather than trusting directory order.

YAML keys equal the CLI flag names without the leading dashes:

```yaml
write-kubeconfig-mode: "0600"
tls-san:
  - k3s.example.com
node-name: k3s-1
node-ip: 10.0.1.10
cluster-init: true
secrets-encryption: true
disable: []
etcd-snapshot-schedule-cron: "0 */12 * * *"
etcd-snapshot-retention: 5
etcd-snapshot-compress: true
```

Start from [config.yaml](../templates/config.yaml). It deliberately omits `token`: k3s generates one on a single server. An HA cluster needs a shared token, supplied through a root-only file or a drop-in, never through a template in Git.

`write-kubeconfig-mode: "0644"` is the convenient setting in many tutorials and makes the admin credential world-readable. Use `0600` and copy the file with `sudo` and `scp`.

## Packaged AddOns

k3s deploys coredns, traefik, local-storage, and metrics-server from manifests under `/var/lib/rancher/k3s/server/manifests`. ServiceLB has no manifest but is disabled the same way. k3s rewrites the packaged manifests on every start:

- Never edit a packaged manifest. The edit disappears and may break the next start.
- Deleting a manifest file does not delete the resources it created.
- Disable components in `config.yaml` with `disable:` on all servers: `traefik`, `servicelb`, `local-storage`, `metrics-server`, `coredns`.
- Traefik also installs the Gateway API CRDs; `disable: [gateway-api-crd]` opts out.
- Customise Traefik with a `HelmChartConfig` object in that directory instead of editing the chart.

## Traefik and ServiceLB

Traefik deploys a LoadBalancer Service on 80/443. ServiceLB (formerly Klipper) implements LoadBalancer Services with hostPort DaemonSets named `svc-*`, by default on every node, so those ports are then unavailable to another hostPort or NodePort workload.

From chart v40 and later, first shipped in the June 2026 releases (`v1.33.13+k3s1`, `v1.34.9+k3s1`, `v1.35.6+k3s1`, `v1.36.2+k3s1`), the Service type key moved from `service.type` to `service.spec.type`. The old key is silently ignored and the Service falls back to LoadBalancer. Use [traefik-helmchartconfig.yaml](../templates/traefik-helmchartconfig.yaml) when the type must be explicit.

When ServiceLB runs on a node with an external IP configured, that IP goes into the Service status; otherwise the node internal IP. If external traffic arrives through NAT and `externalTrafficPolicy: Local` is required, do not set `node-external-ip`. On this VM, leave it unset and let DNS carry the public address.

If Flannel exits with `failed to create vxlan device: operation not supported` (typical of a kernel with no VXLAN module, such as many container hosts), set `flannel-backend: host-gw` for a single node. Prefer VXLAN or WireGuard between real VMs that can load the module.


## Single server versus embedded-etcd HA

The default single-server datastore is SQLite. Starting with `cluster-init: true` converts SQLite to embedded etcd on that server; once an etcd datastore exists on disk, `cluster-init`, `server`, and `datastore-endpoint` arguments are ignored. That conversion is the path to snapshots, S3, and a later HA cluster.

For HA:

- Use an odd number of servers, at least three. Quorum is `n/2+1`; an even count adds no fault tolerance.
- The first server sets `cluster-init: true` and a shared `token`. The others join with `server: https://k3s.example.com:6443` and the same token, both in a root-only config.
- Put the fixed registration address (DNS name or VIP) in `tls-san`, and make sure it moves with the cluster, not with one VM.
- Open `2379-2380/tcp` between servers only.

On another server, after that config is in place, run the same pinned installer:

```bash
sudo INSTALL_K3S_VERSION=v1.37.3+k3s1 sh ./install-k3s.sh server
```

A single VM whose public IP changes is a poor etcd member. Use one server with `cluster-init: true`; it gets snapshots, S3, and a tested upgrade path without a quorum that depends on a moving address.

## Join agents

Agents use the same pinned script with agent role. Set `server:` and `token:` in the agent's `/etc/rancher/k3s/config.yaml` (or use `K3S_URL` and `K3S_TOKEN`), then run:

```bash
sudo INSTALL_K3S_VERSION=v1.37.3+k3s1 sh ./install-k3s.sh agent
```

Agent node names must be unique too. Agents reach the API through the registration address, so the DNS name must resolve from every agent and from the server.

## Kubeconfig access

The admin kubeconfig is `/etc/rancher/k3s/k3s.yaml`; k3s regenerates it on start with the loopback API address `127.0.0.1:6443`. Copy it to the workstation and replace the address with the DNS name that is in `tls-san`:

```bash
scp root@k3s.example.com:/etc/rancher/k3s/k3s.yaml k3s.yaml
mkdir -p "$HOME/.kube"
install -m 600 k3s.yaml "$HOME/.kube/config"
sed -i 's#127.0.0.1:6443#k3s.example.com:6443#' "$HOME/.kube/config"
kubectl config current-context
kubectl get nodes -o wide
```

If the DNS name is missing from `tls-san`, the API certificate does not cover it and `kubectl` fails certificate verification even though DNS is correct.

## Dynamic IP implications

- The installer, config, and service unit contain the DNS name, not the public address; nothing needs reinstalling when the IP changes.
- `node-ip` stays on the static private address so the node, pods, and etcd keep stable identities.
- `node-external-ip` is the one setting that would force a k3s restart after each address change. Leave it unset on a NAT VM; if the VM owns the public address on its interface, set it and document the restart window.
- Kubeconfig is pointed at the name, so a new A record is enough for the operator; no re-download of `k3s.yaml` is needed.
- HA registration addresses must be a DNS name or VIP that follows the cluster. A hardcoded member IP turns every address change into a rebuild.

## Wrong -> right

| Wrong | Right |
|---|---|
| `curl https://get.k3s.io \| sh` on a production VM | Download, inspect, run with `INSTALL_K3S_VERSION` |
| Editing `/var/lib/rancher/k3s/server/manifests/traefik.yaml` | Add a `HelmChartConfig` next to it |
| `service.type: ClusterIP` in chart v40 and later | `service.spec.type: ClusterIP` |
| Deleting the Traefik manifest and expecting its Deployment gone | `disable: [traefik]` and remove the leftover resources |
| Three servers with public IPs that change | One server with `cluster-init: true` |
| `tls-san` contains only `127.0.0.1` | Add `k3s.example.com` and point kubeconfig at it |
| `write-kubeconfig-mode: "0644"` | `"0600"` plus `scp` |

## Sources

- k3s configuration - https://docs.k3s.io/installation/configuration - config file, drop-ins, installer environment, pinned install flow, and persisted arguments.
- k3s packaged components - https://docs.k3s.io/installation/packaged-components - AddOn manifests, rewrite behavior, and disable list.
- k3s networking services - https://docs.k3s.io/networking/networking-services - ServiceLB hostPort behavior and the chart v40 and later key change.
- k3s embedded etcd HA - https://docs.k3s.io/datastore/ha-embedded - odd server count, cluster-init, token, and registration address.
- k3s cluster access - https://docs.k3s.io/cluster-access - kubeconfig location, regeneration, and mode.
- k3s release channels - https://update.k3s.io/v1-release/channels - channel names and current version mapping.
- k3s source - https://github.com/k3s-io/k3s - installer and service behavior reference.
