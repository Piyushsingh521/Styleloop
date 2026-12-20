import { env } from "../config/env.js";
import { randomUUID } from "node:crypto";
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

export async function tryOn(person, garments) {
  if ((await availableCredits()) < garments.length) {
    throw Error("Insufficient credits for the selected previews.");
  }
  balance = undefined;
  const personImageId = await upload(person);
  return Promise.all(
    garments.map(async ({ file, title }) => {
      const garmentImageId = await upload(file);
      const { id } = await request(
        "/tryons",
        JSON.stringify({ personImageId, garmentImageId, title, consent: true }),
        { "Content-Type": "application/json", "Idempotency-Key": randomUUID() },
      );
      if (!id) throw new Error("Missing try-on ID");
      for (let i = 0; i < 35; i++) {
        await wait(2500);
        const data = await request("/tryons/" + encodeURIComponent(id));
        if (data.status === "success" && data.resultUrl?.startsWith("https://"))
          return {
            resultUrl: data.resultUrl,
            imageData: await inlinePreview(data.resultUrl),
            taskId: id,
            garmentName: title,
          };
        if (data.status === "failed")
          throw new Error(data.message || "Generation failed.");
      }
      throw new Error("Clothsy timed out. Check your account before retrying.");
    }),
  );
}
