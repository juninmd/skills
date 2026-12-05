#!/usr/bin/env bash
# Idempotent host preparation for a single k3s server. Run as root on the VM.
# It never writes a token or any other secret. Review before running.
set -euo pipefail

if [[ ${EUID} -ne 0 ]]; then
  echo "host-prep.sh must run as root" >&2
  exit 1
fi

ADMIN_IP="${ADMIN_IP:-203.0.113.10}"
NODE_NAME="${NODE_NAME:-k3s-1}"
NODE_IP="${NODE_IP:-10.0.1.10}"
DNS_NAME="${DNS_NAME:-k3s.example.com}"

hostnamectl set-hostname "$NODE_NAME"

# Swap off now and after reboot. The sed only touches uncommented swap lines.
swapoff -a || true
sed -ri 's/^([^#].*\sswap\s.*)$/# \1/' /etc/fstab

cat >/etc/modules-load.d/k3s.conf <<'EOF'
overlay
br_netfilter
EOF
modprobe overlay
modprobe br_netfilter

cat >/etc/sysctl.d/90-k3s.conf <<'EOF'
net.ipv4.ip_forward = 1
net.bridge.bridge-nf-call-iptables = 1
net.bridge.bridge-nf-call-ip6tables = 1
EOF
cat >/etc/sysctl.d/90-kubelet.conf <<'EOF'
vm.overcommit_memory = 1
kernel.panic = 10
kernel.panic_on_oops = 1
EOF
sysctl --system >/dev/null

if command -v apt-get >/dev/null 2>&1; then
  apt-get update -qq
  DEBIAN_FRONTEND=noninteractive apt-get install -y -qq ufw fail2ban
  firewall=ufw
elif command -v dnf >/dev/null 2>&1; then
  dnf install -y -q firewalld fail2ban
  systemctl enable --now firewalld
  firewall=firewalld
else
  echo "unsupported package manager: install ufw or firewalld and fail2ban manually" >&2
  exit 1
fi

cat >/etc/fail2ban/jail.local <<EOF
[DEFAULT]
bantime = 1h
bantime.increment = true
findtime = 10m
maxretry = 5
ignoreip = 127.0.0.1/8 ::1 10.42.0.0/16 10.43.0.0/16 ${NODE_IP} ${ADMIN_IP}

[sshd]
enabled = true
backend = systemd
EOF
systemctl enable --now fail2ban

if [[ $firewall == ufw ]]; then
  ufw default deny incoming
  ufw default allow outgoing
  ufw --force delete allow OpenSSH >/dev/null 2>&1 || true
  ufw --force delete allow 22/tcp >/dev/null 2>&1 || true
  ufw allow from "$ADMIN_IP" to any port 22 proto tcp
  ufw allow 80/tcp
  ufw allow 443/tcp
  ufw allow from "$ADMIN_IP" to any port 6443 proto tcp
  ufw allow from 10.42.0.0/16 to any
  ufw allow from 10.43.0.0/16 to any
  ufw --force enable
  ufw status numbered
else
  add_service() {
    firewall-cmd --permanent --query-service="$1" >/dev/null 2>&1 || firewall-cmd --permanent --add-service="$1"
  }
  add_rich() {
    firewall-cmd --permanent --query-rich-rule="$1" >/dev/null 2>&1 || firewall-cmd --permanent --add-rich-rule="$1"
  }
  add_source() {
    firewall-cmd --permanent --zone=trusted --query-source="$1" >/dev/null 2>&1 || firewall-cmd --permanent --zone=trusted --add-source="$1"
  }
  firewall-cmd --permanent --remove-service=ssh >/dev/null 2>&1 || true
  add_service http
  add_service https
  add_rich "rule family=ipv4 source address=${ADMIN_IP} port port=6443 protocol=tcp accept"
  add_rich "rule family=ipv4 source address=${ADMIN_IP} port port=22 protocol=tcp accept"
  add_source 10.42.0.0/16
  add_source 10.43.0.0/16
  firewall-cmd --reload
  firewall-cmd --list-all
fi

install -d -m 0755 /etc/rancher/k3s

fail2ban-client status sshd
echo "next: write /etc/rancher/k3s/config.yaml with node-ip ${NODE_IP}, tls-san ${DNS_NAME}, then run the pinned installer"
