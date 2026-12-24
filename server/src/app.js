import { billing, webhook } from "./billing.js";
import { retail } from "./catalog.js";
import express from "express";
import helmet from "helmet";
import { rateLimit } from "express-rate-limit";
import { fileURLToPath } from "node:url";
import studio from "./routes/studio.js";
import tryon from "./routes/tryon.routes.js";
import { identify, account, config } from "./account.js";
import { production, hosted, query, wrap } from "./db.js";
const app = express();
const limit = (max, byUser = false) =>
  rateLimit({
    windowMs: 60000,
    limit: max,
    standardHeaders: "draft-7",
    legacyHeaders: false,
    ...(byUser ? { keyGenerator: (req) => req.owner } : {}),
  });
if (process.env.PROXY_HOPS)
  app.set("trust proxy", Number(process.env.PROXY_HOPS));
app.use(
  helmet({
    strictTransportSecurity: production ? undefined : false,
    contentSecurityPolicy: {
      directives: {
        "connect-src": [
          "https://api.open-meteo.com",
          "'self'",
          ...(hosted ? [config.url] : []),
          "https://api.clothsyai.fabricvton.com",
          "data:",
          "blob:",
        ],
        "img-src": [
          "'self'",
          "data:",
          "blob:",
          "https://api.clothsyai.fabricvton.com",
        ],
        "upgrade-insecure-requests": production ? [] : null,
      },
    },
  }),
);
const serve = (path) =>
  express.static(fileURLToPath(new URL("../" + path, import.meta.url)));
app.post(
  "/api/billing/webhook",
  express.raw({ type: "application/json" }),
  webhook,
);
app.use(serve("../client/dist"));
app.use(serve("public"));
app.use("/fonts", serve("node_modules/@fontsource"));
app.get(
  "/api/health",
  wrap(async (req, res) => {
    if (hosted) await query("SELECT 1 FROM styleloop.closets LIMIT 1");
    res.json({ ok: true });
  }),
);
app.use(
  "/api",
  (req, res, next) => {
    res.set("Cache-Control", "no-store");
    if (req.get("sec-fetch-site") === "cross-site" && req.method !== "GET")
      return res.sendStatus(403);
    if (!hosted && !["localhost", "127.0.0.1", "[::1]"].includes(req.hostname))
      return res.sendStatus(403);
    next();
  },
  limit(180),
);
app.get("/api/config", (req, res) => res.json(config));
app.use("/api", (req, res, next) =>
  req.path === "/studio/callback" && req.method === "GET"
    ? next()
    : identify(req, res, next),
);
app.use("/api/billing", limit(8, true), billing);
app.use("/api/retail", limit(90, true), retail);
app.use("/api/tryon", limit(8, true), tryon);
app.use("/api/studio/suggest", limit(12, true));
app.use("/api/studio", express.json({ limit: "7mb" }), studio);
app.use(
  "/api/account",
  limit(90, true),
  express.json({ limit: "24mb" }),
  (req, res, next) => (hosted ? next() : res.sendStatus(404)),
  account,
);
app.use((err, req, res, next) => {
  if (res.headersSent) return next(err);
  const status = err.status >= 400 && err.status < 600 ? err.status : 500;
  console.error(JSON.stringify({ status, method: req.method, kind: err.name }));
  res.status(status).json({
    error:
      status === 413 ? "Request too large" : "Request could not be completed.",
  });
});
export default app;
