# Grill-Me Interview Procedure
Owned and executed by `requirements-planning`; this file is not a standalone skill.

Follow [requirements clarification](requirements-clarification.md) frontier rounds: look facts up (search, read-only subagent), never ask them; ask only decisions whose prerequisites are settled; cap each round at seven questions, each with a recommended answer that a "yes" accepts; stop once the frontier is empty and the user confirms.

In an active planning or dev loop session:

1. Ask only about decisions that block the current stage. If the whole request lacks acceptance criteria or a spec, run full [spec workflow](spec-workflow.md) instead of a quick grill.
2. Keep reading the repository while a round is pending; only work depending on an unanswered decision waits.
3. Write confirmed decisions and their reasons into the temp workspace `plan.md` (or `research.md` before planning), then hand off to `starting-dev` for the planning/implementation stage.
4. Headless or unattended: ask nothing. Record each recommended answer as an assumption with its reversal cost; proceed with independent steps.
