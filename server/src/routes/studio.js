import { query } from "../db.js";
import { usage } from "../jobs.js";
import { Router } from "express";
import { randomUUID } from "node:crypto";
import { env } from "../config/env.js";
import { availableCredits } from "../services/clothsy.service.js";
import { searchExternal } from "../catalog.js";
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
          ? [
              "You are StyleLoop’s personal stylist.",
              "Return JSON only with keys: needInfo (boolean), detectedGender ('men'|'women'|''), occasion (key from outfits), choice (0-based integer), tip (string), reply (string), suggestions (array of 3-4 short strings), search (object or null).",
              "Rule 1 (Gender): Check profile.For ('Men’s' or 'Women’s') and conversation history/prompt. Never recommend women's items to men or men's items to women. Set detectedGender to 'men' or 'women' if stated.",
              "Rule 2 (Ask specific follow-up questions BEFORE showing results): Check context.missing (an array of missing specifics computed from the user's messages). If context.missing is non-empty AND the user has NOT said 'show results now', you MUST set needInfo: true, search: null, tip: '', ask 1-2 short targeted questions in reply specifically for the items listed in context.missing (e.g. gender, formality/setting/weather, specific garment type & color, or budget), and return 3-4 tailored clickable suggestions for this step.",
              "Rule 3 (When specifics are ready, or user says 'show results now'): set needInfo: false. If they want to buy/browse brands, set search: { query (specific keywords combining color/style/type, e.g. 'navy linen shirt'), category ('Tops'|'Outerwear'|'Knitwear'|'Bottoms'|'Dresses'|'Footwear'|'Accessories'|''), gender ('men'|'women'|''), minPrice (number >= 0), maxPrice (number > 0), brand (optional string) } and give a tailored reply + tip matching their exact occasion, weather/setting, and budget (without inventing fake URLs or prices). If they want closet-only styling, set search: null and recommend exact garment names from outfits.",
              "User data: ",
            ].join(" ")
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
    if (
      context?.chat &&
      !response.needInfo &&
      response.search &&
      typeof response.search === "object"
    ) {
      const profileGender =
        context.profile?.For === "Men's"
          ? "men"
          : context.profile?.For === "Women's"
            ? "women"
            : "";
      const activeGender =
        response.search.gender || response.detectedGender || profileGender;
      const { items, searchLinks, maxPrice } = await searchExternal({
        query: response.search.query || context.prompt,
        category: response.search.category || "",
        gender: activeGender,
        min: response.search.minPrice ?? 0,
        max: response.search.maxPrice ?? context.profile?.Max ?? 150,
        brand: response.search.brand || "",
        limit: 4,
      });
      response.external = items;
      response.searchLinks = searchLinks;
      response.searchBudget = maxPrice;
      if (items.length) {
        const preview = items
          .slice(0, 3)
          .map((x) => `${x.brand} ${x.name} ($${x.price})`)
          .join(", ");
        response.reply =
          (response.reply ? response.reply.trim() + " " : "") +
          `Live matches within budget: ${preview}.`;
      } else {
        response.reply =
          `I couldn't find an exact match in our live Shopify stores under $${maxPrice}, so you can search H&M, Zara, or Amazon directly below.`;
      }
    }
    res.json(response);
  } catch {
    res.sendStatus(502);
  }
});
export default r;
