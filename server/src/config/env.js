import dotenv from "dotenv";
import { readFileSync, watchFile } from "node:fs";
import { fileURLToPath } from "node:url";

const path = fileURLToPath(new URL("../../.env", import.meta.url));
const externalKey = process.env.CLOTHSY_API_KEY;
dotenv.config({ path });
export const env = {
  port: Number(process.env.PORT) || 4000,
  clothsyApiKey: process.env.CLOTHSY_API_KEY?.trim() || "",
  clothsyBaseUrl:
    process.env.CLOTHSY_BASE_URL ||
    "https://api.clothsyai.fabricvton.com/api/v1",
  geminiApiKey: process.env.GEMINI_API_KEY || "",
  openaiApiKey: process.env.OPENAI_API_KEY || "",
};

// Allow local setup and rotation without exposing a credential-writing HTTP route.
export function watchClothsyKey() {
  if (externalKey !== undefined) return;
  watchFile(path, { interval: 1500, persistent: false }, () => {
    try {
      env.clothsyApiKey =
        dotenv.parse(readFileSync(path)).CLOTHSY_API_KEY?.trim() || "";
    } catch {
      env.clothsyApiKey = "";
    }
  });
}
