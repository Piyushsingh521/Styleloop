import { Assistant } from "./assistant";
import { VoiceButton } from "./voice";
import snapshot from "./products.json";
import { api } from "./account";
import { Follow, Week, Batch, ClosetTools } from "./extras";
import { followUp } from "./stylePlan";
import { usePair } from "./pair";
import React, { useState, useEffect, useRef } from "react";
import { createRoot } from "react-dom/client";
import { Gate, cloud, readState, persist } from "./account";
import {
  ShoppingBag,
  Sparkles,
  CalendarDays,
  Heart,
  Shirt,
  ChartNoAxesCombined,
  ArrowRight,
  ArrowUpRight,
  Plus,
  UserRound,
  Bell,
  Pencil,
  ThumbsUp,
  ThumbsDown,
  Check,
  Bookmark,
  Leaf,
  History,
  ScanLine,
  ChevronRight,
  BriefcaseBusiness,
  Plane,
  Wine,
  Flower2,
  Infinity as Loop,
} from "lucide-react";
import {
  seed,
  example,
  events,
  catalog,
  key,
  guess,
  decide,
  dress,
  eventText,
} from "./engine";
import { Modal, Editor, Fit, Profile, request } from "./forms";
import { Agenda, Planner, upcoming } from "./calendar";
import {
  Shop,
  Product,
  Gallery,
  SavedPreview,
  Comparison,
  sample,
} from "./commerce";
import "./style.css";
import "./commerce.css";

const nav = ["Studio", "Shop", "Wardrobe", "Planner", "Saved", "Impact"];
const icons = [
  Sparkles,
  ShoppingBag,
  Shirt,
  CalendarDays,
  Heart,
  ChartNoAxesCombined,
];
const read = (k) =>
  cloud() ? [] : JSON.parse(localStorage.getItem(k) || "[]");
async function initial() {
  const data = await readState();
  if (data) return data;
  const items = [
    ...read("pieces").map((x) => ({ ...guess(x.name), ...x })),
    ...seed.filter((x) => !x.price),
  ].map((x) => ({ ...x, favorite: read("likes").includes(x.id) }));
  return { items, events: events(), looks: [], profile: example, logs: [] };
}
function advice(arr, p, i, profile) {
  if (!i && p.tip) return p.tip;
  const layer = arr.find((x) => x.category === "Outerwear");
  if (layer && i)
    return (
      "Wear the " +
      layer.name +
      " open to show the neckline of the " +
      arr[1].name +
      "."
    );
  if (i && profile.Comfort)
    return "Keep your comfort preference in mind — " + profile.Comfort + ".";
  if (i && arr.some((x) => x.category === "Bottoms"))
    return (
      "Tuck in the front of the " +
      arr[0].name +
      " to frame the waistband and keep the silhouette relaxed."
    );
  return tips[p.kind];
}
const page = () =>
  nav.find((n) => n.toLowerCase() === location.hash.slice(1)) || "Studio";
const tips = {
  Work: "Keep the neckline simple and finish with polished flats.",
  Party:
    "Add one metallic accent and roll the sleeves for a softer silhouette.",
  Casual: "Try a loose front tuck to define the waist.",
  Travel: "Choose easy layers and slip-on shoes for the journey.",
  Wedding: "Let the embroidery stand out with understated earrings.",
};
function App({ data }) {
  const [s, update] = useState(data),
    [tab, change] = useState(page),
    [modal, open] = useState(null),
    [cfg, config] = useState({}),
    [locked, lock] = useState(false),
    [toast, tell] = useState(""),
    [text, type] = useState(""),
    [answer, result] = useState(null),
    [thinking, wait] = useState(false),
    [category, filter] = useState("All"),
    [query, search] = useState(""),
    [now, tick] = useState(Date.now()),
    [starred, stars] = useState(false),
    [sort, order] = useState("Newest");
  const latest = useRef(s),
    timer = useRef(),
    analysis = useRef(0);
  const rows = upcoming(s, now),
    due = rows.filter((e) => e.due);
  const { items, profile, logs, looks } = s;
  const sampleIds = seed.map((x) => x.id);
  const hasSamples = items.some((x) => sampleIds.includes(x.id));
  function switchSamples() {
    if (hasSamples) {
      if (
        !confirm(
          "Remove sample garments and looks containing them? Personal uploads and impact history stay.",
        )
      )
        return;
      commit({
        ...s,
        items: items.filter((x) => !sampleIds.includes(x.id)),
        looks: looks.filter((l) => !l.ids.some((id) => sampleIds.includes(id))),
      });
    } else commit({ ...s, items: [...items, ...seed.filter((x) => !x.price)] });
  }
  const [inventory, prices] = useState(snapshot);
  useEffect(() => {
    const load = () =>
      api("/api/retail")
        .then(async (r) => {
          if (r.ok) {
            const fresh = await r.json();
            prices(
              snapshot.map((x) => ({
                ...x,
                ...fresh.find((y) => y.id === x.id),
              })),
            );
          }
        })
        .catch(() => {});
    load();
    const refresh = setInterval(load, 900000);
    return () => clearInterval(refresh);
  }, []);
  const all = [...items, ...inventory, ...catalog];
  function notify(t) {
    tell(t);
    clearTimeout(timer.current);
    timer.current = setTimeout(() => tell(""), 4000);
  }
  function write(next) {
    latest.current = next;
    update(next);
    return persist(next);
  }
  function commit(next) {
    write(next).catch((e) =>
      notify(e.message || "Storage full. Changes could not be saved."),
    );
  }
  async function savePiece(next) {
    const previous = latest.current;
    const warn = (event) => {
      event.preventDefault();
      event.returnValue = true;
    };
    lock(true);
    window.addEventListener("beforeunload", warn);
    try {
      await write(next);
      open(null);
    } catch (error) {
      if (latest.current === next) {
        latest.current = previous;
        update(previous);
      }
      throw error;
    } finally {
      window.removeEventListener("beforeunload", warn);
      lock(false);
    }
  }
  function close() {
    if (!locked) open(null);
  }
  function go(t) {
    location.hash = t.toLowerCase();
    change(t);
    open(null);
    window.scrollTo(0, 0);
    search("");
    filter("All");
    stars(false);
  }
  function refresh() {
    request("")
      .then(config)
      .catch(() => {});
  }
  function fit(x, compare = false, second = null, scope = null) {
    refresh();
    if (x) open({ first: x, compare, second, scope });
    else notify("Add a piece to your wardrobe first.");
  }
  async function sync() {
    try {
      const list = await request("/events"),
        cur = latest.current;
      commit({
        ...cur,
        events: [...cur.events.filter((e) => e.source !== "Google"), ...list],
      });
    } catch {
      config((v) => ({ ...v, connected: false }));
      notify("Reconnect Google in Planner.");
    }
  }
  useEffect(() => {
    const onHash = () => {
      change(page());
      window.scrollTo(0, 0);
    };
    window.addEventListener("hashchange", onHash);
    request("")
      .then((v) => {
        config(v);
        if (v.connected) sync();
      })
      .catch(() => notify("You can still explore your wardrobe offline."));
    if (location.search.includes("calendar=error"))
      notify("Calendar connection failed. Try reconnecting.");
    const t = setInterval(() => tick(Date.now()), 30000);
    return () => {
      clearInterval(t);
      window.removeEventListener("hashchange", onHash);
    };
  }, []);
  useEffect(() => {
    if (cfg.connected) {
      const t = setInterval(sync, 900000);
      return () => clearInterval(t);
    }
  }, [cfg.connected]);
  useEffect(() => {
    if (!s.alerts || window.Notification?.permission !== "granted") return;
    for (const e of due) {
      const k = "notice" + e.id + e.at;
      if (localStorage.getItem(k)) continue;
      try {
        const n = new Notification(
          e.title + " · " + new Date(e.at).toLocaleString(),
          {
            body:
              e.plan.action +
              " · " +
              (e.plan.options[0]?.map((x) => x.name).join(" + ") ||
                dress[e.plan.kind]),
          },
        );
        n.onclick = () => {
          window.focus();
          go("Planner");
        };
        localStorage.setItem(k, "sent");
      } catch {}
    }
  }, [s, now]);
  async function run(prompt, follow = false, chat = false) {
    const history = follow ? answer?.history || [] : [];
    const message = prompt.trim();
    if (!message) return;
    prompt = followUp([...history, { prompt: message }]);
    if (!prompt.trim())
      return notify("Describe an occasion or choose a suggestion.");
    const seq = ++analysis.current;
    const explicitFor = chat
      ? /\b(i am male|i'm male|male|for men|men's|mens|menswear|for a guy)\b/i.test(
          message,
        )
        ? "Men's"
        : /\b(i am female|i'm female|female|for women|women's|womens|womenswear|ladies)\b/i.test(
              message,
            )
          ? "Women's"
          : ""
      : "";
    const activeProfile = explicitFor
      ? { ...profile, For: explicitFor }
      : profile;
    if (explicitFor && explicitFor !== profile.For) {
      commit({ ...latest.current, profile: activeProfile });
    }
    type(prompt);
    if (!chat) go("Studio");
    wait(true);
    if (!chat) result(null);
    const combined = chat
      ? [...history.map((h) => h.prompt), message].join(" ")
      : message;
    const forceNow = chat && /show results now/i.test(message);
    const wantsCloset = /\b(closet|wardrobe|owned|rewear)\b/i.test(combined);
    const detectedGender =
      activeProfile.For === "Men's"
        ? "men"
        : activeProfile.For === "Women's"
          ? "women"
          : /\b(men|men's|mens|man|male|guys|boys)\b/i.test(combined)
            ? "men"
            : /\b(women|women's|womens|woman|female|ladies|girls|dress|dresses)\b/i.test(
                  combined,
                )
              ? "women"
              : "";
    const hasVibe =
      /\b(casual|smart-casual|smart casual|formal|dressy|relaxed|club|lounge|indoor|outdoor|warm|cool|cold|rain|evening|day)\b/i.test(
        combined,
      );
    const hasBudget = /(\$\s*\d+|under\s+\d+|below\s+\d+|budget)/i.test(
      combined,
    );
    const colorMatch = combined.match(
      /\b(black|white|navy|blue|red|green|olive|grey|gray|brown|tan|beige|cream|pink|rust|indigo|burgundy)\b/i,
    );
    const typeMatch = combined.match(
      /\b(dress|dresses|shirt|shirts|tee|tees|top|tops|jacket|jackets|blazer|coat|sweater|hoodie|knit|pant|pants|trouser|trousers|jean|jeans|skirt|short|shorts|button-down|oxford)\b/i,
    );
    const missing = chat
      ? [
          !detectedGender && "gender (men's or women's)",
          !hasVibe && "formality & setting/weather (casual, smart-casual, dressed up, indoor/outdoor)",
          !typeMatch && "specific garment type & color",
          !hasBudget && "budget (e.g. under $100) or closet-only",
        ].filter(Boolean)
      : [];
    let ai = {};
    if (cfg.ai)
      try {
        ai = await request("/suggest", {
          context: {
            chat,
            prompt,
            history,
            missing,
            profile: activeProfile,
            ...(chat
              ? {
                  outfits: Object.fromEntries(
                    Object.keys(dress).map((occasion) => {
                      const { action, options } = decide(
                        prompt,
                        { ...s, profile: activeProfile, inventory },
                        { occasion },
                      );
                      return [
                        occasion,
                        {
                          action,
                          options: options.map((group) =>
                            group.map(({ name, color, price }) => ({
                              name,
                              color,
                              price,
                            })),
                          ),
                        },
                      ];
                    }),
                  ),
                }
              : {
                  items: items
                    .filter((x) => !x.laundry)
                    .map(({ src, ...x }) => x),
                }),
          },
        });
        if (chat) ai = { ...ai, ids: [], choice: ai.choice ?? 0 };
      } catch {
        notify("Here are ideas based on your wardrobe.");
      }
    if (seq !== analysis.current) return;
    if (
      chat &&
      !explicitFor &&
      (ai.detectedGender === "men" || ai.detectedGender === "women")
    ) {
      const nextFor = ai.detectedGender === "men" ? "Men's" : "Women's";
      if (activeProfile.For !== nextFor) {
        commit({
          ...latest.current,
          profile: { ...latest.current.profile, For: nextFor },
        });
      }
    }
    let external = Array.isArray(ai.external) ? ai.external : [];
    let searchLinks = Array.isArray(ai.searchLinks) ? ai.searchLinks : [];
    let searchBudget = ai.searchBudget ?? null;
    let needInfo = Boolean(ai.needInfo);
    let suggestions = Array.isArray(ai.suggestions) ? ai.suggestions : [];
    if (chat && !wantsCloset && !forceNow && missing.length > 0) {
      needInfo = true;
      external = [];
      searchLinks = [];
      if (!ai.needInfo || !ai.reply) {
        if (!detectedGender) {
          suggestions = [
            "Men's smart-casual",
            "Men's casual",
            "Women's smart-casual",
            "Women's dressy",
          ];
          ai = {
            ...ai,
            reply:
              "First, is this for men's or women's, and what's the vibe—casual, smart-casual, or dressed up?",
          };
        } else if (!hasVibe) {
          suggestions = [
            "Smart-casual indoor",
            "Relaxed casual",
            "Warm / outdoor",
            "Dressed up evening",
          ];
          ai = {
            ...ai,
            reply:
              "Got it. What setting or weather should I plan for (indoor vs. outdoor, warm vs. cool) and how dressed up do you want to be?",
          };
        } else {
          suggestions =
            detectedGender === "men"
              ? [
                  "Navy shirt under $120",
                  "Casual jacket under $150",
                  "Sweater under $100",
                  "Use my closet",
                ]
              : [
                  "Dress under $100",
                  "Sweater under $110",
                  "Jacket under $150",
                  "Use my closet",
                ];
          ai = {
            ...ai,
            reply:
              "What specific clothing piece and color are you looking for (e.g. navy shirt, black jacket), and what's your max budget?",
          };
        }
      }
    } else if (
      chat &&
      !wantsCloset &&
      !external.length &&
      (typeMatch || forceNow)
    ) {
      const max = Number(
        combined.match(/(?:under|below|\$)\s*(\d+)/i)?.[1] ||
          activeProfile.Max ||
          150,
      );
      const q = [colorMatch?.[1], typeMatch?.[1] || "shirt"]
        .filter(Boolean)
        .join(" ");
      searchBudget = max;
      try {
        const r = await api(
          "/api/retail/search?" +
            new URLSearchParams({
              q,
              gender: detectedGender,
              max: String(max),
              limit: "4",
            }),
        );
        if (r.ok) {
          const data = await r.json();
          external = data.items || [];
          searchLinks = data.searchLinks || [];
          searchBudget = data.maxPrice ?? max;
          if (!ai.reply) {
            if (external.length) {
              ai = {
                ...ai,
                reply:
                  "Here are tailored " +
                  (detectedGender ? detectedGender + "'s " : "") +
                  "matches under $" +
                  max +
                  ": " +
                  external
                    .slice(0, 3)
                    .map((x) => `${x.brand} ${x.name} ($${x.price})`)
                    .join(", ") +
                  ".",
              };
            } else if (searchLinks.length) {
              ai = {
                ...ai,
                reply:
                  "No exact Shopify match under $" +
                  max +
                  ", so you can search H&M, Zara, or Amazon directly below.",
              };
            }
          }
        }
      } catch {}
    }
    const suggestion = decide(
      prompt,
      { ...s, profile: activeProfile, inventory },
      ai,
    );
    const generated = typeof ai.reply === "string" && ai.reply.trim();
    const outfit = suggestion.options[0]?.map((x) => x.name).join(" + ");
    const fallback = [
      suggestion.reason,
      outfit &&
        (suggestion.action === "Purchase" ? "Consider " : "Try ") +
          outfit +
          ".",
      suggestion.tip,
    ]
      .filter(Boolean)
      .join(" ");
    result({
      chat: Boolean(chat),
      prompt,
      ai,
      needInfo,
      suggestions,
      external,
      searchLinks,
      searchBudget,
      history: [
        ...history,
        {
          prompt: message,
          reply: generated || fallback,
          source:
            external.length > 0 && !ai.tip
              ? "Live brands"
              : generated || suggestion.tip
                ? "Gemini"
                : "Local wardrobe suggestions",
        },
      ].slice(-6),
    });
    wait(false);
    if (chat) return;
    setTimeout(
      () =>
        document
          .getElementById("verdict")
          ?.scrollIntoView({ behavior: "smooth", block: "start" }),
      100,
    );
  }
  const plan = answer && decide(answer.prompt, { ...s, inventory }, answer.ai);
  function favorite(x) {
    commit({
      ...s,
      items: items.map((y) =>
        y.id === x.id ? { ...y, favorite: !y.favorite } : y,
      ),
    });
  }
  function record(arr, p, mode) {
    const id = key(arr),
      old = looks.find((l) => l.id === id);
    const saved = old || {
      id,
      ids: arr.map((x) => x.id),
      kind: p.kind,
      action: p.action,
      text: p.text,
    };
    if (mode === "save") {
      commit({
        ...s,
        looks: old ? looks.filter((l) => l !== old) : [saved, ...looks],
      });
      return notify(old ? "Removed from saved" : "Look saved");
    }
    if (mode === "wear") {
      const now = new Date().toDateString();
      if (logs.some((l) => l.id === id && l.date === now && l.type === "wear"))
        return notify("Already logged for today.");
      commit({
        ...s,
        items: items.map((x) =>
          saved.ids.includes(x.id) ? { ...x, wears: (x.wears || 0) + 1 } : x,
        ),
        looks: old ? looks : [saved, ...looks],
        logs: [
          {
            id,
            type: "wear",
            date: now,
            action: p.action,
            names: arr.map((x) => x.name).join(" + "),
          },
          ...logs,
        ],
      });
      notify("Worn today · Impact updated");
    } else
      commit({
        ...s,
        looks: looks.map((l) =>
          l.id === id ? { ...l, vote: l.vote === mode ? 0 : mode } : l,
        ),
      });
  }
  function outfit(arr, p, i) {
    const id = key(arr),
      old = looks.find((l) => l.id === id),
      shop = arr.find((x) => x.price);
    return (
      <article className="look box" key={id}>
        <div className="between">
          <small>
            {p.kind} · Look {i + 1}
          </small>
          <button aria-label="Save look" onClick={() => record(arr, p, "save")}>
            <Bookmark fill={old ? "currentColor" : "none"} />
          </button>
        </div>
        <div className="combo">
          {arr.map((x) => (
            <button key={x.id} onClick={() => fit(x)}>
              <img src={x.src} alt={x.name} />
            </button>
          ))}
        </div>
        <b>{arr.map((x) => x.name).join(" + ")}</b>
        <p>
          {shop
            ? (shop.url ? "$" : "Estimated $") +
              shop.price +
              " · " +
              (arr.length > 1
                ? "Pairs with your " + arr[1].name
                : "Standalone look")
            : advice(arr, p, i, profile)}
        </p>
        <div className="actions">
          <button className="primary" onClick={() => fit(arr[0])}>
            <ScanLine />
            Try on
          </button>
          {shop ? (
            <a
              className="pill"
              target="_blank"
              rel="noreferrer"
              href={
                shop.url ||
                "https://www.amazon.com/s?k=" +
                  encodeURIComponent(shop.name) +
                  "&rh=p_36%3A" +
                  profile.Min * 100 +
                  "-" +
                  profile.Max * 100
              }
            >
              {shop.url ? "Shop piece" : "Shop similar"} <ArrowUpRight />
            </a>
          ) : (
            <button className="pill" onClick={() => record(arr, p, "wear")}>
              <Check />
              Wear today
            </button>
          )}
        </div>
        {old && (
          <div className="actions mt-4">
            <p>More like this?</p>
            {[1, -1].map((n, j) => {
              const I = j ? ThumbsDown : ThumbsUp;
              return (
                <button
                  key={n}
                  className={"round " + (old.vote === n ? "on" : "")}
                  aria-label={j ? "Dislike" : "Like"}
                  onClick={() => record(arr, p, n)}
                >
                  <I />
                </button>
              );
            })}
          </div>
        )}
      </article>
    );
  }
  const shown = items.filter(
    (x) =>
      ((tab !== "Saved" && !starred) || x.favorite) &&
      (category === "All" || x.category === category) &&
      [x.name, x.color, x.occasions, x.type, x.category, x.pattern, x.style]
        .join(" ")
        .toLowerCase()
        .includes(query.toLowerCase()),
  );
  if (sort === "Least worn")
    shown.sort((a, b) => (a.wears || 0) - (b.wears || 0));
  if (sort === "Name") shown.sort((a, b) => a.name.localeCompare(b.name));
  const selection = usePair(tab === "Wardrobe" ? shown : [], fit);
  function grid(list) {
    return (
      <div className="products">
        {list.map((x) => (
          <article key={x.id}>
            <div className="photo">
              {tab === "Wardrobe" && selection.toggle(x)}
              <button aria-label={"Try " + x.name} onClick={() => fit(x)}>
                <img src={x.src} alt={x.name} />
              </button>
              <button
                className="round love"
                aria-label="Favorite piece"
                onClick={() => favorite(x)}
              >
                <Heart fill={x.favorite ? "currentColor" : "none"} />
              </button>
              <button
                className="round edit"
                aria-label="Edit piece"
                onClick={() => open({ item: x })}
              >
                <Pencil />
              </button>
            </div>
            <b>{x.name}</b>
            {tab === "Wardrobe" && (
              <button
                className="laundry"
                aria-pressed={!!x.laundry}
                onClick={() =>
                  commit({
                    ...s,
                    items: items.map((y) =>
                      y.id === x.id ? { ...y, laundry: !y.laundry } : y,
                    ),
                  })
                }
              >
                {x.laundry ? "In laundry · Mark ready" : "Send to laundry"}
              </button>
            )}
            <p>
              {x.category} · {x.wears || 0} wears{" "}
              {x.cost > 0 &&
                x.wears > 0 &&
                " · $" + (x.cost / x.wears).toFixed(2) + "/wear"}
            </p>
          </article>
        ))}
        {!list.length && <p>No matching pieces.</p>}
      </div>
    );
  }
  const profileBtn = (
    <button className="pill" onClick={() => open("profile")}>
      <UserRound />
      Style profile
    </button>
  );
  const add = (
    <button className="primary" onClick={() => open({ item: null })}>
      <Plus />
      Add piece
    </button>
  );
  const room = (
    <button
      className="pill"
      aria-label="Fitting room"
      onClick={() => fit(items[0] || catalog[0])}
    >
      <ScanLine />
      Fitting room
    </button>
  );
  return (
    <>
      <header>
        <div className="wrap between">
          <button className="logo" onClick={() => go("Studio")}>
            <Loop />
            StyleLoop
          </button>
          <nav>
            {nav.map((t, i) => {
              const Icon = icons[i];
              return (
                <button
                  key={t}
                  className={t === tab ? "active" : ""}
                  onClick={() => go(t)}
                >
                  <Icon />
                  {t}
                </button>
              );
            })}
          </nav>
          <div className="actions">
            {room}
            <button
              className="bell round"
              aria-label="Reminders"
              onClick={() => open("alerts")}
            >
              <Bell />
              {due.length > 0 && <i />}
            </button>
            <button
              className="avatar round"
              aria-label="Style profile"
              onClick={() => open("profile")}
            >
              {profile.Name?.[0]?.toUpperCase() || <UserRound />}
            </button>
          </div>
        </div>
      </header>
      <main className="wrap" key={tab}>
        {tab === "Studio" && (
          <>
            <section className="hero">
              <div className="copy">
                <small>
                  <ScanLine />
                  Virtual fitting room · Powered by Clothsy AI
                </small>
                <h1>
                  See it <em>on you.</em>
                </h1>
                <p>
                  {cfg.live
                    ? "Choose a piece, try it on your photo, and compare two looks before you buy."
                    : "Compare two pieces side by side and see what works with your wardrobe before you buy."}
                </p>
                <div className="actions heroActions">
                  <button
                    className="primary"
                    onClick={() =>
                      fit(
                        items.find((x) => x.id === "18") ||
                          items[0] ||
                          catalog[0],
                      )
                    }
                  >
                    <ScanLine />
                    {cfg.live ? "Try on now" : "Open fitting room"}
                    <ArrowRight />
                  </button>
                  <button className="pill" onClick={() => go("Shop")}>
                    <ShoppingBag />
                    Shop pieces
                  </button>
                </div>
              </div>
              <button
                className="modelLink"
                onClick={() =>
                  fit(
                    items.find((x) => x.id === "18") ||
                      catalog.find((x) => x.id === "buy18"),
                  )
                }
              >
                <span>
                  <ScanLine />
                  View the tee
                  <ArrowUpRight />
                </span>
              </button>
            </section>

            <section className="stylist">
              <div>
                <h2>What should I wear?</h2>
                <p>Find an outfit in your wardrobe.</p>
              </div>
              <div className="ask">
                {" "}
                <form
                  className="prompt"
                  onSubmit={(e) => {
                    e.preventDefault();
                    if (!text.trim())
                      return notify("Describe an occasion or choose a suggestion.");
                    open("assistant");
                    run(text, false, true);
                  }}
                >
                  <input
                    aria-label="Styling request"
                    value={text}
                    maxLength={400}
                    onChange={(e) => type(e.target.value)}
                    placeholder="I have a client meeting tomorrow…"
                  />
                  <VoiceButton
                    disabled={thinking}
                    onText={type}
                    onFinal={(spoken) => {
                      open("assistant");
                      run(spoken, false, true);
                    }}
                    onError={(msg) => msg && notify(msg)}
                  />
                  <button className="primary" disabled={thinking}>
                    {thinking ? "Styling…" : "Style me"}
                    <ArrowRight />
                  </button>
                </form>
                <div className="actions prompts">
                  {[
                    ["Interview", BriefcaseBusiness],
                    ["Dinner party", Wine],
                    ["Wedding", Flower2],
                    ["Travel", Plane],
                  ].map(([t, I]) => (
                    <button key={t} onClick={() => run(t)}>
                      <I />
                      {t}
                    </button>
                  ))}
                </div>
              </div>
            </section>
            {plan && (
              <section id="verdict" className="blockarea">
                <div className="between">
                  <div>
                    <small>
                      {plan.kind} · {dress[plan.kind]}
                    </small>
                    <h2>{plan.action}</h2>
                  </div>
                  {profileBtn}
                </div>
                <p>{plan.reason}</p>
                {plan.action === "Purchase" && (
                  <p>
                    Check availability with the retailer. “Shop similar”
                    indicates a styling example with an estimated price.
                  </p>
                )}
                <Follow
                  history={answer.history}
                  run={run}
                  reset={() => {
                    result(null);
                    type("");
                  }}
                />
                <div className="cards my-5">
                  {plan.options.map((a, i) => outfit(a, plan, i))}
                </div>
                {!plan.options.length && (
                  <p>
                    No matching pieces within budget. Adjust your profile or add
                    a garment.
                  </p>
                )}
                {plan.action !== "Purchase" && (
                  <button className="pill" onClick={() => open("saving")}>
                    <Leaf />I skipped a purchase
                  </button>
                )}
              </section>
            )}
            <div className="between sectionTitle">
              <h2>Pick a piece to try</h2>
              <button onClick={() => go("Wardrobe")}>
                View all {items.length} <ArrowRight />
              </button>
            </div>
            {grid(items.slice(0, 5))}
            <div className="emptyGallery mt-6">
              <div>
                <b>See the difference</b>
                <p>Slide between the original and a sample AI look.</p>
              </div>
              <button className="pill" onClick={() => open("sample")}>
                Before &amp; after <ArrowRight />
              </button>
            </div>
            <div className="between sectionTitle">
              <h2>Coming up</h2>
              <button onClick={() => go("Planner")}>
                View planner <ArrowRight />
              </button>
            </div>
            <Agenda rows={rows.slice(0, 3)} run={run} />
          </>
        )}
        {tab === "Shop" && (
          <Shop {...{ s, commit, open, fit, go, inventory }} />
        )}
        {tab === "Wardrobe" && (
          <>
            <div className="between">
              <h1>My wardrobe</h1>
              <div className="actions">
                {selection.control}
                <Batch {...{ s, commit, notify }} />
                {add}
              </div>
            </div>
            <div className="between mt-3">
              <p>
                {hasSamples
                  ? "Includes sample pieces. Add your own favorites to personalize recommendations."
                  : "Add five favorite pieces to start mixing looks. The rail shows the sample collection."}
              </p>
              <button onClick={switchSamples}>
                {hasSamples ? "Remove samples" : "Restore samples"}
              </button>
            </div>
            <ClosetTools {...{ s, commit, fit }} />
            <div className="railScroll">
              <div className="rail">
                {seed.slice(0, 7).map((x) => (
                  <button
                    key={x.id}
                    aria-label={x.name}
                    title={x.name}
                    onClick={() =>
                      fit(
                        items.find((y) => y.id === x.id) ||
                          catalog.find((y) => y.id === "buy" + x.id),
                      )
                    }
                  >
                    <Plus />
                  </button>
                ))}
              </div>
            </div>
            <div className="between mb-5">
              <h2>{items.length} pieces</h2>
              <div className="actions">
                <input
                  className="search"
                  placeholder="Search color, name, occasion"
                  value={query}
                  onChange={(e) => search(e.target.value)}
                />
                <select
                  aria-label="Sort"
                  value={sort}
                  onChange={(e) => order(e.target.value)}
                >
                  {["Newest", "Least worn", "Name"].map((v) => (
                    <option key={v}>{v}</option>
                  ))}
                </select>
              </div>
            </div>
            <div className="actions mb-6">
              {["All", ...new Set(items.map((x) => x.category))].map((c) => (
                <button
                  className={"pill " + (category === c ? "on" : "")}
                  key={c}
                  onClick={() => filter(c)}
                >
                  {c}
                </button>
              ))}
              <button
                className={"round " + (starred ? "on" : "")}
                onClick={() => stars(!starred)}
                aria-label="Filter favorites"
              >
                <Heart />
              </button>
            </div>
            {grid(shown)}
          </>
        )}
        {tab === "Planner" && (
          <>
            <Planner {...{ s, commit, rows, cfg, run, notify, sync }} />
            <Week {...{ s, rows, run, commit }} />
          </>
        )}
        {tab === "Saved" && (
          <>
            <h1>Saved looks</h1>
            <Gallery {...{ s, commit, open, fit, go, inventory }} />
            <p>Rate your outfits to shape the next suggestions.</p>
            <div className="cards my-6">
              {looks.map((l, i) =>
                outfit(
                  l.ids.map((id) => all.find((x) => x.id === id)),
                  l,
                  i,
                ),
              )}
              {!looks.length && (
                <button className="pill" onClick={() => go("Studio")}>
                  Create a look <ArrowRight />
                </button>
              )}
            </div>
            <h2>Favorite pieces</h2>
            {grid(shown)}
          </>
        )}
        {tab === "Impact" && (
          <>
            <small>
              <Leaf />
              Sustainability
            </small>
            <h1>Your impact</h1>
            <p>Based on looks you wore and purchases you confirmed skipping.</p>
            <div className="metrics">
              {[
                [
                  "Estimated savings",
                  "$" +
                    logs.reduce((n, l) => n + (l.amount || 0), 0).toFixed(2),
                ],
                ["Purchases avoided", logs.filter((l) => l.amount).length],
                [
                  "Looks reworn",
                  logs.filter((l) => l.action === "Rewear").length,
                ],
                [
                  "Looks restyled",
                  logs.filter((l) => l.action === "Restyle").length,
                ],
              ].map(([k, v]) => (
                <div className="box" key={k}>
                  {k}
                  <h2>{v}</h2>
                </div>
              ))}
            </div>
            <div className="between my-6">
              <h2>Outfit history</h2>
              <button className="pill" onClick={() => open("saving")}>
                Log savings
              </button>
            </div>
            {!logs.length && (
              <p>Choose “Wear today” on an outfit to start your history.</p>
            )}
            {logs.map((l, i) => (
              <div key={i} className="line">
                <History />
                <div className="grow">
                  <b>{l.names}</b>
                  <p>{l.date}</p>
                </div>
                {l.amount ? "$" + l.amount : l.action}
              </div>
            ))}
          </>
        )}
        <footer className="between">
          <span>StyleLoop · Virtual try-on powered by Clothsy AI</span>
          {profileBtn}
        </footer>
      </main>
      {!modal && (
        <button
          className="askStyle"
          aria-haspopup="dialog"
          onClick={() => {
            if (answer && !answer.chat) result(null);
            open("assistant");
          }}
        >
          <Sparkles />
          Ask stylist
        </button>
      )}
      {modal && (
        <Modal close={close} wide={!!modal.first || !!modal.product}>
          {modal === "assistant" ? (
            <Assistant
              {...{ answer, plan, thinking }}
              ai={cfg.ai}
              department={profile.For || "All"}
              setDepartment={(nextFor) =>
                commit({ ...s, profile: { ...profile, For: nextFor } })
              }
              ask={(message) => run(message, true, true)}
              fit={(item) => fit(item)}
              reset={() => {
                result(null);
                type("");
              }}
              view={() => {
                go("Studio");
                requestAnimationFrame(() =>
                  document
                    .getElementById("verdict")
                    ?.scrollIntoView({ block: "start" }),
                );
              }}
            />
          ) : modal.product ? (
            <Product x={modal.product} {...{ s, commit, fit }} />
          ) : modal.entry ? (
            <SavedPreview entry={modal.entry} />
          ) : modal === "sample" ? (
            <>
              <h2>Before &amp; after</h2>
              <Comparison images={[sample.url]} chosen={[sample]} />
            </>
          ) : modal.first ? (
            <Fit
              {...{
                s,
                first: modal.first,
                compare: modal.compare,
                second: modal.second,
                scope: modal.scope,
                inventory,
                refresh,
                cfg,
                commit,
                lock,
              }}
            />
          ) : modal === "profile" ? (
            <Profile {...{ s, commit, close }} />
          ) : modal === "alerts" ? (
            <>
              <h2>Reminders</h2>
              {due.map((e) => (
                <button
                  className="line text-left"
                  key={e.id}
                  onClick={() => run(eventText(e))}
                >
                  <div>
                    <b>
                      {e.title} · {e.plan.action}
                    </b>
                    <p>{new Date(e.at).toLocaleString()}</p>
                    {e.plan.options[0]?.map((x) => x.name).join(" + ") ||
                      e.plan.reason}
                  </div>
                  <ChevronRight />
                </button>
              ))}
              {!due.length && <p>You’re all caught up.</p>}
              <button className="pill mt-4" onClick={() => go("Planner")}>
                Open planner
              </button>
            </>
          ) : modal === "saving" ? (
            <form
              onSubmit={(e) => {
                e.preventDefault();
                commit({
                  ...s,
                  logs: [
                    {
                      date: new Date().toDateString(),
                      names: "Skipped " + e.target.piece.value,
                      amount: +e.target.amount.value,
                    },
                    ...logs,
                  ],
                });
                close();
                notify("Savings recorded");
              }}
            >
              <h2>Purchase avoided</h2>
              <label>
                What did you skip?
                <input name="piece" required maxLength={80} />
              </label>
              <label>
                Estimated savings ($)
                <input
                  name="amount"
                  type="number"
                  required
                  min=".01"
                  step=".01"
                />
              </label>
              <button className="primary mt-5">Confirm savings</button>
            </form>
          ) : (
            <Editor {...{ s, item: modal.item, cfg, savePiece }} />
          )}
        </Modal>
      )}
      {toast && (
        <div className="toast" role="status">
          {toast}
        </div>
      )}
    </>
  );
}
createRoot(document.getElementById("root")).render(
  <Gate initial={initial} App={App} />,
);
