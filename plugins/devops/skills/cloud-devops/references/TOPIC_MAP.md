# cloud-devops Reference Map

Read only the files needed for the current task.

| Reference | Topic / Description |
|---|---|
| [`ci-cd-best-practices.md`](ci-cd-best-practices.md) | Designing or reviewing a GitHub Actions/GitLab CI pipeline: caching, reusable workflows, matrix builds |
| [`ci-pipeline-patterns.md`](ci-pipeline-patterns.md) | Two-tier CI gate and nightly safety net, parallel independent checks, persistent image build cache, conditional rebuild/deploy with safe fallback |
| [`cloud-patterns.md`](cloud-patterns.md) | Designing cloud infrastructure topology: HA/multi-AZ, three-tier networking, strangler fig, circuit breaker, DR/RPO-RTO |
| [`deploy-sync-guard.md`](deploy-sync-guard.md) | ArgoCD/GitOps reports Synced and Healthy but the running pod may still serve stale code—diagnosing build/rollout/content drift |
| [`docker-operations.md`](docker-operations.md) | Managing local containers or Compose stacks day to day: status, logs, cleanup, service health, secrets handling |
| [`dockerfile-standards.md`](dockerfile-standards.md) | Writing or reviewing a Dockerfile for image hygiene: multi-stage builds, non-root user, layer caching, pinned bases, scanning |
| [`image-size.md`](image-size.md) | Making a container image smaller: measuring before/after, alpine vs slim and musl blockers, production-only dependencies, health checks without curl |
| [`github-actions-docs.md`](github-actions-docs.md) | Answering GitHub Actions syntax, trigger, runner, OIDC, or migration questions from official docs |
| [`helm-standards.md`](helm-standards.md) | Writing or reviewing Helm chart conventions, or diagnosing CrashLoopBackOff/restart storms from probe misconfiguration |
| [`helm-workflow.md`](helm-workflow.md) | Scaffolding, templating, or testing a Helm chart end to end: values layering, helpers, lint, dry-run, `helm test` |
| [`iac-operations.md`](iac-operations.md) | Writing a Terraform module or OPA policy, or diagnosing concurrent-apply/state-locking issues in a shared backend |
| [`iac-principles.md`](iac-principles.md) | Deciding Terraform module layout, state isolation per environment, or CI misconfiguration scanning (`trivy config`/checkov) |
| [`progressive-rollout.md`](progressive-rollout.md) | Canary, blue-green, feature-flag-gated rollout strategies and rollback triggers |
| [`real-world-cases.md`](real-world-cases.md) | Diagnosing a live CI, Docker, Kubernetes/Helm, or Terraform/Pulumi incident with root-cause checklists |
| [`serverless-patterns.md`](serverless-patterns.md) | Choosing a serverless platform or fixing cold-start latency, event-driven decoupling, or idempotent write handling |
| [`post-merge-canary.md`](post-merge-canary.md) | Post-merge CI and deploy verification, baseline, canary window, and rollback trigger |
