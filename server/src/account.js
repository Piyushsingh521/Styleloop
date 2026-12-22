import { Router } from "express";
import { query, wrap, hosted, authUrl, publicKey } from "./db.js";
export const config = { url: authUrl, key: publicKey, hosted };
export const identify = wrap(async (req, res, next) => {
  if (!hosted) {
    req.owner = "local";
    return next();
  }
  const authorization = req.get("authorization");
  if (!authorization?.startsWith("Bearer ")) return res.sendStatus(401);
  const r = await fetch(authUrl + "/auth/v1/user", {
    headers: { apikey: publicKey, authorization },
    redirect: "error",
    signal: AbortSignal.timeout(8000),
  });
  if (!r.ok) return res.sendStatus(401);
  const user = await r.json();
  if (!user.id || !user.email_confirmed_at) return res.sendStatus(403);
  req.owner = user.id;
  next();
});
export const account = Router();
account.use((req, res, next) => (hosted ? next() : res.sendStatus(404)));
account.get(
  "/",
  wrap(async (req, res) => {
    const [row] = await query(
      "SELECT version,data FROM styleloop.closets WHERE owner=$1",
      [req.owner],
    );
    res.json(row || { version: 0, data: null });
  }),
);
account.put(
  "/",
  wrap(async (req, res) => {
    const { version, data } = req.body;
    if (
      !Number.isInteger(version) ||
      !Array.isArray(data?.items) ||
      !data.profile ||
      !Array.isArray(data.events) ||
      !Array.isArray(data.looks) ||
      !Array.isArray(data.logs)
    )
      return res.sendStatus(400);
    const [row] = await query(
      version === 0
        ? "INSERT INTO styleloop.closets(owner,data) VALUES($1,$2) ON CONFLICT DO NOTHING RETURNING version"
        : "UPDATE styleloop.closets SET data=$2,version=version+1 WHERE owner=$1 AND version=$3 RETURNING version",
      version === 0
        ? [req.owner, JSON.stringify(data)]
        : [req.owner, JSON.stringify(data), version],
    );
    if (!row) return res.sendStatus(409);
    res.json(row);
  }),
);
account.get(
  "/gallery",
  wrap(async (req, res) => {
    const rows = await query(
      "SELECT metadata FROM styleloop.gallery WHERE owner=$1",
      [req.owner],
    );
    res.json(rows.map((x) => x.metadata));
  }),
);
account.get(
  "/gallery/:id",
  wrap(async (req, res) => {
    const [row] = await query(
      "SELECT image,metadata FROM styleloop.gallery WHERE owner=$1 AND id=$2",
      [req.owner, req.params.id],
    );
    if (!row) return res.sendStatus(404);
    res.type(row.metadata.type).send(Buffer.from(row.image));
  }),
);
account.post(
  "/gallery",
  wrap(async (req, res) => {
    const { id, name, productId, sample, type, bytes } = req.body;
    if (
      !/^[a-f0-9-]{36}$/.test(id) ||
      !["image/jpeg", "image/webp", "image/png"].includes(type) ||
      typeof bytes !== "string" ||
      typeof name !== "string"
    )
      return res.sendStatus(400);
    const image = Buffer.from(bytes, "base64");
    if (!image.length || image.length > 12582912) return res.sendStatus(413);
    const rows = await query(
      "INSERT INTO styleloop.gallery(owner,id,metadata,image) SELECT $1,$2,$3,$4 WHERE (SELECT count(*) FROM styleloop.gallery WHERE owner=$1)<50 RETURNING id",
      [
        req.owner,
        id,
        JSON.stringify({
          id,
          name: name.slice(0, 140),
          productId,
          sample: !!sample,
          date: Date.now(),
          type,
        }),
        image,
      ],
    );
    res.sendStatus(rows.length ? 201 : 409);
  }),
);
account.delete(
  "/gallery/:id",
  wrap(async (req, res) => {
    await query("DELETE FROM styleloop.gallery WHERE owner=$1 AND id=$2", [
      req.owner,
      req.params.id,
    ]);
    res.sendStatus(204);
  }),
);
account.delete(
  "/",
  wrap(async (req, res) => {
    await query(
      "WITH g AS (DELETE FROM styleloop.gallery WHERE owner=$1), j AS (DELETE FROM styleloop.jobs WHERE owner=$1) DELETE FROM styleloop.closets WHERE owner=$1",
      [req.owner],
    );
    res.sendStatus(204);
  }),
);
