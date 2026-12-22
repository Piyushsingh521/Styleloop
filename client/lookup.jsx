import React, { useState } from "react";
import { api } from "./account";
import { evaluatePurchase } from "./stylePlan";
import { guess } from "./engine";
export function Lookup({ s, commit, open, products }) {
  const [found, set] = useState(null),
    [note, msg] = useState("");
  async function submit(e) {
    e.preventDefault();
    set(null);
    msg("Checking the retailer…");
    try {
      const url = e.target.link.value.trim();
      const r = await api("/api/retail/lookup?url=" + encodeURIComponent(url));
      const v = await r.json();
      if (!r.ok) throw Error(v.error);
      const known = products.find((p) => p.id === v.id);
      msg("");
      if (known) return open({ product: { ...known, ...v } });
      set({ ...guess(v.name), ...v });
    } catch {
      msg(
        "Use an HTTPS /products/ link from www.everlane.com, www.taylorstitch.com or www.american-giant.com. Some listings may be unavailable.",
      );
    }
  }
  function pin(x) {
    commit({
      ...s,
      links: [x, ...(s.links || []).filter((v) => v.url !== x.url)].slice(
        0,
        20,
      ),
    });
    set(null);
    msg("Product link saved here.");
  }
  return (
    <details className="builder">
      <summary>Should I buy this? Check a product link</summary>
      <p>
        Paste an Everlane, Taylor Stitch or American Giant product URL. External
        links can be saved for later. Try-on is available for catalog pieces
        with a verified garment photo.
      </p>
      <form className="prompt" onSubmit={submit}>
        <input
          name="link"
          type="url"
          required
          maxLength={500}
          aria-label="Product URL"
          placeholder="https://…/products/…"
        />
        <button className="primary">Check item</button>
      </form>
      <p role="status">{note}</p>
      {found && (
        <div>
          <b>
            {found.name} · ${found.price}
          </b>
          <p>
            {found.available
              ? found.sizes.join(" · ")
              : "Currently unavailable"}
          </p>
          <p>
            Suggested category · {found.category}.{" "}
            {evaluatePurchase(found, s.items, s.profile.Max).reason}
          </p>
          <button className="pill" onClick={() => pin(found)}>
            Save product link
          </button>
        </div>
      )}
      {(s.links || []).map((x) => (
        <div key={x.url} className="between">
          <a href={x.url} target="_blank" rel="noreferrer">
            {x.name} ↗
          </a>
          <button
            onClick={() =>
              commit({ ...s, links: s.links.filter((v) => v.url !== x.url) })
            }
          >
            Remove
          </button>
        </div>
      ))}
    </details>
  );
}
