import React, { useState } from "react";
import ICAL from "ical.js";
import {
  CalendarPlus,
  Bell,
  ArrowUpRight,
  Trash2,
  Download,
  RefreshCw,
} from "lucide-react";
import { decide, dress, events, eventText } from "./engine";
import { request } from "./forms";
export function importIcs(text) {
  const cal = new ICAL.Component(ICAL.parse(text));
  for (const tz of cal.getAllSubcomponents("vtimezone"))
    ICAL.TimezoneService.register(tz);
  return cal
    .getAllSubcomponents("vevent")
    .filter((v) => v.getFirstPropertyValue("dtstart"))
    .map((v) => {
      const e = new ICAL.Event(v),
        date = e.startDate.toJSDate();
      if (e.startDate.isDate) date.setHours(9);
      return {
        title: e.summary || "Event",
        location: e.location,
        at: +date,
        id: "ics" + (e.uid || e.summary) + date.getTime(),
        source: "ICS",
      };
    })
    .filter((e) => e.at > Date.now());
}
export function upcoming(s, now) {
  return s.events
    .filter((e) => e.at > now)
    .sort((a, b) => a.at - b.at)
    .map((e) => {
      const plan = decide(eventText(e), s);
      const hours = (e.at - now) / 3600000;
      return {
        ...e,
        plan,
        due:
          hours <=
          (plan.kind === "Wedding" || plan.action === "Purchase" ? 336 : 24),
      };
    });
}
export function Agenda({ rows, run, remove }) {
  return (
    <div className="agenda">
      {rows.map((e) => {
        const date = new Date(e.at);
        return (
          <article key={e.id}>
            <button onClick={() => run(eventText(e))}>
              <div className="date">
                {date.toLocaleString("en-US", { month: "short" })}
                <strong>{date.getDate()}</strong>
              </div>
              <div className="grow text-left">
                <b>{e.title}</b>
                <p>
                  {date.toLocaleTimeString([], {
                    hour: "2-digit",
                    minute: "2-digit",
                  })}{" "}
                  · {dress[e.plan.kind]}
                </p>
                {remove && (
                  <p>
                    {e.source} {e.location} · {e.due ? "Plan now" : "Upcoming"}
                  </p>
                )}
                <span className={"badge " + e.plan.action}>
                  {e.plan.action}
                </span>
              </div>
              <ArrowUpRight />
            </button>
            {remove && (
              <button aria-label="Remove event" onClick={() => remove(e)}>
                <Trash2 />
              </button>
            )}
          </article>
        );
      })}
      {!rows.length && (
        <p>
          Add an upcoming event in Planner to get a dress code and outfit ideas.
        </p>
      )}
    </div>
  );
}
export function Planner({ s, commit, rows, cfg, run, notify, sync }) {
  const [manual, toggle] = useState(false);
  function merge(list) {
    commit({
      ...s,
      events: [
        ...s.events.filter((e) => !list.some((x) => x.id === e.id)),
        ...list,
      ],
    });
  }
  async function load(f) {
    if (!f) return;
    try {
      const rows = importIcs(await f.text());
      if (!rows.length) throw Error();
      merge(rows);
      notify(rows.length + " events imported");
    } catch {
      notify("No valid upcoming events in that .ics file.");
    }
  }
  return (
    <>
      <small>Occasion planner</small>
      <h1>On your calendar</h1>
      <p>
        Get a heads-up 24 hours before everyday plans and 14 days before
        weddings or wardrobe gaps.
      </p>
      <div className="actions my-6">
        <button className="primary" onClick={() => toggle(!manual)}>
          <CalendarPlus />
          Add event
        </button>
        <label className="pill">
          <Download />
          Import .ics
          <input
            hidden
            type="file"
            accept=".ics"
            onChange={(e) => {
              load(e.target.files[0]);
              e.target.value = "";
            }}
          />
        </label>
        <button className="pill" onClick={() => merge(events())}>
          Sample calendar
        </button>
        {cfg.connected ? (
          <>
            <button className="pill" onClick={sync}>
              <RefreshCw />
              Sync Google
            </button>
            <button
              className="pill"
              onClick={async () => {
                await request("/disconnect", {});
                commit({
                  ...s,
                  events: s.events.filter((e) => e.source !== "Google"),
                });
                location.reload();
              }}
            >
              Disconnect
            </button>
          </>
        ) : (
          cfg.google && (
            <button
              className="pill"
              onClick={async () => {
                try {
                  location.assign((await request("/connect", {})).url);
                } catch {
                  notify("Unable to connect Google Calendar.");
                }
              }}
            >
              Connect Google
            </button>
          )
        )}
        <button
          className="pill"
          onClick={async () => {
            if (!("Notification" in window))
              return notify("Use the in-app reminders on this browser.");
            const result = await Notification.requestPermission();
            if (result === "granted") commit({ ...s, alerts: !s.alerts });
            else notify("Notifications are blocked by your browser.");
          }}
        >
          <Bell />
          {s.alerts ? "Mute" : "Enable"} alerts
        </button>
      </div>
      {manual && (
        <form
          className="box fields mb-5"
          onSubmit={(ev) => {
            ev.preventDefault();
            const d = Object.fromEntries(new FormData(ev.target)),
              at = Date.parse(d.at);
            if (at <= Date.now()) return notify("Choose a future time.");
            merge([{ ...d, at, id: crypto.randomUUID(), source: "Manual" }]);
            toggle(false);
          }}
        >
          <label>
            Event
            <input name="title" required maxLength={100} />
          </label>
          <label>
            Local date & time
            <input type="datetime-local" name="at" required />
          </label>
          <label>
            Location
            <input name="location" />
          </label>
          <button className="primary self-end">Add to planner</button>
        </form>
      )}
      <Agenda
        rows={rows}
        run={run}
        remove={(e) =>
          commit({ ...s, events: s.events.filter((v) => v.id !== e.id) })
        }
      />
      <p className="mt-5">
        Alerts run while StyleLoop is open. Google sync is read-only. Calendar
        imports are saved with your wardrobe.
      </p>
    </>
  );
}
