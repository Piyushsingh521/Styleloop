import { query } from "../db.js";
import { usage } from "../jobs.js";
import { Router } from "express";
import { randomUUID } from "node:crypto";
import { env } from "../config/env.js";
import { availableCredits } from "../services/clothsy.service.js";
const r = Router(),
  sessions = new Map();
const {
  GOOGLE_CLIENT_ID: client_id,
  GOOGLE_CLIENT_SECRET: client_secret,
  GOOGLE_REDIRECT_URI:
    redirect_uri = "http://localhost:4000/api/studio/callback",
} = process.env;
const google = !!(client_id && client_secret);
const sid = (req) =>
  req.headers.cookie?.match(/(?:^|; )sl_session=([^;]+)/)?.[1];
const session = (req) => {
  const record = sessions.get(sid(req));
  return record && (record.owner === req.owner || req.path === "/callback")
    ? record
    : null;
};
setInterval(() => {
  for (const [id, v] of sessions) if (v.until < Date.now()) sessions.delete(id);
}, 60000).unref();
r.use((req, res, next) => {
  res.set("Cache-Control", "no-store");
  next();
});
r.get("/", async (req, res) => {
  const credits = await availableCredits().catch(() => 0);
  const quota = credits
    ? await usage(req.owner).catch(() => ({ remaining: 0 }))
    : null;
  const remaining = Math.min(credits, quota?.remaining || 0);
  const [recent] =
    env.clothsyApiKey && remaining < 2
      ? await query(
          "SELECT count(*)::int AS n FROM styleloop.jobs WHERE owner=$1 AND created>now()-interval '1 hour'",
          [req.owner],
        ).catch(() => [])
      : [];
  const reusable = recent?.n || 0;
  res.json({
    resumeOnly: remaining === 0 && reusable > 0,
    google,
    quota,
    connected: !!session(req)?.token,
    ai: !!env.geminiApiKey,
    live: remaining + reusable > 0,
    compare: remaining + reusable >= 2,
  });
});
r.post("/connect", (req, res) => {
  if (!google) return res.sendStatus(503);
  const state = randomUUID(),
    id = randomUUID();
  sessions.set(id, { owner: req.owner, state, until: Date.now() + 600000 });
  res.cookie("sl_session", id, {
    httpOnly: true,
    sameSite: "lax",
    secure: redirect_uri.startsWith("https"),
    path: "/api/studio",
  });
  res.json({
    url:
      "https://accounts.google.com/o/oauth2/v2/auth?" +
      new URLSearchParams({
        client_id,
        redirect_uri,
        state,
        response_type: "code",
        scope: "https://www.googleapis.com/auth/calendar.readonly",
        access_type: "offline",
        prompt: "consent",
      }),
  });
});
async function json(url, options) {
  const response = await fetch(url, {
    ...options,
    signal: AbortSignal.timeout(20000),
  });
  if (!response.ok) throw Error("Provider unavailable");
  return response.json();
}
const token = (params) =>
  json("https://oauth2.googleapis.com/token", {
    method: "POST",
    body: new URLSearchParams({ client_id, client_secret, ...params }),
  });
r.get("/callback", async (req, res) => {
  const s = session(req);
  try {
    if (
      !s?.state ||
      req.query.state !== s.state ||
      !req.query.code ||
      s.until < Date.now()
    )
      throw Error();
    delete s.state;
    s.token = await token({
      code: req.query.code,
      redirect_uri,
      grant_type: "authorization_code",
    });
    s.until = Date.now() + 86400000;
    s.refresh = Date.now() + 3300000;
    res.redirect("/#planner");
  } catch {
    res.redirect("/?calendar=error#planner");
  }
});
r.post("/disconnect", (req, res) => {
  sessions.delete(sid(req));
  res.sendStatus(204);
});
r.get("/events", async (req, res) => {
  const s = session(req);
  try {
    if (!s?.token || s.until < Date.now()) throw Error();
    if (s.refresh < Date.now()) {
      Object.assign(
        s.token,
        await token({
          refresh_token: s.token.refresh_token,
          grant_type: "refresh_token",
        }),
      );
      s.refresh = Date.now() + 3300000;
    }
    const data = await json(
      "https://www.googleapis.com/calendar/v3/calendars/primary/events?" +
        new URLSearchParams({
          timeMin: new Date().toISOString(),
          singleEvents: true,
          orderBy: "startTime",
          maxResults: 100,
        }),
      { headers: { Authorization: "Bearer " + s.token.access_token } },
    );
    res.json(
      data.items
        .filter((x) => x.start)
        .map((x) => ({
          id: "g" + x.id,
          title: x.summary || "Event",
          at: Date.parse(x.start.dateTime || x.start.date + "T09:00"),
          location: x.location,
          source: "Google",
        })),
    );
  } catch {
    res.status(401).json({ error: "Reconnect Google Calendar." });
  }
});
r.post("/suggest", async (req, res) => {
  if (!env.geminiApiKey) return res.sendStatus(503);
  const { image, context } = req.body || {};
  if (image ? typeof image !== "string" : typeof context?.prompt !== "string")
    return res.sendStatus(400);
  const parts = [];
  if (image) {
    const m = image.match(/^data:image\/(jpeg|png);base64,([A-Za-z0-9+/=]+)$/);
    if (!m) return res.sendStatus(400);
    parts.push(
      { inline_data: { mime_type: "image/" + m[1], data: m[2] } },
      {
        text: "Describe the garment. Return only JSON strings for name, category (Tops, Outerwear, Knitwear, Bottoms, Dresses, Traditional, Footwear or Accessories), type, color, pattern, style, occasions (space-separated subset of Work Party Travel Casual Wedding).",
      },
    );
  } else
    parts.push({
      text:
        (context?.chat
          ? "You are StyleLoop’s personal stylist. Return JSON with occasion (a key from outfits), choice (zero-based index in that occasion's options), tip and reply (strings). Answer the latest question conversationally in up to three sentences, respecting previous messages and budget. Recommend only garments from the chosen option. Use their exact names. Clearly identify purchases. If no option fits, explain the gap and set choice to 0. User data: "
          : "Return JSON with occasion (Work, Party, Travel, Casual or Wedding), ids (ranked array of up to 3 matching closet item IDs), tip (one concrete sentence using their preferences). User data: ") +
        JSON.stringify(context)?.slice(0, 30000),
    });
  try {
    const data = await json(
      "https://generativelanguage.googleapis.com/v1beta/models/" +
        encodeURIComponent(env.geminiModel) +
        ":generateContent",
      {
        method: "POST",
        headers: {
          "x-goog-api-key": env.geminiApiKey,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          contents: [{ parts }],
          generationConfig: { responseMimeType: "application/json" },
        }),
      },
    );
    const response = JSON.parse(data.candidates[0].content.parts[0].text);
    if (!response || typeof response !== "object" || Array.isArray(response))
      throw Error("Invalid suggestion");
    res.json(response);
  } catch {
    res.sendStatus(502);
  }
});
export default r;
