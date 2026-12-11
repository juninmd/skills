# Run the Error-Analysis Loop

Source: Hamel Husain ([post 1](https://x.com/HamelHusain/status/2131065724311597379), [post 2](https://x.com/HamelHusain/status/2131065566656090355)) relaying a thread by @sahkho (OpenAI) on the loop and on LLM-judge calibration; Husain on [evals as data analysis](https://x.com/HamelHusain/status/2130821580955750771).

Run this loop on production traces. To read individual traces behind a benchmark number, use [trace-reading.md](trace-reading.md) rather than duplicating that procedure here.

## Loop

1. **Read your production traces.**  
   **Done when:** full production traces, not just aggregate scores, are selected for review.
2. **Actually read them; do not delegate the reading.**  
   **Done when:** you have read the traces yourself rather than accepting a summary.
3. **Group observations into failure modes.**  
   **Done when:** each mode has a name, example trace IDs, and a count in the tally below.
4. **Fix what you can in the harness first.**  
   **Done when:** failures fixable in the harness have harness fixes before more evals are written.
5. **Write evals for the behaviors that matter; slice traces carefully.**  
   **Done when:** each important behavior has an eval grounded in carefully sliced traces.
6. **Calibrate judges against human labels.**  
   **Done when:** the calibration procedure below, including unseen examples, is complete.
7. **Repeat.**  
   **Done when:** the next pass returns to production traces and groups fresh observations.

## Failure-Mode Tally

| Failure mode | Example trace IDs | Count | Fix location: harness vs eval |
|---|---|---:|---|
| `<observed failure>` | `<trace IDs>` | `<n>` | `<harness or eval>` |
| `<observed failure>` | `<trace IDs>` | `<n>` | `<harness or eval>` |

Keep observations tied to trace IDs. Fix harness problems first; write evals for behaviors that matter rather than treating the tally as a tool-shopping list.

## Judge Calibration

1. Hand-label tickets as ground truth.
2. Compare the judge with those labels and manually read every judge-human disagreement.
3. Whenever the rubric is revised, re-run examples against the revised rubric.
4. Before trusting the judge, test it on 20-50 examples it has not seen before. Keep these examples held out from judge development.

## Tooling Follows the Process

Treat evals as a process of data analysis, not as tools. Start with a database you can query to store and analyze traces. Add tooling incrementally as the process requires it; do not let tooling replace reading traces, grouping failures, or calibrating judges.

## Stop

Do not call the analysis complete if production traces were delegated instead of read, failure modes lack trace evidence, or harness-fixable issues were skipped. Do not trust a judge while any judge-human disagreement remains unread, revised-rubric examples have not been re-run, or it has not been tested on 20-50 unseen examples.
