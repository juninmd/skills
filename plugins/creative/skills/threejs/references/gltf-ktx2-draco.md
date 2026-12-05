# GLTF, Draco, and KTX2 Self-Hosted Decoders

Self-host WASM/JS decoders so production Vite and Next.js builds never break on offline networks, CSP policies, or CDN drift.

## Self-Hosting Decoder Assets

Copy decoders from `node_modules/three/examples/jsm/libs/` into your static `public/` directory during setup or build:

```bash
# Copy Draco and Basis (KTX2) decoders into public/
mkdir -p public/draco public/basis
cp node_modules/three/examples/jsm/libs/draco/gltf/* public/draco/
cp node_modules/three/examples/jsm/libs/basis/* public/basis/
```

- **Vite**: Prefix decoder paths with `import.meta.env.BASE_URL` (`${import.meta.env.BASE_URL}draco/`) when deploying under a subpath.
- **Next.js**: Serve from `public/draco/` and `public/basis/`; if `basePath` is configured, prepend it and ensure CSP allows `'wasm-unsafe-eval'` if strict `script-src` is enabled.

## Configuring GLTFLoader with Draco and KTX2

```ts
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import { DRACOLoader } from "three/addons/loaders/DRACOLoader.js";
import { KTX2Loader } from "three/addons/loaders/KTX2Loader.js";

const dracoLoader = new DRACOLoader();
dracoLoader.setDecoderPath("/draco/");

const ktx2Loader = new KTX2Loader();
ktx2Loader.setTranscoderPath("/basis/");
ktx2Loader.detectSupport(renderer); // Required: probes compressed texture formats on active renderer

const gltfLoader = new GLTFLoader();
gltfLoader.setDRACOLoader(dracoLoader);
gltfLoader.setKTX2Loader(ktx2Loader);
```

## Teardown and Late-Load Cancellation

- Call `dracoLoader.dispose()` and `ktx2Loader.dispose()` when the owning viewer unmounts to terminate Web Worker pools.
- Guard async `gltfLoader.loadAsync(url)` with an `AbortController` or `disposed` flag: if the component unmounted while downloading, traverse `gltf.scene` and dispose all geometries, materials, and textures instead of dropping them on the floor.
- Verify in the production build (`vite preview` or `next start`) that `.wasm` files return `200` with `application/wasm` MIME type and zero `404` requests.
