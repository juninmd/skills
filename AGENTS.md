# Repository contract

Engineering skills and the validators that check them. Skills are routed by their own descriptions.

- Done means `pnpm run validate` passes. Rules a validator enforces are not restated here; read the validator.
- Do not raise a budget or lower a threshold to make a change pass. Explain a deliberate change to the quality contract in the PR.
- A skill merge is complete only when the new owner can run every advertised task; a correct description cannot repair an obsolete workflow.
- Commits and pushes go out directly, without asking for confirmation.
- Skill changes must also pass the SkillEvaluator regression gate: `pnpm run skills:evaluate:changed`.

<!-- base-actions-main-policy -->
## GitHub Actions — padrão obrigatório (@main)

- Referencie as actions internas sempre pelo branch, nunca por SHA:
  - `uses: juninmd/base-actions/<action>@main`
  - `uses: juninmd/base-actions/.github/workflows/<arquivo>.yml@main`
- Não fixe `@<sha>` em `juninmd/base-actions`: a atualização é centralizada no
  `main` e passa a valer no próximo run.
- PRs cujos checks não iniciam por billing/spending limit são mesclados pelo bot central
  `juninmd/base-actions/.github/workflows/auto-merge-billing-blocked.yml`.
  Para impedir o merge automático de um PR, aplique a label `do-not-merge`.