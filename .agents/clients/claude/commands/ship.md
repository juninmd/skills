---
description: Prepare the change for a pull request with evidence
argument-hint: [branch or task]
---
Target: $ARGUMENTS (empty means the current branch)

Run the `finishing-dev` skill end to end: this command authorizes the commit, push, and pull request. Terminal proof is a print of the real run plus its text. Add rollback notes if the change runs in production. Do not merge or deploy without explicit approval.
