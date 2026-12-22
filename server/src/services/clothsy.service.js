import { env } from "../config/env.js";
import { query } from "../db.js";
import { reserve, refund, metric, fingerprint, fail } from "../jobs.js";
import { setTimeout as wait } from "node:timers/promises";

let balance;
export async function availableCredits() {
  const key = env.clothsyApiKey;
  if (!key) return 0;
  if (balance?.key === key && balance.expires > Date.now())
    return balance.credits;
  const { credits } = await request("/account");
  if (!Number.isFinite(credits) || credits < 0)
    throw Error("Invalid account response");
  balance = { key, credits, expires: Date.now() + 30000 };
  return credits;
}

async function request(path, body, headers = {}) {
  const response = await fetch(env.clothsyBaseUrl + path, {
    method: body ? "POST" : "GET",
    redirect: "error",
    body,
    signal: AbortSignal.timeout(20000),
    headers: { Authorization: "Bearer " + env.clothsyApiKey, ...headers },
  });
  if (!response.ok)
    throw new Error(
      "Clothsy request failed (" +
        response.status +
        "). Check your images, API key and credit balance.",
    );
  return response.json();
}
async function upload(file) {
  const form = new FormData();
  form.append(
    "file",
    new Blob([file.buffer], { type: file.mimetype }),
    file.mimetype === "image/png" ? "image.png" : "image.jpg",
  );
  const { id } = await request("/images", form);
  if (!id) throw new Error("Missing image ID");
  return id;
}
// Deliver provider-hosted image bytes for downloads and user-initiated local
// saves even when the signed result URL does not allow cross-origin reads.
async function inlinePreview(resultUrl) {
  try {
    const url = new URL(resultUrl);
    if (
      url.origin !== new URL(env.clothsyBaseUrl).origin ||
      !url.pathname.startsWith("/i/")
    )
      return;
    const response = await fetch(url, {
      redirect: "error",
      signal: AbortSignal.timeout(15000),
    });
    const mime = response.headers.get("content-type")?.split(";")[0];
    if (
      !response.ok ||
      !["image/jpeg", "image/png", "image/webp"].includes(mime)
    )
      return;
    const chunks = [];
    let length = 0;
    for await (const chunk of response.body) {
      length += chunk.length;
      if (length > 12 * 1024 * 1024) return;
      chunks.push(chunk);
    }
    return (
      "data:" + mime + ";base64," + Buffer.concat(chunks).toString("base64")
    );
  } catch {
    // The original URL can still be displayed if the copy request failed.
    return;
  }
}

const inflight = new Map();
async function runJob(job, personId, { title, file }) {
  const key = job.request_id;
  let submitted = !!job.task;
  try {
    let result = job.result;
    if (!job.task) {
      const garmentImageId = await upload(file);
      const personImageId = await personId();
      submitted = true;
      const { id } = await request(
        "/tryons",
        JSON.stringify({ personImageId, garmentImageId, title, consent: true }),
        { "Content-Type": "application/json", "Idempotency-Key": key },
      );
      if (!id) throw Error("Missing job");
      job.task = id;
      await query("UPDATE styleloop.jobs SET task=$2 WHERE request_id=$1", [
        key,
        id,
      ]);
    }
    for (let i = 0; !result && i < 35; i++) {
      await wait(2500);
      const data = await request("/tryons/" + encodeURIComponent(job.task));
      if (data.status === "failed") {
        submitted = false;
        throw Error("Generation failed");
      }
      if (data.status === "success" && data.resultUrl?.startsWith("https://")) {
        result = data.resultUrl;
        await query(
          "UPDATE styleloop.jobs SET state='done',result=$2 WHERE request_id=$1",
          [key, result],
        );
        await metric("generated");
      }
    }
    if (!result) throw Error("Still pending");
    return {
      taskId: job.task,
      resultUrl: result,
      imageData: await inlinePreview(result),
      garmentName: title,
    };
  } catch (err) {
    if (!submitted) await refund(job);
    await metric("generation_error");
    throw err;
  } finally {
    balance = undefined;
    inflight.delete(key);
  }
}
export async function tryOn(person, garments, owner) {
  const keys = garments.map((g) => fingerprint(owner, person, g.file));
  if (new Set(keys).size !== keys.length)
    throw fail("Choose two different garments.", 400);
  const jobs = await reserve(owner, keys, await availableCredits());
  balance = undefined;
  let portrait;
  const personId = () => (portrait ??= upload(person));
  const settled = await Promise.allSettled(
    jobs.map((job, i) => {
      if (!inflight.has(job.request_id))
        inflight.set(job.request_id, runJob(job, personId, garments[i]));
      return inflight.get(job.request_id);
    }),
  );
  return settled.map((r) =>
    r.status === "fulfilled"
      ? r.value
      : { error: "Preview unavailable. Retry with the same photos to resume." },
  );
}
