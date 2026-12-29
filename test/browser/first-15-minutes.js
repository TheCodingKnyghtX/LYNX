"use strict";
// Follows docs/first-15-minutes.md in LYNX Studio in a real browser: load the
// starter, add the clear-search button, make the typo, use the Fix button,
// and download the HTML.
const assert = require("assert");
const fs = require("fs");
const path = require("path");
const walkthrough = require("../first-15-minutes-steps.js");

let chromium;
try { ({ chromium } = require("playwright")); }
catch (_) {
  if (process.env.CI) throw new Error("Playwright is required in CI. Run `npm ci` and `npx playwright install chromium`.");
  console.log("Skipping first-15-minutes browser test: Playwright is not installed.");
  process.exit(0);
}

const root = path.join(__dirname, "../..");
const guide = fs.readFileSync(path.join(root, "docs/first-15-minutes.md"), "utf8");
const studioUrl = "file://" + path.join(root, "playground.html");

async function setSource(page, text) {
  await page.evaluate(value => { const s = document.getElementById("source"); s.value = value; s.dispatchEvent(new Event("input")); }, text);
}
async function runAndWait(page) {
  await page.click("#run");
  await page.waitForFunction(() => /Preview ready|Compilation failed|runtime error/.test(document.getElementById("previewStatus").textContent));
}

(async () => {
  const browser = await chromium.launch(process.env.LYNX_CHROMIUM_PATH ? { executablePath: process.env.LYNX_CHROMIUM_PATH } : {});
  const errors = [];
  try {
    const page = await browser.newPage({ viewport: { width: 1280, height: 800 }, acceptDownloads: true });
    page.on("pageerror", error => errors.push(error.message));
    await page.goto(studioUrl); await page.waitForSelector("#run");
    const preview = page.frameLocator("#preview");

    // Step 2: Load example -> Club Events (starter), then Run.
    const option = await page.$eval("#exampleSelect", s => [...s.options].find(o => o.textContent === "Club Events (starter)")?.value);
    assert.strictEqual(option, "club-events", "the example menu lists the starter");
    await page.selectOption("#exampleSelect", option);
    await runAndWait(page);
    assert.strictEqual(await preview.locator("article.card").count(), 3, "the starter shows three events");
    await preview.locator("#search").fill("quiz");
    assert.strictEqual(await preview.locator("article.card").count(), 1);
    await preview.locator("#rsvp-quiz").click();
    assert.strictEqual(await preview.locator("#summary").textContent(), "You are going to 1 event");

    // Step 3: add the clear-search button from the guide.
    const starter = await page.$eval("#source", s => s.value);
    const withButton = walkthrough.addClearButton(guide, starter);
    await setSource(page, withButton);
    await runAndWait(page);
    await preview.locator("#search").fill("quiz");
    assert.strictEqual(await preview.locator("article.card").count(), 1);
    await preview.locator("#clear").click();
    assert.strictEqual(await preview.locator("#search").inputValue(), "", "Clear search empties the box");
    assert.strictEqual(await preview.locator("article.card").count(), 3, "all events come back");

    // Step 4: the typo opens Diagnostics with LNX512, How to fix and Fix buttons.
    await setSource(page, walkthrough.addTypo(guide, withButton));
    await runAndWait(page);
    assert(await page.isVisible("#diagnosticsPanel"), "Run on an error opens Diagnostics");
    assert.match(await page.textContent("#diagnosticsPanel"), /LNX512 Cannot bind to unknown or read-only value “serch”/);
    assert(await page.isVisible("text=How to fix LNX512"));
    await page.click("text=Fix: change “serch” to “search”");
    assert.strictEqual(await page.$eval("#source", s => s.value), withButton, "Fix restores the correct line");

    // Step 5: Download HTML gives one standalone file.
    await runAndWait(page);
    const [download] = await Promise.all([page.waitForEvent("download"), page.click("#downloadHtml")]);
    const html = fs.readFileSync(await download.path(), "utf8");
    assert(/^<!doctype html>/i.test(html) && html.includes("Clear search"), "the download is the built page");
    assert(!/<script[^>]+src=|<link[^>]+href="https?:/i.test(html), "the page loads nothing from outside");

    // On a phone, Start here is visible without scrolling and opens this guide.
    const phone = await browser.newPage({ viewport: { width: 412, height: 915 }, isMobile: true, hasTouch: true, deviceScaleFactor: 1 });
    phone.on("pageerror", error => errors.push(error.message));
    await phone.goto(studioUrl); await phone.waitForSelector("#startHere");
    const box = await phone.locator("#startHere").boundingBox();
    assert(box && box.x >= 0 && box.x + box.width <= 412, `Start here should be on screen at 412px, got ${JSON.stringify(box)}`);
    await phone.tap("#startHere");
    assert(await phone.isVisible("#docsContent h1"), "the guide shows on the phone");
    assert.strictEqual(await phone.textContent("#docsContent h1"), "Your first 15 minutes with LYNX#");
    assert.strictEqual(await phone.inputValue("#docsSelect"), "start");

    assert.deepStrictEqual(errors, []);
    console.log(`First-15-minutes Studio walkthrough passed in Chromium ${browser.version()}`);
  } finally {
    await browser.close();
  }
})().catch(error => { console.error(error); process.exitCode = 1; });
