import { Router } from "express";
import multer from "multer";
import { env } from "../config/env.js";
import { tryOn } from "../services/clothsy.service.js";

import sharp from "sharp";
const router = Router();
let active = 0;
router.use((req, res, next) => {
  if (active >= 6)
    return res
      .status(503)
      .json({ error: "The fitting room is busy. Please retry shortly." });
  active++;
  let released = false;
  req.release = () => {
    if (!released) {
      released = true;
      active--;
    }
  };
  res.once("finish", req.release);
  res.once("close", () => {
    if (!req.processing) req.release();
  });
  next();
});
async function readable(file) {
  try {
    await sharp(file.buffer, { limitInputPixels: 32000000, failOn: "error" })
      .resize(32)
      .toBuffer();
    return true;
  } catch {
    return false;
  }
}
const input = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 4194304, files: 3, fields: 3, fieldSize: 512 },
}).fields([
  { name: "personImage", maxCount: 1 },
  { name: "garmentImage", maxCount: 2 },
]);
function valid(file) {
  if (file?.mimetype === "image/jpeg")
    return file.buffer.subarray(0, 3).toString("hex") === "ffd8ff";
  return (
    file?.mimetype === "image/png" &&
    file.buffer.subarray(0, 8).toString("hex") === "89504e470d0a1a0a"
  );
}
router.post(["/", "/compare"], input, async (req, res) => {
  res.set("Cache-Control", "no-store");
  if (req.body?.consentConfirmed !== "true")
    return res
      .status(400)
      .json({ error: "Adult consent and image rights are required." });
  const person = req.files?.personImage?.[0],
    files = req.files?.garmentImage;
  const pair = req.path === "/compare";
  if (!valid(person) || files?.length !== (pair ? 2 : 1) || !files.every(valid))
    return res
      .status(400)
      .json({ error: "Provide a portrait and one JPEG or PNG per garment." });
  if (!env.clothsyApiKey)
    return res.status(503).json({ error: "Clothsy is not configured." });
  req.processing = true;
  try {
    for (const file of [person, ...files])
      if (!(await readable(file)))
        return res
          .status(400)
          .json({ error: "Use a readable photo under 32 megapixels." });
    const [left, right] = await tryOn(
      person,
      files.map((file, i) => ({
        file,
        title: String(req.body["title" + i] || "Garment").slice(0, 120),
      })),
      req.owner,
    );
    if (left.error && (!pair || right.error)) return res.status(502).json(left);
    res.json(pair ? { left, right } : left);
  } catch (e) {
    res
      .status(e.status || 502)
      .json({
        error: e.status
          ? e.message
          : "Unable to generate. Retry with the same photos.",
      });
  } finally {
    req.release();
  }
});
router.use((err, req, res, next) =>
  res.status(400).json({ error: err.message }),
);
export default router;
