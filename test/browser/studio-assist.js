"use strict";
// LYNX Studio autocomplete, smart Enter and quick fixes in a real browser:
// a menu at the caret on desktop, a strip of chips above the keyboard on phones.
const assert = require("assert");
const path = require("path");

let chromium;
try { ({ chromium } = require("playwright")); }
catch (_) {
  if (process.env.CI) throw new Error("Playwright is required in CI. Run `npm ci` and `npx playwright install chromium`.");
  console.log("Skipping Studio autocomplete test: Playwright is not installed.");
  process.exit(0);
}

const studioUrl = "file://" + path.join(__dirname, "../../playground.html");
const START = 'page "Test"\nstate count = 0\nstate name = ""\n\nview:\n  main:\n    ';
const labels = page => page.$$eval("#assist button", buttons => buttons.map(b => b.querySelector("span:nth-child(2)").textContent));
const open = page => page.evaluate(() => !document.getElementById("assist").hidden);

async function setSource(page, text) {
  await page.evaluate(value => { const s = document.getElementById("source"); s.value = value; s.focus(); s.setSelectionRange(value.length, value.length); s.dispatchEvent(new Event("input")); }, text);
  await page.evaluate(() => document.getElementById("assist").hidden = true);
}
const value = page => page.$eval("#source", s => s.value);
const caret = page => page.$eval("#source", s => s.selectionStart);

(async () => {
  const browser = await chromium.launch(process.env.LYNX_CHROMIUM_PATH ? { executablePath: process.env.LYNX_CHROMIUM_PATH } : {});
  const version = browser.version();
  try {
    // ---- Desktop: menu at the caret, keyboard control ----
    {
      const page = await browser.newPage({ viewport: { width: 1280, height: 800 } });
      const errors = []; page.on("pageerror", error => errors.push(error.message));
      await page.goto(studioUrl); await page.waitForSelector("#run");
      await setSource(page, START);
      await page.keyboard.type("bu");
      assert(await open(page), "typing an element name opens suggestions");
      assert.strictEqual((await labels(page))[0], "button");
      const menu = await page.$eval("#assist", el => { const r = el.getBoundingClientRect(), s = document.getElementById("source").getBoundingClientRect(); return { top: r.top, left: r.left, sTop: s.top, sLeft: s.left }; });
      assert(menu.top > menu.sTop && menu.left >= menu.sLeft, "the desktop menu sits inside the editor, near the caret");
      await page.keyboard.press("Enter");
      assert((await value(page)).endsWith("    button: "), "Enter inserts the suggestion");
      assert(!(await open(page)), "the menu closes after a choice");
      await page.keyboard.type('"Add"');
      // Smart Enter after a line ending in ':' indents two more spaces.
      await setSource(page, START + 'button: "Add"\n      on ');
      await page.keyboard.type("cl");
      assert.deepStrictEqual((await labels(page)).slice(0, 2), ["click", "dblclick"]);
      await page.keyboard.press("Tab");
      assert((await value(page)).endsWith("on click:"), "Tab also accepts");
      await page.keyboard.press("Enter");
      assert((await value(page)).endsWith("on click:\n        "), "Enter after ':' indents one more level");
      await page.keyboard.type("incr");
      assert.strictEqual((await labels(page))[0], "increment");
      await page.keyboard.press("Enter"); await page.keyboard.type("c");
      assert.deepStrictEqual(await labels(page), ["count"], "state names follow a built-in action");
      await page.keyboard.press("Escape");
      assert(!(await open(page)), "Escape closes the menu");
      await page.keyboard.press("Enter");
      assert((await value(page)).endsWith("increment c\n        "), "Enter keeps the indent and, with the menu closed, adds a line");
      // Shift+Tab with the list open outdents and closes the list; Tab then doesn't insert at stale offsets.
      await setSource(page, 'page "Test"\nview:\n  ');
      await page.keyboard.type("bu"); assert(await open(page));
      await page.keyboard.press("Shift+Tab");
      assert(!(await open(page)), "Shift+Tab closes the list");
      await page.keyboard.press("Tab");
      assert(!(await value(page)).includes("bubutton"), "no stale insert after Shift+Tab: " + JSON.stringify(await value(page)));
      // During IME composition, Enter belongs to the input method, not the suggestion list.
      await setSource(page, 'page "Test"\nview:\n  ');
      await page.keyboard.type("bu"); assert(await open(page));
      const before = await value(page);
      await page.$eval("#source", s => s.dispatchEvent(new KeyboardEvent("keydown", { key: "Enter", isComposing: true, bubbles: true, cancelable: true })));
      assert.strictEqual(await value(page), before, "Enter during composition doesn't accept a suggestion");
      await page.keyboard.press("Escape");
      // Option/Alt+Esc also opens the list (macOS keeps Ctrl+Space for itself).
      await setSource(page, 'page "Test"\nstate count = 0\nview:\n  text: "{');
      await page.keyboard.press("Alt+Escape");
      assert((await labels(page)).includes("count"), "Alt+Esc opens suggestions");
      await page.keyboard.press("Escape");
      // A browser that can't cancel Enter: the native newline goes in, and the input fallback adds the indent once.
      await setSource(page, 'page "Test"\nview:');
      await page.$eval("#source", s => { s.dispatchEvent(new InputEvent("beforeinput", { inputType: "insertLineBreak", cancelable: false, bubbles: true })); const at = s.value.length; s.setRangeText("\n", at, at, "end"); s.dispatchEvent(new InputEvent("input", { inputType: "insertLineBreak", bubbles: true })); });
      assert.strictEqual(await value(page), 'page "Test"\nview:\n  ', "non-cancelable Enter gives one newline and one indent");
      // Arrow keys choose, Ctrl+Space opens by hand.
      await setSource(page, START + 'text: "Hi {');
      await page.keyboard.press("Control+Space");
      const names = await labels(page);
      assert(names.includes("count") && names.includes("name"), "Ctrl+Space inside {} lists state names");
      await page.keyboard.press("ArrowDown"); await page.keyboard.press("Enter");
      assert((await value(page)).endsWith("{" + names[1]), "ArrowDown picks the second suggestion");
      // Undo takes the inserted text back.
      await page.keyboard.press("Control+z");
      assert((await value(page)).endsWith("{"), "Ctrl+Z undoes an accepted suggestion");
      // Quick fix: an error with "Did you mean" gets a Fix button.
      await setSource(page, 'page "Test"\nstate count = 0\nview:\n  buton: "Add"\n    on click.prevnt:\n      incremnt count\n');
      for (const [find, replace] of [["prevnt", "prevent"], ["incremnt", "increment"], ["buton", "button"]]) {
        await page.click("#run");
        await page.click("[data-tab=diagnostics]");
        const fix = await page.waitForSelector(".diag-fix");
        assert.strictEqual(await fix.textContent(), `Fix: change “${find}” to “${replace}”`);
        await fix.click();
        assert((await value(page)).includes(replace) && !(await value(page)).includes(find + " ") && !new RegExp(`\\b${find}\\b`).test(await value(page)), `Fix changes ${find} to ${replace}`);
      }
      await page.click("#run");
      assert.strictEqual(await page.$eval("#compileStatus", el => el.textContent), "Compiled successfully", "after the three fixes the page compiles cleanly");
      // A Fix from an older check is refused once the code changed (Auto-run off).
      await page.uncheck("#autoRun");
      await setSource(page, 'page "Test"\nstate vale = ""\nview:\n  field:\n    bind value: value\n');
      await page.click("#run"); await page.click("[data-tab=diagnostics]");
      const stale = await page.waitForSelector(".diag-fix");
      await page.evaluate(() => { const s = document.getElementById("source"); s.value = s.value.replace("bind value: value", "bind value: vale"); s.dispatchEvent(new Event("input")); });
      await stale.click();
      assert((await value(page)).includes("    bind value: vale\n"), "a stale Fix leaves hand-fixed code alone");
      await page.check("#autoRun");
      assert.deepStrictEqual(errors, []);
      await page.close();
    }
    // ---- Phone: chips along the bottom of the editor, taps keep the keyboard ----
    for (const viewport of [{ width: 360, height: 740 }, { width: 412, height: 839 }]) {
      const page = await browser.newPage({ viewport, hasTouch: true, isMobile: true });
      const errors = []; page.on("pageerror", error => errors.push(error.message));
      await page.goto(studioUrl); await page.waitForSelector("#run");
      await setSource(page, START);
      await page.keyboard.type("ti");
      assert(await open(page));
      const strip = await page.$eval("#assist", el => { const r = el.getBoundingClientRect(), w = el.parentElement.getBoundingClientRect(); return { bottom: r.bottom, wrapBottom: w.bottom, left: r.left, width: r.width, wrapWidth: w.width, height: r.height }; });
      assert(Math.abs(strip.bottom - strip.wrapBottom) < 2 && strip.width >= strip.wrapWidth - 2, `the strip fills the bottom of the editor at ${viewport.width}px`);
      assert(strip.height < 70, "the strip is one row of chips");
      const chip = await page.$("#assist button");
      const chipBox = await chip.boundingBox();
      assert(chipBox.height >= 36, "chips are big enough to tap");
      const first = (await labels(page))[0];
      await page.touchscreen.tap(chipBox.x + chipBox.width / 2, chipBox.y + chipBox.height / 2);
      assert.strictEqual(await page.evaluate(() => document.activeElement.id), "source", "tapping a chip keeps focus (and the keyboard) in the editor");
      assert((await value(page)).endsWith(`    ${first}: `), `tapping inserts ${first}`);
      assert.strictEqual(await caret(page), (await value(page)).length);
      assert.deepStrictEqual(errors, []);
      await page.close();
    }
    // ---- iPhone-style screen: Safari doesn't resize the page for the keyboard, so the strip is lifted above it ----
    {
      const { devices } = require("playwright");
      const page = await browser.newPage({ ...devices["iPhone 13"] });
      const errors = []; page.on("pageerror", error => errors.push(error.message));
      // Pretend a 300px keyboard covers the bottom of the screen, as iOS reports through visualViewport.
      await page.addInitScript(() => { const fake = { offsetTop: 0, offsetLeft: 0, scale: 1, width: innerWidth, get height() { return innerHeight - 300; }, addEventListener() {}, removeEventListener() {} }; Object.defineProperty(window, "visualViewport", { get: () => fake, configurable: true }); });
      await page.goto(studioUrl); await page.waitForSelector("#run");
      await setSource(page, START);
      await page.keyboard.type("ti");
      assert(await open(page));
      const strip = await page.$eval("#assist", el => ({ bottom: el.getBoundingClientRect().bottom, keyboardTop: innerHeight - 300 }));
      assert(Math.abs(strip.bottom - strip.keyboardTop) < 2, `the strip sits on top of the keyboard (strip bottom ${strip.bottom}, keyboard top ${strip.keyboardTop})`);
      const chip = await (await page.$("#assist button")).boundingBox();
      const first = (await labels(page))[0];
      await page.touchscreen.tap(chip.x + chip.width / 2, chip.y + chip.height / 2);
      assert.strictEqual(await page.evaluate(() => document.activeElement.id), "source", "a tap keeps the editor focused");
      assert((await value(page)).endsWith(`    ${first}: `), "the tap inserts once");
      assert.deepStrictEqual(errors, []);
      await page.close();
    }
  } finally { await browser.close(); }
  console.log(`Studio autocomplete tests passed in Chromium ${version}: desktop menu, keyboard control, smart Enter, undo, quick fixes, the phone suggestion strip at 360px and 412px, and the strip above a simulated iOS keyboard.`);
})().catch(error => { console.error(error); process.exit(1); });
