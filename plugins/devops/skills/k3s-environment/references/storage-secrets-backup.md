# Storage, secrets, and backup

## Contents

- local-path first
- Longhorn only when it adds a failure domain
- Secrets encryption
- Scheduled etcd snapshots
- S3 destination
- Back up the token
- Restore procedure
- Restore drill
- PersistentVolume data
- Dynamic IP implications
- Wrong -> right
- Sources

## local-path first

`local-storage` is a packaged AddOn. Its provisioner binds a PersistentVolume to one node's disk. On a single-node cluster that is the correct default: there is no replica to lose when the only node fails, and the data path stays simple. The default StorageClass is named `local-path`, uses reclaim policy `Delete` and `WaitForFirstConsumer`, and stores volumes under `/var/lib/rancher/k3s/storage`. A deleted PVC removes that directory.

```bash
kubectl get storageclass
kubectl get pods -n kube-system | grep local-path
kubectl get pv -o wide
```

Consequences to state in the runbook:

- A Pod that moves to another node cannot see its local-path volume.
- Because the default reclaim policy is `Delete`, deleting the namespace or PVC removes the backing directory.
- A node rebuild loses every local-path volume unless it was copied elsewhere.
- The volume is not part of an etcd snapshot.

Back it up with a file-level or volume-level tool, or accept the data loss explicitly. Disable `local-storage` only after another provisioner is ready; existing PVCs still point at the old volumes.

## Longhorn only when it adds a failure domain

Longhorn v1.13.0 gives replicated volumes, snapshots, and backups. Those features need at least two or three nodes to mean anything. On one node, replicas land on the same disk and add overhead without a second failure domain; stay on local-path and back up externally.

Host packages for the V1 data engine:

```bash
sudo apt-get update
sudo apt-get install -y open-iscsi nfs-common cryptsetup dmsetup
sudo systemctl enable --now iscsid
```

RHEL names differ (`iscsi-initiator-utils`, `nfs-utils`). Run Longhorn's environment check before installing; a missing iSCSI initiator or NFSv4 client shows up later as a volume that never becomes healthy. Install the pinned release from the Longhorn documentation, not a floating manifest.

## Secrets encryption

Set `secrets-encryption: true` from the first start. It can be turned on later with `k3s secrets-encrypt enable` and a restart, then `reencrypt`, but deciding from the first start avoids a second maintenance window.

```yaml
secrets-encryption: true
```

The default provider is `aescbc`; `--secrets-encryption-provider secretbox` selects the other supported provider. k3s writes the generated config to `/var/lib/rancher/k3s/server/cred/encryption-config.json`. Inspect and rotate:

```bash
sudo k3s secrets-encrypt status
sudo k3s secrets-encrypt rotate-keys
sudo k3s secrets-encrypt reencrypt
```

The CLI also exposes `enable` and `disable`; the config flag from the first start is the safer path.

Encryption at rest protects the etcd or SQLite files on disk. It does not hide a Secret from `kubectl get secret`, from a process with the API credential, or from a backup. Do not commit Secret manifests. Sealed-secrets, SOPS, and external-secrets are external options, not k3s features; pick one only when GitOps needs it.

## Scheduled etcd snapshots

A SQLite server (installed without `cluster-init`) is backed up by copying `/var/lib/rancher/k3s/server/db/` and the token file while k3s is stopped or quiesced. This template uses embedded etcd, so the snapshot machinery below applies.

Embedded etcd snapshots are enabled by default at `0 */12 * * *` with retention 5 per server, under `${data-dir}/server/db/snapshots`. The default data directory is `/var/lib/rancher/k3s`. Scheduled names follow `etcd-snapshot-<node>-<ts>`. An on-demand save with `--name pre-upgrade` is stored as `pre-upgrade-<node>-<ts>`; pass that full name to `delete`.

```yaml
etcd-snapshot-schedule-cron: "0 */12 * * *"
etcd-snapshot-retention: 5
etcd-snapshot-compress: true
etcd-snapshot-dir: /var/lib/rancher/k3s/server/db/snapshots
```

On-demand and inventory:

```bash
sudo k3s etcd-snapshot save --name pre-upgrade
sudo k3s etcd-snapshot ls
sudo k3s etcd-snapshot prune --snapshot-retention 5
sudo k3s etcd-snapshot delete --name pre-upgrade
```

An on-demand snapshot has no retention of its own. Without a prune or delete, the disk fills. Automate `prune` after the backup copy succeeds.

## S3 destination

Send snapshots off the VM; a local snapshot on the same disk does not survive the failure it is meant to cover. The config keys are:

```yaml
etcd-s3: true
etcd-s3-endpoint: s3.example.com
etcd-s3-bucket: k3s-backups
etcd-s3-region: us-east-1
etcd-s3-folder: k3s-1
etcd-s3-retention: 14
```

Credentials use `etcd-s3-access-key` and `etcd-s3-secret-key`. Put them in a root-only drop-in, never in a Git-tracked config. `etcd-s3-retention` keeps a bounded number of remote snapshots.

## Back up the token

The server token is `/var/lib/rancher/k3s/server/token`. It encrypts confidential data in the datastore; restoring a snapshot without the same token makes the snapshot unusable. Copy it to the same secure store as the snapshot, root-only:

```bash
sudo install -m 0600 /var/lib/rancher/k3s/server/token /root/k3s-token.backup
sha256sum /root/k3s-token.backup
```

Losing the token is as bad as losing the snapshot. Losing both is a rebuild.

## Restore procedure

Restore on the server that will hold the datastore. Stop k3s first; the reset command needs the service down.

```bash
sudo systemctl stop k3s
sudo k3s server --cluster-reset --cluster-reset-restore-path=/var/lib/rancher/k3s/server/db/snapshots/etcd-snapshot-k3s-1-2026-12-05T02-00-00Z
sudo systemctl start k3s
```

The reset writes a flag file that blocks an accidental second reset. Remove it only when repeating the operation deliberately. In an HA cluster, every other server must have its etcd data removed and then rejoin; a restored quorum with stale members does not converge.

## Restore drill

A backup is real only after a restore drill on a scratch VM. The drill:

1. Provision a scratch VM with the same k3s version and the saved token.
2. Copy one snapshot from S3 to the documented path.
3. Stop k3s, run `k3s server --cluster-reset --cluster-reset-restore-path=/var/lib/rancher/k3s/server/db/snapshots/etcd-snapshot-k3s-1-2026-12-05T02-00-00Z`, and start k3s without the reset flag.
4. Wait for `kubectl get nodes` to report Ready and for the workloads to return.
5. Record the elapsed time, the snapshot name, and the token checksum in the runbook.

## PersistentVolume data

Etcd snapshots do not cover PersistentVolume data. Back up local-path volumes with a file-level tool, or Longhorn backups when Longhorn is installed. Keep the volume backup and the etcd snapshot on the same schedule so a restore has a consistent pair.

## Dynamic IP implications

- S3 endpoints and bucket names are DNS-based; credentials and the token are IP-independent and survive the change.
- The token is IP-independent; keep the backup off the VM and out of Git.
- Restoring on a rebuilt VM uses the DNS name for kubeconfig and certificates, so the new public IP does not enter the restore procedure.
- A local snapshot directory that lives on the VM disk is lost with the VM; only the S3 copy survives.

## Wrong -> right

| Wrong | Right |
|---|---|
| Longhorn replicas on a one-node cluster | local-path plus an external backup |
| Relying on a snapshot that never left the VM | `etcd-s3` with retention and a tested copy |
| Backing up only the snapshot | Snapshot plus `/var/lib/rancher/k3s/server/token` |
| Starting k3s with `--cluster-reset` on every boot | Restore once, then start the normal unit |
| Assuming etcd covers PVCs | Separate file-level or Longhorn volume backup |
| `secrets-encryption` enabled after months of use without a plan | Enable from the first start, then rotate and reencrypt |
| Committing a Secret manifest to Git | Create Secrets by command; use SOPS or sealed-secrets only when required |

## Sources

- k3s etcd snapshot CLI - https://docs.k3s.io/cli/etcd-snapshot - schedule, retention, on-demand save, prune, delete, and listing.
- k3s backup and restore - https://docs.k3s.io/datastore/backup-restore - token dependency, cluster-reset, restore flag, and HA member handling.
- k3s secrets encryption - https://docs.k3s.io/security/secrets-encryption - first-start requirement, providers, config path, and scope.
- k3s secrets-encrypt CLI - https://docs.k3s.io/cli/secrets-encrypt - status, rotate, enable, disable, and reencrypt commands.
- Longhorn installation - https://longhorn.io/docs/latest/deploy/install/ - host packages, environment check, and node count guidance.
- k3s packaged components - https://docs.k3s.io/installation/packaged-components - local-storage AddOn behavior.
