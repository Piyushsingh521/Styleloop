import fs from "node:fs";
import { parse } from "dotenv";
import { env } from "./src/config/env.js";
const file = new URL("./.env", import.meta.url);
async function setup() {
  const check = process.argv.includes("--check");
  let key = check ? env.geminiApiKey : "";
  if (!check) for await (const chunk of process.stdin) key += chunk;
  key = key.trim();
  if (!/^[A-Za-z0-9_.-]{20,300}$/.test(key))
    return "Enter the complete Gemini key from Google AI Studio.";
  if (
    !check &&
    process.env.GEMINI_API_KEY &&
    process.env.GEMINI_API_KEY !==
      parse(fs.existsSync(file) ? fs.readFileSync(file) : "").GEMINI_API_KEY
  )
    return "A separate process environment key is set. Update that key first.";
  const url =
    "https://generativelanguage.googleapis.com/v1beta/models/" +
    encodeURIComponent(env.geminiModel) +
    ":generateContent";
  try {
    const r = await fetch(url, {
      method: "POST",
      redirect: "error",
      signal: AbortSignal.timeout(20000),
      headers: { "x-goog-api-key": key, "Content-Type": "application/json" },
      body: JSON.stringify({
        contents: [
          {
            parts: [
              {
                text: "Suggest a color for a navy suit shirt. Return a JSON object with a reply string.",
              },
            ],
          },
        ],
        generationConfig: { responseMimeType: "application/json" },
      }),
    });
    if (r.status === 429)
      return "Gemini quota reached. Check your project quota or retry later.";
    if (r.status === 404)
      return "Model unavailable. Check GEMINI_MODEL in server/.env.";
    if (!r.ok)
      return (
        "Google declined the request (" +
        r.status +
        "). Check key, project permissions and model access."
      );
    const result = await r.json();
    const reply = JSON.parse(result.candidates[0].content.parts[0].text).reply;
    if (typeof reply !== "string" || !reply.trim())
      return "No test reply received. Please retry.";
  } catch {
    return "Could not verify a Gemini response. Check your connection and retry.";
  }
  if (!check) {
    const content = fs.existsSync(file) ? fs.readFileSync(file, "utf8") : "";
    const pattern = /^[ \t]*(?:export[ \t]+)?GEMINI_API_KEY[ \t]*=.*$/gm;
    const line = 'GEMINI_API_KEY="' + key + '"';
    const next = pattern.test(content)
      ? content.replace(pattern, line)
      : content + "\n" + line + "\n";
    if (parse(next).GEMINI_API_KEY !== key) return "Check server/.env format.";
    fs.writeFileSync(file, next, { mode: 0o600 });
  }
  return (
    "Verified. " +
    env.geminiModel +
    " answered. Refresh StyleLoop and choose Ask stylist."
  );
}
const message = await setup().catch(() => "Could not save server/.env.");
console.log(message);
process.exitCode = message.startsWith("Verified.") ? 0 : 1;
