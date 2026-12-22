import React, { useEffect, useState } from "react";
import { get, set, del, values, createStore } from "idb-keyval";
import { UserRound } from "lucide-react";
let client,
  identity,
  version = 0,
  writes = Promise.resolve();
const gallery = createStore("styleloop-gallery", "previews");
export const cloud = () => !!client;
export async function api(path, opts = {}) {
  if (!path.startsWith("/api/")) throw Error("Invalid API path");
  if (client) {
    const session = (await client.auth.getSession()).data.session;
    if (!session || session.user.id !== identity) throw Error("Sign in again.");
    opts = {
      ...opts,
      headers: {
        ...opts.headers,
        Authorization: "Bearer " + session.access_token,
      },
    };
  }
  return fetch(path, opts);
}
async function checked(path, opts) {
  const r = await api("/api/account" + path, opts);
  if (!r.ok)
    throw Error(
      r.status === 409
        ? "Another device made a change. Reload before editing."
        : r.status === 413
          ? "Storage limit reached. Use smaller photos."
          : "Could not sync. Check your connection and reload.",
    );
  return r;
}
const payload = (method, obj) => ({
  method,
  headers: { "Content-Type": "application/json" },
  body: JSON.stringify(obj),
});
export async function readState() {
  if (!cloud()) return get("styleloop-v2");
  const row = await (await checked("")).json();
  version = row.version;
  return row.data;
}
export function persist(data) {
  if (!cloud()) return set("styleloop-v2", data);
  writes = writes
    .catch(() => {})
    .then(async () => {
      version = (
        await (await checked("", payload("PUT", { version, data }))).json()
      ).version;
    });
  return writes;
}
export async function saveImage(id, entry) {
  if (!cloud()) return set(id, entry, gallery);
  const { blob, ...meta } = entry;
  const bytes = await new Promise((ok, no) => {
    const r = new FileReader();
    r.onload = () => ok(r.result.split(",")[1]);
    r.onerror = no;
    r.readAsDataURL(blob);
  });
  await checked(
    "/gallery",
    payload("POST", { ...meta, bytes, type: blob.type }),
  );
}
export async function loadImages() {
  if (!cloud()) return values(gallery);
  const list = await (await checked("/gallery")).json();
  for (const item of list)
    item.blob = await (await checked("/gallery/" + item.id)).blob();
  return list;
}
export const removeImage = (id) =>
  cloud() ? checked("/gallery/" + id, { method: "DELETE" }) : del(id, gallery);
function Membership() {
  const [plan, setPlan] = useState(),
    [error, msg] = useState(""),
    [busy, wait] = useState(false);
  useEffect(() => {
    api("/api/billing")
      .then((r) => {
        if (!r.ok) throw Error();
        return r.json();
      })
      .then(setPlan)
      .catch(() => msg("Plan unavailable. Refresh to retry."));
  }, []);
  async function open() {
    wait(true);
    try {
      const r = await api("/api/billing", { method: "POST" });
      const { url } = await r.json();
      if (!url) throw Error();
      location.assign(url);
    } catch {
      msg("Billing is unavailable. Please try again later.");
      wait(false);
    }
  }
  return (
    <section>
      {plan && (
        <>
          <strong>
            {plan.pro ? "Pro" : "Free"} · {plan.remaining} of {plan.limit}{" "}
            previews left today
          </strong>
          {plan.enabled && (
            <button className="pill" disabled={busy} onClick={open}>
              {plan.pro ? "Manage subscription" : "View Pro pricing"}
            </button>
          )}
          {plan.totals && (
            <details>
              <summary>Studio activity · last seven days</summary>
              {plan.totals.map((x) => (
                <p key={x.event}>
                  {x.event.replaceAll("_", " ")} · {x.total}
                </p>
              ))}
            </details>
          )}
        </>
      )}
      <p role="status">{error}</p>
    </section>
  );
}
export function Account() {
  const [error, msg] = useState("");
  if (!client) return null;
  async function logout(clear) {
    if (
      clear &&
      !confirm(
        "Delete your synced wardrobe, gallery, profile and calendar data? Billing and sign-in records remain.",
      )
    )
      return;
    try {
      await writes.catch(() => {});
      if (clear) await checked("", { method: "DELETE" });
      await api("/api/studio/disconnect", { method: "POST" });
      await client.auth.signOut({ scope: "local" });
      location.replace("/");
    } catch {
      msg("Could not finish. Check your connection.");
    }
  }
  return (
    <div className="actions my-4">
      <Membership />
      <button className="pill" onClick={() => logout(false)}>
        Sign out
      </button>
      <button onClick={() => logout(true)}>Erase my wardrobe data</button>
      <p>{error}</p>
    </div>
  );
}
export function Gate({ initial, App }) {
  const [data, ready] = useState(),
    [login, prompt] = useState(false),
    [message, msg] = useState("Opening your wardrobe…");
  useEffect(() => {
    (async () => {
      const config = await (await fetch("/api/config")).json();
      if (config.hosted) {
        const { createClient } = await import("@supabase/supabase-js");
        client = createClient(config.url, config.key, {
          auth: { flowType: "pkce" },
        });
        identity = (await client.auth.getSession()).data.session?.user.id;
        client.auth.onAuthStateChange((event, s) => {
          if (event !== "INITIAL_SESSION" && s?.user.id !== identity)
            location.reload();
        });
        if (!identity) {
          prompt(true);
          msg("Sign in to keep your outfits across devices.");
          return;
        }
      }
      ready(await initial());
    })().catch(() =>
      msg("Your wardrobe could not be loaded. Refresh to retry."),
    );
  }, []);
  if (data) return <App data={data} />;
  return (
    <main className="wrap">
      <section className="hero">
        <div className="copy">
          <small>
            <UserRound />
            StyleLoop
          </small>
          <h1>
            Welcome <em>back.</em>
          </h1>
          <p role="status">{message}</p>
          {login && (
            <>
              <form
                className="prompt"
                onSubmit={async (e) => {
                  e.preventDefault();
                  const { error } = await client.auth.signInWithOtp({
                    email: e.target.email.value,
                    emailOptions: { emailRedirectTo: location.origin },
                  });
                  msg(
                    error
                      ? "Unable to send a link. Please try again later."
                      : "Check your email and open the link in this browser.",
                  );
                }}
              >
                <input
                  required
                  type="email"
                  name="email"
                  placeholder="Your email"
                  aria-label="Email"
                />
                <button className="primary">Email a sign-in link</button>
              </form>
              <button
                className="pill"
                onClick={() =>
                  client.auth.signInWithOAuth({
                    provider: "google",
                    options: { redirectTo: location.origin },
                  })
                }
              >
                Continue with Google
              </button>
            </>
          )}
        </div>
      </section>
    </main>
  );
}
