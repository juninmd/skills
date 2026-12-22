#!/usr/bin/env node
// Stand in for an outside service (payment, messages, freight) on this machine only, and fail on demand.
// Usage: node fake-service.mjs routes.json [port]
// routes.json: { "POST /messages": { "status": 201, "body": { "id": "msg_{n}" }, "modes": { "blocked": { "status": 403, "body": { "error": "number_blocked" } } } } }
// Switch: POST /__mode/hang, or /__mode/hang?only=/messages for one route       Look: GET /__calls
import fs from "node:fs";
import http from "node:http";
import { pathToFileURL } from "node:url";

const SLOW_MS = 3000;
const MAX_BODY = 1_000_000;
// "lost": the service did the work and the answer never arrived. The caller cannot tell it from "reset".
export const FAILURES = {
  slow: { delay: SLOW_MS },
  hang: { silent: true },
  reset: { drop: true },
  lost: { drop: true, done: true },
  500: { status: 500, body: { error: "db_timeout on orders-primary" } },
  429: { status: 429, headers: { "retry-after": "2" }, body: { error: "rate_limited" } },
  html: { status: 200, headers: { "content-type": "text/html" }, body: "<html><h1>Maintenance</h1></html>" },
  empty: { status: 200, body: "" },
};
const CONTROL = "/__";

async function readBody(req) {
  let raw = "";
  for await (const chunk of req) {
    raw += chunk;
    if (raw.length > MAX_BODY) throw new Error("body too large");
  }
  try { return JSON.parse(raw); } catch { return raw; }
}

function findRoute(routes, method, path) {
  const matches = (key) => {
    const [verb, pattern] = key.split(" ");
    return verb === method && (pattern.endsWith("*") ? path.startsWith(pattern.slice(0, -1)) : path === pattern);
  };
  return routes[Object.keys(routes).find(matches)];
}

export function createFake(routes) {
  const known = new Set(["ok", ...Object.keys(FAILURES), ...Object.values(routes).flatMap((r) => Object.keys(r.modes ?? {}))]);
  const calls = [];
  const byKey = new Map();
  let mode = "ok";
  let only = "";
  let made = 0;

  const send = (res, { status = 200, headers = {}, body = {} }) => {
    res.writeHead(status, { "content-type": "application/json", ...headers });
    res.end(typeof body === "string" ? body : JSON.stringify(body));
  };
  // The same Idempotency-Key gets the first answer back, as payment services do.
  const work = (route, key) => {
    if (key && byKey.has(key)) return byKey.get(key);
    made += 1;
    const answer = { status: route.status, headers: route.headers, body: JSON.parse(JSON.stringify(route.body ?? {}).replaceAll("{n}", String(made))) };
    if (key) byKey.set(key, answer);
    return answer;
  };
  const control = (req, res, { pathname: path, searchParams }) => {
    if (path === "/__calls") return send(res, { body: { mode, only, done: made, calls } });
    const wanted = path.replace("/__mode/", "");
    if (req.method !== "POST" || !known.has(wanted)) return send(res, { status: 400, body: { error: "POST /__mode/NAME", modes: [...known] } });
    mode = wanted;
    only = searchParams.get("only") ?? "";
    return send(res, { body: { mode, only } });
  };

  return http.createServer(async (req, res) => {
    const url = new URL(req.url, "http://localhost");
    const path = url.pathname;
    if (path.startsWith(CONTROL)) return control(req, res, url);
    let body;
    try { body = await readBody(req); } catch { return send(res, { status: 413 }); }
    const route = findRoute(routes, req.method, path);
    const key = req.headers["idempotency-key"];
    const now = path.startsWith(only) ? mode : "ok";
    calls.push({ mode: now, method: req.method, path, key, body });
    if (!route) return send(res, { status: 404, body: { error: "not in routes.json" } });
    const special = route.modes?.[now];
    const failure = special ? undefined : FAILURES[now];
    if (special) return send(res, special);
    if (failure?.silent) return undefined;
    if (failure?.done) work(route, key);
    if (failure?.drop) return req.socket.destroy();
    if (failure?.status) return send(res, failure);
    if (failure?.delay) await new Promise((resolve) => { setTimeout(resolve, failure.delay); });
    return send(res, work(route, key));
  });
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const [file, port = "4190"] = process.argv.slice(2);
  if (!file) {
    console.error("usage: fake-service.mjs routes.json [port]");
    process.exitCode = 2;
  } else {
    // 127.0.0.1 only: nobody else on the network can reach it.
    createFake(JSON.parse(fs.readFileSync(file, "utf8"))).listen(Number(port), "127.0.0.1", () => console.log("fake service on 127.0.0.1 port", port));
  }
}
