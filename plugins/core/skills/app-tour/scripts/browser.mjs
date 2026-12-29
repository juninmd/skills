// Playwright comes from the project that runs the tour, never from this folder.
import { createRequire } from "node:module";
import path from "node:path";

export function launchBrowser() {
  for (const from of [path.join(process.cwd(), "package.json"), import.meta.url]) {
    for (const name of ["playwright", "@playwright/test"]) {
      let chromium;
      try {
        ({ chromium } = createRequire(from)(name));
      } catch (error) {
        if (error.code !== "MODULE_NOT_FOUND") throw error;
        continue;
      }
      return chromium.launch();
    }
  }
  throw new Error("Playwright not found; run from a folder that has it installed");
}
