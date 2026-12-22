import dotenv from "dotenv";
import { readFileSync, watchFile } from "node:fs";
import { fileURLToPath } from "node:url";

const path = fileURLToPath(new URL("../../.env", import.meta.url));
const externalKey = process.env.CLOTHSY_API_KEY;
const externalGemini = process.env.GEMINI_API_KEY;
dotenv.config({ path });
export const env = {
  port: Number(process.env.PORT) || 4000,
  clothsyApiKey: process.env.CLOTHSY_API_KEY?.trim() || "",
  clothsyBaseUrl:
    process.env.CLOTHSY_BASE_URL ||
    "https://api.clothsyai.fabricvton.com/api/v1",
  geminiApiKey: process.env.GEMINI_API_KEY?.trim() || "",
  geminiModel: process.env.GEMINI_MODEL?.trim() || "gemini-3.5-flash-lite",
  openaiApiKey: process.env.OPENAI_API_KEY || "",
};

// Allow local setup and rotation without exposing a credential-writing HTTP route.
export function watchProviderKeys() {
  if (externalKey !== undefined && externalGemini !== undefined) return;
  watchFile(path, { interval: 1500, persistent: false }, () => {
    try {
      const settings = dotenv.parse(readFileSync(path));
      if (externalKey === undefined)
        env.clothsyApiKey = settings.CLOTHSY_API_KEY?.trim() || "";
      if (externalGemini === undefined)
        env.geminiApiKey = settings.GEMINI_API_KEY?.trim() || "";
    } catch {
      if (externalKey === undefined) env.clothsyApiKey = "";
      if (externalGemini === undefined) env.geminiApiKey = "";
    }
  });
}
