import express from "express";

import { UPLOADS_DIR } from "./config/upload.js";
import apiRoutes from "./routes/index.js";

const app = express();

import { fileURLToPath } from "node:url";
const serve = (path) =>
  express.static(fileURLToPath(new URL("../" + path, import.meta.url)));
app.use(serve("../client/dist"));
app.use(serve("public"));
app.use("/fonts", serve("node_modules/@fontsource"));
app.use("/icons", serve("node_modules/lucide-static/icons"));
app.use(express.json({ limit: "10mb" }));
app.use("/uploads", express.static(UPLOADS_DIR));

import studio from "./routes/studio.js";
app.use("/api/studio", studio);
app.use("/api", apiRoutes);

app.use((err, _req, res, _next) => {
  const status = err.status || 500;
  res.status(status).json({ error: err.message || "Internal Server Error" });
});

export default app;
