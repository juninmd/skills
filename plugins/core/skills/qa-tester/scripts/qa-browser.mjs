import { createRequire } from "node:module";

// ESM import ignores NODE_PATH, where global Playwright installs usually live.
export function openBrowser() {
  const { chromium } = createRequire(import.meta.url)("playwright");
  return chromium.launch();
}
