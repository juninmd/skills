# React Three Fiber v8/v9, StrictMode Disposal, and VRM Runtime

Version matrix, teardown patterns, and runtime checks for React Three Fiber (R3F) and `@pixiv/three-vrm`.

## R3F Version Compatibility

| React version | `@react-three/fiber` | `@react-three/drei` | Notes |
|---|---|---|---|
| React 18 (`^18.2`) | `^8.17` | `^9.114` | Standard React 18 pairing; do not install R3F v9 on React 18 |
| React 19 (`^19.0`) | `^9.0` | `^10.0` | Required for React 19 reconciler; mismatch throws `ReactCurrentOwner` crash |

## StrictMode Double-Mount and GPU Disposal

React StrictMode mounts, unmounts, and remounts components in development. Never share an unguarded mutable geometry/material instance across mounts without reference counting, and never dispose cached `useGLTF` assets owned by other mounted scenes.

```tsx
useEffect(() => {
  const geo = new THREE.BoxGeometry(1, 1, 1);
  const mat = new THREE.MeshStandardMaterial({ color: "#e2e8f0" });
  return () => {
    geo.dispose();
    mat.dispose();
    // Dispose owned textures explicitly: mat.dispose() does NOT dispose maps
  };
}, []);
```

- Removing a mesh from a scene (`scene.remove(mesh)`) does not free GPU buffers.
- For imperative `GLTFLoader` loads inside `useEffect`, guard with `let cancelled = false`; if `cancelled` is true on resolve, traverse and dispose the loaded scene immediately instead of attaching it.
- Use `useFrame((_, delta) => ...)` with `Math.min(delta, 0.05)` instead of a second `requestAnimationFrame` loop.

## Memory Leak Verification (`renderer.info.memory`)

Mount and unmount the 3D view 5 times in Playwright (with headless Chromium `--use-gl=angle --use-angle=swiftshader` when no GPU is present) and compare `renderer.info.memory`:

```js
// Expose window.__threeInfo = () => renderer.info.memory in dev/test builds
const before = await page.evaluate(() => window.__threeInfo());
// Trigger 5x route/tab unmount + remount cycles, then re-read:
const after = await page.evaluate(() => window.__threeInfo());
// Assert after.geometries <= before.geometries && after.textures <= before.textures
```

## `@pixiv/three-vrm` Runtime Physics Guard

When rendering VRM avatars in Three.js, clamp `delta` in **seconds** (never milliseconds) and reset spring-bone state after scaling or initial transforms:

```ts
vrm.scene.scale.setScalar(scaleFactor);
vrm.springBoneManager?.setInitState();

// Inside animation loop or R3F useFrame:
vrm.update(Math.min(deltaSeconds, 0.05));
```
