import "./isolated-env.js";
import test from "node:test";
import assert from "node:assert/strict";
import { once } from "node:events";
import app from "./src/app.js";
import { env } from "./src/config/env.js";

test("assistant forwards chat context to Gemini and handles provider failures", async (t) => {
  const server = app.listen(0, "127.0.0.1");
  t.after(() => server.close());
  await once(server, "listening");
  const localFetch = globalThis.fetch;
  const send = () =>
    localFetch(
      "http://127.0.0.1:" + server.address().port + "/api/studio/suggest",
      {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          context: {
            chat: true,
            prompt: "What goes with navy?",
            history: [{ prompt: "Office wear" }],
          },
        }),
      },
    );
  assert.equal((await send()).status, 503);
  env.geminiApiKey = "test-only";
  let fail = false;
  t.mock.method(globalThis, "fetch", async (url, options) => {
    assert.equal(new URL(url).hostname, "generativelanguage.googleapis.com");
    assert.equal(options.headers["x-goog-api-key"], "test-only");
    assert.match(options.body, /Office wear/);
    assert.match(options.body, /What goes with navy/);
    if (fail) return new Response(null, { status: 429 });
    return Response.json({
      candidates: [
        {
          content: {
            parts: [
              {
                text: JSON.stringify({
                  reply: "Try a white shirt.",
                  occasion: "Work",
                }),
              },
            ],
          },
        },
      ],
    });
  });
  assert.equal((await (await send()).json()).reply, "Try a white shirt.");
  fail = true;
  assert.equal((await send()).status, 502);
});
