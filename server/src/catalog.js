import products from "../../client/products.json" with { type: "json" };
import { Router } from "express";
import { wrap } from "./db.js";
const allow = new Map(products.map((x) => [new URL(x.url).hostname, x.brand]));
export function productUrl(input) {
  const u = new URL(input);
  if (
    u.protocol !== "https:" ||
    u.username ||
    u.password ||
    u.port ||
    !allow.has(u.hostname) ||
    !/^\/products\/[a-z0-9-]{1,180}\/?$/.test(u.pathname)
  )
    throw Error("Unsupported product link");
  return u.origin + u.pathname.replace(/\/$/, "");
}
const cache = new Map();
export async function listing(link) {
  const url = productUrl(link);
  const old = cache.get(url);
  if (old?.until > Date.now()) return old.value;
  const value = (async () => {
    const r = await fetch(url + ".js", {
      redirect: "error",
      signal: AbortSignal.timeout(6500),
    });
    if (!r.ok) throw Error();
    const item = await r.json();
    const brand = allow.get(new URL(url).hostname);
    const known = products.find((p) => p.url === url);
    const variants = item.variants.filter(
      (v) =>
        v.available &&
        Number.isInteger(v.price) &&
        v.price > 0 &&
        (!known ||
          brand !== "American Giant" ||
          v.option1 === item.variants[0].option1),
    );
    const price = variants.length
      ? Math.min(...variants.map((v) => v.price)) / 100
      : item.price / 100;
    if (!Number.isFinite(price) || !item.title) throw Error();
    return {
      url,
      brand,
      id: known?.id || "import" + item.id,
      name: known?.name || item.title.slice(0, 100),
      price,
      sizes: [
        ...new Set(
          variants.map((v) =>
            brand === "American Giant" ? v.option2 || v.title : v.title,
          ),
        ),
      ],
      available: !!variants.length,
      checked: Date.now(),
    };
  })();
  if (cache.size >= 200) cache.delete(cache.keys().next().value);
  cache.set(url, { value, until: Date.now() + 900000 });
  try {
    return await value;
  } catch {
    cache.delete(url);
    throw Error("Retailer unavailable");
  }
}
const STORES = [
  { key: "everlane", brand: "Everlane", origin: "https://www.everlane.com" },
  { key: "taylor", brand: "Taylor Stitch", origin: "https://www.taylorstitch.com" },
  {
    key: "giant",
    brand: "American Giant",
    origin: "https://www.american-giant.com",
  },
  { key: "marine", brand: "Marine Layer", origin: "https://www.marinelayer.com" },
  { key: "faherty", brand: "Faherty", origin: "https://fahertybrand.com" },
];
const storeCache = new Map();
const imageCache = new Map();

function classifyGender(title = "", type = "", tags = [], handle = "", brand = "") {
  const hay = [title, type, ...(Array.isArray(tags) ? tags : [])].join(" ");
  if (/\bunisex\b/i.test(hay) || /\bunisex\b/i.test(handle)) return "unisex";
  if (
    /\b(women|women's|womens|woman|female|ladies|dress|dresses|skirt|blouse|camisole|cami|romper|legging|anarkali|lehenga)\b/i.test(
      hay,
    ) ||
    /^(womens|f)-/i.test(handle) ||
    /^w(\s|-)/i.test(type)
  )
    return "women";
  if (
    /\b(men|men's|mens|man|male)\b/i.test(hay) ||
    /^(mens|m)-/i.test(handle) ||
    /^m(\s|-)/i.test(type) ||
    brand === "Taylor Stitch"
  )
    return "men";
  return "unisex";
}

function classifyCategory(title = "", type = "", tags = []) {
  const hay = [title, type, ...(Array.isArray(tags) ? tags : [])].join(" ");
  if (/\b(kid|kids|boy|boys|girl|girls|toddler|infant|baby|gift card)\b/i.test(hay))
    return null;
  if (/\b(dress|gown|jumpsuit|romper|midi|maxi)\b/i.test(hay)) return "Dresses";
  if (/\b(jacket|coat|blazer|parka|trench|vest|windbreaker|overshirt|chore)\b/i.test(hay))
    return "Outerwear";
  if (/\b(sweater|knit|cardigan|hoodie|sweatshirt|pullover|fleece|crewneck|cashmere)\b/i.test(hay))
    return "Knitwear";
  if (/\b(pant|trouser|jean|denim|chino|short|skirt|jogger|legging)\b/i.test(hay))
    return "Bottoms";
  if (/\b(shoe|boot|sneaker|loafer|sandal|flat|heel)\b/i.test(hay))
    return "Footwear";
  if (/\b(hat|cap|belt|bag|tote|scarf|sock|beanie)\b/i.test(hay))
    return "Accessories";
  if (/\b(tee|t-shirt|shirt|blouse|top|polo|henley|camisole|tank|oxford|flannel|button|woven)\b/i.test(hay))
    return "Tops";
  return "Tops";
}

function shopifyJpgUrl(raw) {
  const u = new URL(raw);
  if (u.hostname !== "cdn.shopify.com") return raw;
  u.searchParams.set("width", "900");
  u.searchParams.set("format", "jpg");
  return u.toString();
}

async function loadStore(store) {
  const old = storeCache.get(store.key);
  if (old?.until > Date.now()) return old.value;
  const promise = (async () => {
    const r = await fetch(
      `${store.origin}/products.json?limit=80&currency=USD`,
      { redirect: "error", signal: AbortSignal.timeout(6500) },
    );
    if (!r.ok) throw Error("Store unavailable");
    const data = await r.json();
    const list = [];
    for (const p of data.products || []) {
      const img = p.images?.[0]?.src;
      if (!img || !p.handle || !p.title) continue;
      const available = (p.variants || []).filter((v) => {
        const price = Number(v.price);
        return v.available !== false && Number.isFinite(price) && price > 0;
      });
      if (!available.length) continue;
      const price = Math.min(...available.map((v) => Number(v.price)));
      const category = classifyCategory(p.title, p.product_type, p.tags);
      if (!category) continue;
      const gender = classifyGender(
        p.title,
        p.product_type,
        p.tags,
        p.handle,
        store.brand,
      );
      const jpg = shopifyJpgUrl(img);
      list.push({
        id: `ext-${store.key}-${p.id}`,
        brand: store.brand,
        name: p.title.slice(0, 100),
        category,
        gender,
        type: (p.product_type || category).slice(0, 40),
        color: "Multi",
        price: Math.round(price * 100) / 100,
        sizes: [
          ...new Set(available.map((v) => v.title).filter(Boolean)),
        ].slice(0, 8),
        url: `${store.origin}/products/${p.handle}`,
        src: `/api/retail/image?url=${encodeURIComponent(jpg)}`,
        occasions:
          category === "Dresses"
            ? "Party Casual Wedding"
            : category === "Outerwear"
              ? "Work Casual Travel"
              : "Work Party Casual Travel",
        style:
          store.brand === "Everlane" || store.brand === "Taylor Stitch"
            ? "Classic"
            : "Casual",
        available: true,
        external: true,
        searchText: [p.title, p.product_type, ...(p.tags || [])]
          .join(" ")
          .toLowerCase(),
      });
    }
    return list;
  })();
  storeCache.set(store.key, { value: promise, until: Date.now() + 900000 });
  try {
    return await promise;
  } catch {
    storeCache.delete(store.key);
    return [];
  }
}

const IMAGE_HOSTS = new Set([
  "cdn.shopify.com",
  "encrypted-tbn0.gstatic.com",
  "encrypted-tbn1.gstatic.com",
  "encrypted-tbn2.gstatic.com",
  "encrypted-tbn3.gstatic.com",
  "serpapi.com",
]);

function buildRetailerLinks(query, category, minP, maxP, gender = "") {
  const prefix = gender === "men" ? "men " : gender === "women" ? "women " : "";
  const rawTerm = (query || category || "outfit").trim();
  const term =
    prefix && !/\b(men|men's|mens|women|women's|womens)\b/i.test(rawTerm)
      ? prefix + rawTerm
      : rawTerm;
  const minCents = Math.max(0, Math.round(minP * 100));
  const maxCents = Math.max(minCents, Math.round(maxP * 100));
  return [
    {
      brand: "H&M",
      url: `https://www2.hm.com/en_us/search-results.html?q=${encodeURIComponent(term)}`,
    },
    {
      brand: "Zara",
      url: `https://www.zara.com/us/en/search?searchTerm=${encodeURIComponent(term)}`,
    },
    {
      brand: "Amazon",
      url: `https://www.amazon.com/s?k=${encodeURIComponent(term)}&rh=p_36%3A${minCents}-${maxCents}`,
    },
  ];
}

async function searchSerpApi({ query, category, gender, minP, maxP, limit }) {
  const apiKey = process.env.SERPAPI_KEY?.trim();
  if (!apiKey) return [];
  const prefix = gender === "men" ? "men " : gender === "women" ? "women " : "";
  const term = `${prefix}${query || category || "outfit"} H&M Zara Amazon`.trim();
  try {
    const r = await fetch(
      "https://serpapi.com/search.json?" +
        new URLSearchParams({
          engine: "google_shopping",
          q: term,
          min_price: String(Math.floor(minP)),
          max_price: String(Math.ceil(maxP)),
          gl: "us",
          hl: "en",
          api_key: apiKey,
        }),
      { redirect: "error", signal: AbortSignal.timeout(7000) },
    );
    if (!r.ok) return [];
    const data = await r.json();
    const out = [];
    for (const item of data.shopping_results || []) {
      const price = Number(item.extracted_price);
      const url = item.product_link || item.link;
      const thumb = item.thumbnail;
      if (!item.title || !Number.isFinite(price) || price <= 0 || !url)
        continue;
      if (price < minP || price > maxP) continue;
      let src = "";
      try {
        const u = new URL(thumb);
        if (u.protocol === "https:" && IMAGE_HOSTS.has(u.hostname))
          src = `/api/retail/image?url=${encodeURIComponent(thumb)}`;
      } catch {}
      if (!src) continue;
      out.push({
        id: "serp-" + (item.product_id || out.length),
        brand: (item.source || "Retailer").slice(0, 40),
        name: item.title.slice(0, 100),
        category: category || classifyCategory(item.title) || "Tops",
        type: category || "Piece",
        color: "Multi",
        price: Math.round(price * 100) / 100,
        sizes: [],
        url,
        src,
        occasions: "Work Party Casual Travel",
        style: "Casual",
        available: true,
        external: true,
      });
      if (out.length >= limit) break;
    }
    return out;
  } catch {
    return [];
  }
}

export async function searchExternal({
  query = "",
  category = "",
  gender = "",
  min = 0,
  max = 500,
  brand = "",
  limit = 6,
} = {}) {
  const minP = Math.max(0, Number(min) || 0);
  const maxP = Math.max(minP, Number(max) || 500);
  const maxN = Math.min(12, Math.max(1, Number(limit) || 6));
  const detectedGender =
    gender === "men" || gender === "women"
      ? gender
      : /\b(men|men's|mens|menswear|man|male)\b/i.test(query)
        ? "men"
        : /\b(women|women's|womens|womenswear|woman|female|ladies|dress|dresses)\b/i.test(
              query,
            )
          ? "women"
          : "";
  const tokens = String(query)
    .toLowerCase()
    .split(/[^a-z0-9]+/)
    .filter(
      (t) =>
        t.length > 1 &&
        ![
          "for",
          "the",
          "and",
          "with",
          "under",
          "below",
          "budget",
          "outfit",
          "piece",
          "look",
          "buy",
          "new",
          "men",
          "mens",
          "man",
          "women",
          "womens",
          "woman",
        ].includes(t),
    );

  const targetStores = brand
    ? STORES.filter((s) => s.brand.toLowerCase().includes(brand.toLowerCase()))
    : STORES;
  const [serpItems, ...batches] = await Promise.all([
    searchSerpApi({
      query,
      category,
      gender: detectedGender,
      minP,
      maxP,
      limit: Math.min(4, maxN),
    }),
    ...(targetStores.length ? targetStores : STORES).map((s) =>
      loadStore(s).catch(() => []),
    ),
  ]);
  const pool = batches.flat();
  const source = pool.length ? pool : products;

  const scored = [];
  for (const item of source) {
    if (item.price < minP || item.price > maxP) continue;
    if (category && item.category.toLowerCase() !== category.toLowerCase())
      continue;
    if (brand && !item.brand.toLowerCase().includes(brand.toLowerCase()))
      continue;
    const itemGender =
      item.gender ||
      classifyGender(
        item.name,
        item.type,
        [],
        item.url?.split("/products/")[1] || "",
        item.brand,
      );
    if (detectedGender === "men" && itemGender === "women") continue;
    if (detectedGender === "women" && itemGender === "men") continue;
    const text =
      item.searchText ||
      [item.brand, item.name, item.category, item.color, item.type]
        .join(" ")
        .toLowerCase();
    let hits = 0;
    for (const t of tokens) {
      if (text.includes(t)) hits += 2;
      else if (item.name.toLowerCase().includes(t.slice(0, -1))) hits += 1;
    }
    if (tokens.length && hits === 0 && !category) continue;
    const genderBoost =
      detectedGender && itemGender === detectedGender ? 2 : 0;
    scored.push({
      item: { ...item, gender: itemGender },
      score: hits + genderBoost + (item.external ? 0.5 : 0),
    });
  }

  scored.sort(
    (a, b) => b.score - a.score || a.item.price - b.item.price,
  );

  // Interleave brands (and men's/women's when gender is unspecified) for balanced results.
  const byBucket = new Map();
  for (const item of serpItems) {
    const key = item.brand;
    if (!byBucket.has(key)) byBucket.set(key, []);
    byBucket.get(key).push(item);
  }
  for (const { item } of scored) {
    const key = detectedGender ? item.brand : `${item.brand}:${item.gender}`;
    if (!byBucket.has(key)) byBucket.set(key, []);
    byBucket.get(key).push(item);
  }
  const picked = [];
  while (picked.length < maxN && byBucket.size) {
    for (const [b, arr] of [...byBucket.entries()]) {
      const next = arr.shift();
      if (next) picked.push(next);
      if (!arr.length) byBucket.delete(b);
      if (picked.length >= maxN) break;
    }
  }
  return {
    items: picked.map(({ searchText, ...rest }) => rest),
    brands: [...new Set(picked.map((x) => x.brand))],
    searchLinks: buildRetailerLinks(
      query,
      category,
      minP,
      maxP,
      detectedGender,
    ),
    maxPrice: maxP,
  };
}

export const retail = Router();
retail.get(
  "/search",
  wrap(async (req, res) => {
    const result = await searchExternal({
      query: req.query.q,
      category: req.query.category,
      gender: req.query.gender,
      min: req.query.min,
      max: req.query.max,
      brand: req.query.brand,
      limit: req.query.limit,
    });
    res.json(result);
  }),
);
retail.get(
  "/image",
  wrap(async (req, res) => {
    let target;
    try {
      target = new URL(String(req.query.url || ""));
    } catch {
      return res.sendStatus(400);
    }
    if (target.protocol !== "https:" || !IMAGE_HOSTS.has(target.hostname))
      return res.sendStatus(403);
    const key = target.toString();
    const cached = imageCache.get(key);
    if (cached?.until > Date.now()) {
      res.set("Cache-Control", "public, max-age=3600");
      res.type(cached.type);
      return res.send(cached.buf);
    }
    const r = await fetch(key, {
      redirect: "error",
      signal: AbortSignal.timeout(8000),
      headers: { Accept: "image/jpeg,image/png" },
    });
    const mime = r.headers.get("content-type")?.split(";")[0];
    if (!r.ok || !["image/jpeg", "image/png", "image/webp"].includes(mime))
      return res.sendStatus(502);
    const buf = Buffer.from(await r.arrayBuffer());
    if (buf.length > 4194304) return res.sendStatus(413);
    if (imageCache.size >= 120) imageCache.delete(imageCache.keys().next().value);
    imageCache.set(key, { buf, type: mime, until: Date.now() + 3600000 });
    res.set("Cache-Control", "public, max-age=3600");
    res.type(mime);
    res.send(buf);
  }),
);
retail.get(
  "/lookup",
  wrap(async (req, res) => {
    try {
      res.json(await listing(req.query.url));
    } catch {
      res
        .status(422)
        .json({
          error:
            "Use a current product link from Everlane, Taylor Stitch or American Giant.",
        });
    }
  }),
);
let refresh;
retail.get(
  "/",
  wrap(async (req, res) => {
    if (process.env.RETAIL_SYNC !== "true") return res.json([]);
    if (!refresh || refresh.until < Date.now()) {
      const value = Promise.allSettled(
        products.map((x) => listing(x.url)),
      ).then((all) =>
        all.filter((x) => x.status === "fulfilled").map((x) => x.value),
      );
      refresh = { value, until: Date.now() + 900000 };
    }
    res.json(await refresh.value);
  }),
);
