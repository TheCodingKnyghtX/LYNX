"use strict";
// Security and robustness regressions from the 0.4.0 bug hunt (#19).
// Each block names the problem it guards against.
const assert = require("assert");
const fs = require("fs");
const os = require("os");
const path = require("path");
const vm = require("vm");
const { execFileSync } = require("child_process");
const LYNX = require("../compiler/lynx.js");

// Run a compiled page against a tiny fake DOM and return the root's HTML.
function render(source) {
  const html = LYNX.compile(source);
  const script = html.match(/<script>([\s\S]*?)<\/script>/i)[1];
  const root = { innerHTML: "", querySelector: () => null, querySelectorAll: () => [], dispatchEvent() { return true; } };
  const warnings = [];
  const document = { getElementById: id => (id === "lynx-root" ? root : null), activeElement: null, createElement: () => ({ setAttribute() {}, appendChild() {} }), body: { appendChild() {} }, addEventListener() {}, removeEventListener() {} };
  const window = { location: { href: "" }, addEventListener() {}, removeEventListener() {} };
  vm.runInNewContext(script, { document, window, console: { log() {}, warn: (...a) => warnings.push(a.join(" ")), error() {} }, alert() {}, queueMicrotask: f => f(), CustomEvent: function () {}, setTimeout, clearTimeout });
  return { html: root.innerHTML, warnings, window };
}
const codeOf = source => { try { LYNX.compile(source); return null; } catch (error) { return error.code; } };

// 1. Dynamic URL attributes cannot carry javascript: or vbscript: URLs, including
//    the spellings browsers still accept (mixed case, tabs, leading spaces).
for (const url of ["javascript:alert(1)", "JaVaScRiPt:alert(1)", "java\tscript:alert(1)", "  javascript:alert(1)", "\u0001javascript:alert(1)", "vbscript:msgbox(1)"]) {
  for (const attribute of ["href", "src", "action", "formaction"]) {
    const page = render(`page "x"\nstate v = ${JSON.stringify(url)}\nview:\n  div: "x"\n    @${attribute}: {v}`);
    assert(page.html.includes(`${attribute}="about:blank#blocked"`), `${JSON.stringify(url)} in @${attribute} must be blocked`);
    assert(page.warnings.some(w => w.includes("LYNX blocked an unsafe URL")), "a blocked URL should log a warning");
  }
}
// Ordinary URLs, including interpolated ones, are untouched.
assert(render('page "x"\nstate id = 7\nview:\n  link: "go"\n    @href: "/items/{id}?q=a&b=c"').html.includes('href="/items/7?q=a&amp;b=c"'));
assert(render('page "x"\nstate v = "https://example.com/a"\nview:\n  link: "go"\n    @href: {v}').html.includes('href="https://example.com/a"'));
assert(render('page "x"\nstate v = "mailto:a@example.com"\nview:\n  link: "go"\n    @href: {v}').html.includes('href="mailto:a@example.com"'));
// A false/null value still omits the attribute.
assert(!render('page "x"\nstate v = null\nview:\n  link: "go"\n    @href: {v}').html.includes("href"));

// 2. go also refuses javascript: URLs.
{
  const source = 'page "x"\nstate v = "javascript:alert(1)"\nready:\n  go v\nview:\n  text: "x"';
  const page = render(source);
  assert.strictEqual(page.window.location.href, "about:blank#blocked");
}

// 3. Event-handler attributes and srcdoc cannot take dynamic values: the browser
//    would run the data as code or HTML. Fixed text stays allowed.
assert.strictEqual(codeOf('page "x"\nstate v = "x"\nview:\n  button: "x"\n    @onclick: {v}'), "LNX526");
assert.strictEqual(codeOf('page "x"\nstate v = "x"\nview:\n  img:\n    @onerror: "a{v}"'), "LNX526");
assert.strictEqual(codeOf('page "x"\nstate v = "x"\nview:\n  iframe:\n    @srcdoc: {v}'), "LNX526");
assert.strictEqual(codeOf('page "x"\nview:\n  iframe:\n    @srcdoc: "<p>fixed</p>"'), null);
// Every on<letters> name is treated as an event handler, as HTML sanitizers do,
// because browsers keep adding new event attributes.
assert.strictEqual(codeOf('page "x"\nstate v = "x"\nview:\n  div: "x"\n    @onfuturething: {v}'), "LNX526");
assert.strictEqual(codeOf('page "x"\nstate v = "x"\nview:\n  div: "x"\n    @data-on: {v}'), null);

// 4. A dynamic style object value cannot smuggle in extra declarations.
{
  const page = render('page "x"\nstate v = "red;background-image:url(https://example.com/t)"\nview:\n  div: "x"\n    @style: {{color: v, margin: "0"}}');
  assert(page.html.includes('style="margin:0"'), page.html);
}

// 5. Lines with long runs of spaces compile in linear time (the trailing-space
//    check used to backtrack quadratically: 100,000 spaces took about 4 s).
{
  const start = Date.now();
  LYNX.validate('page "x"\nview:\n  text: "{' + " ".repeat(200000) + '"');
  LYNX.compile('page "x"\nview:\n' + " ".repeat(200000) + 'text: "x"');
  assert(Date.now() - start < 1500, `long space runs took ${Date.now() - start} ms`);
}

// 6. Absurdly deep nesting is a clear error instead of a stack overflow (LNX999).
{
  let source = 'page "x"\nview:\n';
  for (let i = 0; i < 3000; i++) source += "  ".repeat(i + 1) + "div:\n";
  assert.strictEqual(codeOf(source), "LNX110");
  let ok = 'page "x"\nview:\n';
  for (let i = 0; i < 150; i++) ok += "  ".repeat(i + 1) + "div:\n";
  assert.strictEqual(codeOf(ok + "  ".repeat(151) + 'text: "deep"'), null);
}

// 7. A tab inside text is not indentation; a tab in the indentation still is.
assert(LYNX.compile('page "x"\nview:\n  text: "a\tb"').includes("a\tb"));
assert.strictEqual(codeOf('page "x"\nview:\n \ttext: "a"'), "LNX101");

// 8. Invisible Unicode line separators give a clear error instead of LNX309/LNX602.
assert.strictEqual(codeOf('page "x"\nview:\n  text: "a\u2028b"'), "LNX111");
assert.strictEqual(codeOf('page "x"\naction go():\n  log "a\u2029b"\nview:\n  text: "x"'), "LNX111");

// 9. Block elements inside text:, title: and subtitle: (#22).
assert.strictEqual(codeOf('page "x"\nview:\n  text: "a"\n    text: "b"'), "LNX525");
assert.strictEqual(codeOf('page "x"\nview:\n  title: "a"\n    box: "b"'), "LNX525");
assert.strictEqual(codeOf('page "x"\nview:\n  subtitle:\n    if true:\n      section: "b"'), "LNX525");
assert.strictEqual(codeOf('page "x"\ncomponent Card():\n  box: "x"\nview:\n  text: "a"\n    Card:'), "LNX525");
assert.strictEqual(codeOf('page "x"\nview:\n  p:\n    each i in [1]:\n      ul:'), "LNX525");
// Inline children, attributes, events and inline components are fine.
assert.strictEqual(codeOf('page "x"\nstate n = 0\ncomponent Tag(t):\n  span: "{t}"\nview:\n  text: "Read "\n    @class: "lead"\n    link: "more"\n      @href: "/more"\n    strong: "now"\n    Tag:\n      prop t: "new"\n    on click:\n      increment n'), null);

// Component names are not HTML tags: a component called P or H1 may hold blocks,
// and an inline component called Div is fine inside text: (Codex review on #23).
assert.strictEqual(codeOf('page "x"\ncomponent P():\n  div:\n    slot:\nview:\n  P:\n    div: "x"'), null);
assert.strictEqual(codeOf('page "x"\ncomponent H1():\n  section:\n    slot:\nview:\n  H1:\n    text: "x"'), null);
assert.strictEqual(codeOf('page "x"\ncomponent Div():\n  span: "x"\nview:\n  text: "a"\n    Div:'), null);
assert.strictEqual(codeOf('page "x"\ncomponent Div():\n  box: "x"\nview:\n  text: "a"\n    Div:'), "LNX525");

// 10. The CLI refuses to overwrite its own source file with HTML.
{
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "lynx-security-"));
  const input = path.join(dir, "app.lynx"), source = 'page "x"\nview:\n  text: "x"\n';
  fs.writeFileSync(input, source);
  const cli = path.join(__dirname, "../bin/lynx-cli.js");
  for (const output of [input, path.join(dir, "sub", "..", "app.lynx")]) {
    assert.throws(() => execFileSync(process.execPath, [cli, "build", input, "-o", output], { stdio: "pipe" }), e => e.status === 2 && /Refusing to overwrite the source file/.test(e.stderr));
    assert.strictEqual(fs.readFileSync(input, "utf8"), source);
  }
  assert.throws(() => execFileSync(process.execPath, [cli, "build", path.join(dir, "missing.lynx")], { stdio: "pipe" }), e => e.status === 1 && /file or folder not found/.test(e.stderr));
  fs.rmSync(dir, { recursive: true, force: true });
}

console.log("Security regression tests passed.");
