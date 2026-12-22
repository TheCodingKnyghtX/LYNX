"use strict";
// LYNX Studio on a phone-sized screen: the Code/Output switch shows one pane
// at a time, and Docs search results start below the (wrapped) Docs toolbar
// so the search field stays usable.
const assert = require("assert");
const path = require("path");

let chromium;
try { ({ chromium } = require("playwright")); }
catch (_) {
  if (process.env.CI) throw new Error("Playwright is required in CI. Run `npm ci` and `npx playwright install chromium`.");
  console.log("Skipping Studio phone test: Playwright is not installed.");
  process.exit(0);
}

const studioUrl = "file://" + path.join(__dirname, "../../playground.html");
const box = (page, selector) => page.evaluate(sel => { const r = document.querySelector(sel).getBoundingClientRect(); return { top: r.top, bottom: r.bottom, left: r.left, right: r.right, width: r.width }; }, selector);
const shown = (page, selector) => page.evaluate(sel => getComputedStyle(document.querySelector(sel)).display !== "none", selector);

(async () => {
  const browser = await chromium.launch(process.env.LYNX_CHROMIUM_PATH ? { executablePath: process.env.LYNX_CHROMIUM_PATH } : {});
  try {
    for (const viewport of [{ width: 360, height: 740 }, { width: 412, height: 839 }, { width: 1280, height: 800 }]) {
      const phone = viewport.width <= 820;
      const page = await browser.newPage({ viewport, hasTouch: phone, isMobile: phone });
      const errors = []; page.on("pageerror", error => errors.push(error.message));
      await page.goto(studioUrl);
      await page.waitForSelector("#run");
      const run = await box(page, "#run");
      assert(run.width > 0 && run.right <= viewport.width + 1, `Run should be on screen at ${viewport.width}px`);
      if (phone) {
        assert(await shown(page, ".view-switch"), "phones show the Code/Output switch");
        assert(await shown(page, ".editor-pane") && !(await shown(page, ".output-pane")), "phones start on Code only");
        await page.click("#run");
        assert(!(await shown(page, ".editor-pane")) && await shown(page, ".output-pane"), "Run shows Output on phones");
      } else {
        assert(!(await shown(page, ".view-switch")), "desktop hides the Code/Output switch");
        assert(await shown(page, ".editor-pane") && await shown(page, ".output-pane"), "desktop shows both panes");
      }
      await page.click("[data-tab=docs]");
      await page.fill("#docsSearch", "component");
      await page.waitForSelector("#docsResults:not([hidden])");
      const toolbar = await box(page, ".docs-toolbar"), results = await box(page, "#docsResults"), input = await box(page, "#docsSearch");
      assert(results.top >= toolbar.bottom - 1, `Docs results (top ${results.top}) should start below the toolbar (bottom ${toolbar.bottom}) at ${viewport.width}px`);
      const hit = await page.evaluate(({ x, y }) => document.elementFromPoint(x, y) && document.elementFromPoint(x, y).id, { x: (input.left + input.right) / 2, y: (input.top + input.bottom) / 2 });
      assert.strictEqual(hit, "docsSearch", `the search field should stay usable while results are open at ${viewport.width}px`);
      assert.deepStrictEqual(errors, []);
      await page.close();
    }
  } finally { await browser.close(); }
  console.log("Studio phone tests passed: Code/Output switch, Run visibility, and Docs results below the toolbar at 360px, 412px and 1280px.");
})().catch(error => { console.error(error); process.exit(1); });
