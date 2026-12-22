// The only part of the report that runs a program: it reads the branch history.
import { execFileSync } from "node:child_process";

const COMMIT_ID = /^[0-9a-f]{7,40}$/i;

function branchHistory(repo) {
  try {
    return execFileSync("git", ["rev-list", "HEAD"], { cwd: repo, encoding: "utf8", maxBuffer: 2 ** 28, stdio: ["ignore", "pipe", "ignore"] }).split("\n");
  } catch {
    return []; // no repository or no commit yet: every id is reported as missing
  }
}

// A rewritten or invented commit would send the reviewer nowhere.
export function checkCommits(ledger, repo) {
  const fixed = (ledger.findings ?? []).filter((b) => b.status === "fixed" && b.commit);
  if (!fixed.length) return [];
  const history = branchHistory(repo);
  const known = (id) => COMMIT_ID.test(id) && history.some((full) => full.startsWith(id.toLowerCase()));
  return fixed.filter((b) => !known(b.commit)).map((b) => b.id + ": commit " + b.commit + " is not in this branch");
}
