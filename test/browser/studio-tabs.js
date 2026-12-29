"use strict";
// LYNX Studio tabs in a real browser (TheCodingKnyghtX/LYNX#18 step 2): tabs are kept in IndexedDB
// across a reload, the 0.3.x recovery copy moves over, Open takes several files, the ZIP downloads,
// and the tab strip fits a phone screen.
const assert = require("assert");
const fs = require("fs");
const os = require("os");
const path = require("path");
const zlib = require("zlib");

let chromium;
try { ({ chromium } = require("playwright")); }
catch (_) {
  if (process.env.CI) throw new Error("Playwright is required in CI. Run `npm ci` and `npx playwright install chromium`.");
  console.log("Skipping Studio tabs test: Playwright is not installed.");
  process.exit(0);
}

const studioUrl = "file://" + path.join(__dirname, "../../playground.html");
const tabNames = page => page.$$eval("#fileTabs .file-tab-name", els => els.map(el => el.textContent));
const activeTab = page => page.$eval("#fileTabs .file-tab.active .file-tab-name", el => el.textContent);
const ready = async page => { await page.waitForFunction(() => document.documentElement.dataset.workspace); return page.evaluate(() => document.documentElement.dataset.workspace); };

(async () => {
  const browser = await chromium.launch(process.env.LYNX_CHROMIUM_PATH ? { executablePath: process.env.LYNX_CHROMIUM_PATH } : {});
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "lynx-tabs-"));
  try {
    // Desktop: tabs survive a reload through IndexedDB.
    const context = await browser.newContext({ acceptDownloads: true, viewport: { width: 1280, height: 800 } });
    const page = await context.newPage();
    const errors = []; page.on("pageerror", error => errors.push(error.message));
    page.on("dialog", dialog => dialog.type() === "prompt" ? dialog.accept("club") : dialog.accept());
    // Start as Studio 0.3.x left things: one recovery copy in localStorage.
    await page.goto(studioUrl);
    await ready(page);
    await page.evaluate(() => { localStorage.setItem("lynx-studio-source-v1", 'page "Old"\nview:\n  title: "From 0.3"\n'); localStorage.setItem("lynx-studio-filename-v1", "old.lynx"); indexedDB.deleteDatabase("lynx-studio"); localStorage.removeItem("lynx-studio-workspace-v1"); });
    await page.reload();
    assert.strictEqual(await ready(page), "indexeddb", "Chromium keeps the tabs in IndexedDB, even from a file:// page");
    assert.deepStrictEqual(await tabNames(page), ["old.lynx •"], "the 0.3.x recovery copy becomes the first tab");

    await page.click("#newTab");
    assert.deepStrictEqual(await tabNames(page), ["old.lynx •", "untitled.lynx"]);
    await page.fill("#source", 'page "Second"\nview:\n  title: "Second tab"\n');
    await page.click("#fileName"); // rename, answered "club" by the dialog handler
    assert.strictEqual(await activeTab(page), "club.lynx •");
    await page.waitForFunction(() => document.querySelector("#htmlOutput").textContent.includes("Second tab"));
    await page.click("#fileTabs .file-tab:nth-child(1) .file-tab-name");
    assert((await page.inputValue("#source")).includes("From 0.3"), "switching shows the other file");

    // Open two files at once.
    fs.writeFileSync(path.join(dir, "home.lynx"), 'page "Home"\nview:\n  title: "Home page"\n');
    fs.writeFileSync(path.join(dir, "about.lynx"), 'page "About"\nview:\n  title: "About page"\n');
    await page.setInputFiles("#fileInput", [path.join(dir, "home.lynx"), path.join(dir, "about.lynx")]);
    await page.waitForFunction(() => document.querySelectorAll("#fileTabs .file-tab").length === 4);
    assert.deepStrictEqual(await tabNames(page), ["old.lynx •", "club.lynx •", "home.lynx", "about.lynx"]);
    await page.waitForFunction(() => document.querySelector("#htmlOutput").textContent.includes("About page"));

    // Reload: everything comes back from IndexedDB, with the same tab active.
    await page.click("#fileTabs .file-tab:nth-child(2) .file-tab-name");
    await page.waitForTimeout(200);
    await page.reload();
    assert.strictEqual(await ready(page), "indexeddb");
    assert.deepStrictEqual(await tabNames(page), ["old.lynx •", "club.lynx •", "home.lynx", "about.lynx"]);
    assert.strictEqual(await activeTab(page), "club.lynx •");
    assert.strictEqual(await page.inputValue("#source"), 'page "Second"\nview:\n  title: "Second tab"\n');
    assert.strictEqual(await page.evaluate(() => localStorage.getItem("lynx-studio-workspace-v1")), null, "with IndexedDB working, nothing goes to the localStorage fallback");

    // Download ZIP: one real download holding all four files.
    const [download] = await Promise.all([page.waitForEvent("download"), page.click("#downloadZip")]);
    assert.strictEqual(download.suggestedFilename(), "lynx-files.zip");
    const zipPath = path.join(dir, "out.zip"); await download.saveAs(zipPath);
    const zip = fs.readFileSync(zipPath); const end = zip.lastIndexOf(Buffer.from([0x50, 0x4b, 0x05, 0x06]));
    assert.strictEqual(zip.readUInt16LE(end + 10), 4, "the ZIP holds every open file");
    const firstNameLength = zip.readUInt16LE(26), firstSize = zip.readUInt32LE(22);
    assert.strictEqual(zip.slice(30, 30 + firstNameLength).toString(), "old.lynx");
    const firstData = zip.slice(30 + firstNameLength, 30 + firstNameLength + firstSize);
    assert.strictEqual(zlib.crc32(firstData), zip.readUInt32LE(14), "the first entry's CRC matches");
    assert(!(await tabNames(page)).some(name => name.endsWith("•")), "the ZIP counts as saving every file");

    // Close a tab; the neighbour becomes active.
    await page.click("#fileTabs .file-tab:nth-child(2) .file-tab-close");
    assert.deepStrictEqual(await tabNames(page), ["old.lynx", "home.lynx", "about.lynx"]);
    assert.strictEqual(await activeTab(page), "home.lynx");
    // An IndexedDB write that fails moves saving to localStorage. After a reload, the newer localStorage copy wins over the older IndexedDB one.
    await page.evaluate(() => { const put = IDBObjectStore.prototype.put; window.__restorePut = () => { IDBObjectStore.prototype.put = put; }; IDBObjectStore.prototype.put = function () { throw new DOMException("simulated", "QuotaExceededError"); }; });
    await page.fill("#source", 'page "Home"\nview:\n  title: "Saved after the failure"\n');
    await page.waitForFunction(() => (localStorage.getItem("lynx-studio-workspace-v1") || "").includes("Saved after the failure"));
    await page.evaluate(() => window.__restorePut());
    await page.reload();
    assert.strictEqual(await ready(page), "indexeddb");
    assert.strictEqual(await activeTab(page), "home.lynx •");
    assert((await page.inputValue("#source")).includes("Saved after the failure"), "the newest copy is restored after an IndexedDB write failed");
    assert.deepStrictEqual(errors, []);
    await context.close();

    // Phone: the tab strip scrolls inside the editor header instead of widening the page.
    const phone = await browser.newContext({ viewport: { width: 360, height: 740 }, hasTouch: true, isMobile: true });
    const small = await phone.newPage();
    const phoneErrors = []; small.on("pageerror", error => phoneErrors.push(error.message));
    await small.goto(studioUrl); await ready(small);
    for (let i = 0; i < 5; i++) await small.click("#newTab");
    const widths = await small.evaluate(() => ({ page: document.documentElement.scrollWidth, view: innerWidth, strip: document.querySelector("#fileTabs").scrollWidth, stripBox: document.querySelector("#fileTabs").clientWidth, plus: document.querySelector("#newTab").getBoundingClientRect().right }));
    assert(widths.page <= widths.view + 1, `the page shouldn't scroll sideways (${widths.page} > ${widths.view})`);
    assert(widths.strip > widths.stripBox, "six tabs overflow the strip, which scrolls");
    assert(widths.plus <= widths.view + 1, "the + button stays on screen");
    const active = await small.$eval("#fileTabs .file-tab.active", el => { const r = el.getBoundingClientRect(), s = el.parentElement.getBoundingClientRect(); return { left: r.left, right: r.right, sl: s.left, sr: s.right }; });
    assert(active.left >= active.sl - 1 && active.right <= active.sr + 1, "the new active tab is scrolled into view");
    assert.deepStrictEqual(phoneErrors, []);
    await phone.close();
  } finally { await browser.close(); fs.rmSync(dir, { recursive: true, force: true }); }
  console.log("Studio tabs browser tests passed in Chromium: IndexedDB reload, 0.3.x migration, rename, open several files, ZIP download, close, newest copy after a failed IndexedDB write, phone tab strip.");
})().catch(error => { console.error(error); process.exit(1); });
