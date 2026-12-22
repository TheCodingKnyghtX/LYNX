"use strict";
// Focus restoration after a rerender must not re-run `on focus:` handlers.
// Before, a bound input with `on focus:` (and, briefly, a button) re-focused
// itself on every rerender, ran the handler again and froze the page.
const assert = require("assert");
const LYNX = require("../../compiler/lynx.js");

let chromium;
try { ({ chromium } = require("playwright")); }
catch (_) {
  if (process.env.CI) throw new Error("Playwright is required in CI. Run `npm ci` and `npx playwright install chromium`.");
  console.log("Skipping browser focus test: Playwright is not installed.");
  process.exit(0);
}

const cases = {
  "button with on focus": 'page "x"\nstate count = 0\nview:\n  text: "{count}"\n    @id: "out"\n  button: "b"\n    @id: "target"\n    on focus:\n      count += 1\n',
  "bound input with on focus": 'page "x"\nstate count = 0\nstate name = ""\nview:\n  text: "{count}"\n    @id: "out"\n  input:\n    @id: "target"\n    bind value: name\n    on focus:\n      count += 1\n',
};

(async () => {
  const browser = await chromium.launch(process.env.LYNX_CHROMIUM_PATH ? { executablePath: process.env.LYNX_CHROMIUM_PATH } : {});
  try {
    for (const [name, source] of Object.entries(cases)) {
      const page = await browser.newPage();
      await page.setContent(LYNX.compile(source));
      await page.focus("#target", { timeout: 2000 });
      await page.waitForTimeout(200);
      const first = await page.textContent("#out", { timeout: 2000 });
      await page.waitForTimeout(200);
      assert.strictEqual(first, "1", `${name}: the handler should run once`);
      assert.strictEqual(await page.textContent("#out", { timeout: 2000 }), "1", `${name}: the page should settle`);
      assert.strictEqual(await page.evaluate(() => document.activeElement.id), "target", `${name}: focus should stay`);
      await page.close();
    }
    console.log("Browser focus tests passed.");
  } finally { await browser.close(); }
})().catch(error => { console.error(error); process.exit(1); });
