import { api, cloud, Account } from "./account";
import { Comparison, sample } from "./commerce";
import React, { useState, useRef, useEffect } from "react";
import { X, Upload, Trash2, Sparkles, Check, Heart } from "lucide-react";
import { categories, guess, catalog, matchesGender } from "./engine";
export async function request(path, body) {
  const r = await api(
    "/api/studio" + path,
    body
      ? {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(body),
        }
      : {},
  );
  if (!r.ok) throw Error("Connection unavailable");
  return r.status === 204 ? null : r.json();
}
export function Modal({ close, children, wide }) {
  const ref = useRef();
  useEffect(() => {
    ref.current.showModal();
  }, []);
  return (
    <dialog
      className={wide ? "wide" : ""}
      ref={ref}
      onCancel={(e) => {
        e.preventDefault();
        close();
      }}
    >
      <button aria-label="Close" className="round close" onClick={close}>
        <X />
      </button>
      {children}
    </dialog>
  );
}
export function Profile({ s, commit, close }) {
  const [p, set] = useState({ For: "All", ...s.profile });
  return (
    <>
      <small>Personalize StyleLoop</small>
      <h2>Your style profile</h2>
      <Account />
      <p>
        {cloud()
          ? "Preferences sync to your account."
          : "Preferences stay on this device."}{" "}
        Your budget applies to each new piece.
      </p>
      <form
        className="fields"
        onSubmit={(e) => {
          e.preventDefault();
          if (+p.Min > +p.Max) return alert("Minimum exceeds maximum");
          commit({ ...s, profile: p });
          close();
        }}
      >
        {Object.entries(p).map(([k, v]) => (
          <label key={k}>
            {{
              For: "Gender / Department",
              Styles: "Preferred styles",
              Colors: "Favorite colors",
              Occasions: "Usual occasions",
              Sizes: "Sizes (optional)",
              Comfort: "Comfort notes",
              Min: "Minimum ($)",
              Max: "Maximum ($)",
            }[k] || k}
            {k === "For" ? (
              <select
                value={v || "All"}
                onChange={(e) => set({ ...p, For: e.target.value })}
              >
                <option value="All">All</option>
                <option value="Men's">Male (Men&apos;s)</option>
                <option value="Women's">Female (Women&apos;s)</option>
              </select>
            ) : (
              <input
                maxLength={140}
                type={["Min", "Max"].includes(k) ? "number" : "text"}
                required={["Min", "Max"].includes(k)}
                min="0"
                value={v}
                onChange={(e) => set({ ...p, [k]: e.target.value })}
              />
            )}
          </label>
        ))}
        <button className="primary col-span-full">Save profile</button>
      </form>
    </>
  );
}
const valid = (f) =>
  f && ["image/png", "image/jpeg"].includes(f.type) && f.size <= 4194304;
export function Editor({ item, s, savePiece, cfg }) {
  const [v, set] = useState(item || { ...guess(""), id: crypto.randomUUID() }),
    [msg, status] = useState(""),
    [busy, lock] = useState(false);
  const [saving, setSaving] = useState(false);
  async function save(next) {
    if (busy || saving) return;
    setSaving(true);
    try {
      await savePiece(next);
    } catch (error) {
      status(
        "Changes could not be saved. " + (error?.message || "Please try again."),
      );
      setSaving(false);
    }
  }
  async function upload(f) {
    if (!valid(f)) return status("Use a JPEG or PNG up to 4 MB.");
    lock(true);
    try {
      const src = await new Promise((yes, no) => {
        const r = new FileReader();
        r.onload = () => yes(r.result);
        r.onerror = no;
        r.readAsDataURL(f);
      });
      const img = new Image();
      img.src = src;
      await img.decode();
      const data = guess(f.name.replace(/\.[^.]+$/, "").replace(/[_-]/g, " "));
      let note = "Suggested from file name. Check each tag.";
      if (cfg.ai)
        try {
          const answer = await request("/suggest", { image: src });
          for (const k of Object.keys(data))
            if (
              typeof answer[k] === "string" &&
              answer[k] &&
              (k !== "category" || categories.includes(answer[k]))
            )
              data[k] = answer[k].slice(0, 100);
          note = "Gemini suggested these tags. Edit any field.";
        } catch {
          note = "Vision unavailable. Using file name hints.";
        }
      set({ ...v, ...data, src });
      status(note);
    } catch {
      status("Could not read the image.");
    } finally {
      lock(false);
    }
  }
  return (
    <>
      <small>Digital wardrobe</small>
      <h2>{item ? "Edit piece" : "Add a piece"}</h2>
      <form
        onSubmit={(e) => {
          e.preventDefault();
          if (!v.src || !v.name.trim())
            return status("Add a photo and a name.");
          if (s.items.some((x) => x.id !== v.id && x.src === v.src))
            return status("That photo is already in your wardrobe.");
          save({
            ...s,
            items: item
              ? s.items.map((x) => (x.id === item.id ? v : x))
              : [v, ...s.items],
          });
        }}
      >
        <label className="drop">
          {v.src ? <img src={v.src} /> : <Upload />}
          <div>
            {v.src ? "Change photo" : "Choose garment photo"}
            <p>JPEG or PNG · 4 MB max · Garments only</p>
            {cfg.ai && <p>Photos go to Gemini for tagging.</p>}
          </div>
          <input
            hidden
            type="file"
            accept="image/jpeg,image/png"
            disabled={busy || saving}
            onChange={(e) => upload(e.target.files[0])}
          />
        </label>
        <p role="status">
          {saving ? "Saving changes…" : busy ? "Reading photo…" : msg}
        </p>
        <fieldset disabled={busy || saving} className="fields">
          {[
            "name",
            "category",
            "type",
            "color",
            "pattern",
            "style",
            "occasions",
          ].map((k) => (
            <label key={k} className={k === "occasions" ? "col-span-full" : ""}>
              {k === "occasions"
                ? "Occasions (Work, Party, Travel, Casual, Wedding)"
                : k}
              {k === "category" ? (
                <select
                  value={v.category}
                  onChange={(e) => set({ ...v, category: e.target.value })}
                >
                  {categories.map((c) => (
                    <option key={c}>{c}</option>
                  ))}
                </select>
              ) : (
                <input
                  required
                  maxLength={100}
                  value={v[k]}
                  onChange={(e) => set({ ...v, [k]: e.target.value })}
                />
              )}
            </label>
          ))}
          <label>
            Cost ($)
            <input
              type="number"
              min="0"
              step="0.01"
              value={v.cost || ""}
              onChange={(e) => set({ ...v, cost: e.target.value })}
            />
          </label>
          <label>
            Season
            <select
              value={v.season || "All"}
              onChange={(e) => set({ ...v, season: e.target.value })}
            >
              {["All", "Spring", "Summer", "Fall", "Winter"].map((x) => (
                <option key={x}>{x}</option>
              ))}
            </select>
          </label>
          {item && (
            <button
              type="button"
              onClick={() => {
                if (
                  confirm(
                    "Delete this garment? Looks using it will be removed.",
                  )
                ) {
                  save({
                    ...s,
                    items: s.items.filter((x) => x.id !== v.id),
                    looks: s.looks.filter((x) => !x.ids.includes(v.id)),
                  });
                }
              }}
            >
              <Trash2 /> Delete
            </button>
          )}
          <button className={"primary " + (!item ? "col-span-full" : "")}>
            Save piece
          </button>
        </fieldset>
      </form>
    </>
  );
}
const cache = new Map();
export function Fit({
  s,
  first,
  compare = false,
  second = null,
  scope = null,
  inventory = [],
  refresh,
  cfg,
  commit,
  lock,
}) {
  const [photoUrl, setPhotoUrl] = useState("");
  useEffect(
    () => () => {
      if (photoUrl) URL.revokeObjectURL(photoUrl);
    },
    [photoUrl],
  );
  const extra = [first, second].filter(
    (x) =>
      x &&
      !s.items.some((y) => y.id === x.id) &&
      !catalog.some((y) => y.id === x.id),
  );
  const list = scope || [
    ...extra,
    ...s.items,
    ...catalog
      .map((x) => inventory.find((y) => y.id === x.id) || x)
      .filter(
        (x) =>
          x.id === first.id ||
          x.id === second?.id ||
          (x.url &&
            matchesGender(x, s.profile.For) &&
            !s.items.some((y) => y.src === x.src) &&
            x.price >= +s.profile.Min &&
            x.price <= +s.profile.Max),
      ),
  ];
  const [stage, progress] = useState(""),
    [outputs, labels] = useState([]),
    [partial, warn] = useState("");
  const [a, A] = useState(first.id),
    [b, B] = useState(
      compare && second && second.id !== first.id ? second.id : "",
    ),
    [comparing, setComparing] = useState(Boolean(compare)),
    [busy, setBusy] = useState(false),
    [error, err] = useState(""),
    [images, show] = useState([]),
    [detail, zoom] = useState(true),
    [original, portrait] = useState(null);
  const chosen = [a, comparing ? b : null]
    .filter(Boolean)
    .map((id) => list.find((x) => x.id === id));
  useEffect(() => {
    if (images.length || !detail) {
      document
        .querySelector("dialog .comparison")
        ?.scrollIntoView({ block: "nearest" });
    }
  }, [images, detail]);
  function pick(id) {
    portrait(null);
    A(id);
    if (id === b) B("");
    zoom(true);
    show([]);
  }
  function setMode(nextCompare) {
    if (nextCompare === comparing) return;
    err("");
    portrait(null);
    zoom(true);
    show([]);
    setComparing(nextCompare);
  }
  async function generate(e) {
    e.preventDefault();
    if (comparing && (!b || a === b))
      return err("Choose two different garments.");
    const form = e.currentTarget,
      file = form.photo.files[0];
    if (!valid(file)) return err("Use a JPEG or PNG up to 4 MB.");
    err("");
    progress("Preparing photos…");
    setBusy(true);
    lock(true);
    try {
      const hash = Array.from(
        new Uint8Array(
          await crypto.subtle.digest("SHA-256", await file.arrayBuffer()),
        ),
      ).join(".");
      const keys = await Promise.all(
        chosen.map(
          async (x) =>
            hash +
            ":" +
            x.id +
            ":" +
            (x.src.startsWith("data:")
              ? Array.from(
                  new Uint8Array(
                    await crypto.subtle.digest(
                      "SHA-256",
                      new TextEncoder().encode(x.src),
                    ),
                  ),
                ).join(".")
              : "seed"),
        ),
      );
      const missing = chosen.filter(
        (x, i) => !(cache.get(keys[i])?.expires > Date.now()),
      );
      if (missing.length) {
        const data = new FormData();
        data.append("personImage", file);
        data.append("consentConfirmed", "true");
        for (const [i, x] of missing.entries()) {
          data.append(
            "garmentImage",
            await (await fetch(x.src)).blob(),
            "garment",
          );
          data.append("title" + i, x.name);
        }
        progress("Sending photos and waiting for Clothsy…");
        const r = await api(
          "/api/tryon" + (missing.length === 2 ? "/compare" : ""),
          { method: "POST", body: data },
        );
        const result = await r.json();
        if (!r.ok) {
          err(result.error || "Try again later.");
          return;
        }
        (missing.length === 2 ? [result.left, result.right] : [result]).forEach(
          (v, i) =>
            !v.error &&
            cache.set(keys[chosen.indexOf(missing[i])], {
              url: v.imageData || v.resultUrl,
              expires: Date.now() + 3600000,
            }),
        );
      }
      portrait(file);
      zoom(true);
      const completed = chosen.filter(
        (x, i) => cache.get(keys[i])?.expires > Date.now(),
      );
      labels(completed);
      warn(
        completed.length !== chosen.length
          ? "One preview is ready. Save it, then retry the unavailable piece with the same photo."
          : "",
      );
      show(completed.map((x) => cache.get(keys[chosen.indexOf(x)]).url));
      form.reset();
      setPhotoUrl("");
    } catch (e) {
      err(
        "We couldn’t create this preview. Check your photos and try again later.",
      );
    } finally {
      setBusy(false);
      lock(false);
      refresh?.();
    }
  }
  return (
    <fieldset disabled={busy} className="fit">
      <section>
        <h2>{scope ? "Your selection" : "Wardrobe"}</h2>
        {!scope && !s.items.length && (
          <p>
            Your wardrobe is empty. Select a shop piece from the fitting room
            menu.
          </p>
        )}
        <div className="grid grid-cols-2 gap-3">
          {(scope || s.items).map((x) => (
            <button
              key={x.id}
              className={"pick " + (a === x.id ? "selected" : "")}
              onClick={() => pick(x.id)}
            >
              <img src={x.src} />
              {x.name}
            </button>
          ))}
        </div>
      </section>
      {images.length ? (
        <Comparison
          key={images[0].slice(-30)}
          images={images}
          chosen={outputs}
          before={original}
        />
      ) : detail ? (
        <figure>
          {chosen.map((x) => (
            <img key={x.id} src={x.src} alt={x.name} />
          ))}
          <button type="button" className="pill" onClick={() => zoom(false)}>
            Sample before &amp; after
          </button>
        </figure>
      ) : (
        <div className="fitSample">
          <Comparison images={[sample.url]} chosen={[sample]} />
          <button type="button" className="pill" onClick={() => zoom(true)}>
            View selected garments
          </button>
        </div>
      )}
      <section>
        <small>Powered by Clothsy AI</small>
        <h2>Fitting room</h2>
        <p>
          {cfg.live
            ? comparing
              ? "Choose two pieces, then add your photo to compare both looks side by side."
              : "Add your full-length photo to see how this piece looks on you."
            : "Photo try-on is currently unavailable. You can still compare two garments side by side."}{" "}
          Fit, color and drape may vary.
        </p>
        {images.length > 0 ? (
          <div>
            {partial && <p role="status">{partial}</p>}
            <button
              className="pill mt-3"
              onClick={() => {
                show([]);
                portrait(null);
              }}
            >
              Back to garments
            </button>
          </div>
        ) : (
          <>
            <div className="actions fitTabs">
              <button
                type="button"
                className={"pill " + (!comparing ? "on" : "")}
                aria-pressed={!comparing}
                onClick={() => setMode(false)}
              >
                Try on 1 piece
              </button>
              <button
                type="button"
                className={"pill " + (comparing ? "on" : "")}
                aria-pressed={comparing}
                onClick={() => setMode(true)}
              >
                Compare 2 pieces
              </button>
            </div>
            {comparing ? (
              <>
                <div className="grid grid-cols-2 gap-2">
                  {[a, b].map((id, i) => (
                    <label key={i}>
                      {i ? "Compare with" : "First piece"}
                      <select
                        value={id}
                        onChange={(e) => {
                          if (i) {
                            portrait(null);
                            B(e.target.value);
                            zoom(true);
                            show([]);
                          } else pick(e.target.value);
                        }}
                      >
                        {i === 1 && <option value="">None</option>}
                        {list
                          .filter((x) => !i || x.id !== a)
                          .map((x) => (
                            <option value={x.id} key={x.id}>
                              {x.url
                                ? x.brand + " · "
                                : x.price
                                  ? "Sample · "
                                  : ""}
                              {x.name}
                            </option>
                          ))}
                      </select>
                    </label>
                  ))}
                </div>
                {chosen.map((x) => (
                  <div className="line" key={x.id}>
                    <img src={x.src} />
                    <div className="grow">
                      {x.name}
                      <p>
                        {x.category} ·{" "}
                        {x.price ? (x.url ? "$" : "Est. $") + x.price : x.color}
                      </p>
                    </div>
                    {x.url && (
                      <a
                        className="pill"
                        target="_blank"
                        rel="noreferrer"
                        href={x.url}
                      >
                        Shop
                      </a>
                    )}
                    {!x.price && (
                      <button
                        type="button"
                        aria-label="Favorite"
                        onClick={() =>
                          commit({
                            ...s,
                            items: s.items.map((y) =>
                              y.id === x.id
                                ? { ...y, favorite: !y.favorite }
                                : y,
                            ),
                          })
                        }
                      >
                        <Heart fill={x.favorite ? "currentColor" : "none"} />
                      </button>
                    )}
                  </div>
                ))}
              </>
            ) : (
              <div className="fitPick">
                <label>
                  Selected piece
                  <div className="fitPickRow">
                    <select value={a} onChange={(e) => pick(e.target.value)}>
                      {list.map((x) => (
                        <option value={x.id} key={x.id}>
                          {x.url ? x.brand + " · " : x.price ? "Sample · " : ""}
                          {x.name}
                        </option>
                      ))}
                    </select>
                    {chosen[0]?.url && (
                      <a
                        className="pill"
                        target="_blank"
                        rel="noreferrer"
                        href={chosen[0].url}
                      >
                        Shop
                      </a>
                    )}
                    {chosen[0] && !chosen[0].price && (
                      <button
                        type="button"
                        className="round"
                        aria-label="Favorite"
                        onClick={() =>
                          commit({
                            ...s,
                            items: s.items.map((y) =>
                              y.id === chosen[0].id
                                ? { ...y, favorite: !y.favorite }
                                : y,
                            ),
                          })
                        }
                      >
                        <Heart
                          fill={chosen[0].favorite ? "currentColor" : "none"}
                        />
                      </button>
                    )}
                  </div>
                </label>
                {chosen[0] && (
                  <p>
                    {chosen[0].name} · {chosen[0].category} ·{" "}
                    {chosen[0].price
                      ? (chosen[0].url ? "$" : "Est. $") + chosen[0].price
                      : chosen[0].color}
                  </p>
                )}
              </div>
            )}
            {cfg.live && (
              <form onSubmit={generate}>
                <label>
                  Your full-length photo · JPEG or PNG up to 4 MB
                  <input
                    type="file"
                    name="photo"
                    required
                    accept="image/jpeg,image/png"
                    onChange={(e) => {
                      show([]);
                      portrait(null);
                      const selected = e.target.files[0];
                      const ok = valid(selected);
                      setPhotoUrl(ok ? URL.createObjectURL(selected) : "");
                      err(
                        selected && !ok
                          ? "Choose a JPEG or PNG up to 4 MB."
                          : "",
                      );
                      if (!ok) e.target.value = "";
                      e.target.form.querySelector(
                        "input[type=checkbox]",
                      ).checked = false;
                    }}
                  />
                </label>
                {photoUrl ? (
                  <div className="line">
                    <img
                      src={photoUrl}
                      alt="Your selected photo"
                      onError={(e) => {
                        e.currentTarget.closest("form").reset();
                        setPhotoUrl("");
                        err(
                          "We couldn’t open that image. Try another JPEG or PNG.",
                        );
                      }}
                    />
                    <button
                      type="button"
                      className="pill"
                      onClick={(e) => {
                        e.currentTarget.form.reset();
                        setPhotoUrl("");
                        err("");
                      }}
                    >
                      Remove photo
                    </button>
                  </div>
                ) : (
                  <p>
                    Full-length, well-lit solo photo. Result links stay active
                    for 24 hours.
                  </p>
                )}
                <label key={a + ":" + (comparing ? b : "")} className="consent">
                  <input type="checkbox" required />I am 18 or older, alone in
                  this photo, have rights to the images and consent to Clothsy
                  processing them.
                </label>
                {cfg.resumeOnly && (
                  <p role="status">
                    No new previews available. Use the same photo and garment to
                    recover a recent preview.
                  </p>
                )}
                {comparing && !b && (
                  <p>Select a different second piece to compare.</p>
                )}
                {comparing && cfg.compare === false && (
                  <p>
                    Two previews are unavailable right now. Choose one piece to
                    continue.
                  </p>
                )}
                <button
                  disabled={
                    comparing && (!b || a === b || cfg.compare === false)
                  }
                  className="primary w-full"
                >
                  <Sparkles />
                  {busy
                    ? stage
                    : comparing
                      ? "Try on 2 pieces"
                      : "Try on this piece"}
                </button>
                {error && <p role="alert">{error}</p>}
              </form>
            )}
          </>
        )}
      </section>
    </fieldset>
  );
}
