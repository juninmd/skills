# Preregistered Paid Evals

Open when an evaluation will cost real money or model quota and the result must change a decision.

## Contents

- Size the Question
- Preregister
- Arms and Price
- Blinding
- Pilot Gate
- Checklist

## Size the Question

If one cheap manual check answers it, do that instead. A paid eval earns its cost only when the answer picks between options that would be built differently.

## Preregister

Write these before spending anything:

1. **Decisions first.** Each possible result names the action it triggers. A result that changes nothing is not worth measuring.
2. **Bars.** The pass threshold per metric, fixed in advance.
3. **Judge.** A model judge comes from a different model family than every arm, and is itself checked against a few hand-labeled items.
4. **Stop rules.** A budget cap and a condition that ends the run early (clear win, clear loss, or judge disagreement).
5. **Decoys.** Include items with a known answer to catch a broken harness.

## Arms and Price

List each arm (model, prompt, settings) with an estimated cost per item. Multiply by item count and show the total before approval.

## Blinding

Nothing the candidate sees may reveal it is being tested: no words like eval, benchmark, or grader in prompts, file names, or paths. Randomize arm order and strip arm labels from what the judge reads.

## Pilot Gate

1. Dry-run the whole pipeline at zero cost (stub the model) to catch wiring bugs.
2. Run a three-item pilot against real models and tabulate actual spend per arm.
3. Compare actual with estimated cost; approve the full run only if the table matches the plan within the stated tolerance.

## Checklist

- [ ] Each outcome mapped to a decision
- [ ] Bars, budget, and stop rules written before any spend
- [ ] Judge family differs from all arms and was spot-checked
- [ ] Decoys included
- [ ] Zero-cost dry run and priced pilot completed before the full run
