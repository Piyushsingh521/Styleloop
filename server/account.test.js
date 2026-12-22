import "./isolated-env.js";
import test from "node:test";
import assert from "node:assert/strict";
import express from "express";
import { once } from "node:events";
import { account } from "./src/account.js";
import { entitled } from "./src/billing.js";
import { productUrl } from "./src/catalog.js";
import products from "../client/products.json" with { type: "json" };
test("private galleries, stale writes and account erasure", async (t) => {
  const app = express();
  app.use(
    express.json(),
    (req, res, next) => {
      req.owner = req.get("user");
      next();
    },
    account,
  );
  const s = app.listen(0, "127.0.0.1");
  t.after(() => s.close());
  await once(s, "listening");
  const call = (user, path = "", method = "GET", body) =>
    fetch("http://127.0.0.1:" + s.address().port + "/" + path, {
      method,
      headers: { user, "Content-Type": "application/json" },
      body: JSON.stringify(body),
    });
  const data = {
    version: 0,
    data: { items: [], events: [], logs: [], looks: [], profile: {} },
  };
  assert.equal((await call("a", "", "PUT", data)).status, 200);
  assert.equal((await call("a", "", "PUT", data)).status, 409);
  assert.equal((await (await call("b")).json()).version, 0);
  const img = {
    id: crypto.randomUUID(),
    name: "Test",
    type: "image/png",
    bytes: "YWJj",
  };
  assert.equal((await call("a", "gallery", "POST", img)).status, 201);
  const path = "gallery/" + img.id;
  assert.equal((await call("b", path)).status, 404);
  await call("b", path, "DELETE");
  assert.equal(await (await call("a", path)).text(), "abc");
  await call("a", "", "DELETE");
  assert.equal((await call("a", path)).status, 404);
});
test("plan requires matching price and status", () => {
  const sub = { status: "active", items: { data: [{ price: { id: "p" } }] } };
  assert.equal(entitled([sub], "p"), sub);
  assert.equal(entitled([sub], "other"), undefined);
  assert.equal(entitled([{ ...sub, status: "canceled" }], "p"), undefined);
});
test("retailer product links only", () => {
  for (const x of products)
    assert.equal(productUrl(x.url + "?ref=shop"), x.url);
  assert.throws(() => productUrl("https://example.org/products/item"));
  assert.throws(() => productUrl(new URL("/cart", products[0].url)));
});
