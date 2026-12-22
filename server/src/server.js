import app from "./app.js";
import { env, watchClothsyKey } from "./config/env.js";

watchClothsyKey();
app.listen(
  env.port,
  process.env.NODE_ENV === "production" ? "0.0.0.0" : "127.0.0.1",
  () => {
    console.log(
      `StyleLoop AI backend listening at http://localhost:${env.port}`,
    );
  },
);
