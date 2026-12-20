import fs from "node:fs";
import { parse } from "dotenv";
import { fileURLToPath } from "node:url";
const path = fileURLToPath(new URL("./.env", import.meta.url));
const host = "https://api.clothsyai.fabricvton.com/api/v1";
async function setup() {
  const check = process.argv.includes("--check");
  const config = fs.existsSync(path) ? fs.readFileSync(path, "utf8") : "";
  const settings = parse(config);
  if (
    (process.env.CLOTHSY_BASE_URL || settings.CLOTHSY_BASE_URL || host) !== host
  )
    return "Unexpected API host. Check your configuration.";
  let key = "";
  if (check)
    key = process.env.CLOTHSY_API_KEY || settings.CLOTHSY_API_KEY || "";
  else for await (const chunk of process.stdin) key += chunk;
  key = key.trim();
  if (!/^clothsy_live_[^\s"'#]+$/.test(key))
    return "Enter the complete key starting with clothsy_live_.";
  let data;
  try {
    const response = await fetch(host + "/account", {
      headers: { Authorization: "Bearer " + key },
      redirect: "error",
      signal: AbortSignal.timeout(12000),
    });
    if (response.status === 401)
      return "Clothsy rejected the key. Copy it again or create a new key.";
    if (!response.ok) return "Clothsy is unavailable. Try again later.";
    data = await response.json();
    if (!Number.isFinite(data.credits)) return "Could not verify your account.";
  } catch {
    return "Could not reach Clothsy. Check your connection.";
  }
  if (!check) {
    const entry = 'CLOTHSY_API_KEY="' + key + '"';
    const pattern = /^[ \t]*(?:export[ \t]+)?CLOTHSY_API_KEY[ \t]*=.*$/gm;
    const updated = pattern.test(config)
      ? config.replace(pattern, () => entry)
      : config + "\n" + entry + "\n";
    if (parse(updated).CLOTHSY_API_KEY !== key)
      return "Check the format of server/.env.";
    fs.writeFileSync(path, updated, { mode: 0o600 });
  }
  return (
    "Verified. " +
    data.credits +
    " credits remaining. " +
    (data.credits
      ? "Refresh StyleLoop to try on garments."
      : "Add credits in Clothsy before trying on garments.")
  );
}
const message = await setup().catch(() => "Unable to save server/.env.");
console.log(message);
process.exitCode = message.startsWith("Verified.") ? 0 : 1;
