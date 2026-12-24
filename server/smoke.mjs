import "./isolated-env.js";
// Use the same Chrome channel locally and on the Ubuntu runner.
import { chromium } from "playwright";
import assert from "node:assert/strict";
import app from "./src/app.js";
import { once } from "node:events";
const server = app.listen(0, "127.0.0.1");
await once(server, "listening");
const browser = await chromium.launch({
  channel: "chrome",
});
try {
  const p = await browser.newPage();
  const errors = [];
  p.on("pageerror", (err) => errors.push(err.message));
  p.setDefaultTimeout(20000);
  const hit = (s) => p.getByText(s, { exact: true }).first().click();
  const assertText = async (selector, text) =>
    p.locator(selector).filter({ hasText: text }).first().waitFor();
  await p.route("**/api/studio", (r) => r.fulfill({ json: { live: false } }));
  await p.route("**/api/tryon**", (r) => r.abort());
  await p.goto("http://127.0.0.1:" + server.address().port);
  await hit("Ask stylist");
  const message = p.getByLabel("Message the style assistant");
  await message.fill("Style me for an interview");
  await message.press("Enter");
  await hit("Use my closet");
  await p.waitForSelector(".chatPieces img");
  await hit("Try blue");
  await p.locator(".styleChat .mine").nth(2).waitFor();
  await p.locator(".styleChat").getByText("Start over").click();
  await p.click(".close");
  await hit("Open fitting room");
  await assertText("dialog", "Photo try-on is currently unavailable");
  assert.equal(await p.locator("dialog input[type=file]").count(), 0);
  await p.click(".close");
  await hit("Shop");
  assert.equal(await p.locator(".shopGrid article").count(), 17);
  const search = p.locator(".find input");
  for (const term of ["missingzzz", "Tennis Dress"]) {
    await search.fill(term);
    assert.ok(await p.getByText("Compare 0/2").isDisabled());
  }
  await search.fill("");
  await p.locator(".comparePick").first().click();
  await p.locator(".comparePick").nth(1).click();
  await hit("Compare 2/2");
  assert.equal(await p.locator("dialog figure img").count(), 2);
  await p.click(".close");
  await p.selectOption('[aria-label="Brand"]', "Everlane");
  assert.equal(await p.locator(".shopGrid article").count(), 6);
  await p.locator(".shopPic .love").first().click();
  await p.locator(".shopPic button").first().click();
  await p.waitForSelector('a[href^="https://www.everlane.com/products/"]');
  await hit("Try on this piece");
  await hit("Sample before & after");
  await p.locator("input[type=range]").press("ArrowRight");
  assert.equal(await p.locator("input[type=range]").inputValue(), "49");
  await hit("Save to gallery");
  await p.locator("dialog").getByText("Saved", { exact: true }).waitFor();
  await p.click(".close");
  await hit("Saved");
  await p.waitForSelector(".tile");
  assert.equal(await p.locator(".shopPic").count(), 1);
  await p.reload();
  await p.waitForSelector(".tile");
  p.once("dialog", (d) => d.accept());
  await p.click('[aria-label="Delete preview"]');
  await p.waitForSelector(".tile", { state: "detached" });
  await hit("Planner");
  await p.setInputFiles("input[type=file]", {
    name: "test.ics",
    mimeType: "text/calendar",
    buffer: Buffer.from(
      "BEGIN:VCALENDAR\r\nBEGIN:VEVENT\r\nDTSTART:20301224T170000Z\r\nSUMMARY:Birthday Dinner\r\nEND:VEVENT\r\nEND:VCALENDAR",
    ),
  });
  await hit("Birthday Dinner");
  await assertText("#verdict", "Restyle");
  await hit("Wear today");
  await hit("I skipped a purchase");
  await p.fill("[name=piece]", "Dress");
  await p.fill("[name=amount]", "60");
  await hit("Confirm savings");
  await hit("Impact");
  await assertText("main", "$60.00");
  await hit("Saved");
  await p.click("[aria-label=Like]");
  await hit("Studio");
  await hit("Interview");
  await assertText("#verdict", "Rewear");
  await hit("Wedding");
  await assertText("#verdict", "Purchase");
  await hit("Try on");
  await assertText(".fit section:last-child", "Emerald Anarkali");
  await p.click(".close");
  await p.click(".avatar");
  await p.locator("dialog input[type=number]").last().fill("90");
  await hit("Save profile");
  assert.equal(await p.locator(".look").count(), 1);
  await hit("Wardrobe");
  await hit("Add piece");
  await p.setInputFiles("dialog input[type=file]", "public/img/4.png");
  await p.waitForSelector(".drop img");
  await hit("Save piece");
  const editorClosed = () => p.locator("dialog").waitFor({ state: "detached" });
  await editorClosed();
  await p.locator(".edit").first().click();
  const name = p.getByRole("textbox", { name: "name", exact: true });
  await name.fill("New knit");
  // Abort one real IndexedDB write. The editor must keep the draft for retry.
  await p.evaluate(() => {
    const put = IDBObjectStore.prototype.put;
    IDBObjectStore.prototype.put = function (...args) {
      const request = put.apply(this, args);
      if (args[1] === "styleloop-v2") {
        IDBObjectStore.prototype.put = put;
        this.transaction.abort();
      }
      return request;
    };
  });
  await hit("Save piece");
  await assertText("dialog", "Changes could not be saved");
  assert.equal(await name.inputValue(), "New knit");
  await hit("Save piece");
  await editorClosed();
  await p.reload();
  await assertText(".products", "New knit");
  await p.locator(".edit").first().click();
  p.once("dialog", (d) => d.accept());
  await hit("Delete");
  await editorClosed();
  await p.reload();
  await p.waitForSelector(".products .edit");
  assert.equal(await p.locator(".products").getByText("New knit").count(), 0);
  await p.setViewportSize({ width: 390, height: 844 });
  for (const t of [
    "Studio",
    "Shop",
    "Wardrobe",
    "Planner",
    "Impact",
    "Saved",
  ]) {
    await p.locator("nav").getByText(t).click();
    assert.ok(
      await p.evaluate(() => document.body.scrollWidth <= innerWidth),
      t + " overflow",
    );
  }
  await p.route("**/api/studio", (r) => r.fulfill({ json: { live: true } }));
  await p.route("**/api/tryon/compare", (r) =>
    r.fulfill({
      json: {
        left: { resultUrl: "/img/4.png" },
        right: { resultUrl: "/img/3.png" },
      },
    }),
  );
  await p.reload();
  await p.waitForSelector("footer");
  await hit("Studio");
  await p.getByText("Try on now", { exact: true }).waitFor();
  await hit("Try on now");
  await hit("Compare 2 pieces");
  assert.ok(await p.locator("dialog form .primary").isDisabled());
  await p.locator("dialog select").last().selectOption("4");
  await hit("Try on 1 piece");
  await hit("Compare 2 pieces");
  assert.equal(await p.locator("dialog select").last().inputValue(), "4");
  await p.setInputFiles("dialog input[type=file]", "public/img/4.png");
  await p.check("dialog input[type=checkbox]");
  await hit("Try on 2 pieces");
  await p.waitForSelector('.splitResults img[alt="AI try-on"]');
  assert.equal(await p.locator(".splitResults img").count(), 2);
  await hit("Look 1");
  await p.waitForSelector(".reveal img.original");
  await hit("Save to gallery");
  await p.locator(".resultTools").getByText("Saved", { exact: true }).waitFor();
  await p.click(".close");
  await hit("Saved");
  await p.waitForSelector(".tile");
  await p.click(".tile");
  await p.waitForSelector("dialog a[download]");
  assert.deepEqual(errors, []);
  console.log(
    "Studio, planner, impact, profile, saved, wardrobe, mobile widths and mock comparison passed.",
  );
} catch (error) {
  if (process.env.CI)
    console.error(
      "::error::" +
        String(error.stack)
          .replaceAll("%", "%25")
          .replaceAll("\n", "%0A")
          .replaceAll("\r", "%0D"),
    );
  throw error;
} finally {
  await browser.close();
  server.close();
}
