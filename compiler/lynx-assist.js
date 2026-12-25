// LYNX editor help: autocomplete suggestions and quick fixes.
// Used by LYNX Studio and meant to be reused by the VS Code extension.
// It never compiles code; it reads the source text around the cursor and the
// compiler's word lists (LYNX.vocabulary()).
(function (root, factory) {
  const api = factory(root);
  if (typeof module === "object" && module.exports) module.exports = api;
  else root.LYNXAssist = api;
})(typeof globalThis !== "undefined" ? globalThis : this, function (root) {
  "use strict";

  const LYNX = typeof module === "object" && module.exports ? require("./lynx.js") : root.LYNX;
  const VOCAB = LYNX.vocabulary();

  const EVENTS = ["click", "input", "change", "submit", "keydown", "keyup", "focus", "blur", "dblclick", "contextmenu",
    "mouseenter", "mouseleave", "mousedown", "mouseup", "pointerdown", "pointerup", "pointermove", "scroll", "resize", "load", "toggle"];
  const ATTRIBUTES = ["class", "id", "href", "src", "alt", "type", "placeholder", "value", "name", "disabled", "checked", "title", "for",
    "target", "rel", "style", "role", "aria-label", "min", "max", "step", "required", "readonly", "autofocus", "width", "height", "lang", "hidden", "tabindex"];
  const CSS_PROPERTIES = ["background", "background-color", "border", "border-radius", "box-shadow", "color", "cursor", "display", "flex",
    "flex-direction", "flex-wrap", "align-items", "justify-content", "gap", "grid-template-columns", "grid-template-rows", "font-family",
    "font-size", "font-weight", "line-height", "letter-spacing", "text-align", "text-decoration", "height", "width", "max-width", "min-height",
    "margin", "margin-top", "margin-bottom", "padding", "padding-top", "padding-bottom", "opacity", "overflow", "position", "top", "right",
    "bottom", "left", "z-index", "transform", "transition", "outline", "list-style", "white-space"];
  const CSS_VALUES = {
    display: ["flex", "grid", "block", "inline-block", "inline", "none"], position: ["relative", "absolute", "fixed", "sticky"],
    "flex-direction": ["row", "column"], "align-items": ["center", "start", "end", "stretch"], "justify-content": ["center", "space-between", "space-around", "start", "end"],
    "text-align": ["left", "center", "right"], cursor: ["pointer", "default", "not-allowed"], overflow: ["hidden", "auto", "scroll"],
    "font-weight": ["400", "600", "700", "bold"], "font-family": ["system-ui, sans-serif", "Georgia, serif", "ui-monospace, monospace"]
  };
  // Element suggestions are ordered by how often a beginner needs them: common HTML first (tier 0), other HTML next (tier 1),
  // then SVG drawing parts, MathML, outdated or experimental tags and page-level tags last (tier 2). Inside an svg: block,
  // SVG parts move up to tier 0.
  const COMMON_ELEMENTS = new Set(("main header footer nav section article aside div span p h1 h2 h3 h4 h5 h6 a img button input label " +
    "form select option textarea ul ol li table thead tbody tfoot tr th td strong em small br hr code pre blockquote figure figcaption " +
    "video audio iframe details summary dialog time mark canvas svg progress meter fieldset legend picture source caption dl dt dd " +
    "b i sub sup datalist optgroup").split(" "));
  const SVG_PARTS = new Set(("g path circle ellipse line polyline polygon rect text tspan defs use symbol lineargradient radialgradient " +
    "stop clippath mask pattern image foreignobject marker filter desc animate animatemotion animatetransform set mpath metadata view " +
    "switch discard").split(" "));
  const RARE_ELEMENTS = new Set(("math mi mn mo ms mspace mtext mrow mfrac msqrt mroot mstyle merror mpadded mphantom menclose msub " +
    "msup msubsup munder mover munderover mmultiscripts mprescripts mtable mtr mtd semantics annotation annotation-xml selectedcontent " +
    "fencedframe acronym big font nobr strike tt marquee noembed html head body base meta link script style title noscript param").split(" "));
  const MATHML = new Set(("math mi mn mo ms mspace mtext mrow mfrac msqrt mroot mstyle merror mpadded mphantom menclose msub msup " +
    "msubsup munder mover munderover mmultiscripts mprescripts mtable mtr mtd semantics annotation annotation-xml").split(" "));
  const isSvgPart = name => SVG_PARTS.has(name) || (/^fe/.test(name) && !RARE_ELEMENTS.has(name));
  // Inside svg: (and not inside its foreignobject), SVG parts rank ahead of everything else (tier -1).
  function elementTier(name, inSvg) {
    if (isSvgPart(name)) return inSvg ? -1 : 2;
    if (COMMON_ELEMENTS.has(name)) return 0;
    return RARE_ELEMENTS.has(name) ? 2 : 1;
  }
  function elementDetail(name) {
    if (isSvgPart(name)) return "SVG";
    if (MATHML.has(name)) return "MathML";
    return "HTML";
  }
  // The nearest svg or foreignobject ancestor decides: SVG parts are expected under svg:, HTML again under foreignobject:.
  function insideSvg(chain) {
    for (const line of chain) {
      const m = line.text.match(/^([a-z][\w-]*)(?:[.#][\w-]+)*:/);
      if (!m) continue;
      if (m[1] === "svg") return true;
      if (m[1] === "foreignobject") return false;
    }
    return false;
  }

  const KEY_EVENT = /^key(?:down|up|press)$/i;
  const BUTTON_EVENT = /^(?:click|dblclick|auxclick|contextmenu|mouse(?:down|up)|pointer(?:down|up))$/i;

  // ---- reading the source ----
  function parseLines(source) {
    return source.replace(/\r\n?/g, "\n").split("\n").map(raw => ({ raw, indent: raw.length - raw.trimStart().length, text: raw.trim() }));
  }

  // Parameters of an action or component header, split like the compiler does (commas inside
  // strings, brackets and calls don't count). Returns [{ name, optional }].
  function headerParams(text) {
    const open = text.indexOf("("), close = text.lastIndexOf(")");
    if (open < 0 || close < open) return [];
    const inner = text.slice(open + 1, close), parts = []; let current = "", depth = 0, quote = null;
    for (let i = 0; i < inner.length; i += 1) {
      const ch = inner[i];
      if (quote) { current += ch; if (ch === "\\") { current += inner[i + 1] || ""; i += 1; } else if (ch === quote) quote = null; continue; }
      if (ch === '"' || ch === "'" || ch === "`") { quote = ch; current += ch; continue; }
      if ("([{".includes(ch)) depth += 1; else if (")]}".includes(ch)) depth -= 1;
      if (ch === "," && depth === 0) { parts.push(current); current = ""; } else current += ch;
    }
    parts.push(current);
    return parts.map(p => p.trim().match(/^([A-Za-z_$][\w$]*)\s*(=)?/)).filter(Boolean).map(m => ({ name: m[1], optional: Boolean(m[2]) }));
  }

  // Names the file declares, so suggestions can offer them.
  function declarations(lines) {
    const out = { states: [], computed: [], actions: [], components: new Map(), classes: new Set(), plugins: [] };
    let inStyles = false;
    for (const line of lines) {
      if (!line.text || line.text.startsWith("//")) continue;
      if (line.indent === 0) inStyles = line.text === "styles:";
      let m;
      if (line.indent === 0 && (m = line.text.match(/^state\s+([A-Za-z_$][\w$]*)/))) out.states.push(m[1]);
      else if (line.indent === 0 && (m = line.text.match(/^computed\s+([A-Za-z_$][\w$]*)/))) out.computed.push(m[1]);
      else if (line.indent === 0 && (m = line.text.match(/^action\s+([A-Za-z_$][\w$]*)\s*\(/))) out.actions.push({ name: m[1], params: headerParams(line.text).map(p => p.name).join(", ") });
      else if (line.indent === 0 && (m = line.text.match(/^component\s+([A-Z][\w$]*)/))) {
        out.components.set(m[1], headerParams(line.text));
      } else if (line.indent === 0 && (m = line.text.match(/^use:?\s+["']([\w-]+)["']/))) out.plugins.push(m[1]);
      if (inStyles && line.indent > 0) for (const c of line.text.matchAll(/\.([A-Za-z_][\w-]*)/g)) if (/:\s*$/.test(line.text) || line.text.startsWith(".")) out.classes.add(c[1]);
    }
    return out;
  }

  // Lines that own the cursor line, nearest first.
  function ancestors(lines, row, indent) {
    const out = []; let limit = indent;
    for (let i = row - 1; i >= 0 && limit > 0; i -= 1) {
      const line = lines[i];
      if (!line.text || line.text.startsWith("//")) continue;
      if (line.indent < limit) { out.push(line); limit = line.indent; }
    }
    return out;
  }

  // Is the cursor inside an unfinished {expression}? Strings inside the braces are skipped.
  function insideExpression(text) {
    let depth = 0, quote = null;
    for (let i = 0; i < text.length; i += 1) {
      const ch = text[i];
      if (ch === "\\") { i += 1; continue; }
      if (quote) { if (ch === quote) quote = null; continue; }
      if (depth > 0 && (ch === '"' || ch === "'" || ch === "`")) { quote = ch; continue; }
      if (ch === "{") depth += 1; else if (ch === "}" && depth > 0) depth -= 1;
    }
    return depth > 0 && !quote;
  }
  function insideString(text) {
    let quote = null;
    for (let i = 0; i < text.length; i += 1) { const ch = text[i]; if (ch === "\\") { i += 1; continue; } if (quote) { if (ch === quote) quote = null; } else if (ch === '"' || ch === "'") quote = ch; }
    return Boolean(quote);
  }

  // ---- building suggestions ----
  const item = (label, kind, detail, insert, cursor) => ({ label, kind, detail: detail || "", insert: insert === undefined ? label : insert, cursor: cursor === undefined ? null : cursor });
  const words = (list, kind, detail) => list.map(x => item(x, kind, detail));

  function expressionNames(ctx) {
    const out = [...words(ctx.decl.states, "state", "state"), ...words(ctx.decl.computed, "computed", "computed"), ...ctx.decl.actions.map(a => item(a.name, "action", `action(${a.params})`, `${a.name}()`, a.params.trim() ? a.name.length + 1 : null))];
    for (const name of ctx.scope) out.unshift(item(name, "variable", "in scope"));
    if (ctx.inEvent) out.push(item("event", "variable", "the browser event"));
    out.push(...words(["true", "false", "null"], "keyword"));
    return out;
  }

  function viewLineStart(ctx) {
    const indent = " ".repeat(ctx.indent + 2);
    const out = [
      item("if", "keyword", "show when true", "if :", 3), item("else:", "keyword"), item("else if", "keyword", "", "else if :", 8),
      item("each", "keyword", "repeat for a list", "each item in :", 13), item("on", "keyword", "handle an event", "on "),
      item("bind", "keyword", "two-way value", "bind value: "), item("@", "keyword", "attribute", "@")
    ];
    if (ctx.componentUse) out.push(...ctx.componentUse.map(p => item("prop " + p.name, "prop", p.optional ? "optional prop" : "required prop", `prop ${p.name}: `)));
    if (ctx.inComponent) out.push(item("slot:", "keyword", "where children go"));
    for (const [name, params] of ctx.decl.components) {
      const required = params.filter(p => !p.optional);
      out.push(item(name, "component", "component", required.length ? `${name}:\n` + required.map(p => `${indent}prop ${p.name}: `).join("\n") : `${name}:`, required.length ? name.length + 2 + indent.length + 5 + required[0].name.length + 2 : null));
    }
    out.push(...VOCAB.aliases.map(x => item(x, "alias", "LYNX alias", `${x}: `)));
    const html = VOCAB.elements.filter(x => !VOCAB.aliases.includes(x));
    out.push(...html.map(x => Object.assign(item(x, "element", elementDetail(x), `${x}: `), { tier: elementTier(x, ctx.inSvg) })));
    return out;
  }

  function topLevelItems() {
    return [
      item("page", "keyword", "browser title", 'page ""', 6), item("lang", "keyword", "document language", 'lang "en"'),
      item("use", "keyword", "load a plugin", 'use ""', 5), item("state", "keyword", "changing value", "state  = ", 6),
      item("computed", "keyword", "derived value", "computed  = ", 9), item("action", "keyword", "reusable behavior", "action ():", 7),
      item("component", "keyword", "reusable view", "component ():", 10), item("styles:", "keyword", "CSS rules"),
      item("ready:", "keyword", "runs once at start"), item("view:", "keyword", "page structure")
    ];
  }

  function actionLineStart(ctx) {
    const out = [];
    const snippets = { set: "set  = ", toggle: "toggle ", increment: "increment ", decrement: "decrement ", append: "append  to ", remove: "remove  from ", clear: "clear ", show: "show ", log: "log ", go: "go ", dispatch: "dispatch ", prevent: "prevent", stop: "stop" };
    const cursors = { set: 4, append: 7, remove: 7 };
    for (const word of VOCAB.actionWords) out.push(item(word, "action", "built-in", snippets[word] || word + " ", cursors[word]));
    out.push(...ctx.decl.actions.map(a => item(a.name, "action", `action(${a.params})`, `${a.name}()`, a.params.trim() ? a.name.length + 1 : null)));
    return out;
  }

  // What can go at the cursor. Returns { from, to, items } where from..to is the text the
  // chosen item replaces, or null when nothing fits.
  function complete(source, cursor, options = {}) {
    source = String(source || ""); cursor = Math.max(0, Math.min(source.length, cursor == null ? source.length : cursor));
    const lineStart = source.lastIndexOf("\n", cursor - 1) + 1;
    const lineEndAt = source.indexOf("\n", cursor);
    const before = source.slice(lineStart, cursor);
    const after = source.slice(cursor, lineEndAt < 0 ? source.length : lineEndAt);
    const lines = parseLines(source);
    const row = source.slice(0, lineStart).split("\n").length - 1;
    const indent = before.length - before.trimStart().length;
    const typed = before.trimStart();
    if (typed.startsWith("//")) return null;
    const chain = ancestors(lines, row, typed ? indent : Math.max(indent, 1));
    const top = chain.length ? chain[chain.length - 1] : null;
    const decl = declarations(lines);
    const ctx = { decl, indent, scope: [], inEvent: false, inComponent: false, componentUse: null, inSvg: insideSvg(chain) };
    let section = "top";
    if (top) {
      if (top.text === "view:") section = "view";
      else if (/^component\s/.test(top.text)) { section = "view"; ctx.inComponent = true; ctx.scope.push(...headerParams(top.text).map(p => p.name)); }
      else if (top.text === "styles:") section = "styles";
      else if (top.text === "ready:") section = "actions";
      else if (/^action\s/.test(top.text)) { section = "actions"; ctx.scope.push(...headerParams(top.text).map(p => p.name)); }
    }
    if (section === "view") {
      for (let i = 0; i < chain.length; i += 1) {
        const line = chain[i]; let m;
        if (/^on\s/.test(line.text)) { if (i === 0 || chain.slice(0, i).every(x => !/^on\s/.test(x.text))) { section = "actions"; ctx.inEvent = true; } }
        if ((m = line.text.match(/^each\s+([A-Za-z_$][\w$]*)(?:\s*,\s*([A-Za-z_$][\w$]*))?\s+in\s/))) ctx.scope.push(m[1], m[2] || "index");
      }
      const parent = chain[0];
      const parentName = parent && (parent.text.match(/^([A-Z][\w$]*)(?:[.#][\w-]+)*:\s*$/) || [])[1];
      if (parentName && decl.components.has(parentName)) ctx.componentUse = decl.components.get(parentName);
    }

    const result = (from, list, prefix, forced, identifier = false) => {
      const filtered = rank(list, prefix);
      if (!filtered.length) return null;
      if (!forced && !options.force && filtered.length === 1 && filtered[0].label === prefix) return null;
      return { from, to: cursor + wordTail(after, identifier), identifier, items: filtered.slice(0, options.limit || 40) };
    };
    const wordAt = (re = /[A-Za-z_$][\w$-]*$/) => { const m = before.match(re); return m ? m[0] : ""; };

    // Inside {expression}: names from this file.
    if (insideExpression(before) || (section === "actions" && typed && !/^[a-z]*$/.test(typed) && !insideString(before)) || (section !== "styles" && /^(?:if|else\s+if)\s+[^:]*$/.test(typed)) || /^each\s+\S.*\s+in\s+[^:]*$/.test(typed)) {
      if (insideString(before) && !insideExpression(before)) return null;
      const actionWord = section === "actions" && typed.match(/^(set|toggle|increment|decrement|clear)\s+([\w$]*)$/);
      if (actionWord) { const w = actionWord[2]; return result(cursor - w.length, words([...decl.states, ...ctx.scope.filter(x => decl.states.includes(x))], "state", "state"), w, true, true); }
      const appendTo = section === "actions" && typed.match(/^(?:append|remove)\s+.+\s+(?:to|from)\s+([\w$]*)$/);
      if (appendTo) return result(cursor - appendTo[1].length, words(decl.states, "state", "state"), appendTo[1], true, true);
      if (/\.\s*[\w$]*$/.test(before)) return null; // a property of something: we don't know its shape
      const w = wordAt(/[A-Za-z_$][\w$]*$/);
      if (!w && !options.force && !/[{(\s,]$/.test(before)) return null;
      return result(cursor - w.length, expressionNames(ctx), w, Boolean(options.force) || /\{$/.test(before), true);
    }
    if (insideString(before)) {
      const use = typed.match(/^use:?\s+["']([\w-]*)$/);
      if (section === "top" && use) return result(cursor - use[1].length, LYNX.listPlugins().map(p => item(p.name, "plugin", p.description)), use[1], true);
      return null;
    }

    if (section === "top") {
      if (indent > 0 || /\s/.test(typed)) return null;
      return result(cursor - typed.length, topLevelItems(), typed, false);
    }

    if (section === "styles") {
      const depth = chain.length; // 1 = selector level under styles:
      const value = typed.match(/^([\w-]+)\s*:\s*([\w-]*)$/);
      if (value && depth > 1) { const list = CSS_VALUES[value[1]]; return list ? result(cursor - value[2].length, words(list, "value", value[1]), value[2], true) : null; }
      if (/\s/.test(typed) || typed.includes(":")) return null;
      if (depth === 1) {
        if (typed.startsWith(".")) { const w = typed.slice(1); return result(cursor - w.length, [...decl.classes].map(c => item(c, "class", "class", `${c}:`)), w, true); }
        return result(cursor - typed.length, [...VOCAB.elements, ...VOCAB.aliases.filter(a => a !== "text")].filter((x, i, a) => a.indexOf(x) === i).map(x => item(x, "element", "selector", `${x}:`)), typed, false);
      }
      if (typed.startsWith("&") || typed.startsWith(".") || typed.startsWith("@")) return null;
      return result(cursor - typed.length, CSS_PROPERTIES.map(p => item(p, "property", "CSS", `${p}: `)), typed, false);
    }

    if (section === "actions") {
      if (/\s/.test(typed)) return null;
      return result(cursor - typed.length, [...actionLineStart(ctx), ...expressionNames(ctx).filter(x => x.kind !== "keyword" && x.kind !== "action")], typed, false, true);
    }

    // view
    let m;
    if ((m = typed.match(/^on\s+(?:(?:window|document)\s+)?([\w:-]+)((?:\.[\w()]+)*)\.([\w]*)$/))) {
      const event = m[1]; const used = new Set(m[2].split(".").filter(Boolean)); const w = m[3];
      let mods = ["prevent", "stop", "once", "capture", "passive", "self", "ctrl", "shift", "alt", "meta"];
      if (KEY_EVENT.test(event)) mods = mods.concat(VOCAB.keyFilters); else if (BUTTON_EVENT.test(event)) mods = mods.concat(VOCAB.mouseButtons);
      const list = mods.filter(x => !used.has(x)).map(x => item(x, "modifier", "modifier"));
      list.push(item("debounce()", "modifier", "wait until typing stops", "debounce(300)"), item("throttle()", "modifier", "at most once per time", "throttle(100)"));
      return result(cursor - w.length, list, w, true);
    }
    if ((m = typed.match(/^on\s+((?:window|document)\s+)?([\w:-]*)$/))) {
      const w = m[2]; const hasColon = /^\s*[.\w()]*:/.test(after);
      const list = EVENTS.map(e => item(e, "event", "event", hasColon ? e : `${e}:`));
      if (!m[1]) list.push(item("window", "target", "listen on the window", "window "), item("document", "target", "listen on the page", "document "));
      return result(cursor - w.length, list, w, true);
    }
    if ((m = typed.match(/^bind\s+([\w]*)$/))) return result(cursor - m[1].length, VOCAB.bindProperties.map(p => item(p, "keyword", "bind", /^\s*[.:]/.test(after) ? p : `${p}: `)), m[1], true);
    if ((m = typed.match(/^bind\s+\w+((?:\.\w+)*)\.(\w*)$/))) { const used = new Set(m[1].split(".")); return result(cursor - m[2].length, VOCAB.bindModifiers.filter(x => !used.has(x)).map(x => item(x, "modifier", "bind modifier")), m[2], true); }
    if ((m = typed.match(/^bind\b[^:]*:\s*([\w$]*)$/))) return result(cursor - m[1].length, words(decl.states, "state", "state"), m[1], true);
    if ((m = typed.match(/^@([\w:-]*)$/))) return result(cursor - m[1].length, ATTRIBUTES.map(a => item(a, "attribute", "attribute", /^\s*:/.test(after) ? a : `${a}: `)), m[1], true);
    if ((m = typed.match(/^prop\s+([\w$]*)$/)) && ctx.componentUse) return result(cursor - m[1].length, ctx.componentUse.map(p => item(p.name, "prop", p.optional ? "optional" : "required", /^\s*:/.test(after) ? p.name : `${p.name}: `)), m[1], true);
    if ((m = typed.match(/^[A-Za-z][\w$-]*(?:[.#][\w-]*)*\.([\w-]*)$/))) return result(cursor - m[1].length, [...decl.classes].map(c => item(c, "class", "class from styles")), m[1], true);
    if (/^[A-Za-z][\w$-]*$/.test(typed) || (!typed && options.force)) return result(cursor - typed.length, viewLineStart(ctx), typed, false);
    return null;
  }

  // The rest of the word after the caret. In code (expressions, actions) a dash is minus, not part of a name.
  function wordTail(after, identifier) { const m = after.match(identifier ? /^[\w$]*/ : /^[\w$-]*/); return m ? m[0].length : 0; }

  // An exact name first, then prefix matches, then contains matches, then fuzzy matches. Within each group, common suggestions (lower tier) come first,
  // keeping list order inside a tier.
  function byTier(list) { return list.map((entry, i) => [entry, i]).sort((a, b) => (a[0].tier || 0) - (b[0].tier || 0) || a[1] - b[1]).map(x => x[0]); }
  function rank(list, prefix) {
    const seen = new Set(); const unique = list.filter(x => !seen.has(x.label) && seen.add(x.label));
    if (!prefix) return byTier(unique);
    const p = prefix.toLowerCase();
    const starts = [], contains = [], fuzzy = [];
    for (const entry of unique) {
      const label = entry.label.toLowerCase();
      if (label.startsWith(p)) starts.push(entry);
      else if (p.length > 1 && label.includes(p)) contains.push(entry);
      else if (p.length > 2 && subsequence(p, label)) fuzzy.push(entry);
    }
    const ordered = [...byTier(starts), ...byTier(contains), ...byTier(fuzzy)];
    const exact = ordered.findIndex(entry => entry.label.toLowerCase() === p);
    if (exact > 0) ordered.unshift(ordered.splice(exact, 1)[0]);
    return ordered;
  }
  function subsequence(needle, hay) { let i = 0; for (const ch of hay) if (ch === needle[i]) i += 1; return i === needle.length; }

  // Apply a chosen suggestion. Returns { text, cursor } plus the replaced range and the text put there.
  function accept(source, completion, chosen) {
    let insert = chosen.insert;
    // When completing a word that is already followed by its colon or call, insert only the name:
    // "bu|tton: ..." -> "button: ...", "Ca|rd:" keeps its props, "ad|d(1)" keeps its arguments.
    const rest = source.slice(completion.to);
    const restOfLine = rest.split("\n", 1)[0];
    // More code already follows on this line ("bu|tton.primary: ...", "sta|te count = 0"): change the word only.
    // In code (expressions, actions) only an existing call counts: "{gr|}" still becomes "{greet()}".
    const firstWord = (chosen.label.match(/^[A-Za-z_$][\w$-]*(?=$|\s)/) || [])[0];
    if (firstWord && (completion.identifier ? /^\s+\S/.test(restOfLine) : restOfLine.trim())) insert = firstWord;
    else if (/^\s*:/.test(rest) && insert.includes(":")) insert = insert.slice(0, insert.indexOf(":")).trimEnd();
    else if (/^\s*\(/.test(rest) && insert.includes("(")) insert = insert.slice(0, insert.indexOf("("));
    const text = source.slice(0, completion.from) + insert + source.slice(completion.to);
    const cursor = completion.from + (chosen.cursor == null || chosen.cursor > insert.length ? insert.length : chosen.cursor);
    return { text, cursor, insert, from: completion.from, to: completion.to };
  }

  // Apply a compiler quick fix ({ line, column, find, replace }). Returns { text, cursor } or null.
  function applyFix(source, fix) {
    if (!fix || typeof fix.find !== "string" || typeof fix.replace !== "string" || !fix.find) return null;
    const lines = String(source).split("\n"); const index = fix.line - 1;
    if (index < 0 || index >= lines.length) return null;
    const text = lines[index];
    let at = fix.column ? fix.column - 1 : -1;
    const whole = i => text.slice(i, i + fix.find.length) === fix.find && !/[\w$-]/.test(text[i - 1] || "") && !/[\w$-]/.test(text[i + fix.find.length] || "");
    // A fix that names a column must match there exactly; otherwise the code changed since it was made.
    if (fix.column) { if (!whole(at)) return null; } else at = findWhole(text, fix.find);
    if (at < 0) return null;
    lines[index] = text.slice(0, at) + fix.replace + text.slice(at + fix.find.length);
    let offset = 0; for (let i = 0; i < index; i += 1) offset += lines[i].length + 1;
    return { text: lines.join("\n"), cursor: offset + at + fix.replace.length, from: offset + at, to: offset + at + fix.find.length };
  }
  function findWhole(text, word) {
    let from = 0;
    while (from <= text.length) {
      const at = text.indexOf(word, from); if (at < 0) return -1;
      const prev = text[at - 1] || "", next = text[at + word.length] || "";
      if (!/[\w$-]/.test(prev) && !/[\w$-]/.test(next)) return at;
      from = at + 1;
    }
    return -1;
  }

  // Indentation for a new line after pressing Enter at `cursor`.
  function newlineIndent(source, cursor) {
    const lineStart = source.lastIndexOf("\n", cursor - 1) + 1;
    const before = source.slice(lineStart, cursor);
    const indent = before.length - before.trimStart().length;
    const trimmed = before.trim();
    const opens = trimmed.endsWith(":") && !trimmed.startsWith("//") && !insideString(trimmed);
    return " ".repeat(Math.min(before.length, indent) + (opens ? 2 : 0));
  }

  return { complete, accept, applyFix, newlineIndent, vocabulary: VOCAB, version: LYNX.version };
});
