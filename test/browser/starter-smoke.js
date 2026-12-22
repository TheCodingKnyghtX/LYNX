"use strict";
// Real-browser smoke test (#19): compile the club-events starter, open it in
// Chromium, and check that an event updates state, the view rerenders, and
// focus stays on the same logical control.
const assert = require("assert");
const fs = require("fs");
const path = require("path");
const LYNX = require("../../compiler/lynx.js");

let chromium;
try { ({ chromium } = require("playwright")); }
catch (_) {
  if (process.env.CI) throw new Error("Playwright is required in CI. Run `npm ci` and `npx playwright install chromium`.");
  console.log("Skipping browser smoke test: Playwright is not installed.");
  process.exit(0);
}

const source = fs.readFileSync(path.join(__dirname, "../../starters/club-events/club-events.lynx"), "utf8");
const html = LYNX.compile(source);

(async () => {
  // LYNX_CHROMIUM_PATH lets a machine with a preinstalled Chromium use it instead of the one Playwright downloads.
  const browser = await chromium.launch(process.env.LYNX_CHROMIUM_PATH ? { executablePath: process.env.LYNX_CHROMIUM_PATH } : {});
  const errors = [];
  try {
    const page = await browser.newPage();
    page.on("pageerror", e => errors.push(e.message));
    page.on("console", m => { if (m.type() === "error") errors.push(m.text()); });
    await page.setContent(html, { waitUntil: "load" });
    const activeId = () => page.evaluate(() => document.activeElement && document.activeElement.id);

    // 1. Initial render.
    assert.strictEqual(await page.textContent("#summary"), "You are going to 0 events");
    assert.strictEqual(await page.locator("article.card").count(), 3);
    assert(await page.isDisabled("#rsvp-walk"), "a full event cannot be booked");

    // 2. Typing into a bound field rerenders the list and keeps focus and caret.
    await page.focus("#search");
    await page.keyboard.type("qu");
    assert.strictEqual(await page.locator("article.card").count(), 1);
    assert.strictEqual(await activeId(), "search", "focus should stay in the search field");
    assert.strictEqual(await page.evaluate(() => document.activeElement.selectionStart), 2);
    await page.fill("#search", "");
    assert.strictEqual(await page.locator("article.card").count(), 3);

    // 3. Keyboard-activating a button changes state and rerenders.
    await page.focus("#rsvp-picnic");
    await page.keyboard.press("Enter");
    await page.waitForFunction(() => document.querySelector("#summary").textContent === "You are going to 1 event");
    assert.strictEqual(await page.textContent("#rsvp-picnic"), "Cancel RSVP");
    // The rerender replaced the button, so focus must move to the new copy of
    // the same control (same event site), or keyboard users lose their place.
    assert.strictEqual(await activeId(), "rsvp-picnic", "focus should stay on the RSVP button after the rerender");

    // 4. Space on the focused button toggles back, and focus still stays.
    await page.keyboard.press(" ");
    await page.waitForFunction(() => document.querySelector("#summary").textContent === "You are going to 0 events");
    assert.strictEqual(await activeId(), "rsvp-picnic");

    // 5. Tab order still works after rerenders: the next button is reachable.
    await page.keyboard.press("Tab");
    assert.strictEqual(await activeId(), "rsvp-quiz");

    assert.deepStrictEqual(errors, [], "the page should not log runtime errors");
    console.log("Browser smoke test passed: club-events starter renders, filters, and RSVPs in Chromium.");
  } finally { await browser.close(); }
})().catch(e => { console.error(e); process.exit(1); });
