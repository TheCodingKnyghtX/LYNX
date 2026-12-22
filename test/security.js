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

// Codex handoff on #22: blocks hidden under inline wrappers, and through a component slot.
assert.strictEqual(codeOf('page "x"\nview:\n  p: "a"\n    strong: "b"'), null);
assert.strictEqual(codeOf('page "x"\nview:\n  text: "a"\n    span: "s"\n      box: "b"'), "LNX525");
assert.strictEqual(codeOf('page "x"\nview:\n  p:\n    strong:\n      link: "l"\n        if true:\n          ul:'), "LNX525");
{
  const lead = 'page "x"\ncomponent Lead():\n  text:\n    slot:\nview:\n  Lead:\n';
  let error = null; try { LYNX.compile(lead + '    text: "inner"'); } catch (e) { error = e; }
  assert(error && error.code === "LNX525" && error.line === 7, "block slot content points at the caller's line");
  assert(/inside text: \(<p>\) in component Lead/.test(error.message), error.message);
  assert.strictEqual(codeOf(lead + '    strong: "inner"'), null);
  assert.strictEqual(codeOf(lead.replace("view:\n  Lead:\n", 'view:\n  Lead: "hello"')), null);
  assert.strictEqual(codeOf('page "x"\ncomponent Lead():\n  text:\n    span:\n      slot:\nview:\n  Lead:\n    box: "x"'), "LNX525");
  assert.strictEqual(codeOf('page "x"\ncomponent Inner():\n  text:\n    slot:\ncomponent Outer():\n  Inner:\n    slot:\nview:\n  Outer:\n    box: "x"'), "LNX525");
  assert.strictEqual(codeOf('page "x"\ncomponent Panel():\n  box:\n    slot:\nview:\n  Panel:\n    box: "x"'), null);
}

// Codex review on #23: only content that actually renders inside the paragraph counts.
// A nested component that drops its slot hides the forwarded block...
assert.strictEqual(codeOf('page "x"\ncomponent Ignore():\n  span: "fixed"\ncomponent Outer():\n  text:\n    Ignore:\n      slot:\nview:\n  Outer:\n    box: "not rendered"'), null);
// ...and an inline wrapper around the slot still puts the block inside the paragraph.
assert.strictEqual(codeOf('page "x"\ncomponent Wrap():\n  span:\n    slot:\nview:\n  text: "a"\n    Wrap:\n      box: "bad"'), "LNX525");
assert.strictEqual(codeOf('page "x"\ncomponent Wrap():\n  span:\n    slot:\ncomponent Lead():\n  text:\n    slot:\nview:\n  Lead:\n    Wrap:\n      box: "bad"'), "LNX525");
assert.strictEqual(codeOf('page "x"\ncomponent Wrap():\n  span:\n    slot:\nview:\n  text: "a"\n    Wrap:\n      strong: "ok"'), null);
// Unused components are still checked on their own.
assert.strictEqual(codeOf('page "x"\ncomponent Bad():\n  text: "a"\n    box: "b"\nview:\n  text: "x"'), "LNX525");

// A loop variable cannot shadow a reserved name such as event (found while prototyping #19).
assert.strictEqual(codeOf('page "x"\nstate items = [1]\nview:\n  each event in items:\n    button: "x"\n      on click:\n        log event'), "LNX528");
assert.strictEqual(codeOf('page "x"\nstate items = [1]\nview:\n  each item, window in items:\n    text: "x"'), "LNX528");
assert.strictEqual(codeOf('page "x"\nstate items = [1]\nview:\n  each item, i in items:\n    text: "{item}"'), null);

// 11. Literal braces and braces inside expressions (owner chose backslash escapes).
{
  const page = render('page "x"\nstate name = "Ada"\nstate level = "high"\nview:\n  main:\n    text: "Write \\{name\\} for {name}"\n    text: "{\'}\'} and { {low: 1, high: 3}[level] } and {`t-${name}`} and a{}b"\n    div: "x"\n      @title: "\\{{name}\\}"');
  assert(page.html.includes("<p>Write {name} for Ada</p>"), page.html);
  assert(page.html.includes("<p>} and 3 and t-Ada and a{}b</p>"), page.html);
  assert(page.html.includes('title="{Ada}"'), page.html);
  // Regex literals and comments containing quotes still work (Codex review on #23).
  assert(render('page "x"\nstate name = "Ada"\nview:\n  text: "{ /\'/.test(name) } { 1 /* \' */ + 2 }"').html.includes("<p>false 3</p>"));
  assert.strictEqual(codeOf('page "x"\nview:\n  text: "a } b"'), "LNX514");
  assert.strictEqual(codeOf('page "x"\nview:\n  text: "{\'unclosed}"'), "LNX514");
  // RFC 0002: text that compiled in 0.3 and has no \{ or \} keeps its 0.3 meaning.
  assert(render('page "x"\nstate name = "Ada"\nview:\n  text: "a {{name}} b"').html.includes("<p>a {Ada} b</p>"));
  assert(render('page "x"\nview:\n  text: "{{}} and }{"').html.includes("<p>{{}} and }{</p>"));
}

// 12. A fixed javascript: URL is allowed but warned about (LNXW03).
assert(LYNX.compileDetailed('page "x"\nview:\n  link: "go"\n    @href: " JavaScript:void(0)"').warnings.some(w => w.code === "LNXW03"));
assert(!LYNX.compileDetailed('page "x"\nview:\n  link: "go"\n    @href: "/javascript-guide"').warnings.length);

// 13. Plugin definition errors point at the use line, with a hint.
assert.throws(() => LYNX.compile('page "x"\nuse "bad"\nview:\n  text: "x"', { plugins: [{ name: "bad", aliases: { Bad: { tag: "div" } } }] }), e => e.code === "LNX702" && e.line === 2 && Boolean(e.hint));
assert.throws(() => LYNX.compile('page "x"\nuse "bad"\nview:\n  text: "x"', { plugins: [{ name: "bad", actions: { "x y": () => "" } }] }), e => e.code === "LNX703" && e.line === 2 && Boolean(e.hint));

// 14. Long chains of components give LNX527, not a stack overflow (LNX603).
{
  let source = 'page "x"\n';
  for (let i = 0; i < 1000; i++) source += `component C${i}():\n  ${i ? `C${i - 1}:` : 'text: "x"'}\n`;
  assert.strictEqual(codeOf(source + "view:\n  C999:"), "LNX527");
}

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

// LNX525 summarizes each component once, so shared components that fan out
// (each using the one before it twice) do not blow up the check.
{
  const chain = (leaf, n) => { let s = `page "x"\ncomponent C0():\n  ${leaf}\n`; for (let i = 1; i <= n; i++) s += `component C${i}():\n  C${i - 1}:\n  C${i - 1}:\n`; return s; };
  const started = Date.now();
  assert.doesNotThrow(() => LYNX.compile(chain('span: "a"', 60) + 'view:\n  text: "ok"\n'));
  assert.throws(() => LYNX.compile(chain('box: "b"', 60) + 'view:\n  text: "x"\n    C60:\n'), e => e.code === "LNX525" && e.line === 3);
  assert.ok(Date.now() - started < 1000, `fan-out components took ${Date.now() - started} ms`);
}

// The URL guard must exist before state initializers run: a state that calls
// an action with `go` used to hit "Cannot access '__url' before initialization".
{
  const html = LYNX.compile('page "x"\naction redirect():\n  go "/login"\nstate result = redirect()\nview:\n  text: "hi"\n');
  const script = html.match(/<script>([\s\S]*)<\/script>/)[1];
  const root = { innerHTML: "", querySelectorAll: () => [], addEventListener() {}, contains: () => false };
  const location = { href: "" };
  require("vm").runInNewContext(script, { window: { location, addEventListener() {} }, document: { getElementById: () => root, activeElement: null, addEventListener() {}, querySelectorAll: () => [] }, console, queueMicrotask: f => f(), requestAnimationFrame: f => f(), setTimeout, clearTimeout });
  assert.strictEqual(location.href, "/login");
}

// Second security review (Codex and Claude, PR #23).
// a. Loop variables can't shadow LYNX internals (__url, __esc, …) or JS keywords.
assert.strictEqual(codeOf('page "x"\nstate u = "/a"\nview:\n  each __url in [1]:\n    link: "a"\n      @href: {u}'), "LNX528");
assert.strictEqual(codeOf('page "x"\nview:\n  each item, __x in [1]:\n    text: "x"'), "LNX528");
assert.strictEqual(codeOf('page "x"\nview:\n  each class in [1]:\n    text: "x"'), "LNX528");
// b. Every element the HTML parser moves out of a paragraph is LNX525 (checked against Chromium).
for (const tag of ["dd", "dt", "li", "table", "tr", "td", "center", "xmp"]) assert.strictEqual(codeOf(`page "x"\nview:\n  text: "a"\n    ${tag}: "b"`), "LNX525", tag);
// c. The CLI refuses an output path that is a hard link to the source.
{
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "lynx-hardlink-"));
  const source = path.join(dir, "app.lynx"), linked = path.join(dir, "linked.html");
  fs.writeFileSync(source, 'page "x"\nview:\n  text: "hi"\n');
  fs.linkSync(source, linked);
  assert.throws(() => execFileSync(process.execPath, [path.join(__dirname, "../bin/lynx-cli.js"), "build", source, "-o", linked], { stdio: "pipe" }), e => e.status === 2);
  assert.strictEqual(fs.readFileSync(source, "utf8"), 'page "x"\nview:\n  text: "hi"\n');
  fs.rmSync(dir, { recursive: true, force: true });
}

// #24: bind can only set value or checked (LNX529), and style data can't add declarations.
for (const property of ["innerHTML", "outerHTML", "srcdoc", "href", "src", "className"]) assert.strictEqual(codeOf(`page "x"\nstate s = ""\nview:\n  input:\n    bind ${property}: s`), "LNX529", property);
for (const line of ["bind: s", "bind value: s", "bind value.trim.lazy: s", "bind checked: s"]) assert.strictEqual(codeOf(`page "x"\nstate s = ""\nview:\n  input:\n    ${line}`), null, line);
{
  const html = render('page "x"\nstate k = "color:red;display"\nstate c = "red;display:none"\nstate d = "blue"\nview:\n  div: "a"\n    @style: {{[k]: "none", fontSize: "2px", "--gap": "1px", "--2xl": "3px", "--_x": "4px", "--a;b": "5px"}}\n  div: "b"\n    @style: "color: {c}; background: {d}"').html;
  assert(html.includes('style="font-size:2px;--gap:1px;--2xl:3px;--_x:4px"'), html);
  assert(html.includes('style="color: ; background: blue"'), html);
}

// #36: the wrapped async functions are reserved, so a declaration can't hide them.
for (const name of ["fetch", "setTimeout", "setInterval", "requestAnimationFrame"]) {
  assert.throws(() => LYNX.compile(`page "x"\nstate ${name} = 1\nview:\n  text: "x"`), e => e.code === "LNX502", name);
  assert.throws(() => LYNX.compile(`page "x"\nstate n = 0\naction go(${name}):\n  n = 1\nview:\n  text: "x"`), e => e.code === "LNX521", name);
}

// #36: the async wrappers must not depend on globals LYNX code can shadow. State
// or actions named Promise, Reflect or Object compiled and ran on main, so they
// still must, on a page that never uses fetch or timers.
assert(render('page "x"\nstate Promise = "ready"\nview:\n  text: "{Promise}"').html.includes("ready"));
assert(render('page "x"\nstate Reflect = "r"\nstate Object = "o"\nview:\n  text: "{Reflect}{Object}"').html.includes("ro"));
assert(render('page "x"\nstate n = 1\naction Promise():\n  n = 2\nview:\n  text: "{n}"').html.includes("1"));

// #37: block content inside inline-only elements is LNX530, also through components
// and slots; a link may wrap blocks, and inline children stay fine.
const code530 = source => { try { LYNX.compile(source); return "ok"; } catch (e) { return e.code; } };
assert.strictEqual(code530('page "x"\nview:\n  button:\n    text: "Hi"'), "LNX530");
assert.strictEqual(code530('page "x"\nview:\n  label:\n    span:\n      box: "Hi"'), "LNX530");
assert.strictEqual(code530('page "x"\ncomponent B():\n  button:\n    slot:\nview:\n  B:\n    text: "Hi"'), "LNX530");
assert.strictEqual(code530('page "x"\ncomponent T():\n  text: "x"\nview:\n  strong:\n    T:'), "LNX530");
assert.strictEqual(code530('page "x"\nview:\n  text: "a"\n    span:\n      box: "Hi"'), "LNX525");
assert.strictEqual(code530('page "x"\nview:\n  link:\n    box: "Card"'), "ok");
assert.strictEqual(code530('page "x"\nview:\n  button: "Save"\n    span: "now"\n    strong: "!"'), "ok");

console.log("Security regression tests passed.");
