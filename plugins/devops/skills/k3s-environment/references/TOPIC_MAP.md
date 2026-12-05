# k3s-environment Reference Map

Read only the file for the current task.

| File | Open when |
|---|---|
| [host-prep.md](host-prep.md) | Preparing the VM: OS, hostname, swap, kernel modules, sysctl, ufw/firewalld, fail2ban, static private IP |
| [install-and-config.md](install-and-config.md) | Installing k3s: pinned script, `config.yaml`, drop-ins, AddOns, Traefik/ServiceLB, single node vs HA, agents, kubeconfig |
| [ingress-and-certs.md](ingress-and-certs.md) | Ingress and TLS: Traefik, cert-manager, staging and production issuers, HTTP-01 vs DNS-01, DDNS, public IP change playbook |
| [storage-secrets-backup.md](storage-secrets-backup.md) | Storage and state: local-path vs Longhorn, `secrets-encryption`, scheduled etcd snapshots, S3, token, restore drill |
| [upgrades-hardening-verify.md](upgrades-hardening-verify.md) | Upgrading, hardening, and proving the cluster: system-upgrade-controller, CIS-style baseline, verification commands |

| Template | Use |
|---|---|
| [config.yaml](../templates/config.yaml) | Single-server embedded-etcd start |
| [traefik-helmchartconfig.yaml](../templates/traefik-helmchartconfig.yaml) | Traefik Service override for chart v40 and later |
| [clusterissuer-staging-http01.yaml](../templates/clusterissuer-staging-http01.yaml) | Staging ACME with port 80 reachable |
| [clusterissuer-staging-dns01-cloudflare.yaml](../templates/clusterissuer-staging-dns01-cloudflare.yaml) | Staging ACME when port 80 is blocked |
| [clusterissuer-production-dns01-cloudflare.yaml](../templates/clusterissuer-production-dns01-cloudflare.yaml) | Production ACME after staging passes |
| [upgrade-plans.yaml](../templates/upgrade-plans.yaml) | Pinned server and agent upgrade plans |
| [sysctl-k3s.conf](../templates/sysctl-k3s.conf) | Runtime networking sysctls (`90-k3s.conf`) |
| [sysctl-kubelet.conf](../templates/sysctl-kubelet.conf) | Kubelet sysctls required by `protect-kernel-defaults` |
| [fail2ban-jail.example](../templates/fail2ban-jail.example) | SSH jail override |
| [host-prep.sh](../templates/host-prep.sh) | Idempotent host preparation |
