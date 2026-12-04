# Post-Merge Verification and Canary

Open after a PR merges when the change reaches a running service and someone must confirm production is healthy.

## Contents

- Wait for the Right Thing
- Health Probes
- Canary Watch
- Rollback Trigger
- Checklist

## Wait for the Right Thing

Merge is not done. Wait for the CI run on the merge commit, then the deploy for that exact SHA. Confirm the running version reports that SHA before probing.

## Health Probes

Check the service as a user would: the health endpoint, one key page or call, and the console or error log for new messages. Record a baseline from before the deploy for comparison.

## Canary Watch

For a fixed window after the deploy, repeat the probes at intervals and compare with the baseline:

- New error types or a higher error rate.
- Slower load or response than baseline.
- A page or call that fails now but passed before.

Keep a screenshot or response sample from before and after.

## Rollback Trigger

Write the trigger before deploying: for example, error rate above a stated level for a stated time, or a failed key flow. When it fires, roll back first and investigate after. Rolling back must not need a code change.

## Checklist

- [ ] CI and deploy confirmed for the merge SHA
- [ ] Running version matches that SHA
- [ ] Baseline captured before the watch
- [ ] Watch window and rollback trigger written down
- [ ] After-deploy evidence stored next to the baseline
