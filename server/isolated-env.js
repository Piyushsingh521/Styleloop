process.env.NODE_ENV = "test";
for (const name of [
  "DATABASE_URL",
  "SUPABASE_URL",
  "SUPABASE_PUBLISHABLE_KEY",
  "CLOTHSY_API_KEY",
  "GEMINI_API_KEY",
  "GOOGLE_CLIENT_ID",
  "OPENAI_API_KEY",
  "RETAIL_SYNC",
  "PROXY_HOPS",
  "DAILY_TRYONS",
  "PRO_DAILY_TRYONS",
])
  process.env[name] = "";
