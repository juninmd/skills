# WebGPURenderer, TSL Shaders, and Color Management

Versioned API baseline for Three.js r155+ color management and `WebGPURenderer` + Three.js Shading Language (TSL).

## WebGPURenderer Initialization and Fallback

Import from `three/webgpu` and `three/tsl` (r167+). Always `await renderer.init()` before calling `renderer.render()` or `renderer.setAnimationLoop()`.

```ts
import * as THREE from "three/webgpu";
import { color, time, sin, uv } from "three/tsl";

const renderer = new THREE.WebGPURenderer({ antialias: true, forceWebGL: false });
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
renderer.setSize(container.clientWidth, container.clientHeight);
await renderer.init(); // Required before first render; falls back to WebGL 2 if WebGPU is unavailable

const material = new THREE.MeshStandardNodeMaterial();
material.colorNode = color(0x38bdf8).mul(sin(time.add(uv().x.mul(6.28))).mul(0.25).add(0.75));
```

## Hard Incompatibilities with WebGLRenderer

| Legacy WebGL API | WebGPURenderer Status | Replacement |
|---|---|---|
| `ShaderMaterial` / `RawShaderMaterial` (GLSL) | Incompatible | `NodeMaterial` + `three/tsl` (`Fn`, `uniform`, `texture`) |
| `EffectComposer` (`three/addons/postprocessing`) | Incompatible | `THREE.PostProcessing` + `pass(scene, camera)` TSL nodes |
| `onBeforeCompile` GLSL string patching | Incompatible | Custom TSL node graph on `*NodeMaterial` |
| `WebGLRenderTarget` | Use `THREE.RenderTarget` | Portable across WebGPU and WebGL 2 backend |

Always test both `forceWebGL: false` (WebGPU) and `forceWebGL: true` (WebGL 2 fallback) on target devices before committing to migration.

## Color Management (r155+)

- `THREE.ColorManagement.enabled = true` is the default since r152; do not disable it for PBR assets.
- Replace removed `renderer.outputEncoding = sRGBEncoding` with `renderer.outputColorSpace = THREE.SRGBColorSpace`.
- Set `texture.colorSpace = THREE.SRGBColorSpace` on albedo/emissive maps; leave normal, roughness, metallic, and AO maps in linear (`NoColorSpace`).
- Use `THREE.ACESFilmicToneMapping` or `THREE.AgXToneMapping` (r160+) with calibrated `toneMappingExposure` instead of cranking light intensities to fix washed-out highlights.
