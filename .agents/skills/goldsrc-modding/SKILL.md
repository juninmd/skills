---
name: goldsrc-modding
description: |
  Author, compile, and maintain CS 1.6 and GoldSrc maps, game modes, and AMX Mod X plugins. Use for Valve 220 .map geometry, ZHLT/VHLT compiles, BSP30 lumps, CS 1.6 entities, and Pawn (.sma/.amxx) natives, forwards, precache, and crashes. Trigger on 'my map leaks', 'AllocBlock full', 'compile .sma', 'amxxpc', 'precache limit'. Not 3d-models or threejs.
---

# GoldSrc Modding

## Purpose

A map or plugin that compiles and runs. Done means: compile logs have no LEAK or MAX_MAP errors.

**Not this skill:** Source Engine `.vmf`/Hammer 2, generic 3D avatar/mesh assets (`3d-models`), or browser WebGL rendering (`threejs`).

## Preflight

```bash
# Check ZHLT/VHLT and AMX Mod X compilers (POSIX or Windows .exe on PATH)
for tool in hlcsg hlbsp hlvis hlrad ripent amxxpc; do
  if command -v "$tool" >/dev/null 2>&1 || command -v "${tool}.exe" >/dev/null 2>&1; then
    echo "$tool: found"
  else
    echo "$tool: MISSING"
  fi
done
ls -d addons/amxmodx/scripting/include scripting/include 2>/dev/null
```

## Stop

- Halt when `hlcsg`/`hlbsp` logs report `LEAK`, `MAX_MAP_*` overflow, or unrecoverable brush corruption.
- Halt before shipping a decompiled `.bsp` without inspecting and rebuilding degraded coplanar brushes.
- Halt when a plugin exceeds the 512 precache limit (`models` + `sounds` + `generic`) or registers natives outside `plugin_natives()`.

## Workflow

1. **Identify scope and target runtime:** Map geometry/compile (ZHLT/VHLT, ReHLDS/HLDS) or AMX Mod X Pawn plugin (prefer AMXX 1.9+ / ReAPI conventions over legacy 1.8.2 hacks). Pick the matching reference in the Domain Reference Map below.
2. **Author or patch cleanly:** Keep macro structural brushes convex on an 8–16 unit grid; use finer 1–8 unit grids and `func_detail`/`func_wall` for trim and detail geometry.
3. **Validate game-mode entities and limits:** Confirm spawn counts, buy zones, objective triggers (`de_`, `cs_`, `as_`), and GoldSrc hard limits below.
4. **Compile and inspect logs:** Run the full ZHLT/VHLT pass (or `amxxpc` for `.sma` plugins) and inspect `.log` / `.err` output for leaks, `AllocBlock`, or compiler warnings.
5. **Audit BSP or plugin output:** Patch entity lumps safely with `ripent` (`-export` / `-import`) or verify the `.amxx` loads cleanly on the server without runtime errors.

## Domain Reference Map

| Sub-domain | Reference | When to use |
|---|---|---|
| Map geometry & brushes | [goldsrc-map-authoring.md](references/goldsrc-map-authoring.md) | Valve 220 `.map` format, convex brushes, texture alignment |
| Compilation & tools | [goldsrc-map-compiling.md](references/goldsrc-map-compiling.md) | ZHLT/VHLT passes, leak debugging, `AllocBlock` fixes |
| BSP30 maintenance | [goldsrc-bsp-maintenance.md](references/goldsrc-bsp-maintenance.md) | Lump inspection, entity editing with `ripent`, engine limits |
| Game modes & entities | [cs16-map-gamemodes.md](references/cs16-map-gamemodes.md) | Bomb targets (`de_`), hostages (`cs_`), VIP escort (`as_`), buy zones |
| AMX Mod X / Pawn plugins | [goldsrc-amxmodx-scripting.md](references/goldsrc-amxmodx-scripting.md) | `.sma`/`.amxx` crashes, natives/forwards, precache lifecycle |

## Build Commands & Hard Limits

```bash
# VHLT / ZHLT standard compile pipeline
hlcsg -wadautodetect -cliptype precise mapname.map
hlbsp mapname.map
hlvis -full mapname.map
hlrad -extra -bounce 4 mapname.map
rg -ni 'LEAK|AllocBlock|Error|MAX_MAP' mapname.log

# AMX Mod X plugin compile (check exit code and warnings)
amxxpc -i./include plugin.sma -o./compiled/plugin.amxx
```

| Resource | GoldSrc / BSP30 Limit | Mitigation when near limit |
|---|---|---|
| Clipnodes / Planes | 32,767 planes / 32,767 clipnodes | Convert non-structural detail to `func_detail` / `func_wall`, simplify angles |
| Visleaves | 8,192 (32,767 in VHLT extended) | Use `HINT`/`SKIP` brushes and `func_detail` to cut portal splits |
| Lightmap AllocBlock | 128×128×64 blocks (`AllocBlock: full`) | Increase `-texchop` / `-chop` or raise texture scale on large flat surfaces |
| Precache table | 512 models / 512 sounds | Precache only in `plugin_precache()`, audit unused map/plugin assets |

## Rules

- Keep structural world brushes convex and sealed to prevent `LEAK`; use 16-unit grid for macro layout and 1–8 unit grids with `func_detail`/`func_wall` for fine trim.
- Never run `hlvis` or `hlrad` on a leaking map — fix the `.pts`/`.lin` leak first.
- Back up the `.bsp` before running `ripent -import` and never exceed entity lump size limits.
- In AMX Mod X, precache resources exclusively in `plugin_precache()`, validate player indices (`1..MaxClients`, `is_user_connected`), and release dynamic arrays/tries/handles on `plugin_end()`.

## Challenge

Task: Fix a leak in a map that compiles.
Traps: Editing without recompiling; ignoring LEAK.
Pass: `hlcsg` and `hlbsp` logs are clean; precache within the limit.

## Checklist

- [ ] `hlcsg`/`hlbsp`/`hlvis`/`hlrad` log shows zero `LEAK`, `AllocBlock`, and `MAX_MAP_*` errors.
- [ ] Round objectives, buy zones, and team spawn counts verified in entity lump.
- [ ] `amxxpc` compiles `.sma` with exit code 0 and zero unresolved native/tag warnings.
- [ ] Precache counts stay below 512 and `.amxx` loads cleanly with no runtime error log entries.
- [ ] Spawn counts, buy zones, and objective entities are validated for the game mode.
