"use strict";
// State changed in setTimeout, setInterval, requestAnimationFrame and fetch
// callbacks must rerender the page (#36). Served from a fake origin so fetch works.
const assert = require("assert");
const { chromium } = require("playwright");
const LYNX = require("../../compiler/lynx.js");

const source = `page "Async"
state items = []
state awaited = "waiting"
state ticks = 0
state failed = "no"
state frame = "waiting"
state late = "waiting"
state early = fetch("/data.json").then(r => r.json()).then(d => { early = d.length })
ready:
  setTimeout(() => { late = "changed" }, 20)
  fetch("/data.json").then(r => r.json()).then(d => { items = d })
  (async () => { const r = await fetch("/data.json"); const d = await r.json(); awaited = d.join("+") })()
  const id = setInterval(() => { ticks += 1; if (ticks === 3) clearInterval(id) }, 10)
  fetch("/missing").then(r => { if (!r.ok) throw new Error("bad") }).catch(() => { failed = "yes" })
  requestAnimationFrame(() => { frame = "drawn" })
view:
  main:
    p#late: "{late}"
    p#items: "{items.join(',')}"
    p#awaited: "{awaited}"
    p#ticks: "{ticks}"
    p#failed: "{failed}"
    p#frame: "{frame}"
    p#early: "{early}"
`;

(async () => {
  const html = LYNX.compile(source, { generatorComment: false });
  const browser = await chromium.launch(process.env.LYNX_CHROMIUM_PATH ? { executablePath: process.env.LYNX_CHROMIUM_PATH } : {});
  try {
    const page = await browser.newPage();
    const errors = [];
    page.on("pageerror", error => errors.push(error.message));
    await page.route("http://lynx.test/**", route => {
      const { pathname } = new URL(route.request().url());
      if (pathname === "/") return route.fulfill({ contentType: "text/html", body: html });
      if (pathname === "/data.json") return route.fulfill({ contentType: "application/json", body: "[1,2,3]" });
      return route.fulfill({ status: 404, body: "missing" });
    });
    await page.goto("http://lynx.test/");
    const expected = { late: "changed", items: "1,2,3", awaited: "1+2+3", ticks: "3", failed: "yes", frame: "drawn", early: "3" };
    for (const [id, text] of Object.entries(expected)) {
      await page.waitForFunction(([selector, want]) => document.querySelector(selector)?.textContent === want, ["#" + id, text], { timeout: 3000 })
        .catch(async () => assert.fail(`#${id} shows "${await page.textContent("#" + id)}", expected "${text}"`));
    }
    assert.deepStrictEqual(errors, [], "the page should run without errors");
  } finally {
    await browser.close();
  }
  console.log("Async rerender tests passed: setTimeout, setInterval, requestAnimationFrame, fetch with then, catch and await.");
})().catch(error => { console.error(error); process.exit(1); });
