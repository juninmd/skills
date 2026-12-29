// The only process this skill starts: a read-only `gh api` GET, without a shell.
import { execFileSync } from "node:child_process";

const LIMITS = { encoding: "utf8", maxBuffer: 2 ** 28, timeout: 60_000, stdio: ["ignore", "pipe", "pipe"] };

export function getJson(path) {
  return JSON.parse(execFileSync("gh", ["api", "--method", "GET", path], LIMITS));
}
