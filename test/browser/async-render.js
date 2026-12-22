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
state promiseTypes = "waiting"
state parsed = "waiting"
state early = fetch("/data.json").then(r => r.json()).then(d => { early = d.length })
ready:
  setTimeout(() => { late = "changed" }, 20)
  fetch("/data.json").then(r => r.json()).then(d => { items = d })
  (async () => { const r = await fetch("/data.json"); const d = await r.json(); awaited = d.join("+") })()
  const id = setInterval(() => { ticks += 1; if (ticks === 3) clearInterval(id) }, 10)
  fetch("/missing").then(r => { if (!r.ok) throw new Error("bad") }).catch(() => { failed = "yes" })
  requestAnimationFrame(() => { frame = "drawn" })
  const request = fetch("/data.json")
  request.then(r => { const body = r.json(); promiseTypes = [request instanceof Promise, body instanceof Promise, request.then(() => 0) instanceof Promise, Object.prototype.toString.call(request)].join(" "); return body })
  fetch("/bad.json").then(r => r.json()).then(() => { parsed = "parsed" }).catch(() => { parsed = "caught" })
view:
  main:
    p#late: "{late}"
    p#items: "{items.join(',')}"
    p#awaited: "{awaited}"
    p#ticks: "{ticks}"
    p#failed: "{failed}"
    p#frame: "{frame}"
    p#early: "{early}"
    p#parsed: "{parsed}"
    p#types: "{promiseTypes}"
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
      if (pathname === "/bad.json") return route.fulfill({ contentType: "application/json", body: "{not json" });
      if (pathname === "/data.json") return route.fulfill({ contentType: "application/json", body: "[1,2,3]" });
      return route.fulfill({ status: 404, body: "missing" });
    });
    await page.goto("http://lynx.test/");
    const expected = { late: "changed", items: "1,2,3", awaited: "1+2+3", ticks: "3", failed: "yes", frame: "drawn", early: "3", parsed: "caught", types: "true true true [object Promise]" };
    for (const [id, text] of Object.entries(expected)) {
      await page.waitForFunction(([selector, want]) => document.querySelector(selector)?.textContent === want, ["#" + id, text], { timeout: 3000 })
        .catch(async () => assert.fail(`#${id} shows "${await page.textContent("#" + id)}", expected "${text}"`));
    }
    await page.waitForTimeout(200);
    assert.deepStrictEqual(errors, [], "the page should run without errors or unhandled rejections");

    // A rejected async timer callback has no caller to catch it, so LYNX reports it.
    const failing = LYNX.compile('page "Timer"\nstate n = 0\nready:\n  setTimeout(async () => { n = 1; throw new Error("timer failed") }, 0)\nview:\n  p#n: "{n}"', { generatorComment: false });
    await page.route("http://lynx.test/timer", route => route.fulfill({ contentType: "text/html", body: failing }));
    const consoleErrors = [];
    page.on("console", message => { if (message.type() === "error") consoleErrors.push(message.text()); });
    await page.goto("http://lynx.test/timer");
    await page.waitForFunction(() => document.getElementById("lynx-runtime-error")?.textContent.includes("timer failed"), null, { timeout: 3000 });
    assert.strictEqual(await page.textContent("#n"), "1", "the timer's state change should still render");
    assert(consoleErrors.some(text => text.includes("LYNX runtime error")), "the rejection should be logged");
  } finally {
    await browser.close();
  }
  console.log("Async rerender tests passed: setTimeout, setInterval, requestAnimationFrame, fetch with then, catch and await, no unhandled rejection for a caught failure, and a reported error for a failing async timer.");
})().catch(error => { console.error(error); process.exit(1); });
