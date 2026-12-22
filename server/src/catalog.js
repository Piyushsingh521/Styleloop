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
export const retail = Router();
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
