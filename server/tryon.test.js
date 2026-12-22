import "./isolated-env.js";
import test from "node:test";
import assert from "node:assert/strict";
import app from "./src/app.js";
import { env } from "./src/config/env.js";
import { readFileSync } from "node:fs";
import express from "express";
import multer from "multer";
import { once } from "node:events";

test("consent, single and comparison with a local Clothsy stand-in", async (t) => {
  async function listen(service) {
    const server = service.listen(0, "127.0.0.1");
    t.after(() => server.close());
    await once(server, "listening");
    return "http://127.0.0.1:" + server.address().port;
  }
  const upstream = express();
  const jobs = [],
    keys = [];
  let uploads = 0;
  upstream.use(express.json());
  upstream.get("/account", (req, res) =>
    res.json({ credits: req.headers.authorization === "Bearer test" ? 10 : 0 }),
  );
  upstream.post("/images", multer().single("file"), (req, res) => {
    if (!req.file || req.headers.authorization !== "Bearer test")
      return res.sendStatus(400);
    res.json({ id: "img_" + ++uploads });
  });
  upstream.post("/tryons", (req, res) => {
    jobs.push(req.body);
    keys.push(req.headers["idempotency-key"]);
    res.status(202).json({ id: String(jobs.length), status: "pending" });
  });
  upstream.get("/tryons/:id", (req, res) =>
    res.json({
      status: req.params.id === "3" ? "failed" : "success",
      resultUrl: "https://example.org/" + req.params.id,
    }),
  );
  env.clothsyBaseUrl = await listen(upstream);
  env.clothsyApiKey = "test";
  const base = await listen(app);
  async function run(pair, consent, second = "4") {
    const body = new FormData();
    // Only garment fixtures are used, including in the mock portrait slot.
    const fixture = new Blob([readFileSync("public/img/3.png")], {
      type: "image/png",
    });
    body.append("personImage", fixture);
    body.append("garmentImage", fixture);
    if (pair)
      body.append(
        "garmentImage",
        new Blob([readFileSync("public/img/" + second + ".png")], {
          type: "image/png",
        }),
      );
    body.append("consentConfirmed", String(consent));
    return fetch(base + "/api/tryon" + (pair ? "/compare" : ""), {
      method: "POST",
      body,
    });
  }
  assert.equal((await run(true, false)).status, 400);
  assert.equal(uploads, 0);
  assert.equal((await (await fetch(base + "/api/studio")).json()).live, true);
  assert.equal(uploads, 0);
  const [single, pair] = await Promise.all([run(false, true), run(true, true)]);
  assert.ok((await single.json()).resultUrl);
  const { left, right } = await pair.json();
  assert.notEqual(left.resultUrl, right.resultUrl);
  const { query } = await import("./src/db.js");
  await query("UPDATE styleloop.usage SET units=50 WHERE owner='local'");
  const recovery = await (await fetch(base + "/api/studio")).json();
  assert.ok(recovery.resumeOnly && recovery.compare);
  await query("UPDATE styleloop.usage SET units=2 WHERE owner='local'");
  const retry = await (await run(true, true)).json();
  assert.equal(retry.left.taskId, left.taskId);
  assert.equal(uploads, 4);
  assert.equal(new Set(keys).size, 2);
  assert.ok(keys.every((k) => k.length >= 8));
  const partial = await (await run(true, true, "16")).json();
  assert.equal(partial.left.taskId, left.taskId);
  assert.ok(partial.right.error);
  const { usage, reserve } = await import("./src/jobs.js");
  assert.equal(
    (await usage("local")).remaining,
    (await usage("local")).limit - 2,
  );
  assert.equal(
    (await usage("another")).remaining,
    (await usage("another")).limit,
  );
  await assert.rejects(reserve("another", ["new"], 0));
  assert.equal(
    (await usage("another")).remaining,
    (await usage("another")).limit,
  );
  assert.equal((await run(true, true, "3")).status, 400);
  assert.equal((await fetch(base + "/api/state")).status, 404);
  assert.ok(
    jobs.every((j) => j.consent && j.personImageId && j.garmentImageId),
  );
});
