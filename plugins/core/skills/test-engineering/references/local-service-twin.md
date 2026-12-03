# Local Service Twins

Open when a flow depends on a third-party API, webhook, billing, email, or worker and you need end-to-end proof without live keys.

## Contents

- Boundaries
- Pick the Cheapest Fake
- Twin Rules
- Receipt
- Checklist

## Boundaries

A twin supplements fast unit and security tests; it never replaces them or a thin live smoke check. Assert outcomes visible outside the system (a charge happened once, nothing unauthorized was sent, a retry did not duplicate), never the order of internal calls.

## Pick the Cheapest Fake

| Tier | Choice |
|---|---|
| 1 | The vendor's official simulator or local emulator |
| 2 | A spec-driven mock server fed by a pinned contract file |
| 3 | Recorded responses with synthetic keys and personal data stripped |
| 4 | A small local HTTP server you write, only for stateful, signed-webhook, or fault-injection gaps |

Buy before build: write tier 4 last.

## Twin Rules

1. **Loopback only.** The base URL comes from configuration and must resolve to plain `http://` on `127.0.0.1`, `localhost`, or `[::1]` with no credentials; anything else aborts.
2. **Ephemeral port.** Bind port 0, print the chosen URL on a readiness line, and exit after an idle timeout.
3. **Strict contract.** Reject requests that break the pinned schema (422) and unknown routes (501) with a problem-details body that names the field and the fix.
4. **Synthetic secrets.** Test-mode keys only; refuse anything that looks like a live key.
5. **Clock at response time.** Compute `Retry-After` and expiry values when answering, not at startup.

## Receipt

Each run appends one line per request and per scenario to a log in the run's output directory. A twin that served zero requests means the test never reached it: fail the run as "twin unused". Record what the run does not claim (for example, no live smoke).

## Checklist

- [ ] Cheapest tier chosen, with the reason a lower tier was insufficient
- [ ] Loopback-only guard fails closed
- [ ] Contract file pinned in the repository
- [ ] Zero-request runs fail
- [ ] Assertions target external outcomes only
