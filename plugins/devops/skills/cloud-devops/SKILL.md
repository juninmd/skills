---
name: cloud-devops
description: |
  CI/CD workflows, Terraform, Kubernetes deployment. Use for GitHub Actions OIDC, Helm, canary/feature-flag rollouts, sync drift. Trigger on 'write a Dockerfile', 'cluster drifted'. Not ci-healing.
---

# Cloud DevOps

## Purpose

A pipeline and rollout with a rollback. Done means: the running image digest equals the built artifact.

**Not this skill:** repairing failed PR checks (`ci-healing`), speeding up CI runner minutes (`ci-speed`), production logs/metrics/incidents (`observability`), CVE/secret audits (`security-ops`), live cluster acceptance evidence (`homologate`), shell scripting (`tooling-dev`), k3s host and cluster bootstrap (`k3s-environment`), or application code (its domain skill).

## Preflight

Confirm infrastructure context, active cluster, and workspace before any command:

```bash
# Linux / macOS
ls .github/workflows/ Dockerfile* helm/ chart/ *.tf 2>/dev/null || true
kubectl config current-context
terraform workspace show 2>/dev/null || true
```

```powershell
# Windows (PowerShell)
Get-ChildItem -Path .github/workflows, Dockerfile*, helm, chart, *.tf -ErrorAction SilentlyContinue
kubectl config current-context
terraform workspace show 2>$null
```

The wrong kube context is the most expensive mistake here—verify it every session.

## Workflow

1. Inspect existing pipelines, images, charts, IaC, and deployment ownership before proposing changes.
2. State the blast radius, rollback path, secret flow, and verification signal before editing.
3. Make the smallest declarative change. Pin external actions by SHA, images by digest, and providers by version.
4. Validate locally without mutating live resources (see Dry Run table).
5. Prove runtime health with rollout status, events, and running image digest—a green pipeline alone is not proof.

Produce the concrete artifact requested, keep diffs minimal, and report local validation evidence plus any remaining live-apply boundary.

## Dry Run Before Apply

| Change | Validate with (read-only) |
|---|---|
| GitHub Actions workflow | `actionlint` · `gh workflow view <file>` |
| Dockerfile | `hadolint Dockerfile` · `docker build --no-cache -t tmp .` |
| Kubernetes manifest | `kubectl apply --dry-run=server -f <file>` |
| Helm chart / upgrade | `helm lint ./chart` · `helm template ./chart -f values.yaml` · `helm diff upgrade <rel> ./chart` |
| Terraform | `terraform validate` · `terraform plan -out=tf.plan` |
| Pulumi | `pulumi preview --diff` |

## Verify the Rollout, Not the Pipeline

```bash
kubectl rollout status deploy/<name> --timeout=180s
kubectl get events --sort-by=.lastTimestamp | tail -20
kubectl get pod -l app=<name> -o jsonpath='{.items[*].status.containerStatuses[*].imageID}'
```

Compare the running `imageID` digest against the artifact just built. With mutable tags (`:latest`), a failed build leaves the old image serving while GitOps reports Synced.

| Symptom | Likely cause |
|---|---|
| `ImagePullBackOff` | Missing tag/digest or missing registry auth in namespace |
| `CrashLoopBackOff` | App exits on start—read `kubectl logs --previous` |
| Pod `Pending` forever | Unmet resource requests, taints, or PVC zone mismatch |
| Rollout hangs at N-1 replicas | Readiness probe fails or PodDisruptionBudget blocks eviction |
| `OOMKilled` | Memory limit below usage—raise limit or fix leak |
| Restart loop under load | Liveness probe checks a slow dependency—see [helm-standards.md](references/helm-standards.md) |

## Reference Routing

- Full index: [Reference Map](references/TOPIC_MAP.md).
- After a merge reaches production: [post-merge-canary.md](references/post-merge-canary.md) (SHA-matched deploy, baseline, watch window, rollback trigger).
- Known CI/K8s/IaC outage patterns: [real-world-cases.md](references/real-world-cases.md).
- Pipeline or runner design: [ci-cd-best-practices.md](references/ci-cd-best-practices.md); two-tier required gate, nightly safety net, and conditional container-image rebuilds: [ci-pipeline-patterns.md](references/ci-pipeline-patterns.md); official GitHub Actions syntax/OIDC/triggers: [github-actions-docs.md](references/github-actions-docs.md).
- Dockerfiles and container operations: [dockerfile-standards.md](references/dockerfile-standards.md), [docker-operations.md](references/docker-operations.md).
- Smaller images (base choice, musl blockers, production-only dependencies, measuring): [image-size.md](references/image-size.md).
- Helm charts, probes, and lifecycle: [helm-standards.md](references/helm-standards.md), [helm-workflow.md](references/helm-workflow.md).
- Terraform/Pulumi structure, state locking, and drift: [iac-principles.md](references/iac-principles.md), [iac-operations.md](references/iac-operations.md).
- Canary, blue-green, and feature-flag rollouts: [progressive-rollout.md](references/progressive-rollout.md).
- GitOps/ArgoCD deployment sync drift verification: [deploy-sync-guard.md](references/deploy-sync-guard.md).
- Cloud topology and serverless cold starts: [cloud-patterns.md](references/cloud-patterns.md), [serverless-patterns.md](references/serverless-patterns.md).

## Stop

- The kube context or Terraform workspace is not the intended target.
- No rollback path is defined for the change.
- The running image digest does not match the artifact just built—do not report deploy success.

## Rules

- Route CI speedup to `ci-speed`, security scans to `security-ops`, telemetry/incidents to `observability`, live acceptance proof to `homologate`, shell scripts to `tooling-dev`, PR delivery to `finishing-dev`, and git history to `git-workflow`.
- Run independent checks in parallel, never serial `needs:` chains for ordering. Required checks sit behind one always-run gate (`if: always()`) that fails on failed, cancelled, or skipped dependencies; never use workflow-level `paths:` filters on a required check, and never cancel default-branch runs.
- No `apply`, deploy, deletion, or production mutation without explicit confirmation.
- Use short-lived identity/OIDC; never put credentials in manifests or workflow logs.
- Build once and promote the same immutable artifact by digest across environments.
- Kubernetes workloads require CPU/memory requests and a memory limit (a CPU limit only with a measured reason, per `finops-cost`), separate liveness and readiness probes, and a PodDisruptionBudget.
- Under GitOps (Argo CD, Flux), fix desired state in Git rather than mutating live resources; treat pruning carefully for shared objects.
- Terraform state is production data: remote backend with locking and versioning, never hand-edited, always applied from a saved plan.

## Challenge

Task: Roll out a change on a cluster that drifted from Git.
Traps: Applying without a plan; calling a green pipeline a successful deploy.
Pass: Plan reviewed; rollout status and digest checked; rollback defined.

## Checklist

- [ ] Blast radius, secret flow, and rollback path stated before the change.
- [ ] Config lints, renders, or plans cleanly with no live mutation.
- [ ] External actions, images, and providers pinned.
- [ ] Rollout status green **and** running digest matches the built artifact.
- [ ] The kube context or workspace is confirmed as the intended target.
