# Test Value Audit

Open when a suite feels bloated, slow, or full of tests that restate the implementation, and you want a report of what earns its keep.

## Contents

- Scope
- Mechanical Pre-filter
- Evidence per Test
- Report
- Applying a Batch
- Checklist

## Scope

Report only. Nothing is edited until a batch is approved. Start from a bounded seed (one package, recently changed tests, or the slowest files), not the whole repository.

## Mechanical Pre-filter

Cheap signals that nominate candidates, never convict:

- Identical or near-identical test bodies across files.
- Assertions only on mock call counts or call order.
- Tests whose subject has no other caller than the test itself.
- Exports, fixtures, or globals referenced only from tests.

## Evidence per Test

For each candidate choose one outcome and attach proof:

1. **Retain**: name the behavior or contract it alone guards (a real bug it would catch, a security or privacy rule, a boundary).
2. **Merge**: another test already pins the same behavior; cite it.
3. **Delete**: it guards nothing a user or caller can observe.

Proof is a mutation of the code under test that this test fails on, or the absence of any such mutation that only this test catches.

## Report

List per candidate: path, outcome, evidence, lines removed. Add a separate count of production lines that become dead once the tests go.

## Applying a Batch

1. Make only the approved edits.
2. Remove test-only exports and helpers they kept alive.
3. Remove production code only when the type checker, build, or dead-code tool confirms it is unused.
4. Run the owning and neighboring tests, then `git diff --check`.
5. Report production and test line deltas separately, then rediscover for the next batch.

## Checklist

- [ ] Seed bounded and stated
- [ ] Every candidate has retain, merge, or delete with proof
- [ ] Security, privacy, and boundary tests retained by default
- [ ] No edits before batch approval
- [ ] Line deltas reported for production and tests separately
