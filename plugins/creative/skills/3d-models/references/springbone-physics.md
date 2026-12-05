# VRM SpringBone Asset Checks

Open when hair, accessories, or clothing spring physics stick out horizontally, stay rigid, or collapse due to exported VRM collider or bone-hierarchy defects.

**Boundary:** Browser/JS runtime fixes (`@pixiv/three-vrm` `vrm.update(delta)` clamping, dynamic scene scaling, `springBoneManager.reset()`) belong to `threejs`. Fix the exported asset here before patching around it in runtime code.

## Contents

- Asset Failure Symptoms
- Inspect SpringBone JSON in a VRM File
- Oversized Collider Radii
- Missing Terminal Bones and Gravity Direction
- Joint Parameter Ranges

## Asset Failure Symptoms

| Symptom | Asset-Side Cause | Authoring Check |
|---|---|---|
| Hair sticks out horizontally in mid-air | Spherical/capsule colliders on head/body exported larger than visual mesh due to non-uniform bone scale | Inspect collider `radius` in VRM JSON or Blender/UniVRM gizmos; apply scale before export |
| Hair stays rigid and unmoving | Missing terminal (leaf) child bone at chain tip (`length == 0`), or `stiffness` / `dragForce` pinned to `1.0` | Add a leaf bone at each chain tip; verify joint parameters |
| Hair pulls sideways or upward at rest | Wrong `gravityDir` vector or inverted VRM 0.x/1.0 axis conversion | Confirm `gravityDir` is `[0, -1, 0]` |
| Hair clips straight through head/torso | Collider group not assigned to the spring chain, or collider attached to wrong humanoid bone | Verify `colliderGroups` references on each spring chain |

## Inspect SpringBone JSON in a VRM File

Read the embedded glTF JSON chunk directly without opening Blender:

```bash
python -c "
import json, struct, sys
d = open(sys.argv[1], 'rb').read()
n = struct.unpack_from('<I', d, 12)[0]
g = json.loads(d[20:20+n])
ext = g.get('extensions', {})
if 'VRMC_springBone' in ext:
    sb = ext['VRMC_springBone']
    print('VRM 1.0 springs:', len(sb.get('springs', [])), 'colliders:', len(sb.get('colliders', [])))
    for c in sb.get('colliders', [])[:10]:
        print(' ', c.get('node'), c.get('shape'))
elif 'VRM' in ext:
    sa = ext['VRM'].get('secondaryAnimation', {})
    print('VRM 0.x boneGroups:', len(sa.get('boneGroups', [])), 'colliderGroups:', len(sa.get('colliderGroups', [])))
" model.vrm
```

## Oversized Collider Radii

VRM models embed sphere (and in VRM 1.0, capsule) colliders on the head, neck, torso, and arms. Non-uniform armature scaling during export often inflates collider radii beyond the skull or shoulder mesh, pushing hair chains outward at rest.

1. Apply armature and mesh transforms in Blender (`Object -> Apply -> Scale`) before authoring or exporting colliders.
2. Visualize collider gizmos in the VRM Add-on for Blender or UniVRM; shrink any head/face collider that protrudes past the hair root.
3. Verify the exported VRM in a reference viewer before assuming a runtime bug.

## Missing Terminal Bones and Gravity Direction

1. **Terminal leaf node:** Every SpringBone chain needs a child leaf bone at the tip so the exporter and runtime can compute segment length and direction. Without it, the tip segment has zero length and will not simulate.
2. **Gravity vector:** Confirm `gravityDir` is `[0, -1, 0]` (downward along `-Y`).
3. **Reference check:** Test the `.vrm` in an independent VRM viewer; if physics fails there too, the defect is in the exported asset, not the app's loader.

## Joint Parameter Ranges

| Property | Typical Range | Purpose |
|---|---|---|
| `stiffness` | `0.1` – `0.8` | Restoring force back toward rest pose |
| `gravityPower` | `0.0` – `1.0` | Strength of gravitational pull |
| `gravityDir` | `[0, -1, 0]` | Gravity direction vector |
| `dragForce` | `0.2` – `0.6` | Velocity damping to stop endless oscillation |
