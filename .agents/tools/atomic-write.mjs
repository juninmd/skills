// Write a config file in one rename so a crash cannot leave a truncated file.
// Losing a managed block's END marker used to be the data-loss path on rerun.
import fs from "node:fs";
import path from "node:path";

export function writeConfigAtomic(file, text) {
  let mode;
  try { mode = fs.statSync(file).mode & 0o777; } catch { /* new file */ }
  const temp = path.join(path.dirname(file), `.${path.basename(file)}.juninmd-${process.pid}-${Date.now()}.tmp`);
  try {
    fs.writeFileSync(temp, text, mode === undefined ? undefined : { mode });
    fs.renameSync(temp, file);
  } catch (error) {
    fs.rmSync(temp, { force: true });
    throw error;
  }
}
