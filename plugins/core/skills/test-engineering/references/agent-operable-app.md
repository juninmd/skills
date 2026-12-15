# Agent-Operable App

Build the app so the agent can use it, then make the goal independently checkable.

## Preflight

```bash
rg -n -i 'verify|seed|deep link|autopilot|clock' AGENTS.md CLAUDE.md .claude/skills .agents/skills 2>/dev/null | head -30
```

```powershell
rg -n -i 'verify|seed|deep link|autopilot|clock' AGENTS.md CLAUDE.md .claude/skills .agents/skills 2>$null | Select-Object -First 30
```

Find existing boot, fixture, state-link, and verification assets before adding another control.

## Build the App So the Agent Can Use It

Ask the agent to build these before the next feature, so all future sessions benefit:

| Capability | Agent control |
|---|---|
| Seeded randomness | Replay the same run exactly |
| Steppable clock | Pause on any frame and advance deterministically |
| Headless autopilot | Play without rendering; place any actor in any state |
| Deep links | Reach every obscure state directly |
| Deterministic fixtures | Start from a seeded database and test user |

Shred The Halls combines seeded randomness, a steppable clock, and an autopilot copied from its rival riders. The agent can place any rider anywhere on the mountain and pause on any frame. Without rendering, 36 runs—about an hour of play—take 10 seconds; this found that two of four riders could win by holding the up arrow.

For the seeded walks, headless swarms, replay seeds, and property tests themselves, use [invariant exploration](invariant-exploration.md).

An autopilot never gets impatient: the 36 runs missed a score lost to pause + Restart during the post-finish celebration. Ordering bugs like that need a model checker ([invariant checking](../../software-architecture/references/invariant-checking.md)).

## Codify `verify`

Codify how to boot the app and reach a state in a project skill named `verify`: startup, seed or test user, and deep links to states that matter, such as picking a rider and skipping to Santa's Leap. The agent uses it before committing.

In Claude Code the skill lives in `.claude/skills/verify`, and the terminal also offers `/verify`. Tool-neutral equivalent: a repo skill or script referenced from `AGENTS.md`, required before committing.

## Write Verifiable Goals

Once the agent can measure something, give it a goal. In Claude Code, with `/goal` set, a second model checks the end of each turn and sends the agent back if the goal is not met; it sees only the conversation, so the agent must print evidence. State the observable goal, what must not change, the evidence to print, and a turn limit. The easiest loophole is a race that cannot be won, so protect normal play as well as the target behavior.

In Claude Code:

```text
/goal no rider can win the race by only holding the up arrow, and the autopilot still wins with all four. No edits to board handling or the test. Print the standings each round. Or stop after 25 turns.
```

Generic plain-prompt form:

```text
Done means <observable outcome>. Must not change <invariants and protected files>. Print <evidence> each round. Stop after <N> turns.
```

The agent must not edit the check that judges it: "If a change can modify the check that judges it, the check is broken."

## Require Before/After Evidence

Asking for a recording forces the agent to actually use the app:

> Checkout feels slow on cheap Android phones. Find out why and get it under two seconds without changing the payments API. Send me a recording of before and after.

## When You Step In

Ask, "what was the agent missing?" Add that hook, seed, deep link, or verify step so the next run does not need the same intervention.

## Stop

- The app cannot boot into a deterministic, reachable state.
- The goal lacks printed evidence, protected behavior, or a turn limit.
- The change can edit the check that judges it.

## Checklist

- [ ] Seed, clock, headless autopilot, deep links, database, and test user exist as applicable.
- [ ] The project `verify` procedure boots the app and reaches the target state before committing.
- [ ] The goal states done, must-not-change, printed evidence, and a turn limit.
- [ ] Before/after evidence comes from actually using the app.
- [ ] Every manual intervention became an agent capability or verification step.

**Sources:** [Addy Osmani on X](https://x.com/addyosmani/status/2132737146096353512).
