import React, { useState } from "react";
import {
  Sparkles,
  RefreshCw,
  ArrowRight,
  CalendarDays,
  Shirt,
  Plus,
} from "lucide-react";
import { week } from "./stylePlan";
import { guess } from "./engine";
export function Follow({ history, run, reset }) {
  return (
    <div className="follow">
      <details>
        <summary>Styling conversation · {history.length}</summary>
        {history.map((t, i) => (
          <div key={i}>
            <b>{t.prompt}</b>
            <p>{t.reply}</p>
          </div>
        ))}
      </details>
      <form
        className="prompt"
        onSubmit={(e) => {
          e.preventDefault();
          run(e.target.follow.value, true);
        }}
      >
        <input
          required
          name="follow"
          maxLength={300}
          aria-label="Refine outfit"
          placeholder="Try blue, skip the jacket, or lower the budget…"
        />
        <button className="primary">
          Refine <Sparkles />
        </button>
      </form>
      <button onClick={reset}>Start over</button>
    </div>
  );
}
export function Week({ s, rows, run, commit }) {
  const [cycle, update] = useState({}),
    [weather, set] = useState([]),
    [error, msg] = useState("");
  const days = week(s, rows, new Date(), weather);
  const [saved, save] = useState(false);
  async function forecast() {
    msg("Requesting approximate location…");
    if (!navigator.geolocation) return msg("Location unavailable.");
    navigator.geolocation.getCurrentPosition(
      async ({ coords }) => {
        try {
          const params = new URLSearchParams({
            latitude: coords.latitude.toFixed(1),
            longitude: coords.longitude.toFixed(1),
            daily: "temperature_2m_max,precipitation_probability_max",
            timezone: "auto",
          });
          const r = await fetch(
            "https://api.open-meteo.com/v1/forecast?" + params,
            { referrerPolicy: "no-referrer" },
          );
          const { daily } = await r.json();
          set(
            daily.temperature_2m_max.map(
              (t, i) =>
                Math.round(t) +
                "°C " +
                (daily.precipitation_probability_max[i] >= 60
                  ? "rain"
                  : t < 16
                    ? "cold"
                    : t > 26
                      ? "hot"
                      : "mild"),
            ),
          );
          msg("Forecast by Open-Meteo");
        } catch {
          msg("Forecast unavailable. Your calendar plan is still available.");
        }
      },
      () => msg("Location declined. Your calendar plan is still available."),
    );
  }
  const plan = days.map((d, i) => {
    const k = d.date.toDateString(),
      pick = d.options[cycle[k] || 0] || d.options[0] || [];
    const previous = s.week?.[k]
      ?.map((id) => d.options.flat().find((x) => x.id === id))
      .filter(Boolean);
    return {
      ...d,
      k,
      pick:
        cycle[k] === undefined &&
        previous?.length === s.week?.[k]?.length &&
        previous?.length
          ? previous
          : pick,
    };
  });
  const capsule = new Map(
    plan.flatMap((d) => d.pick.filter((x) => !x.price).map((x) => [x.id, x])),
  );
  return (
    <section className="week">
      <div className="between">
        <h2>Your next seven days</h2>
        <div className="actions">
          <button className="pill" onClick={forecast}>
            Use local weather
          </button>
          <button
            className="primary"
            onClick={() => {
              commit({
                ...s,
                week: Object.fromEntries(
                  plan.map((d) => [d.k, d.pick.map((x) => x.id)]),
                ),
              });
              save(true);
            }}
          >
            {saved ? "Week saved" : "Save week"}
          </button>
        </div>
      </div>
      <p>
        {error ||
          "Weather uses your approximate location with Open-Meteo only if you opt in."}
      </p>
      <div className="weekGrid">
        {plan.map(({ k, pick, options, date, prompt, event, climate }) => (
          <article key={k}>
            <b>
              {date.toLocaleDateString(undefined, {
                weekday: "short",
                day: "numeric",
              })}
            </b>
            <p>{climate}</p>
            <button onClick={() => run(prompt + " " + climate)}>
              {event?.title || "Everyday"}
              <ArrowRight />
            </button>
            <div>
              {pick.map((x) => (
                <img key={x.id} title={x.name} alt={x.name} src={x.src} />
              ))}
            </div>
            <p>{pick.map((x) => x.name).join(" + ") || "Add more pieces"}</p>
            {options.length > 1 && (
              <button
                onClick={() => {
                  update({
                    ...cycle,
                    [k]:
                      (options.findIndex(
                        (a) =>
                          a.map((x) => x.id).join() ===
                          pick.map((x) => x.id).join(),
                      ) +
                        1) %
                      options.length,
                  });
                  save(false);
                }}
              >
                <RefreshCw />
                Swap
              </button>
            )}
          </article>
        ))}
      </div>
      <details>
        <summary>Weekly capsule · {capsule.size} owned pieces</summary>
        <p>{Array.from(capsule.values(), (x) => x.name).join(" · ")}</p>
      </details>
    </section>
  );
}
export function Batch({ s, commit, notify }) {
  const [busy, lock] = useState(false);
  async function add(input) {
    const files = [...input.files];
    input.value = "";
    if (files.length > 5) return notify("Choose up to five garment photos.");
    lock(true);
    try {
      const added = [];
      for (const f of files) {
        if (!["image/jpeg", "image/png"].includes(f.type) || f.size > 4194304)
          throw Error("Use JPEG or PNG up to 4 MB each.");
        const src = await new Promise((ok, no) => {
          const r = new FileReader();
          r.onload = () => ok(r.result);
          r.onerror = no;
          r.readAsDataURL(f);
        });
        if ([...s.items, ...added].some((x) => x.src === src)) continue;
        const img = new Image();
        img.src = src;
        await img.decode();
        added.push({
          ...guess(f.name.replace(/\.[^.]+$/, "").replace(/[-_]/g, " ")),
          id: crypto.randomUUID(),
          src,
        });
      }
      commit({ ...s, items: [...added, ...s.items] });
      notify(
        added.length + " added. Duplicates skipped. Review the filename tags.",
      );
    } catch (e) {
      notify(e.message);
    } finally {
      lock(false);
    }
  }
  return (
    <label className="pill">
      <Plus />
      {busy ? "Reading…" : "Bulk add"}
      <input
        type="file"
        disabled={busy}
        accept="image/jpeg,image/png"
        hidden
        multiple
        onChange={(e) => add(e.target)}
      />
    </label>
  );
}
export function ClosetTools({ s, commit, fit }) {
  const ready = s.items.filter((x) => !x.laundry);
  const [ids, change] = useState([]);
  const list = ready.filter((x) => ids.includes(x.id));
  function toggle(x) {
    change(
      ids.includes(x.id) ? ids.filter((id) => id !== x.id) : [...ids, x.id],
    );
  }
  return (
    <details className="builder">
      <summary>Build an outfit · {ready.length} pieces available</summary>
      <p>
        Choose pieces to combine. Items marked in laundry stay out of
        suggestions.
      </p>
      <div className="actions">
        {ready.map((x) => (
          <button
            key={x.id}
            className={"pill " + (ids.includes(x.id) ? "on" : "")}
            onClick={() => toggle(x)}
          >
            {x.name}
          </button>
        ))}
      </div>
      <div className="combo">
        {list.map((x) => (
          <button key={x.id} onClick={() => fit(x)}>
            <img src={x.src} alt={x.name} />
          </button>
        ))}
      </div>
      <button
        className="primary"
        disabled={
          list.length < 2 ||
          s.looks.some(
            (l) =>
              l.id ===
              list
                .map((x) => x.id)
                .sort()
                .join(":"),
          )
        }
        onClick={() => {
          commit({
            ...s,
            looks: [
              {
                id: list
                  .map((x) => x.id)
                  .sort()
                  .join(":"),
                ids: list.map((x) => x.id),
                kind: "Casual",
                action: "Restyle",
                text: "Custom outfit",
              },
              ...s.looks,
            ],
          });
          change([]);
        }}
      >
        Save outfit
      </button>
    </details>
  );
}
