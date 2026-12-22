import "./config/env.js";
import pg from "pg";
import { readFileSync } from "node:fs";
export const production = process.env.NODE_ENV === "production";
export const hosted = !!process.env.DATABASE_URL;
export const authUrl = process.env.SUPABASE_URL;
export const publicKey = process.env.SUPABASE_PUBLISHABLE_KEY;
if (production || hosted || authUrl || publicKey) {
  if (
    !hosted ||
    !authUrl?.startsWith("https://") ||
    !publicKey?.startsWith("sb_publishable_") ||
    !process.env.APP_URL
  )
    throw Error(
      "Set DATABASE_URL, APP_URL, SUPABASE_URL and SUPABASE_PUBLISHABLE_KEY together.",
    );
  if (production && !process.env.APP_URL.startsWith("https://"))
    throw Error("Production requires an HTTPS APP_URL");
}
const schema = readFileSync(new URL("./schema.sql", import.meta.url), "utf8");
let connection;
export async function database() {
  connection ??= (async () => {
    if (hosted) {
      const pool = new pg.Pool({
        connectionString: process.env.DATABASE_URL,
        max: 5,
        connectionTimeoutMillis: 7000,
      });
      pool.on("error", () => console.error("Database connection lost"));
      return pool;
    }
    const { PGlite } = await import("@electric-sql/pglite");
    const db = new PGlite();
    await db.exec(schema);
    return db;
  })();
  return connection;
}
export async function query(sql, args = []) {
  return (await (await database()).query(sql, args)).rows;
}
export async function migrate() {
  const db = await database();
  if (hosted) await db.query(schema);
  await db.end?.();
  await db.close?.();
}
export const wrap = (fn) => (req, res, next) =>
  Promise.resolve(fn(req, res, next)).catch(next);
