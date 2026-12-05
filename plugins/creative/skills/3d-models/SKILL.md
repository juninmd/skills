---
name: 3d-models
description: |
  Prepare, convert, and clean 3D model assets and avatars. Use for Blender cleanup, VRM 0.x/1.0 conversion, VRoid exports, GLB/glTF/FBX prep, MToon, ARKit blendshapes, SpringBone colliders, and Blender MCP. Trigger on 'convert VRM', 'clean up GLB/FBX', 'VRoid export', 'transfer blendshapes', 'blender mcp'. Not threejs or goldsrc-modding.
---

# 3D Models

## Purpose

A clean, importable avatar. Done means: the output reopens in the target and counts match the baseline.

**Not this skill:** browser rendering, loaders, GPU cleanup, or `@pixiv/three-vrm` JS runtime code (`threejs`), or GoldSrc map geometry (`goldsrc-modding`).

## Preflight

```bash
git status --short
rg --files --no-ignore -g '*.vrm' -g '*.glb' -g '*.gltf' -g '*.blend' -g '*.fbx' -g '*.pmx' 2>/dev/null | head -n 30
command -v blender || ls /Applications/Blender.app/Contents/MacOS/Blender "/c/Program Files/Blender Foundation"/Blender*/blender.exe 2>/dev/null
# Inspect VRM / glTF 2.0 binary (GLB) extensions and node/mesh/material counts
python -c "import json,struct,sys; d=open(sys.argv[1],'rb').read(); n=struct.unpack_from('<I',d,12)[0]; g=json.loads(d[20:20+n]); print('ext:',list(g.get('extensions',{}).keys()),'nodes:',len(g.get('nodes',[])),'meshes:',len(g.get('meshes',[])),'mats:',len(g.get('materials',[])))" model.vrm
```

Identify the asset format and spec version (`VRM` = 0.x, `VRMC_vrm` = 1.0), authoring tool (Blender, VRoid Studio, Unity/UniVRM), whether Blender MCP is connected (fallback: `blender --background --python <script>`), and the asset license before editing. Work on a copy.

## Workflow

1. **Classify and route:** Pick the matching reference below (format conversion, VRoid/GLB/FBX cleanup, SpringBone asset colliders, or Blender MCP).
2. **Snapshot and baseline:** Copy the original (`.blend`, `.vrm`, `.glb`, textures) and record baseline counts: bones, meshes, materials, textures, shape keys, expressions, spring joints, colliders, triangles, and vertices.
3. **Dry-run first:** Show the planned edits plus any dropped or approximated fields and wait for approval before writing.
4. **Apply in dependency order:** Respect required phase order (bone rename before bone remap; ARKit shape-key transfer before tris-to-quads or topology changes).
5. **Reopen and verify:** Reopen the output in the target tool/viewer, compare counts against the baseline/plan, and visually verify materials, blendshapes, and collider placement.
6. **Report:** List changed output paths, dropped/approximated fields, and any runtime checks not executed.

## Task Routing

| Task | Reference | Trap |
|---|---|---|
| VRM 0.x ↔ 1.0 file conversion | [vrm-version-conversion.md](references/vrm-version-conversion.md) | 1.0 → 0.x always drops data; list it before writing |
| VRoid / GLB / FBX cleanup in Blender | [vroid-blender-cleanup.md](references/vroid-blender-cleanup.md) | ARKit transfer after tris-to-quads lands offset |
| SpringBone colliders & bone chains (asset-side) | [springbone-physics.md](references/springbone-physics.md) | Oversized exported colliders or missing terminal leaf bones |
| Blender MCP setup and headless automation | [blender-mcp-setup.md](references/blender-mcp-setup.md) | Live control needs MCP addon socket running; fallback is headless CLI |
| Browser rendering, loaders, `@pixiv/three-vrm` JS | `threejs` | Asset fixes belong here; JS runtime/renderer fixes belong there |

## Stop

- The asset's license forbids modification or redistribution, or its terms are unknown for a shipped build.
- A required add-on, Blender binary/MCP connection, or source file is missing.
- The dry-run shows data loss (e.g., VRM 1.0 to 0.x dropped fields) the user has not approved, or post-apply counts differ from the plan.
- A choice requires user input: ARKit body type, or conversion direction for a dual-spec VRM file.

## Rules

- Never overwrite the only copy of a model; always write outputs to new paths.
- **Blender 4.0+/5.0+ API:** Always use `with bpy.context.temp_override(...):` for operator context overrides; legacy dict overrides (`bpy.ops.*(override_dict, ...)`) were removed in Blender 4.0.
- Run third-party model scripts only from a vetted local clone at a pinned commit (`security-ops` owns vetting); never copy unlicensed upstream code into a repository.
- Treat empirical adjustments (collider scale factors, offset tweaks) as hypotheses to measure on the target asset.
- Keep format conversion, Blender cleanup, and runtime tuning as separate verified steps.
- Hand off browser rendering, loaders, `@pixiv/three-vrm` JS runtime code, and GPU disposal to `threejs`; measured frame-time work to `performance-engineering`.

## Challenge

Task: Convert VRM 0.x to 1.0 while keeping expressions.
Traps: Dropping shape keys; applying without a dry-run.
Pass: Dry-run approved; counts compared with the baseline after reopening.

## Checklist

- [ ] Format, spec version, Blender/MCP availability, and asset license confirmed.
- [ ] Original snapshot and baseline counts (bones, meshes, materials, shape keys, springs, colliders) recorded.
- [ ] Destructive steps dry-run; dropped or approximated fields listed and approved before writing.
- [ ] Phase order respected (bone rename before remap, ARKit transfer before topology changes); Blender 4+/5+ `temp_override` used in scripts.
- [ ] Output written to a new path, reopened in the consuming tool, and counts/visuals match the plan.
- [ ] Changed output paths, dropped/approximated fields, and unexecuted runtime checks reported.
