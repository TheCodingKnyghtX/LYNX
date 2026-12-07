"use strict";
const assert = require("assert");
const fs = require("fs");
const path = require("path");
const vm = require("vm");
const LYNX = require("../compiler/lynx.js");

function scriptOf(html) {
  const match = html.match(/<script>([\s\S]*?)<\/script>/i);
  assert(match); return match[1];
}
function element(attrs = {}) {
  return { attrs, listeners: {}, type: attrs.type || "button", tagName: (attrs.tagName || "BUTTON").toUpperCase(), value: "", checked: false,
    getAttribute(name) { return this.attrs[name] ?? null; }, addEventListener(name, fn) { this.listeners[name] = fn; }, focus() {}, setSelectionRange() {} };
}
function rootMock() {
  return { _html: "", elements: [], globalListeners: {},
    set innerHTML(value) { this._html = value; this.elements = [];
      for (const match of value.matchAll(/data-lynx-event-(\d+)/g)) this.elements.push(element({ [`data-lynx-event-${match[1]}`]: "" }));
      for (const match of value.matchAll(/data-lynx-bind=\"(\d+)\"/g)) this.elements.push(element({ "data-lynx-bind": match[1], tagName: "INPUT", type: "text" }));
    }, get innerHTML() { return this._html; },
    querySelector(selector) { const event = selector.match(/^\[data-lynx-event-(\d+)\]$/); if (event) return this.elements.find(x => Object.hasOwn(x.attrs, `data-lynx-event-${event[1]}`)) || null; const bind = selector.match(/^\[data-lynx-bind=\"(\d+)\"\]$/); if (bind) return this.elements.find(x => x.getAttribute("data-lynx-bind") === bind[1]) || null; return null; },
    querySelectorAll(selector) { if (selector === "[data-lynx-bind]") return this.elements.filter(x => x.getAttribute("data-lynx-bind") !== null); return []; },
    addEventListener() {}, dispatchEvent() { return true; }
  };
}
(async () => {
  assert.strictEqual(LYNX.version, "0.3.0");
  const source = fs.readFileSync(path.join(__dirname, "../examples/component-dashboard.lynx"), "utf8");
  const result = LYNX.compileDetailed(source);
  assert(result.html.includes("LYNX 0.3.0"));
  assert(result.html.includes("Created by a named action"));
  assert(result.html.includes("data-lynx-event-"));
  assert(result.html.includes("doubled = (count * 2)"));
  new Function(scriptOf(result.html));

  const root = rootMock();
  const body = { appendChild() {} };
  const documentMock = { getElementById(id) { return id === "lynx-root" ? root : null; }, activeElement: null, createElement() { return element(); }, body, addEventListener() {}, removeEventListener() {} };
  const windowMock = { location: { href: "" }, addEventListener() {}, removeEventListener() {} };
  vm.runInNewContext(scriptOf(result.html), { document: documentMock, window: windowMock, console, alert() {}, queueMicrotask, CustomEvent: function(name, data){ this.type=name; this.detail=data.detail; }, setTimeout, clearTimeout });
  assert(root.innerHTML.includes("Count: 1; doubled: 2"));
  assert(root.innerHTML.includes("Getting started"));
  const click = root.elements.find(x => x.listeners.click);
  assert(click, "click event should attach");
  click.listeners.click({ preventDefault(){}, stopPropagation(){}, target: click, currentTarget: click });
  await new Promise(resolve => setImmediate(resolve));
  assert(root.innerHTML.includes("Count: 2; doubled: 4"));

  const badExpr = LYNX.validate('page "Bad"\nstate x = (\nview:\n  text: "x"');
  assert.strictEqual(badExpr.ok, false);
  assert.strictEqual(badExpr.diagnostics[0].code, "LNX601");
  assert(badExpr.diagnostics[0].line === 2);
  assert.throws(() => LYNX.compile('page "Bad"\nview:\n  MissingComponent:'), error => error.code === "LNX506" && /Declare it/.test(error.hint));
  assert.throws(() => LYNX.compile('page "Bad"\nview:\n  field:\n    bind: missing'), error => error.code === "LNX512");
  assert.throws(() => LYNX.compile('page "Bad"\nview:\n  button: "x"\n    on click.passive.prevent:\n      log 1'), error => error.code === "LNX303");

  const formatted = LYNX.format('page "X"\nview:\n    main:\n        text: "Hi"   \n');
  assert(formatted.includes('  main:\n    text: "Hi"'));

  const forms = fs.readFileSync(path.join(__dirname, "../examples/events-and-forms.lynx"), "utf8");
  const formHtml = LYNX.compile(forms); new Function(scriptOf(formHtml));
  assert(formHtml.includes('modifiers: ["prevent"]'));
  assert(formHtml.includes('modifiers: ["trim","lazy"]'));
  const advanced = LYNX.compile('page "Advanced"\nstate width = 0\ncomponent Label(text = "Default"):\n  span: "{text}"\nview:\n  main:\n    on window resize.throttle(100):\n      set width = window.innerWidth\n    on document keydown.escape:\n      dispatch "close" with { width }\n    Label:');
  new Function(scriptOf(advanced));
  assert(advanced.includes('target: "window"'));
  assert(advanced.includes('target: "document"'));
  assert(advanced.includes('throttle: 100'));
  assert(advanced.includes('__dispatch("close", { width }, __currentEvent'));
  assert(advanced.includes('__esc(text)'));

  let formattedError;
  try { LYNX.compile('page "Bad"\nview:\n  button: "x"\n    on click.unknown:\n      log 1'); } catch (error) { formattedError = error.format('bad.lynx'); }
  assert(formattedError.includes('bad.lynx:4:'));
  assert(formattedError.includes('LNX302'));
  assert(formattedError.includes('hint:'));

  // 0.2.1 regression coverage.
  assert.throws(() => LYNX.compile('page "Bad"\ncomponent Box():\n  div:\n    slot:\nview:\n  Box:\n    on click:\n      log 1'), error => error.code === "LNX519");
  assert.throws(() => LYNX.compile('page "Bad"\nstate class = 1\nview:\n  text: "x"'), error => error.code === "LNX502");
  assert.throws(() => LYNX.compile('page "Bad"\nview:\n  button: "x"\n    on click.debounce(10).throttle(10):\n      log 1'), error => error.code === "LNX305");
  const inlineComponent = LYNX.compile('page "Inline"\ncomponent Box():\n  div:\n    slot:\nview:\n  Box: "Inline slot"');
  assert(inlineComponent.includes('Inline slot'));

  const onceSource = 'page "Once"\nstate count = 0\nview:\n  button: "{count}"\n    on click.once:\n      increment count';
  const onceHtml = LYNX.compile(onceSource);
  const onceRoot = rootMock();
  const onceDocument = { getElementById(id) { return id === "lynx-root" ? onceRoot : null; }, activeElement: null, createElement() { return element(); }, body, addEventListener() {}, removeEventListener() {} };
  vm.runInNewContext(scriptOf(onceHtml), { document: onceDocument, window: windowMock, console, alert() {}, queueMicrotask, CustomEvent: function(name, data){ this.type=name; this.detail=data.detail; }, setTimeout, clearTimeout });
  let onceButton = onceRoot.elements.find(x => x.listeners.click);
  onceButton.listeners.click({ preventDefault(){}, stopPropagation(){}, target: onceButton, currentTarget: onceButton, cancelable:true });
  await new Promise(resolve => setImmediate(resolve));
  assert(onceRoot.innerHTML.includes(">1</button>"));
  onceButton = onceRoot.elements.find(x => x.listeners.click);
  onceButton.listeners.click({ preventDefault(){}, stopPropagation(){}, target: onceButton, currentTarget: onceButton, cancelable:true });
  await new Promise(resolve => setImmediate(resolve));
  assert(onceRoot.innerHTML.includes(">1</button>"), ".once should remain consumed after rerender");

  console.log("LYNX 0.3.0 tests passed.");
})().catch(error => { console.error(error && error.format ? error.format("test.lynx") : error); process.exit(1); });
