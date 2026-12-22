import assert from "node:assert/strict";
import { once } from "node:events";
import test from "node:test";
import { createFake } from "../skills/qa-tester/scripts/fake-service.mjs";

const ROUTES = {
  "POST /messages": { status: 201, body: { id: "msg_{n}" }, modes: { blocked: { status: 403, body: { error: "number_blocked" } } } },
  "GET /freight/*": { body: { price: 1890 } },
};

async function start(t) {
  const server = createFake(ROUTES).listen(0, "127.0.0.1");
  await once(server, "listening");
  t.after(() => { server.closeAllConnections(); server.close(); });
  const base = `http://127.0.0.1:${server.address().port}`;
  return {
    send: (key) => fetch(`${base}/messages`, { method: "POST", headers: key ? { "idempotency-key": key } : {}, body: '{"to":"ana"}', signal: AbortSignal.timeout(500) }),
    get: (path) => fetch(base + path),
    mode: (name) => fetch(`${base}/__mode/${name}`, { method: "POST" }),
    calls: async () => (await fetch(`${base}/__calls`)).json(),
  };
}

test("it answers what the contract says and keeps what the app sent", async (t) => {
  const { send, get, calls } = await start(t);
  const res = await send();
  assert.equal(res.status, 201);
  assert.deepEqual(await res.json(), { id: "msg_1" });
  assert.deepEqual(await (await get("/freight/11000")).json(), { price: 1890 });
  assert.equal((await get("/other")).status, 404);
  assert.deepEqual((await calls()).calls[0].body, { to: "ana" });
});

test("a lost answer still did the work, so a retry without the same key shows as done twice", async (t) => {
  const { send, mode, calls } = await start(t);
  await mode("lost");
  await assert.rejects(send("k1"));
  await mode("ok");
  assert.deepEqual(await (await send("k1")).json(), { id: "msg_1" });
  assert.equal((await calls()).done, 1);
  await send();
  assert.equal((await calls()).done, 2);
});

test("a dropped, silent, or failing service does no work", async (t) => {
  const { send, mode, calls } = await start(t);
  for (const name of ["reset", "hang"]) { await mode(name); await assert.rejects(send()); }
  for (const [name, status] of [["500", 500], ["429", 429], ["html", 200], ["empty", 200], ["blocked", 403]]) {
    await mode(name);
    assert.equal((await send()).status, status, name);
  }
  assert.equal((await calls()).done, 0);
});

test("one route can fail while the others work", async (t) => {
  const { send, get, mode } = await start(t);
  await mode("500?only=/messages");
  assert.equal((await send()).status, 500);
  assert.equal((await get("/freight/11000")).status, 200);
});

test("an unknown mode is refused with the list, so a typo does not read as a healthy app", async (t) => {
  const { mode } = await start(t);
  const res = await mode("hnag");
  assert.equal(res.status, 400);
  assert.ok((await res.json()).modes.includes("blocked"));
});
