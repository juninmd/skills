# Host preparation

## Contents

- OS, architecture, and hostname
- Swap and kernel prerequisites
- Firewall: the minimum
- fail2ban for SSH
- Static private address
- Dynamic IP implications
- Wrong -> right
- Sources

## OS, architecture, and hostname

Start from a 64-bit `amd64` or `arm64` Linux with systemd. Read the real values first, and review the idempotent [host-prep.sh](../templates/host-prep.sh) before running it.

```bash
uname -m
grep -E '^(ID|VERSION_ID|PRETTY_NAME)=' /etc/os-release
hostnamectl --static
ip -brief address show scope global
```

- `hostnamectl set-hostname k3s-1` and make the name unique per node. k3s derives the node name from the hostname unless `node-name` or `K3S_NODE_NAME` overrides it.
- Do not clone a VM image without changing the hostname and machine ID; two nodes with one name fight over the same Node object.
- RHEL 10 needs the `kernel-modules-extra` package. RHEL older than 8.4 needs `nm-cloud-setup` disabled before k3s starts.
- Raspberry Pi needs the cgroup memory and enable flags in `/boot/firmware/cmdline.txt`; treat it as a lab node, not the production server.
- The public IP is not a host fact to hardcode. Record it for DNS and firewall decisions only.

## Swap and kernel prerequisites

Disable swap now and across reboots as a safe default for a k3s node:

```bash
sudo swapoff -a
sudo sed -ri 's/^([^#].*\sswap\s.*)$/# \1/' /etc/fstab
free -h
```

Load the two modules k3s networking needs and make them persistent:

```bash
printf 'overlay\nbr_netfilter\n' | sudo tee /etc/modules-load.d/k3s.conf
sudo modprobe overlay
sudo modprobe br_netfilter
```

Install the runtime sysctls and the kubelet sysctls required by `protect-kernel-defaults`:

```bash
sudo install -m 0644 templates/sysctl-k3s.conf /etc/sysctl.d/90-k3s.conf
sudo install -m 0644 templates/sysctl-kubelet.conf /etc/sysctl.d/90-kubelet.conf
sudo sysctl --system
sysctl net.ipv4.ip_forward net.bridge.bridge-nf-call-iptables vm.overcommit_memory kernel.panic
```

Keep networking sysctls in `/etc/sysctl.d/90-k3s.conf` and the three kubelet values in `/etc/sysctl.d/90-kubelet.conf`. The hardening guide checks the kubelet path when `protect-kernel-defaults: true` is set.

## Firewall: the minimum

The k3s requirements page recommends disabling ufw and firewalld. If the host keeps a firewall, open only what the topology needs. On a single server with Traefik:

```bash
sudo ufw default deny incoming
sudo ufw default allow outgoing
sudo ufw allow from 203.0.113.10 to any port 22 proto tcp
sudo ufw allow 80,443/tcp
sudo ufw allow from 203.0.113.10 to any port 6443 proto tcp
sudo ufw allow from 10.42.0.0/16 to any
sudo ufw allow from 10.43.0.0/16 to any
sudo ufw enable
sudo ufw status numbered
```

- `6443/tcp` is the API and supervisor. Restrict its source to the admin address, a VPN, or an SSH tunnel; never expose it to `0.0.0.0/0` and call fail2ban the control.
- `8472/udp` is Flannel VXLAN between nodes. Open it only between node private addresses and never on a public interface.
- `10250/tcp` is kubelet, needed between nodes for metrics-server. `2379-2380/tcp` is embedded etcd and belongs on servers only. `51820/udp` is only for the WireGuard backend. `5001/tcp` and `6443/tcp` are only for the embedded registry (Spegel).
- On firewalld, add `6443/tcp` and put `10.42.0.0/16` and `10.43.0.0/16` into the trusted zone instead of opening the pod and service networks globally.
- The cloud provider's security group or firewall is the outer boundary. A host firewall that allows 6443 does not help if the provider exposes it.

## fail2ban for SSH

Install the package and write `/etc/fail2ban/jail.local`; never edit `jail.conf`, which package upgrades overwrite.

```bash
sudo apt-get update
sudo apt-get install -y fail2ban
sudo install -m 0644 templates/fail2ban-jail.example /etc/fail2ban/jail.local
sudo systemctl enable --now fail2ban
sudo fail2ban-client status sshd
```

The shipped jail uses `backend = systemd`, `maxretry = 5`, `findtime = 10m`, `bantime = 1h`, `bantime.increment = true`, and an `ignoreip` list that includes loopback, the node's private address, `10.42.0.0/16`, `10.43.0.0/16`, and the admin address. Add the admin address before enabling the jail or the first typo locks out the only operator.

fail2ban inserts rules into the host INPUT path. Traffic DNATed to a pod, including Traefik behind ServiceLB, takes the FORWARD path; SSH bans work, HTTP abuse does not. Use Traefik rate-limit or ipAllowList middleware, a CrowdSec-style bouncer, or the cloud firewall for HTTP.

## Static private address

The private address is the stable node identity. Set it with netplan, NetworkManager, or a DHCP reservation; do not let it move.

```yaml
network:
  version: 2
  ethernets:
    ens3:
      dhcp4: false
      addresses:
        - 10.0.1.10/24
      routes:
        - to: default
          via: 10.0.1.1
      nameservers:
        addresses: [1.1.1.1, 8.8.8.8]
```

Apply with `sudo netplan apply` and confirm `ip -brief address show dev ens3`. Then set `node-ip: 10.0.1.10` in `/etc/rancher/k3s/config.yaml`. With a DHCP reservation, confirm the lease survives a reboot before installing k3s.

Do not set `node-external-ip` when the VM sits behind NAT and the public address changes. The node keeps the private address; DNS carries the public one. ServiceLB reports the external IP only when one is configured, otherwise the node internal IP, and neither value is what an external client should dial.

## Dynamic IP implications

- Host prep is IP-independent: the hostname, `node-ip`, sysctls, and firewall rules survive a public address change.
- The firewall rule for 6443 uses the admin address, not the server address. If the admin address is also dynamic, use a VPN or SSH tunnel instead of widening the rule.
- fail2ban's `ignoreip` must contain the private node and pod networks, never the public address; a changing public IP in the ignore list silently expires.
- The DDNS client is the only component that needs to know the public IP. It runs on the host or in the cluster and updates the A record; k3s itself keeps using the DNS name.

## Wrong -> right

| Wrong | Right |
|---|---|
| `tls-san: 203.0.113.25` | `tls-san: k3s.example.com` |
| `node-ip` set to the public address | `node-ip: 10.0.1.10` (private, static) |
| `node-external-ip` set on a NAT VM with a changing address | Leave it unset; let DDNS own the public record |
| `ufw allow 6443/tcp` | `ufw allow from 203.0.113.10 to any port 6443 proto tcp` |
| `ufw allow 8472/udp` publicly | Allow 8472 only between node private addresses |
| fail2ban ignore list contains the old public IP | Ignore loopback, the node address, and the pod/service CIDRs; keep the admin address current |
| Editing `/etc/fail2ban/jail.conf` | Write `/etc/fail2ban/jail.local` |

## Sources

- k3s installation requirements - https://docs.k3s.io/installation/requirements - OS, architecture, ports, firewall, RHEL, and Raspberry Pi notes.
- k3s configuration - https://docs.k3s.io/installation/configuration - config file and drop-in behavior adapted into the host rules.
- fail2ban - https://github.com/fail2ban/fail2ban - jail.local override convention, systemd backend, and incremental bans.
- k3s hardening guide - https://docs.k3s.io/security/hardening-guide - `protect-kernel-defaults` sysctl path and values.
