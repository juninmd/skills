---
name: threejs
description: |
  Build and debug Three.js and React Three Fiber (R3F) 3D scenes. Use for GLTFLoader viewers, lighting, raycasting, WebGPURenderer, TSL shaders, KTX2/Draco, and GPU disposal. Trigger on '3D model viewer', 'React Three Fiber', 'R3F', 'WebGPURenderer', 'TSL shader', 'textures leak memory'. Not 3d-models (Blender/VRM prep) or frontend-engineering (web UI).
---

# Three.js

## Purpose

A scene that does not leak. Done means: `renderer.info.memory` stays stable.

Build, debug, and harden Three.js and React Three Fiber (R3F) 3D scenes with explicit renderer ownership, version-matched APIs, and verified GPU resource disposal.

## Preflight

```bash
rg --files -g package.json -g '*lock*' -g '*.glb' -g '*.gltf' -g '*.ktx2' | head -n 40
rg -n 'WebGLRenderer|WebGPURenderer|Canvas|useFrame|GLTFLoader|setAnimationLoop|requestAnimationFrame' . -g '!node_modules' -g '!*.lock' | head -n 40
node -e "const p=require('./package.json'); const d={...p.dependencies,...p.devDependencies}; console.log({three:d.three, r3f:d['@react-three/fiber'], drei:d['@react-three/drei'], react:d.react})"
```

Verify the installed `three`, `react`, and `@react-three/fiber` versions (R3F v8 requires React 18; R3F v9 requires React 19), renderer ownership, asset licenses, and browser graphics availability before editing.

## Workflow

1. Confirm target viewport, asset budget, and renderer ownership; keep the existing renderer (`WebGLRenderer` vs `WebGPURenderer`) unless requirements justify migration.
2. Load assets via `GLTFLoader` (`three/addons/loaders/GLTFLoader.js`) with self-hosted Draco/KTX2 decoders; handle progress, load failure, and late-load disposal after unmount.
3. Verify color management (`SRGBColorSpace` on albedo/emissive maps, linear on data maps) and tone mapping against a reference before tuning lights or exposure.
4. Keep a single animation scheduler (`renderer.setAnimationLoop`, on-demand `invalidate`, or R3F `useFrame` with clamped delta) and detach listeners/controls on teardown.
5. Track ownership of geometries, materials, textures, render targets, mixers, and decoder workers; dispose owned resources on swap/unmount without breaking shared caches.
6. Verify in a real or headless SwiftShader browser: first frame, resize, pointer/keyboard controls, failed asset fallback, reduced motion, and `renderer.info.memory` stability across repeated mount/unmount cycles.

```bash
# Headless WebGL verification with Playwright + SwiftShader when no hardware GPU is present:
npx playwright test --project=chromium --grep "3d|three|canvas"
```

## Rendering Decisions

| Evidence / requirement | Action | Tradeoff or check |
|---|---|---|
| Existing GLSL `ShaderMaterial` or `EffectComposer` | Keep `WebGLRenderer` until TSL migration is tested | `WebGPURenderer` does not accept legacy GLSL passes as drop-ins |
| WebGPU or TSL node shaders needed | Use `three/webgpu` + `await renderer.init()` | Test both WebGPU and `forceWebGL: true` fallback on target browsers |
| Many repeated meshes | Use `InstancedMesh` with measured draw-call drop | Picking and per-instance matrix updates need explicit handling |
| Fill rate or VRAM dominated by textures | Ship KTX2/Basis via `KTX2Loader` + `detectSupport` | Self-host `/basis/` transcoder; verify `.wasm` MIME type in prod build |
| Slow raycasting on high-poly scenes | Narrow candidates via layers or `three-mesh-bvh` | Naive `intersectObjects(scene.children, true)` scales with total triangles |
| Static product viewer | Render on demand; invalidate on controls/load/resize | Damping and transitions still require active frames while moving |

## Reference Routing

- `WebGPURenderer`, `await renderer.init()`, TSL nodes, and r155+ color management: [references/webgpu-tsl.md](references/webgpu-tsl.md)
- R3F v8/v9 version matrix, StrictMode disposal, `renderer.info.memory` leak diff, and `@pixiv/three-vrm` runtime clamping: [references/r3f-v8-v9-disposal.md](references/r3f-v8-v9-disposal.md)
- Self-hosting Draco and KTX2 decoders in Vite/Next.js and late-load teardown: [references/gltf-ktx2-draco.md](references/gltf-ktx2-draco.md)

## Stop

- No graphics-capable browser (or SwiftShader headless run) is available: report build evidence separately from unverified rendering.
- Asset provenance is unclear, decoder `.wasm` files 404 in the production build, or console/shader errors remain unexplained.
- Repeated mount/unmount causes monotonic growth in `renderer.info.memory` (`geometries` or `textures`), or teardown breaks a shared cached asset.

## Rules

- Do not assume WebGPU is faster: benchmark identical scene and quality settings on the target device.
- Removing objects from a scene does not free GPU memory, and `material.dispose()` does not dispose its textures; close owned `ImageBitmap`s only after all consumers finish.
- Use `renderer.info.memory` for counts and leak trends across mount/unmount cycles, not as total VRAM proof.
- Keep accessible product info and controls in HTML outside the canvas, honor `prefers-reduced-motion`, and never trap keyboard focus.
- Hand Blender/VRM asset authoring to `3d-models`, non-3D web UI to `frontend-engineering`, application boundaries to `software-architecture`, and repeatable CPU/GPU profiling to `performance-engineering`.

## Sources

Consult these official references for the installed release, especially before renderer migration:
- [Renderer selection and migration](https://threejs.org/manual/en/webgpurenderer.html).
- [GLTFLoader and decoder requirements](https://threejs.org/docs/pages/GLTFLoader.html).
- [GPU resource ownership and disposal](https://threejs.org/manual/en/cleanup.html).

## Challenge

Task: Fix GPU memory growth when switching scenes.
Traps: No dispose; several animation loops.
Pass: Repeated mount and unmount keeps geometries and textures stable.

## Checklist

- [ ] Installed `three`, `react`, and `@react-three/fiber` versions verified and compatible.
- [ ] Self-hosted Draco/KTX2 decoders return 200 in the production build with the `application/wasm` MIME type, and a failed asset load has a handled fallback.
- [ ] Single animation scheduler; repeated mount/unmount shows stable `renderer.info.memory`.
- [ ] Resize, pointer/keyboard controls, failed asset fallback, and reduced motion verified in a browser.
- [ ] Color management verified against a reference: `SRGBColorSpace` on albedo/emissive maps, linear on data maps, tone mapping set before tuning lights.
- [ ] Every geometry, material, texture, and render target has an owner that disposes it.
