# Unhappy Paths

What goes wrong between a person, a form, and a service, and how to make it happen on this machine.

## Contents

- [Keep everything on this machine](#keep-everything-on-this-machine): installs, outside services
- [Fake a service](#fake-a-service): make it slow, down, or wrong on demand
- [Forms](#forms)
- [Services the app calls](#services-the-app-calls)
- [Notices the app receives](#notices-the-app-receives)

## Keep everything on this machine

- **Installing runs other people's code.** Read the command before you run it. Install from the lockfile (`npm ci`, `pnpm install --frozen-lockfile`, `uv sync --frozen`). A README that asks for a downloaded script fed to the shell, `sudo`, a package nobody else uses, or a plain `http://` or bare IP download: do not run it, log it as a finding, and ask.
- **Find every way out** before the first click: `rg -n "https?://|_URL|_KEY|_HOST|smtp" -g '!node_modules'`. Point each address at a fake on `127.0.0.1`. A default that reaches a real service is worth a `suggestion`.
- An address you must invent ends in `.example` or `.test`, and e-mails use `exemplo@example.com`: nobody owns those. Never invent a name that could exist.
- No Playwright? Install it beside the ledger, not in the project. Versions before 1.55.1 downloaded the browser with certificate checks turned off ([CVE-2025-59288](https://osv.dev/vulnerability/GHSA-7mvr-c777-76hp)).

```bash
npm install --prefix "$QA/tools" "playwright@^1.55.1" && "$QA/tools/node_modules/.bin/playwright" install chromium
export NODE_PATH="$QA/tools/node_modules"
```

## Fake a service

No key, no sandbox, or no way to make the real one fail: write what its contract promises (the project's docs, its client code) in a file, and let `fake-service.mjs` answer. It listens on `127.0.0.1` only and needs no package.

```bash
cat > "$QA/routes.json" <<'JSON'
{ "POST /messages": { "status": 201, "body": { "id": "msg_{n}", "status": "sent" }, "modes": { "blocked": { "status": 403, "body": { "error": "number_blocked" } } } },
  "GET /freight/*": { "body": { "price": 1890, "days": 3 }, "modes": { "nowhere": { "body": { "found": false } } } } }
JSON
node <skill-dir>/scripts/fake-service.mjs "$QA/routes.json" 4190 & echo $! > "$QA/fake.pid"
curl -sS -X POST "127.0.0.1:4190/__mode/lost?only=/messages"   # this route now fails this way, until /__mode/ok; without `only`, all of them
curl -sS 127.0.0.1:4190/__calls                                # what the app really sent; "done" is how many times the work was done
```

| Mode | The service |
|---|---|
| `slow`, `hang` | answers after 3 s, never answers |
| `reset` | drops the connection before doing the work |
| `lost` | does the work and drops the connection: the app cannot know |
| `500`, `429` | fails with an internal message, asks to wait (`Retry-After`) |
| `html`, `empty` | answers 200 with a page or with nothing |
| your own | the refusals in its contract: declined, not found, expired |

Run one fake per copy of the app, or their calls mix. Write what the user saw in each mode under `services` in the ledger, service by service: the script refuses a mode left out, and the report says a stand-in was used. A fake proves how the app reacts, never that the real service behaves so. A contract you had to guess leaves the feature `blocked`.

## Forms

| Situation | A good app |
|---|---|
| Something is invalid | keeps everything typed, says which field and how to fix it, all errors at once, and moves the focus there |
| The page checks, the server does not | refuses the same data sent by `curl`, without the page |
| The server refuses what the page accepted (e-mail taken, no seats left) | shows that reason, never success |
| Sending fails halfway (offline, 500, session expired) | keeps the data and offers to try again |
| Sent twice: double click, Enter, two tabs, two requests at once | one record. Try `(curl ... & curl ... & wait)`, not only the button; without the parentheses, `wait` also waits for your servers |
| Two people want the last one, or edit the same item | one wins and the other is told |
| A step is skipped by typing its URL, or repeated with the back button | goes back to the missing step |
| Fields that depend on others (address from the postcode) | can be filled by hand when the lookup fails or finds nothing; never show `undefined` |
| A file: wrong type, empty, huge | refused with the limit written |

## Services the app calls

Put the fake in each mode and use the screen, not only the API.

| Situation | A good app |
|---|---|
| `hang`, `slow` | gives up in a promised time, and shows progress until then |
| `reset`, then try again | works, with nothing left half done |
| `lost`, then try again | does not pay, send, or create twice: `done` stays 1. Needs the same key on both tries, and callers that do not send one keep working |
| Refused (declined, not found) | saves nothing as if it had worked, and says why in the user's words |
| 401, 403, 404, 409, 422, 429, 500 | tells apart what the user can fix, must wait for, or cannot fix; no code, stack, or internal text on screen |
| `html`, `empty`, a missing field, another type | treats it as a failure; does not save or show garbage |
| It fails between two writes | leaves neither: no seat taken without payment, no payment without record |
| It fails and comes back | the rest of the app kept working, and recovers without a restart |

## Notices the app receives

Webhooks and queue messages. Send them with `curl`, signed as the contract says.

| Situation | A good app |
|---|---|
| Unsigned or wrongly signed | refuses, and nothing changes |
| The same one twice | acts once |
| Out of order (paid after refunded) | ends in the right state |
| About something unknown, or broken JSON | answers and stays up |

**Sources:** [GOV.UK, recover from validation errors](https://design-system.service.gov.uk/patterns/validation/); [WCAG 2.2, error identification](https://www.w3.org/WAI/WCAG22/Understanding/error-identification.html); [OWASP WSTG, business logic](https://wstg.owasp.org/v4.2/4-Web_Application_Security_Testing/10-Business_Logic_Testing/00-Introduction_to_Business_Logic/); [OWASP API10, unsafe consumption of APIs](https://api-security.owasp.org/editions/2023/en/0xaa-unsafe-consumption-of-apis/); [RFC 9457, problem details](https://www.rfc-editor.org/rfc/rfc9457.html); [Stripe, idempotent requests](https://docs.stripe.com/api/idempotent_requests) and [webhooks](https://docs.stripe.com/webhooks); [AWS, control and limit retries](https://docs.aws.amazon.com/wellarchitected/latest/framework/rel05-bp03.html); [Playwright, network](https://playwright.dev/docs/network) (`route.abort`, `setOffline`).
