import { randomUUID, createHash } from "node:crypto";
import { database, query, hosted } from "./db.js";
const free = Number(process.env.DAILY_TRYONS || (hosted ? 3 : 50));
const pro = Number(process.env.PRO_DAILY_TRYONS || 10);
export async function allowance(owner) {
  const [row] = await query(
    "SELECT active FROM styleloop.subscriptions WHERE owner=$1",
    [owner],
  );
  return row?.active ? pro : free;
}
export async function usage(owner) {
  const [row] = await query(
    "SELECT units FROM styleloop.usage WHERE owner=$1 AND day=CURRENT_DATE",
    [owner],
  );
  const limit = await allowance(owner);
  return { limit, remaining: Math.max(0, limit - (row?.units || 0)) };
}
export const fingerprint = (owner, person, file) =>
  createHash("sha256")
    .update(owner)
    .update(":")
    .update(String(person.buffer.length))
    .update(":")
    .update(person.buffer)
    .update(file.buffer)
    .digest("hex");
export function metric(event) {
  return query(
    "INSERT INTO styleloop.metrics(event) VALUES($1) ON CONFLICT(day,event) DO UPDATE SET count=styleloop.metrics.count+1",
    [event],
  ).catch(() => console.error("Metric unavailable"));
}
export async function transaction(work) {
  const db = await database();
  if (!hosted)
    return db.transaction(async (tx) =>
      work(async (sql, args) => (await tx.query(sql, args)).rows),
    );
  const c = await db.connect();
  try {
    await c.query("BEGIN");
    const result = await work(
      async (sql, args) => (await c.query(sql, args)).rows,
    );
    await c.query("COMMIT");
    return result;
  } catch (err) {
    await c.query("ROLLBACK");
    throw err;
  } finally {
    c.release();
  }
}
export const fail = (message, status = 429) =>
  Object.assign(Error(message), { status });
export async function reserve(owner, keys, credits) {
  const cap = await allowance(owner);
  return transaction(async (run) => {
    await run(
      "DELETE FROM styleloop.jobs WHERE created < now()-interval '1 hour'",
    );
    await run(
      "INSERT INTO styleloop.usage(owner) VALUES($1) ON CONFLICT DO NOTHING",
      [owner],
    );
    const [today] = await run(
      "SELECT units FROM styleloop.usage WHERE owner=$1 AND day=CURRENT_DATE FOR UPDATE",
      [owner],
    );
    const jobs = [];
    let count = 0;
    for (const key of keys) {
      let [job] = await run(
        "SELECT * FROM styleloop.jobs WHERE owner=$1 AND fingerprint=$2",
        [owner, key],
      );
      if (!job) {
        [job] = await run(
          "INSERT INTO styleloop.jobs(owner,fingerprint,request_id,state) VALUES($1,$2,$3,'pending') RETURNING *",
          [owner, key, randomUUID()],
        );
        count++;
      }
      jobs.push(job);
    }
    if (today.units + count > cap) throw fail("Daily try-on limit reached.");
    if (count > credits)
      throw fail(
        "There are not enough available previews. Try one piece or come back later.",
        503,
      );
    await run(
      "UPDATE styleloop.usage SET units=units+$2 WHERE owner=$1 AND day=CURRENT_DATE",
      [owner, count],
    );
    return jobs;
  });
}
export async function refund(job) {
  await transaction(async (run) => {
    const deleted = await run(
      "DELETE FROM styleloop.jobs WHERE owner=$1 AND request_id=$2 RETURNING created",
      [job.owner, job.request_id],
    );
    if (deleted.length)
      await run(
        "UPDATE styleloop.usage SET units=GREATEST(0,units-1) WHERE owner=$1 AND day=$2::timestamptz::date",
        [job.owner, deleted[0].created],
      );
  });
}
