// Reads one pull request through read-only "gh api" GET calls, without a shell.
import { execFileSync } from "node:child_process";

const PAGE_SIZE = 100;
const MAX_PAGES = 30; // the API lists at most 3000 files
const LIMITS = { encoding: "utf8", maxBuffer: 2 ** 28, timeout: 60_000, stdio: ["ignore", "pipe", "pipe"] };

function getJson(segments, query = {}) {
  const fields = Object.entries(query).flatMap(([key, value]) => ["-f", [key, value].join("=")]);
  return JSON.parse(execFileSync("gh", ["api", "--method", "GET", segments.join("/"), ...fields], LIMITS));
}

export function readPullRequest(repo, number, get = getJson) {
  const pullPath = ["repos", repo, "pulls", number];
  const pull = get(pullPath);
  const head = pull.head.sha;
  const base = get(["repos", repo, "compare", [pull.base.sha, head].join("...")], { per_page: 1 }).merge_base_commit.sha;
  const files = [];
  for (let page = 1; page <= MAX_PAGES && files.length < pull.changed_files; page++) {
    const batch = get([...pullPath, "files"], { per_page: PAGE_SIZE, page });
    if (!batch.length) break;
    files.push(...batch);
  }
  const tree = (sha) => get(["repos", repo, "git", "trees", sha], { recursive: 1 });
  const input = { changedFiles: pull.changed_files, files, baseTree: tree(base), headTree: tree(head) };
  if (get(pullPath).head.sha !== head) throw new Error("incomplete: head moved during the screen");
  return { base, head, input };
}
