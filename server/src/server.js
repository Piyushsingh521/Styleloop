import { hosted, query } from "./db.js";
import app from "./app.js";
import { env, watchProviderKeys } from "./config/env.js";

watchProviderKeys();
if (hosted) {
  const cleanup = () =>
    query(
      "DELETE FROM styleloop.jobs WHERE created < now()-interval '1 hour'",
    ).catch(() => console.error("Preview cleanup failed"));
  cleanup();
  setInterval(cleanup, 300000).unref();
}
app.listen(
  env.port,
  process.env.NODE_ENV === "production" ? "0.0.0.0" : "127.0.0.1",
  () => {
    console.log(
      `StyleLoop AI backend listening at http://localhost:${env.port}`,
    );
  },
);
