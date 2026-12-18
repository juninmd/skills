// SessionStart hook: emits the plugin's synchronized AGENTS.md as additionalContext.
// The plugin root is the parent of this hooks/ directory, so the same script works
// for the global .agents plugin and every generated context plugin.
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const scriptDir = path.dirname(fileURLToPath(import.meta.url));
const pluginRoot = path.resolve(scriptDir, "..");
const instructions = path.join(pluginRoot, "AGENTS.md");

let content;
try {
  content = fs.readFileSync(instructions, "utf8");
} catch (error) {
  process.stderr.write(`session-start hook: cannot read ${instructions}: ${error.message}\n`);
  process.exit(1);
}

process.stdout.write(
  `${JSON.stringify({
    hookSpecificOutput: {
      hookEventName: "SessionStart",
      additionalContext: content,
    },
  })}\n`,
);
