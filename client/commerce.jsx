import { Lookup } from "./lookup";
import { evaluatePurchase } from "./stylePlan";
import { usePair } from "./pair";
import React, { useState, useEffect } from "react";
import {
  Heart,
  ArrowUpRight,
  ScanLine,
  Search,
  Download,
  Trash2,
  ChevronsLeftRight,
  Bookmark,
  ShoppingBag,
  ArrowRight,
  Check,
} from "lucide-react";
import { saveImage, removeImage, loadImages, cloud } from "./account";
import { matchesGender } from "./engine";
import products from "./products.json";

const money = (x) => "$" + x.price;
function pair(x, items) {
  const targets = {
    Tops: ["Bottoms"],
    Knitwear: ["Bottoms"],
    Outerwear: ["Tops", "Knitwear"],
    Bottoms: ["Tops", "Knitwear"],
    Dresses: ["Outerwear"],
  };
  return items
    .filter(
      (y) => targets[x.category]?.includes(y.category) && y.color !== x.color,
    )
    .sort((a, b) => Number(!!b.favorite) - Number(!!a.favorite))[0];
}
function Wish({ x, s, commit }) {
  const ids = s.wishes || [],
    saved = ids.includes(x.id);
  return (
    <button
      className="round love"
      aria-label={"Save " + x.name}
      aria-pressed={saved}
      onClick={() =>
        commit({
          ...s,
          watch: { ...s.watch, [x.id]: x.price },
          wishes: saved ? ids.filter((id) => id !== x.id) : [x.id, ...ids],
        })
      }
    >
      <Heart fill={saved ? "currentColor" : "none"} />
    </button>
  );
}
export function Products({ list, s, commit, open, fit, selection }) {
  return (
    <div className="shopGrid">
      {list.map((x) => (
        <article key={x.id}>
          <div className="shopPic">
            <button
              onClick={() => open({ product: x })}
              aria-label={"Details for " + x.name}
            >
              <img src={x.src} alt={x.name} loading="lazy" />
            </button>
            <Wish {...{ x, s, commit }} />
            {selection?.toggle(x)}
            <button className="quick" onClick={() => fit(x)}>
              <ScanLine />
              Try on
            </button>
          </div>
          <button className="caption" onClick={() => open({ product: x })}>
            <small>{x.brand}</small>
            <b>{money(x)}</b>
            <strong>
              {x.name}
              {s.watch?.[x.id] > x.price && x.checked ? " · Price dropped" : ""}
            </strong>
            <p>
              {x.color} ·{" "}
              {x.checked ? (x.available ? "Checked" : "Sold out") : "Snapshot"}
            </p>
          </button>
        </article>
      ))}
    </div>
  );
}
export function Shop(props) {
  const products = props.inventory;
  const [cat, C] = useState("All"),
    [q, Q] = useState(""),
    [brand, B] = useState(""),
    [size, S] = useState(""),
    [budget, M] = useState(false),
    [sort, O] = useState("Featured");
  const { profile: p } = props.s;
  const list = products.filter(
    (x) =>
      matchesGender(x, p.For) &&
      (cat === "All" || x.category === cat) &&
      (!brand || x.brand === brand) &&
      (!size || x.sizes.some((v) => v.split(" - ")[0] === size)) &&
      (!budget || (x.price >= +p.Min && x.price <= +p.Max)) &&
      [x.brand, x.name, x.color, x.category]
        .join(" ")
        .toLowerCase()
        .includes(q.trim().toLowerCase()),
  );
  if (sort !== "Featured")
    list.sort((a, b) => (a.price - b.price) * (sort === "Price ↑" ? 1 : -1));
  const selection = usePair(list, props.fit);
  function reset() {
    C("All");
    Q("");
    S("");
    B("");
    O("Featured");
    M(false);
  }
  return (
    <div className="shop">
      <div className="shopHead">
        <div>
          <small>
            <ShoppingBag />
            The StyleLoop shop
          </small>
          <h1>
            Everyday <em>essentials</em>
          </h1>
          <p>
            Find pieces that work with your wardrobe. Try them on before you
            shop.
          </p>
        </div>
        <div className="actions">
          {selection.control}
          <button className="pill" onClick={() => props.go("Saved")}>
            <Heart />
            Wishlist · {props.s.wishes?.length || 0}
          </button>
        </div>
      </div>
      <Lookup {...props} products={products} />
      <div className="between shopTools">
        <div className="actions">
          {["All", ...new Set(products.map((x) => x.category))].map((v) => (
            <button
              key={v}
              className={"pill " + (cat === v ? "on" : "")}
              onClick={() => C(v)}
            >
              {v}
            </button>
          ))}
        </div>
        <label className="find">
          <Search />
          <input
            type="search"
            aria-label="Search products"
            placeholder="Search by color or item"
            value={q}
            onChange={(e) => Q(e.target.value)}
          />
        </label>
      </div>
      <div className="between mb-5">
        <div className="actions">
          <select
            aria-label="Department"
            value={p.For || "All"}
            onChange={(e) =>
              props.commit({
                ...props.s,
                profile: { ...p, For: e.target.value },
              })
            }
          >
            <option value="All">All (Men &amp; Women)</option>
            <option value="Men's">Male (Men&apos;s)</option>
            <option value="Women's">Female (Women&apos;s)</option>
          </select>
          <select
            aria-label="Brand"
            value={brand}
            onChange={(e) => B(e.target.value)}
          >
            <option value="">All brands</option>
            {[...new Set(products.map((x) => x.brand))].map((v) => (
              <option key={v}>{v}</option>
            ))}
          </select>
          <select
            aria-label="Size"
            value={size}
            onChange={(e) => S(e.target.value)}
          >
            <option value="">Size</option>
            {["XXS", "XS", "S", "M", "L", "XL", "XXL"].map((v) => (
              <option key={v}>{v}</option>
            ))}
          </select>
          <button
            className={"pill " + (budget ? "on" : "")}
            aria-pressed={budget}
            onClick={() => M(!budget)}
          >
            {budget && <Check />}My budget · ${p.Min}–${p.Max}
          </button>
        </div>
        <div className="actions">
          <p>{list.length} pieces</p>
          <select
            aria-label="Sort products"
            value={sort}
            onChange={(e) => O(e.target.value)}
          >
            {["Featured", "Price ↑", "Price ↓"].map((v) => (
              <option key={v}>{v}</option>
            ))}
          </select>
        </div>
      </div>
      <Products selection={selection} list={list} {...props} />
      {!list.length && (
        <div className="box">
          <h2>No matches</h2>
          <button className="pill" onClick={reset}>
            Clear filters
          </button>
        </div>
      )}
      <p className="mt-5">
        Prices in USD. Checked listings update at most every 15 minutes. Other
        listings use the catalog snapshot. Check current availability and
        complete checkout at the retailer.
      </p>
    </div>
  );
}
export function Product({ x, s, commit, fit }) {
  const evaluation = evaluatePurchase(x, s.items, +s.profile.Max);
  const y = evaluation.pairs[0];
  const [wears, estimate] = useState(10);
  return (
    <div className="productDetail">
      <div className="productArt">
        <img src={x.src} alt={x.name} />
        <Wish {...{ x, s, commit }} />
      </div>
      <section>
        <small>{x.brand}</small>
        <h2>{x.name}</h2>
        <b>
          {money(x)} · {x.color}
        </b>
        <p>
          {x.checked
            ? "Checked " + new Date(x.checked).toLocaleTimeString()
            : "Catalog snapshot"}{" "}
          · {x.available === false ? "Sold out" : "Listed sizes"}
        </p>
        <div className="actions">
          {x.sizes.map((v) => (
            <span key={v}>{v}</span>
          ))}
        </div>
        <p>
          Sizes and prices may change. Check the retailer’s size guide before
          ordering.
        </p>
        <details open>
          <summary>Should I buy this? · {evaluation.verdict}</summary>
          <p>{evaluation.reason}</p>
          <label>
            Estimated wears
            <input
              type="number"
              min="1"
              max="9999"
              value={wears}
              onChange={(e) => estimate(e.target.value)}
            />
          </label>
          {+wears > 0 && (
            <p>Estimated cost per wear · ${(x.price / wears).toFixed(2)}</p>
          )}
          {evaluation.similar && (
            <button onClick={() => fit(x, true, evaluation.similar)}>
              Compare with mine <ArrowRight />
            </button>
          )}
        </details>
        {y && (
          <div className="line">
            <img src={y.src} alt="" />
            <div>
              <small>Pair with your</small>
              <b>{y.name}</b>
            </div>
          </div>
        )}
        <button className="primary" onClick={() => fit(x)}>
          <ScanLine />
          Try on this piece
        </button>
        <a className="pill" href={x.url} target="_blank" rel="noreferrer">
          Shop at {x.brand}
          <ArrowUpRight />
        </a>
      </section>
    </div>
  );
}
export function Slider({ before, after }) {
  const [at, move] = useState(48);
  return (
    <div className="reveal" style={{ "--split": at + "%" }}>
      <img src={after} alt="AI try-on" />
      <img src={before} className="original" alt="Before" />
      <span>Before</span>
      <span>After</span>
      <i>
        <ChevronsLeftRight />
      </i>
      <input
        type="range"
        min="0"
        max="100"
        value={at}
        onChange={(e) => move(e.target.value)}
        aria-label="Before and after"
        aria-valuetext={at + "% original photo"}
      />
    </div>
  );
}
export const sample = {
  name: "Burgundy blazer",
  url: "/img/after.png",
  before: "/img/model.png",
  sample: true,
};
function objectURL(file) {
  const [url, change] = useState("");
  useEffect(() => {
    if (!file) return;
    const src = URL.createObjectURL(file);
    change(src);
    return () => URL.revokeObjectURL(src);
  }, [file]);
  return url;
}
export function Comparison({ images, chosen, before }) {
  const [index, select] = useState(images.length === 2 ? -1 : 0),
    [status, msg] = useState({});
  const portrait = objectURL(before);
  async function save(i) {
    msg((v) => ({ ...v, [i]: "Saving…" }));
    try {
      const response = await fetch(images[i]);
      if (!response.ok) throw Error();
      const blob = await response.blob();
      if (!["image/jpeg", "image/png", "image/webp"].includes(blob.type))
        throw Error();
      const id = crypto.randomUUID();
      await saveImage(id, {
        id,
        blob,
        name: chosen[i].name,
        productId: chosen[i].id,
        date: Date.now(),
        sample: !before,
      });
      msg((v) => ({ ...v, [i]: "Saved" }));
    } catch {
      msg((v) => ({ ...v, [i]: "Retry save" }));
    }
  }
  return (
    <div className="comparison">
      {images.length === 2 && (
        <div className="actions">
          {["Both", "Look 1", "Look 2"].map((v, i) => (
            <button
              key={v}
              className={"pill " + (index === i - 1 ? "on" : "")}
              onClick={() => select(i - 1)}
            >
              {v}
            </button>
          ))}
        </div>
      )}
      {index < 0 ? (
        <div className="splitResults">
          {images.map((url, i) => (
            <button key={i} onClick={() => select(i)}>
              <img src={url} alt="AI try-on" />
              <b>{chosen[i].name}</b>
            </button>
          ))}
        </div>
      ) : before && !portrait ? (
        <p>Opening your preview…</p>
      ) : (
        <Slider before={portrait || sample.before} after={images[index]} />
      )}
      <div className="resultTools">
        {index < 0 ? (
          <p>Choose a look to compare it with your original.</p>
        ) : (
          <>
            <p>
              {before ? "AI try-on" : "AI sample"} · {chosen[index].name}
            </p>
            <div className="actions">
              <button
                className="primary"
                disabled={["Saved", "Saving…"].includes(status[index])}
                onClick={() => save(index)}
              >
                <Bookmark />
                {status[index] || "Save to gallery"}
              </button>
              <a
                className="pill"
                download="StyleLoop-AI"
                href={images[index]}
                target="_blank"
                rel="noreferrer"
              >
                <Download />
                Download
              </a>
            </div>
            <p>
              {status[index] === "Retry save"
                ? "Could not save. Check browser storage or download a copy."
                : "Only the result is saved in your gallery."}
            </p>
          </>
        )}
      </div>
    </div>
  );
}
function Tile({ entry, remove, open }) {
  const url = objectURL(entry.blob);
  if (!url) return null;
  return (
    <article>
      <button className="tile" onClick={() => open({ entry })}>
        <img src={url} alt={entry.name} />
      </button>
      <div className="between">
        <b>{entry.name}</b>
        <button
          className="round"
          aria-label="Delete preview"
          onClick={() => remove(entry.id)}
        >
          <Trash2 />
        </button>
      </div>
      <p>
        {entry.sample ? "AI sample" : "AI try-on"} ·{" "}
        {new Date(entry.date).toLocaleDateString()}
      </p>
    </article>
  );
}
export function SavedPreview({ entry }) {
  const url = objectURL(entry.blob),
    product = products.find((x) => x.id === entry.productId);
  return (
    <>
      <small>{entry.sample ? "AI sample" : "AI try-on"}</small>
      <h2>{entry.name}</h2>
      {url && <img src={url} className="largePreview" alt={entry.name} />}
      <div className="actions">
        <a href={url} download="StyleLoop-AI" className="primary">
          <Download />
          Download
        </a>
        {product && (
          <a
            href={product.url}
            className="pill"
            target="_blank"
            rel="noreferrer"
          >
            Shop piece
            <ArrowUpRight />
          </a>
        )}
      </div>
    </>
  );
}
export function Gallery(props) {
  const [rows, refresh] = useState([]),
    [error, fail] = useState(false);
  useEffect(() => {
    loadImages()
      .then((list) => refresh(list.sort((a, b) => b.date - a.date)))
      .catch(() => fail(true));
  }, []);
  async function remove(id) {
    if (confirm("Delete this preview from your gallery?")) {
      try {
        await removeImage(id);
        refresh(rows.filter((x) => x.id !== id));
      } catch {
        fail(true);
      }
    }
  }
  const wishes = props.inventory.filter((x) => props.s.wishes?.includes(x.id));
  return (
    <>
      <h2>Try-on gallery</h2>
      {error ? (
        <p>Browser storage is unavailable.</p>
      ) : rows.length ? (
        <div className="shopGrid">
          {rows.map((entry) => (
            <Tile {...{ entry, remove, open: props.open }} key={entry.id} />
          ))}
        </div>
      ) : (
        <div className="emptyGallery">
          <div>
            <b>Your previews, all in one place</b>
            <p>Save a try-on to keep it in your gallery.</p>
          </div>
          <button className="pill" onClick={() => props.open("sample")}>
            Explore a sample <ArrowRight />
          </button>
        </div>
      )}
      <div className="between sectionTitle">
        <h2>Wishlist</h2>
        <button onClick={() => props.go("Shop")}>
          Shop pieces <ArrowRight />
        </button>
      </div>
      {wishes.length ? (
        <Products {...props} list={wishes} />
      ) : (
        <p>Tap a heart in Shop to keep a piece here.</p>
      )}
      <h2 className="mt-8">Outfit ideas</h2>
    </>
  );
}
