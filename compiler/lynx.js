(function (root, factory) {
  const api = factory();
  if (typeof module === "object" && module.exports) module.exports = api;
  else root.LYNX = api;
})(typeof globalThis !== "undefined" ? globalThis : this, function () {
  "use strict";

  const VERSION = "0.3.1";
  const DIAGNOSTICS_URL = "https://github.com/TheCodingKnyghtX/LYNX/blob/main/docs/diagnostics.md";
  const VOID_TAGS = new Set(["area", "base", "br", "col", "embed", "hr", "img", "input", "link", "meta", "param", "source", "track", "wbr"]);
  // Null prototype, so names like `constructor` or `toString` are not aliases.
  const ALIASES = Object.assign(Object.create(null), {
    box: { tag: "div", classes: [] }, row: { tag: "div", classes: ["lynx-row"] },
    column: { tag: "div", classes: ["lynx-column"] }, stack: { tag: "div", classes: ["lynx-stack"] },
    text: { tag: "p", classes: [] }, title: { tag: "h1", classes: [] }, subtitle: { tag: "h2", classes: [] },
    link: { tag: "a", classes: [] }, image: { tag: "img", classes: [] }, field: { tag: "input", classes: [] }
  });
  const MAX_DEPTH = 200;
  // Attributes whose value the browser runs as JavaScript or parses as HTML.
  const CODE_ATTRIBUTE = /^(?:on[a-z]|srcdoc$)/i;
  // Attributes that hold a URL; dynamic values are checked at runtime by __url.
  const URL_ATTRIBUTES = new Set(["href", "src", "action", "formaction", "xlink:href", "poster", "cite", "data", "background", "manifest", "codebase"]);
  // Elements whose content model is phrasing content only (HTML: <p>, <h1>-<h6>).
  // The element properties that bind may set. Anything else (innerHTML, href, srcdoc, ...) is LNX529.
  const BIND_PROPERTIES = new Set(["auto", "value", "checked"]);
  const PHRASING_ONLY = new Set(["p", "h1", "h2", "h3", "h4", "h5", "h6"]);
  // Inline elements that may only hold inline content (LNX530). <a> is left out:
  // HTML lets it wrap blocks when its parent allows them.
  const INLINE_ONLY = new Set(["abbr", "b", "bdi", "bdo", "button", "cite", "code", "data", "dfn", "em", "i", "kbd", "label", "mark", "output", "q", "s", "samp", "small", "span", "strong", "sub", "sup", "time", "u", "var"]);
  // Elements that are flow (block) content and cannot appear inside phrasing-only elements.
  const BLOCK_TAGS = new Set(["address", "article", "aside", "blockquote", "center", "dd", "details", "dialog", "dir", "div", "dl", "dt", "fieldset", "figcaption", "figure", "footer", "form", "h1", "h2", "h3", "h4", "h5", "h6", "header", "hgroup", "hr", "li", "main", "menu", "nav", "ol", "p", "listing", "plaintext", "pre", "search", "section", "summary", "table", "tbody", "td", "tfoot", "th", "thead", "tr", "ul", "xmp"]);
  function isDynamicValue(value) {
    const trimmed = value.trim(); if (/^\{[\s\S]+\}$/.test(trimmed)) return true;
    const unquoted = stripQuotes(trimmed); return (unquoted !== trimmed || /^['"`]/.test(trimmed)) && (splitInterpolation(unquoted) || []).some(part => part.type === "expr");
  }
  // LNX525 and LNX530: check the tree as it will render, with components expanded
  // and each caller's slot content placed where the component's slot is. A block
  // element anywhere inside <p> or <h1>-<h6> is LNX525 (the browser splits them),
  // and one inside an inline element such as <button> or <span> is LNX530. Each component is summarized
  // once (its first block, whether it renders its slot, and the paragraph that
  // slot sits in), so shared components are never expanded more than once.
  const contentOf = node => node.children.filter(x => !["attribute", "prop", "bind", "event"].includes(x.type));
  function phrasingChecker(context, componentMap) {
    const summaries = new Map(), active = [];
    const report = (node, phrasing) => {
      if (phrasing.inline) return reportInline(node, phrasing);
      const where = `${phrasing.owner ? ` in component ${phrasing.owner}` : ""}${phrasing.node.line === node.line ? "" : ` (line ${phrasing.node.line})`}`;
      throw errorAt(context, "LNX525", `${node.originalTag}: (<${node.tag}>) ends up inside ${phrasing.node.originalTag}: (<${phrasing.node.tag}>)${where}. The browser would split them apart.`, node.line, 1, phrasing.owner ? `Use inline content such as span:, link: or strong: here, or change ${phrasing.node.originalTag}: in component ${phrasing.owner} to box: (<div>).` : `Make ${node.originalTag}: a sibling of ${phrasing.node.originalTag}: instead, or change ${phrasing.node.originalTag}: to box: (<div>). Inline elements like span:, link: and strong: are fine inside.`);
    };
    const reportInline = (node, outer) => {
      const where = `${outer.owner ? ` in component ${outer.owner}` : ""}${outer.node.line === node.line ? "" : ` (line ${outer.node.line})`}`;
      const fix = node.originalTag === "text" && !outer.owner ? `Put the words on the ${outer.node.originalTag}: line itself, like ${outer.node.originalTag}: "Hi", or use span: instead of text:.` : `Use inline content such as span: or strong: inside ${outer.node.originalTag}:, or move ${node.originalTag}: outside it.`;
      throw errorAt(context, "LNX530", `${node.originalTag}: (<${node.tag}>) ends up inside ${outer.node.originalTag}: (<${outer.node.tag}>)${where}, which can only hold inline content.`, node.line, 1, fix);
    };
    // The summary of a component as rendered on its own (caller content ignored).
    function summary(component) {
      if (summaries.has(component.name)) return summaries.get(component.name);
      const empty = { block: null, rendersSlot: false, slotPhrasing: null };
      if (active.includes(component.name) || active.length >= MAX_DEPTH) return empty; // cycles and depth are reported elsewhere
      active.push(component.name);
      const result = { block: null, rendersSlot: false, slotPhrasing: null };
      walk(component.children, null, component.name, {
        onBlock: node => { if (!result.block) result.block = node; },
        onSlot: phrasing => { result.rendersSlot = true; if (phrasing && !result.slotPhrasing) result.slotPhrasing = phrasing; }
      });
      active.pop(); summaries.set(component.name, result); return result;
    }
    // Walk nodes owned by one definition (or the view). phrasing is the nearest
    // enclosing paragraph or heading; onBlock and onSlot collect a summary.
    function walk(nodes, phrasing, owner, hooks) {
      for (const node of nodes) {
        if (["if", "elseif", "else", "each"].includes(node.type)) { walk(node.children, phrasing, owner, hooks); continue; }
        if (node.type === "slot") { if (hooks) hooks.onSlot(phrasing); continue; }
        if (node.type !== "element") continue;
        const component = componentMap.get(node.originalTag);
        if (component) {
          const inner = summary(component);
          if (inner.block) { if (phrasing) report(inner.block, phrasing); if (hooks) hooks.onBlock(inner.block); }
          if (inner.rendersSlot) walk(contentOf(node), phrasing || inner.slotPhrasing, owner, hooks);
          continue;
        }
        if (BLOCK_TAGS.has(node.tag)) { if (phrasing) report(node, phrasing); if (hooks) hooks.onBlock(node); }
        walk(contentOf(node), phrasing || (PHRASING_ONLY.has(node.tag) ? { node, owner } : INLINE_ONLY.has(node.tag) ? { node, owner, inline: true } : null), owner, hooks);
      }
    }
    return {
      view: nodes => walk(nodes, null, null, null),
      component: component => { summary(component); walk(component.children, null, component.name, null); }
    };
  }
  const RESERVED = new Set(["event", "window", "document", "console", "alert", "setTimeout", "setInterval", "requestAnimationFrame", "fetch", "__root", "__render", "__queueRender", "__dispatch", "__report"]);
  const JS_RESERVED = new Set(["await", "break", "case", "catch", "class", "const", "continue", "debugger", "default", "delete", "do", "else", "enum", "export", "extends", "false", "finally", "for", "function", "if", "implements", "import", "in", "instanceof", "interface", "let", "new", "null", "package", "private", "protected", "public", "return", "static", "super", "switch", "this", "throw", "true", "try", "typeof", "undefined", "var", "void", "while", "with", "yield", "arguments", "eval"]);
  const KEY_FILTERS = { enter: "Enter", escape: "Escape", esc: "Escape", space: " ", tab: "Tab", up: "ArrowUp", down: "ArrowDown", left: "ArrowLeft", right: "ArrowRight", delete: "Delete", backspace: "Backspace" };
  const KNOWN_MODIFIERS = new Set(["prevent", "stop", "once", "capture", "passive", "self", "ctrl", "shift", "alt", "meta", "left", "middle", "right", ...Object.keys(KEY_FILTERS)]);
  const TOP_LEVEL = ["page", "lang", "use", "state", "computed", "action", "component", "styles", "ready", "view"];
  const BIND_MODIFIERS = ["trim", "number", "lazy"];
  const ACTION_WORDS = ["set", "toggle", "increment", "decrement", "append", "remove", "clear", "show", "log", "go", "dispatch", "prevent", "stop"];
  // HTML and SVG element names. A view line with any other lowercase name and no dash gets LNXW05.
  const KNOWN_ELEMENTS = new Set(("a abbr address area article aside audio b base bdi bdo blockquote body br button canvas caption cite code col colgroup " +
    "data datalist dd del details dfn dialog div dl dt em embed fieldset figcaption figure footer form h1 h2 h3 h4 h5 h6 head header hgroup hr html " +
    "i iframe img input ins kbd label legend li link main map mark menu meta meter nav noscript object ol optgroup option output p param picture " +
    "pre progress q rp rt ruby s samp script search section select slot small source span strong style sub summary sup table tbody td template " +
    "textarea tfoot th thead time title tr track u ul var video wbr " +
    "svg g path circle ellipse line polyline polygon rect text tspan defs use symbol lineargradient radialgradient stop clippath mask pattern " +
    "image foreignobject marker filter desc math animate animatemotion animatetransform set mpath metadata view switch discard " +
    "feblend fecolormatrix fecomponenttransfer fecomposite feconvolvematrix fediffuselighting fedisplacementmap fedistantlight fedropshadow " +
    "feflood fefunca fefuncb fefuncg fefuncr fegaussianblur feimage femerge femergenode femorphology feoffset fepointlight fespecularlighting " +
    "fespotlight fetile feturbulence " +
    "mi mn mo ms mspace mtext mrow mfrac msqrt mroot mstyle merror mpadded mphantom menclose msub msup msubsup munder mover munderover " +
    "mmultiscripts mprescripts mtable mtr mtd semantics annotation annotation-xml " +
    "selectedcontent fencedframe acronym big font nobr strike tt marquee noembed").split(" "));
  const PLUGIN_REGISTRY = new Map();
  function normalizePlugin(plugin) {
    if (!plugin || typeof plugin !== "object") throw new LynxError("A plugin must export an object.", { code: "LNX700" });
    if (!/^[a-z][a-z0-9-]*$/.test(plugin.name || "")) throw new LynxError("A plugin needs a lowercase kebab-case name.", { code: "LNX700", hint: "Example: lynx-toolkit" });
    const value={...plugin,version:String(plugin.version||"0.0.0"),aliases:plugin.aliases||{},actions:plugin.actions||{},styles:String(plugin.styles||""),runtime:String(plugin.runtime||"")};
    value.aliases=Object.fromEntries(Object.entries(value.aliases).map(([name,alias])=>{
      const invalid=()=>Object.assign(new LynxError(`Plugin ${value.name} has an invalid alias “${name}”.`,{code:"LNX702",hint:"Alias names must start with a lowercase letter and use only letters, digits, - or _, and each alias needs a lowercase tag, such as { tag: \"section\" }."}),{pluginName:value.name});
      if(!/^[a-z][\w-]*$/.test(name)||!alias||typeof alias!=="object") throw invalid();
      const tag=alias.tag;
      if(!/^[a-z][\w-]*$/.test(tag||"")) throw invalid();
      const classes=alias.classes;
      // Copy the other enumerable own fields like a spread would, without reading tag or classes a second time.
      const copy={};
      for(const key of Reflect.ownKeys(alias)) if(key!=="tag"&&key!=="classes"&&Object.prototype.propertyIsEnumerable.call(alias,key)) copy[key]=alias[key];
      return [name,{...copy,tag,classes:Array.isArray(classes)?classes.map(String):[]}];
    }));
    for(const [name,fn] of Object.entries(value.actions)) if(!/^[a-z][\w-]*$/.test(name)||typeof fn!=="function") throw Object.assign(new LynxError(`Plugin ${value.name} has an invalid action “${name}”.`,{code:"LNX703",hint:"Action names must start with a lowercase letter and use only letters, digits, - or _, and each action must be a function."}),{pluginName:value.name});
    return value;
  }
  function registerPlugin(plugin){const value=normalizePlugin(plugin);PLUGIN_REGISTRY.set(value.name,value);return value;}
  function unregisterPlugin(name){return PLUGIN_REGISTRY.delete(String(name));}
  function listPlugins(){return [...PLUGIN_REGISTRY.values()].map(x=>({name:x.name,version:x.version,description:x.description||""}));}
  function pluginPool(extra){const pool=new Map(PLUGIN_REGISTRY);for(const item of extra||[]){const value=typeof item==="string"?PLUGIN_REGISTRY.get(item):normalizePlugin(item);if(!value)throw new LynxError(`Plugin “${item}” is not registered.`,{code:"LNX701"});pool.set(value.name,value);}return pool;}

  class LynxError extends Error {
    constructor(message, details = {}) {
      const line = typeof details === "number" ? details : details.line;
      super(line ? `Line ${line}: ${message}` : message);
      this.name = "LynxError";
      this.code = typeof details === "object" && details.code ? details.code : "LNX000";
      this.line = line || null;
      this.column = typeof details === "object" && details.column ? details.column : 1;
      this.hint = typeof details === "object" ? details.hint || null : null;
      this.sourceLine = typeof details === "object" ? details.sourceLine || null : null;
      this.endColumn = typeof details === "object" ? details.endColumn || this.column : this.column;
      this.cause = typeof details === "object" ? details.cause : null;
      this.fix = typeof details === "object" ? details.fix || null : null;
    }
    format(filename = "input.lynx") {
      const where = this.line ? `${filename}:${this.line}:${this.column}` : filename;
      let output = `${where} - ${this.code} ${this.message.replace(/^Line \d+: /, "")}`;
      if (this.sourceLine) {
        output += `\n  ${String(this.line).padStart(4, " ")} | ${this.sourceLine}`;
        output += `\n       | ${" ".repeat(Math.max(0, this.column - 1))}${"^".repeat(Math.max(1, this.endColumn - this.column + 1))}`;
      }
      if (this.hint) output += `\n  hint: ${this.hint}`;
      return output;
    }
    toDiagnostic(severity = "error") {
      return { severity, code: this.code, message: this.message.replace(/^Line \d+: /, ""), line: this.line, column: this.column, endColumn: this.endColumn, hint: this.hint, ...(this.fix ? { fix: this.fix } : {}) };
    }
  }

  function compile(source, options = {}) { return compileDetailed(source, options).html; }

  function compileDetailed(source, options = {}) {
    if (typeof source !== "string") throw new LynxError("Source must be text.", { code: "LNX001", hint: "Pass a UTF-8 string to LYNX.compile()." });
    const context = { source, rawLines: source.replace(/\r\n?/g, "\n").split("\n"), warnings: [] };
    try {
      const lines = tokenize(source, context);
      if (!lines.length) throw errorAt(context, "LNX002", "The LYNX file is empty.", 1, 1, "Add a view: block with at least one element.");
      const doc = parseDocument(lines, context);
      let pool; try { pool=pluginPool(options.plugins); } catch (error) {
        // Point plugin definition errors at the use line that activates the plugin.
        if (error instanceof LynxError && !error.line && error.pluginName) { const use = doc.uses.find(x => x.name === error.pluginName); throw errorAt(context, error.code, error.message, use ? use.line : 1, 1, error.hint); }
        throw error;
      } context.plugins=doc.uses.map(use=>{const plugin=pool.get(use.name);if(!plugin)throw errorAt(context,"LNX701",`Plugin “${use.name}” is not available.`,use.line,1,"Register it, pass it in compile options, or load it with --plugin.");return plugin;});
      applyPluginAliases(doc,context);
      for(const plugin of context.plugins)if(typeof plugin.transformDocument==="function")try{plugin.transformDocument(doc,{version:VERSION});}catch(cause){throw errorAt(context,"LNX704",`Plugin ${plugin.name} transform failed: ${cause.message}`,1,1,"Check the plugin implementation.",null,cause);}
      validateDocument(doc, context);
      const html = generateDocument(doc, context, options);
      return { html, warnings: context.warnings, plugins:context.plugins.map(x=>({name:x.name,version:x.version})), ast: options.includeAst ? doc : undefined, version: VERSION };
    } catch (error) {
      const normalized = normalizeError(error); normalized.warnings = context.warnings.slice(); throw normalized;
    }
  }

  function validate(source, options = {}) {
    try {
      const result = compileDetailed(source, { ...options, generatorComment: false });
      return { ok: true, diagnostics: result.warnings, version: VERSION };
    } catch (error) {
      const err = normalizeError(error);
      return { ok: false, diagnostics: [err.toDiagnostic(), ...(error.warnings || [])], version: VERSION };
    }
  }

  function normalizeError(error) {
    if (error instanceof LynxError) return error;
    return new LynxError(error && error.message ? error.message : String(error), { code: "LNX999" });
  }

  function errorAt(context, code, message, line, column = 1, hint = null, endColumn = null, cause = null, fix = null) {
    return new LynxError(message, { code, line, column, endColumn: endColumn || column, hint, sourceLine: context.rawLines[line - 1] || "", cause, fix });
  }

  function warningAt(context, code, message, line, column = 1, hint = null, fix = null) {
    context.warnings.push({ severity: "warning", code, message, line, column, endColumn: column, hint, ...(fix ? { fix } : {}) });
  }

  // A "Did you mean" suggestion for a misspelled word. fix tells an editor what to change:
  // replace the first whole-word `find` on `line` with `replace`. Returns null when nothing is close.
  // `lead` is a regular expression for the text just before the word, so the fix targets the
  // diagnosed token even when the same word appears elsewhere on the line.
  function suggestion(context, word, choices, line, lead = "^|[^\\w$-]") {
    const near = nearest(word, choices);
    if (!near || near === word) return null;
    const column = findWord(context.rawLines[line - 1] || "", word, lead);
    return { hint: `Did you mean “${near}”?`, column, fix: { line, column, find: word, replace: near } };
  }
  function findWord(text, word, lead) {
    const escaped = word.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
    const match = new RegExp(`(${lead})(${escaped})(?![\\w$-])`).exec(text);
    return match ? match.index + match[1].length + 1 : 1;
  }

  function tokenize(source, context) {
    const result = []; const open = [];
    for (let i = 0; i < context.rawLines.length; i += 1) {
      const raw = context.rawLines[i];
      const lead = raw.match(/^[ \t]*/)[0];
      if (lead.includes("\t")) throw errorAt(context, "LNX101", "Tabs are not allowed for indentation.", i + 1, lead.indexOf("\t") + 1, "Replace tabs with spaces. The formatter uses two spaces per level.");
      const separator = raw.search(/[\u2028\u2029]/);
      if (separator >= 0) throw errorAt(context, "LNX111", "This line contains an invisible Unicode line separator (U+2028 or U+2029).", i + 1, separator + 1, "Delete the invisible character. To show one in text, write {\"\\u2028\"}.");
      if (/\s$/.test(raw) && raw.trim()) warningAt(context, "LNXW01", "Trailing whitespace.", i + 1, raw.length, "Run Format in the playground.");
      if (!raw.trim() || raw.trimStart().startsWith("//")) continue;
      const indent = raw.match(/^ */)[0].length;
      const text = raw.trim();
      // Track open blocks so absurdly deep nesting is a clear error, not a stack overflow.
      while (open.length && open[open.length - 1] >= indent) open.pop();
      open.push(indent);
      if (open.length > MAX_DEPTH) throw errorAt(context, "LNX110", `Blocks are nested more than ${MAX_DEPTH} levels deep.`, i + 1, indent + 1, "Move deeply nested content into a component, or flatten the structure.");
      result.push({ indent, text, raw, line: i + 1, column: indent + 1 });
    }
    return result;
  }

  function parseDocument(lines, context) {
    const doc = { title: "LYNX App", lang: "en", uses: [], states: [], computed: [], actions: [], components: [], styles: [], view: [], ready: [], line: 1 };
    const seenSections = new Set();
    let i = 0;
    while (i < lines.length) {
      const line = lines[i];
      if (line.indent !== 0) throw errorAt(context, "LNX102", "Top-level declarations cannot be indented.", line.line, line.column, "Remove indentation or place this line inside a block.");
      let match = line.text.match(/^page(?:\s+|:\s*)([\s\S]+)$/);
      if (match) { if (seenSections.has("page")) throw errorAt(context, "LNX108", "Only one page declaration is allowed.", line.line, line.column, "Keep one page \"Title\" line."); seenSections.add("page"); doc.title = stripQuotes(match[1].trim()); i += 1; continue; }
      match = line.text.match(/^lang(?:\s+|:\s*)([\s\S]+)$/);
      if (match) { if (seenSections.has("lang")) throw errorAt(context, "LNX109", "Only one lang declaration is allowed.", line.line, line.column, "Keep one lang line, such as lang \"en\"."); seenSections.add("lang"); doc.lang = stripQuotes(match[1].trim()); i += 1; continue; }
      match = line.text.match(/^use(?:\s+|:\s*)([\s\S]+)$/);
      if(match){const name=stripQuotes(match[1].trim());if(!/^[a-z][a-z0-9-]*$/.test(name))throw errorAt(context,"LNX700",`Invalid plugin name “${name}”.`,line.line,line.column,"Use lowercase kebab-case.");if(doc.uses.some(x=>x.name===name))throw errorAt(context,"LNX705",`Plugin “${name}” is used more than once.`,line.line,line.column,"Remove the extra use line.");doc.uses.push({name,line:line.line});i+=1;continue;}
      match = line.text.match(/^state\s+([A-Za-z_$][\w$]*)\s*=\s*([\s\S]+)$/);
      if (match) { doc.states.push({ name: match[1], expression: match[2], line: line.line, column: line.column }); i += 1; continue; }
      match = line.text.match(/^computed\s+([A-Za-z_$][\w$]*)\s*=\s*([\s\S]+)$/);
      if (match) { doc.computed.push({ name: match[1], expression: match[2], line: line.line, column: line.column }); i += 1; continue; }
      match = line.text.match(/^action\s+([A-Za-z_$][\w$]*)\s*\(([^)]*)\)\s*:\s*$/);
      if (match) {
        const childIndent = requiredChildIndent(lines, i, line, context);
        const parsed = parseActions(lines, i + 1, childIndent, context);
        doc.actions.push({ name: match[1], params: parseParamNames(match[2], context, line), actions: parsed.actions, line: line.line });
        i = parsed.index; continue;
      }
      match = line.text.match(/^component\s+([A-Z][A-Za-z0-9_$]*)\s*(?:\(([^)]*)\))?\s*:\s*$/);
      if (match) {
        const childIndent = requiredChildIndent(lines, i, line, context);
        const parsed = parseViewLevel(lines, i + 1, childIndent, context);
        doc.components.push({ name: match[1], params: parseComponentParams(match[2] || "", context, line), children: parsed.nodes, line: line.line });
        i = parsed.index; continue;
      }
      if (line.text === "styles:") {
        const childIndent = requiredChildIndent(lines, i, line, context);
        const parsed = parseStyleLevel(lines, i + 1, childIndent, context);
        doc.styles.push(...parsed.nodes); i = parsed.index; continue;
      }
      if (line.text === "ready:") {
        if (seenSections.has("ready")) throw errorAt(context, "LNX103", "Only one ready: block is allowed.", line.line, line.column, "Move these steps into the first ready: block.");
        seenSections.add("ready");
        const childIndent = requiredChildIndent(lines, i, line, context);
        const parsed = parseActions(lines, i + 1, childIndent, context);
        doc.ready = parsed.actions; i = parsed.index; continue;
      }
      if (line.text === "view:") {
        if (seenSections.has("view")) throw errorAt(context, "LNX104", "Only one view: block is allowed.", line.line, line.column, "Combine the page structure under a single view: block.");
        seenSections.add("view");
        const childIndent = requiredChildIndent(lines, i, line, context);
        const parsed = parseViewLevel(lines, i + 1, childIndent, context);
        doc.view = parsed.nodes; i = parsed.index; continue;
      }
      const keyword = line.text.split(/[\s:]/)[0];
      const near = suggestion(context, keyword, TOP_LEVEL, line.line, "^\\s*");
      throw errorAt(context, "LNX105", `Unknown top-level declaration “${line.text}”.`, line.line, line.column, near ? near.hint : `Valid top-level declarations are: ${TOP_LEVEL.join(", ")}.`, null, null, near && near.fix);
    }
    if (!doc.view.length) throw errorAt(context, "LNX106", "A LYNX file needs a non-empty view: block.", lines[lines.length - 1].line, 1, "Add view: at the top level, then indent page elements beneath it.");
    return doc;
  }

  function requiredChildIndent(lines, index, parent, context) {
    const next = lines[index + 1];
    if (!next || next.indent <= parent.indent) throw errorAt(context, "LNX107", `“${parent.text}” needs an indented block.`, parent.line, parent.column, "Indent the next line by two spaces.");
    return next.indent;
  }

  function parseStyleLevel(lines, start, indent, context) {
    const nodes = []; let i = start;
    while (i < lines.length) {
      const line = lines[i];
      if (line.indent < indent) break;
      if (line.indent > indent) throw errorAt(context, "LNX201", "Unexpected extra indentation in styles.", line.line, line.column, "Align this selector with the previous selector.");
      if (!line.text.endsWith(":")) throw errorAt(context, "LNX202", "A style selector must end with a colon.", line.line, line.column, `Write “${line.text}:”.`);
      const selector = line.text.slice(0, -1).trim();
      const childIndent = requiredChildIndent(lines, i, line, context);
      const parsed = parseStyleRuleBody(lines, i + 1, childIndent, context);
      nodes.push({ type: "rule", selector, items: parsed.items, line: line.line }); i = parsed.index;
    }
    return { nodes, index: i };
  }

  function parseStyleRuleBody(lines, start, indent, context) {
    const items = []; let i = start;
    while (i < lines.length) {
      const line = lines[i];
      if (line.indent < indent) break;
      if (line.indent > indent) throw errorAt(context, "LNX203", "Unexpected extra indentation in a style rule.", line.line, line.column, "Nested selectors need their own selector: line.");
      if (line.text.endsWith(":")) {
        const selector = line.text.slice(0, -1).trim();
        const childIndent = requiredChildIndent(lines, i, line, context);
        const parsed = parseStyleRuleBody(lines, i + 1, childIndent, context);
        items.push({ type: "rule", selector, items: parsed.items, line: line.line }); i = parsed.index;
      } else {
        const match = line.text.match(/^(--[\w-]+|[\w-]+)\s*:\s*(.+)$/);
        if (!match) throw errorAt(context, "LNX204", "Use property: value for style declarations.", line.line, line.column, "Example: color: royalblue");
        items.push({ type: "declaration", property: match[1], value: match[2], line: line.line }); i += 1;
      }
    }
    return { items, index: i };
  }

  function parseViewLevel(lines, start, indent, context) {
    const nodes = []; let i = start;
    while (i < lines.length) {
      const line = lines[i];
      if (line.indent < indent) break;
      if (line.indent > indent) throw errorAt(context, "LNX301", "Unexpected extra indentation in the view.", line.line, line.column, "Indent children exactly one level beneath their parent.");
      let match = line.text.match(/^if\s+(.+):$/);
      if (match) { const childIndent = requiredChildIndent(lines, i, line, context); const parsed = parseViewLevel(lines, i + 1, childIndent, context); nodes.push({ type: "if", expression: match[1], children: parsed.nodes, line: line.line }); i = parsed.index; continue; }
      match = line.text.match(/^else\s+if\s+(.+):$/);
      if (match) { const childIndent = requiredChildIndent(lines, i, line, context); const parsed = parseViewLevel(lines, i + 1, childIndent, context); nodes.push({ type: "elseif", expression: match[1], children: parsed.nodes, line: line.line }); i = parsed.index; continue; }
      if (line.text === "else:") { const childIndent = requiredChildIndent(lines, i, line, context); const parsed = parseViewLevel(lines, i + 1, childIndent, context); nodes.push({ type: "else", children: parsed.nodes, line: line.line }); i = parsed.index; continue; }
      match = line.text.match(/^each\s+([A-Za-z_$][\w$]*)(?:\s*,\s*([A-Za-z_$][\w$]*))?\s+in\s+(.+):$/);
      if (match) { const childIndent = requiredChildIndent(lines, i, line, context); const parsed = parseViewLevel(lines, i + 1, childIndent, context); nodes.push({ type: "each", item: match[1], indexName: match[2] || "index", expression: match[3], children: parsed.nodes, line: line.line }); i = parsed.index; continue; }
      match = line.text.match(/^@([:\w-]+)\s*:\s*(.*)$/);
      if (match) { nodes.push({ type: "attribute", name: match[1], value: match[2], line: line.line }); i += 1; continue; }
      match = line.text.match(/^prop\s+([A-Za-z_$][\w$]*)\s*:\s*(.*)$/);
      if (match) { nodes.push({ type: "prop", name: match[1], value: match[2], line: line.line }); i += 1; continue; }
      match = line.text.match(/^bind(?:\s+([A-Za-z]+)(?:\.([\w.]+))?)?\s*:\s*([A-Za-z_$][\w$]*)$/);
      if (match) { nodes.push({ type: "bind", property: match[1] || "auto", modifiers: match[2] ? match[2].split(".") : [], name: match[3], line: line.line }); i += 1; continue; }
      match = line.text.match(/^on\s+(?:(window|document)\s+)?([A-Za-z][\w:-]*)([^:]*)\s*:\s*$/);
      if (match) {
        const descriptor = parseEventDescriptor(match[2] + match[3], context, line, match[1] || "element");
        const childIndent = requiredChildIndent(lines, i, line, context); const parsed = parseActions(lines, i + 1, childIndent, context);
        nodes.push({ type: "event", ...descriptor, actions: parsed.actions, line: line.line }); i = parsed.index; continue;
      }
      if (line.text === "slot:" || line.text === "slot") { nodes.push({ type: "slot", line: line.line }); i += 1; continue; }
      const element = parseElement(line, context); let children = [];
      if (i + 1 < lines.length && lines[i + 1].indent > line.indent) { const parsed = parseViewLevel(lines, i + 1, lines[i + 1].indent, context); children = parsed.nodes; i = parsed.index; } else i += 1;
      element.children = children; nodes.push(element);
    }
    return { nodes, index: i };
  }

  function parseEventDescriptor(text, context, line, target) {
    const tokens = []; let current = ""; let depth = 0;
    for (const ch of text.trim()) {
      if (ch === "(" ) depth += 1;
      if (ch === ")") depth -= 1;
      if (ch === "." && depth === 0) { tokens.push(current); current = ""; } else current += ch;
    }
    if (current) tokens.push(current);
    const event = tokens.shift();
    const modifiers = []; let debounce = 0; let throttle = 0; let sawDebounce = false; let sawThrottle = false;
    for (const token of tokens) {
      let m = token.match(/^debounce\((\d+)\)$/); if (m) { if (sawDebounce) throw errorAt(context, "LNX304", "The debounce modifier was repeated.", line.line, line.column, "Keep only one .debounce(ms) modifier."); sawDebounce = true; debounce = Number(m[1]); continue; }
      m = token.match(/^throttle\((\d+)\)$/); if (m) { if (sawThrottle) throw errorAt(context, "LNX304", "The throttle modifier was repeated.", line.line, line.column, "Keep only one .throttle(ms) modifier."); sawThrottle = true; throttle = Number(m[1]); continue; }
      if (!KNOWN_MODIFIERS.has(token)) { const near = /^[A-Za-z]+$/.test(token) ? suggestion(context, token, [...KNOWN_MODIFIERS], line.line, "\\.") : null; throw errorAt(context, "LNX302", `Unknown event modifier “${token}”.`, line.line, line.column, near ? `${near.hint} Modifiers are prevent, stop, once, capture, passive, self, key names, mouse buttons, debounce(ms) and throttle(ms).` : "Use prevent, stop, once, capture, passive, self, key names, mouse buttons, debounce(ms), or throttle(ms).", null, null, near && near.fix); }
      modifiers.push(token);
    }
    if (!event) throw errorAt(context, "LNX302", "An event name is required.", line.line, line.column, "Example: on click:");
    if (new Set(modifiers).size !== modifiers.length) throw errorAt(context, "LNX304", "An event modifier was repeated.", line.line, line.column, "Remove the duplicate modifier.");
    if (modifiers.includes("passive") && modifiers.includes("prevent")) throw errorAt(context, "LNX303", "An event cannot be both passive and prevent its default action.", line.line, line.column, "Remove either .passive or .prevent.");
    if (sawDebounce && sawThrottle) throw errorAt(context, "LNX305", "An event cannot use both debounce and throttle.", line.line, line.column, "Choose either .debounce(ms) or .throttle(ms).");
    if (debounce > 60000 || throttle > 60000) throw errorAt(context, "LNX306", "Event timing cannot exceed 60000 milliseconds.", line.line, line.column, "Use a delay from 0 to 60000 milliseconds.");
    const isKeyboard = /^key(?:down|up|press)$/i.test(event);
    const keyOnly = ["enter", "escape", "esc", "space", "tab", "up", "down", "delete", "backspace"];
    const mouseButtons = ["left", "middle", "right"];
    const isButtonEvent = /^(?:click|dblclick|auxclick|contextmenu|mouse(?:down|up)|pointer(?:down|up))$/i.test(event);
    if (!isKeyboard && modifiers.some(value => keyOnly.includes(value))) throw errorAt(context, "LNX307", "Keyboard key filters require keydown, keyup, or keypress.", line.line, line.column, "Use a keyboard event or remove the key filter.");
    if (isKeyboard && modifiers.includes("middle")) throw errorAt(context, "LNX307", ".middle is a mouse-button filter and cannot be used on a keyboard event.", line.line, line.column);
    if (!isKeyboard && modifiers.some(value => mouseButtons.includes(value)) && !isButtonEvent) throw errorAt(context, "LNX307", "Mouse-button filters require a click, mouse-button, or pointer-button event.", line.line, line.column, "Use click.left, contextmenu.right, pointerdown.left, or remove the button filter.");
    return { event, target, modifiers, debounce, throttle };
  }

  function parseActions(lines, start, indent, context) {
    const actions = []; let i = start;
    while (i < lines.length) {
      const line = lines[i]; if (line.indent < indent) break;
      actions.push({ text: line.text, indent: line.indent - indent, line: line.line, column: line.column }); i += 1;
    }
    if (!actions.length) throw errorAt(context, "LNX401", "An action block cannot be empty.", lines[start - 1].line, lines[start - 1].column);
    return { actions, index: i };
  }

  function parseElement(line, context) {
    const match = line.text.match(/^([A-Za-z][\w$-]*(?:[.#][A-Za-z_][\w-]*)*)\s*(?::\s*(.*))?$/);
    if (!match) throw errorAt(context, "LNX309", `Could not understand view line “${line.text}”.`, line.line, line.column, "Use element: \"text\", element.class:, if condition:, each item in items:, or Component:.");
    const selector = match[1]; const first = selector.match(/^[A-Za-z][\w$-]*/)[0];
    const idMatches = [...selector.matchAll(/#([A-Za-z_][\w-]*)/g)];
    if (idMatches.length > 1) throw errorAt(context, "LNX308", "An element can only declare one ID.", line.line, line.column, "Keep one #id and use .class for additional selectors.");
    const classMatches = [...selector.matchAll(/\.([A-Za-z_][\w-]*)/g)].map(m => m[1]);
    const alias = ALIASES[first];
    return { type: "element", originalTag: first, tag: alias ? alias.tag : first.toLowerCase(), id: idMatches.length ? idMatches[0][1] : null, classes: [...new Set([...(alias ? alias.classes : []), ...classMatches])], text: match[2] === undefined ? null : match[2], children: [], line: line.line };
  }

  function parseParamNames(text, context, line) {
    if (!text.trim()) return [];
    return splitTopLevel(text, ",").map(value => {
      const name = value.trim();
      if (!/^[A-Za-z_$][\w$]*$/.test(name)) throw errorAt(context, "LNX402", `Invalid action parameter “${name}”.`, line.line, line.column, "Action parameters are comma-separated names without default values.");
      return name;
    });
  }

  function parseComponentParams(text, context, line) {
    if (!text.trim()) return [];
    return splitTopLevel(text, ",").map(value => {
      const match = value.trim().match(/^([A-Za-z_$][\w$]*)(?:\s*=\s*(.+))?$/);
      if (!match) throw errorAt(context, "LNX403", `Invalid component parameter “${value.trim()}”.`, line.line, line.column, "Use name or name = defaultValue.");
      return { name: match[1], defaultExpression: match[2] || null };
    });
  }

  function splitTopLevel(text, delimiter) {
    const out = []; let current = ""; let depth = 0; let quote = null; let escape = false;
    for (const ch of text) {
      if (escape) { current += ch; escape = false; continue; }
      if (ch === "\\") { current += ch; escape = true; continue; }
      if (quote) { current += ch; if (ch === quote) quote = null; continue; }
      if (ch === '"' || ch === "'" || ch === "`") { quote = ch; current += ch; continue; }
      if ("([{<".includes(ch)) depth += 1; else if (")]}>".includes(ch)) depth -= 1;
      if (ch === delimiter && depth === 0) { out.push(current); current = ""; } else current += ch;
    }
    if (current.trim()) out.push(current); return out;
  }

  function applyPluginAliases(doc,context){const aliases=new Map();for(const plugin of context.plugins)for(const [name,alias] of Object.entries(plugin.aliases)){if(ALIASES[name]||aliases.has(name))throw errorAt(context,"LNX706",`Plugin alias “${name}” conflicts with another alias.`,1,1,"Use only one of the plugins that define this alias on this page.");aliases.set(name,alias);}const visit=nodes=>{for(const node of nodes){if(node.type==="element"){const alias=aliases.get(node.originalTag);if(alias){node.tag=alias.tag;node.classes=[...alias.classes,...node.classes];}visit(node.children||[]);}else if(node.children)visit(node.children);}};visit(doc.view);for(const component of doc.components)visit(component.children);}

  function validateDocument(doc, context) {
    const declarations = new Map();
    for (const item of [...doc.states, ...doc.computed, ...doc.actions, ...doc.components]) {
      if (declarations.has(item.name)) throw errorAt(context, "LNX501", `Duplicate declaration “${item.name}”.`, item.line, 1, `It was first declared on line ${declarations.get(item.name)}.`);
      if (RESERVED.has(item.name) || item.name.startsWith("__") || JS_RESERVED.has(item.name)) throw errorAt(context, "LNX502", `“${item.name}” is reserved and cannot be declared.`, item.line, 1, "Choose a different JavaScript-compatible name that does not begin with __.");
      declarations.set(item.name, item.line);
    }
    for (const state of doc.states) validateExpression(state.expression, context, state.line, `initial value for state ${state.name}`);
    for (const item of doc.computed) validateExpression(item.expression, context, item.line, `computed value ${item.name}`);
    for (const action of doc.actions) validateParameterList(action.params, context, action.line, `action ${action.name}`);
    for (const component of doc.components) {
      validateParameterList(component.params.map(param => param.name), context, component.line, `component ${component.name}`);
      for (const param of component.params) if (param.defaultExpression) validateExpression(param.defaultExpression, context, component.line, `default value for ${component.name}.${param.name}`);
    }
    for (const action of doc.actions) validateStatementBlock(compileActions(action.actions, context), context, action.line, `action ${action.name}`, action.params, action.actions);
    if (doc.ready.length) validateStatementBlock(compileActions(doc.ready, context), context, doc.ready[0].line, "ready block", [], doc.ready);
    const stateNames = new Set(doc.states.map(x => x.name));
    const componentMap = new Map(doc.components.map(x => [x.name, x]));
    validateNodes(doc.view, context, stateNames, componentMap, new Set());
    for (const component of doc.components) validateNodes(component.children, context, stateNames, componentMap, new Set(component.params.map(x => x.name)), component);
    const phrasingCheck = phrasingChecker(context, componentMap);
    phrasingCheck.view(doc.view);
    for (const component of doc.components) phrasingCheck.component(component);
    if (doc.title === "LYNX App") warningAt(context, "LNXW02", "No page title was declared; using “LYNX App”.", 1, 1, "Add page \"Your title\".");
  }

  function validateParameterList(names, context, line, label) {
    const seen = new Set();
    for (const name of names) {
      if (seen.has(name)) throw errorAt(context, "LNX520", `Duplicate parameter “${name}” in ${label}.`, line, 1, "Give every parameter a unique name.");
      if (RESERVED.has(name) || name.startsWith("__") || JS_RESERVED.has(name)) throw errorAt(context, "LNX521", `Parameter “${name}” is reserved.`, line, 1, "Choose a different JavaScript-compatible parameter name.");
      seen.add(name);
    }
  }

  function validateNodes(nodes, context, stateNames, componentMap, scope, ownerComponent = null) {
    for (let i = 0; i < nodes.length; i += 1) {
      const node = nodes[i];
      if (node.type === "if" || node.type === "elseif") validateExpression(node.expression, context, node.line, "condition");
      if (node.type === "else" && (!nodes[i - 1] || !["if", "elseif"].includes(nodes[i - 1].type))) throw errorAt(context, "LNX503", "else: must immediately follow if: or else if: at the same indentation.", node.line, 1, "Put else: directly after an if: block, lined up with it.");
      if (node.type === "elseif" && (!nodes[i - 1] || !["if", "elseif"].includes(nodes[i - 1].type))) throw errorAt(context, "LNX504", "else if: must immediately follow if: or another else if:.", node.line, 1, "Put else if directly after an if: block, lined up with it.");
      if (node.type === "each") { for (const name of [node.item, node.indexName]) if (RESERVED.has(name) || name.startsWith("__") || JS_RESERVED.has(name)) throw errorAt(context, "LNX528", `Loop variable “${name}” is reserved.`, node.line, 1, name === "event" ? "Pick another name, such as item: inside on blocks, event already means the browser event." : name.startsWith("__") ? "Names starting with __ are used inside LYNX itself. Pick another name, such as item." : "This name is reserved by LYNX or JavaScript. Pick another name, such as item."); validateExpression(node.expression, context, node.line, "loop collection"); validateNodes(node.children, context, stateNames, componentMap, new Set([...scope, node.item, node.indexName]), ownerComponent); continue; }
      if (["if", "elseif", "else"].includes(node.type)) { validateNodes(node.children, context, stateNames, componentMap, scope, ownerComponent); continue; }
      if (node.type === "slot" && !ownerComponent) throw errorAt(context, "LNX505", "slot can only be used inside a component.", node.line, 1, "Move slot: into a component declaration.");
      if (node.type !== "element") continue;
      const component = componentMap.get(node.originalTag);
      if (/^[A-Z]/.test(node.originalTag) && !component) { const near = suggestion(context, node.originalTag, [...componentMap.keys()], node.line, "^\\s*"); throw errorAt(context, "LNX506", `Unknown component “${node.originalTag}”.`, node.line, 1, near ? near.hint : "Declare it with component Name(...): before view:.", null, null, near && near.fix); }
      if (!component && /^[a-z]/.test(node.originalTag) && !node.originalTag.includes("-") && node.tag === node.originalTag.toLowerCase() && !ALIASES[node.originalTag] && !KNOWN_ELEMENTS.has(node.tag) && !BLOCK_TAGS.has(node.tag)) {
        const near = suggestion(context, node.originalTag, [...KNOWN_ELEMENTS, ...Object.keys(ALIASES)], node.line, "^\\s*");
        warningAt(context, "LNXW05", `“${node.originalTag}” is not an HTML element.`, node.line, near ? near.column : 1, near ? near.hint : "Check the spelling. A custom element needs a dash in its name, such as my-widget.", near && near.fix);
      }
      const attrs = node.children.filter(x => x.type === "attribute");
      const props = node.children.filter(x => x.type === "prop");
      const binds = node.children.filter(x => x.type === "bind");
      const events = node.children.filter(x => x.type === "event");
      if (!component && props.length) throw errorAt(context, "LNX507", "prop declarations are only valid inside component uses.", props[0].line, 1, "Use @attribute: for an HTML element.");
      if (component) {
        if (attrs.length || binds.length || events.length) {
          const invalid = attrs[0] || binds[0] || events[0];
          throw errorAt(context, "LNX519", `Attributes, bindings, and events cannot be attached directly to component ${component.name}.`, invalid.line, 1, "Pass data with prop declarations and place events on an HTML element inside the component or its slot.");
        }
        const allowed = new Set(component.params.map(x => x.name)); const seen = new Set();
        for (const prop of props) { if (!allowed.has(prop.name)) { const near = suggestion(context, prop.name, [...allowed], prop.line, "^\\s*prop\\s+"); throw errorAt(context, "LNX508", `Component ${component.name} has no prop named “${prop.name}”.`, prop.line, 1, (near ? near.hint + " " : "") + `Available props: ${[...allowed].join(", ") || "none"}.`, null, null, near && near.fix); } if (seen.has(prop.name)) throw errorAt(context, "LNX509", `Prop “${prop.name}” is provided more than once.`, prop.line, 1, "Give each prop once."); seen.add(prop.name); validateValue(prop.value, context, prop.line, `prop ${prop.name}`); }
        for (const param of component.params) if (!param.defaultExpression && !seen.has(param.name)) throw errorAt(context, "LNX510", `Component ${component.name} requires prop “${param.name}”.`, node.line, 1, `Add prop ${param.name}: value beneath ${component.name}:`);
      }
      if (binds.length > 1) throw errorAt(context, "LNX511", "An element can only have one bind declaration.", binds[1].line, 1, "Use a separate element for each value you bind.");
      for (const bind of binds) {
        if (!BIND_PROPERTIES.has(bind.property)) { const near = suggestion(context, bind.property, ["value", "checked"], bind.line, "^\\s*bind\\s+"); if (near) throw errorAt(context, "LNX529", `bind ${bind.property}: is not supported. bind can only set value or checked.`, bind.line, 1, near.hint, null, null, near.fix); }
        if (!BIND_PROPERTIES.has(bind.property)) throw errorAt(context, "LNX529", `bind ${bind.property}: is not supported. bind can only set value or checked.`, bind.line, 1, /^(?:inner|outer)html$|^srcdoc$/i.test(bind.property) ? "Setting HTML from data lets that data run as code. Show data with text: \"{value}\" instead." : URL_ATTRIBUTES.has(bind.property.toLowerCase()) ? `Use @${bind.property.toLowerCase()}: {${bind.name}} instead. LYNX checks URLs set that way.` : `Use bind value:, bind checked:, or an attribute such as @${bind.property.toLowerCase()}: {${bind.name}}.`);
        if (!stateNames.has(bind.name)) { const near = suggestion(context, bind.name, [...stateNames], bind.line, ":\\s*"); throw errorAt(context, "LNX512", `Cannot bind to unknown or read-only value “${bind.name}”.`, bind.line, 1, near ? `${near.hint} Bindings must target a declared state variable.` : "Bindings must target a declared state variable.", null, null, near && near.fix); }
        if (new Set(bind.modifiers).size !== bind.modifiers.length) throw errorAt(context, "LNX522", "A binding modifier was repeated.", bind.line, 1, "Remove the duplicate binding modifier.");
        for (const mod of bind.modifiers) if (!BIND_MODIFIERS.includes(mod)) { const near = suggestion(context, mod, BIND_MODIFIERS, bind.line, "\\."); throw errorAt(context, "LNX513", `Unknown binding modifier “${mod}”.`, bind.line, 1, near ? `${near.hint} Use trim, number, or lazy.` : "Use trim, number, or lazy.", null, null, near && near.fix); }
      }
      const attributeNames = new Set();
      for (const attr of attrs) { if (attributeNames.has(attr.name)) throw errorAt(context, "LNX523", `Attribute @${attr.name} is declared more than once.`, attr.line, 1, "Keep one value for each attribute."); if (attr.name === "id" && node.id) throw errorAt(context, "LNX524", "The element ID is declared in both shorthand and @id.", attr.line, 1, "Keep either #id or @id, not both."); attributeNames.add(attr.name); validateValue(attr.value, context, attr.line, `attribute @${attr.name}`); if (URL_ATTRIBUTES.has(attr.name.toLowerCase()) && !isDynamicValue(attr.value) && /^(?:javascript|vbscript):/i.test(stripQuotes(attr.value.trim()).replace(/[\u0000-\u0020\u007f-\u009f]/g, ""))) warningAt(context, "LNXW03", `@${attr.name} uses a javascript: URL.`, attr.line, 1, "Use an on click: block for behavior, and keep @href for real addresses."); if (CODE_ATTRIBUTE.test(attr.name) && isDynamicValue(attr.value)) throw errorAt(context, "LNX526", `@${attr.name} cannot use a dynamic value, because the browser runs it as code or HTML.`, attr.line, 1, /^on/i.test(attr.name) ? `Use on ${attr.name.slice(2).toLowerCase()}: with an action block instead.` : "Give it fixed text, or show the content with elements instead."); }
      if (node.text) validateInterpolations(node.text, context, node.line);
      for (const event of events) validateStatementBlock(compileActions(event.actions, context), context, event.line, `${event.event} event`, ["event"], event.actions);
      validateNodes(node.children.filter(x => !["attribute", "prop", "bind", "event"].includes(x.type)), context, stateNames, componentMap, scope, ownerComponent);
    }
  }

  function validateValue(value, context, line, label) {
    const trimmed = value.trim(); const expression = trimmed.match(/^\{([\s\S]+)\}$/);
    if (expression) validateExpression(expression[1], context, line, label); else validateInterpolations(stripQuotes(trimmed), context, line);
  }

  function validateInterpolations(text, context, line) {
    const parts = splitInterpolation(text);
    if (!parts) throw errorAt(context, "LNX514", "Unbalanced braces in an interpolated value.", line, 1, "Every {expression} needs a closing brace. To show a brace as text, write \\{ or \\}.");
    for (const part of parts) if (part.type === "expr") validateExpression(part.value, context, line, "interpolation");
  }

  function validateExpression(expression, context, line, label) {
    try { new Function(`return (${expression});`); }
    catch (cause) { throw errorAt(context, "LNX601", `Invalid ${label}: ${cause.message}`, line, 1, "Check parentheses, quotes, operators, commas, and property access.", null, cause); }
  }

  function validateStatementBlock(code, context, line, label, params, actions = []) {
    try { new Function(...params, code); }
    catch (cause) {
      // A misspelled built-in such as "incremnt count" is a JavaScript syntax error. Point at it.
      const words = [...ACTION_WORDS, ...(context.plugins || []).flatMap(plugin => Object.keys(plugin.actions))];
      for (const action of actions) {
        const first = action.text.trim().match(/^([a-z]+)\s+[^\s=(.[]/);
        if (!first || words.includes(first[1]) || JS_RESERVED.has(first[1])) continue;
        const near = suggestion(context, first[1], words, action.line, "^\\s*");
        // Only blame a statement that is broken on its own and works with the suggested word.
        const compiles = text => { try { new Function(...params, compileActions([{ ...action, text }], context)); return true; } catch (_) { return false; } };
        if (near && !compiles(action.text) && compiles(action.text.trim().replace(first[1], near.fix.replace))) throw errorAt(context, "LNX602", `Invalid code in ${label}: “${first[1]}” is not a built-in action.`, action.line, near.column, near.hint, null, cause, near.fix);
      }
      throw errorAt(context, "LNX602", `Invalid code in ${label}: ${cause.message}`, line, 1, "Use a built-in action or a valid JavaScript-compatible statement.", null, cause); }
  }

  function generateDocument(doc, context, options) {
    const css = generateStyles(doc.styles, context.plugins || []); const componentMap = new Map(doc.components.map(x => [x.name, x]));
    const states = doc.states.map(x => `let ${x.name} = (${x.expression});`).join("\n  ");
    const namedActions = doc.actions.map(x => `function ${x.name}(${x.params.join(", ")}) { ${compileActions(x.actions, context)} }`).join("\n  ");
    const computedDeclarations = doc.computed.length ? `let ${doc.computed.map(x => x.name).join(", ")};` : "";
    const computed = doc.computed.map(x => `${x.name} = (${x.expression});`).join("\n    ");
    const bodyTemplate = compileNodes(doc.view, { context, componentMap, slot: "", componentStack: [] });
    const ready = doc.ready.length ? compileActions(doc.ready, context) : "";
    const pluginRuntime=(context.plugins||[]).map(x=>x.runtime).filter(Boolean).join("\n  ");
    const runtime = `
((__Promise, __Reflect, __Object) => {
  "use strict";
  // State changed in a timer or fetch callback redraws the page (#36). These
  // function declarations shadow the browser's versions for LYNX code only, and
  // are hoisted so state initializers can use them. Each callback queues a
  // render when it finishes, and again when a promise it returns settles. In a
  // promise chain the watcher handles both outcomes on its own branch, so a
  // rejection the app catches downstream is not reported as unhandled. Timers
  // drop the callback's result, so there a rejection goes to the error report,
  // after the render (which clears the error panel) has run.
  function __afterAsync(fn, reportRejection = false) { if (typeof fn !== "function") return fn; return function (...args) { let result; try { result = fn.apply(this, args); } finally { __queueRender(); } if (result && typeof result.then === "function") result.then(__queueRender, error => { __queueRender(); if (reportRejection) queueMicrotask(() => __report(error)); }); return result; }; }
  // A real Promise subclass, so instanceof Promise still holds. Its then wraps
  // both callbacks; catch, finally, await and chained thens all go through it.
  // Promise, Reflect and Object come in as parameters from outside this scope,
  // since LYNX code may declare state with those names.
  function __TrackedPromise(executor) { return __Reflect.construct(__Promise, [executor], __TrackedPromise); }
  function __track(promise) { return __TrackedPromise.resolve(promise); }
  function __trackResponse(response) { if (response && typeof response === "object") for (const name of ["json", "text", "blob", "arrayBuffer", "formData", "bytes"]) { const original = response[name]; if (typeof original === "function") { try { __Object.defineProperty(response, name, { configurable: true, value: (...args) => __track(original.apply(response, args)) }); } catch (_) {} } } return response; }
  function setTimeout(callback, ...rest) { return window.setTimeout(__afterAsync(callback, true), ...rest); }
  function setInterval(callback, ...rest) { return window.setInterval(__afterAsync(callback, true), ...rest); }
  function requestAnimationFrame(callback) { return window.requestAnimationFrame(__afterAsync(callback, true)); }
  function fetch(...args) { return __track(window.fetch(...args).then(__trackResponse)); }
  __Object.setPrototypeOf(__TrackedPromise, __Promise);
  __TrackedPromise.prototype = __Object.create(__Promise.prototype, { constructor: { value: __TrackedPromise, writable: true, configurable: true }, then: { value(onFulfilled, onRejected) { return __Promise.prototype.then.call(this, __afterAsync(onFulfilled), __afterAsync(onRejected)); }, writable: true, configurable: true } });
  const __root = document.getElementById("lynx-root");
  ${states}
  ${computedDeclarations}
  ${pluginRuntime}
  ${namedActions}
  let __handlers = [], __bindings = new Map(), __eventSiteCounts = new Map(), __bindSiteCounts = new Map(), __globalCleanups = [], __scheduled = false, __rendering = false, __currentEvent = null, __restoringFocus = false;
  const __debounceTimers = new Map(), __throttleTimes = new Map(), __onceFired = new Set();
  const __esc = value => String(value ?? "").replaceAll("&", "&amp;").replaceAll("<", "&lt;").replaceAll(">", "&gt;").replaceAll('"', "&quot;").replaceAll("'", "&#39;");
  const __classNames = (...values) => { const out = []; const add = value => { if (!value) return; if (Array.isArray(value)) { value.forEach(add); return; } if (typeof value === "object") { Object.keys(value).forEach(key => { if (value[key]) out.push(key); }); return; } String(value).split(/\\s+/).filter(Boolean).forEach(item => out.push(item)); }; values.forEach(add); return [...new Set(out)].join(" "); };
  function __cssPart(value) { const text = String(value ?? ""); return /[;{}]/.test(text) ? "" : text; }
  function __url(value) { if (value === false || value === null || value === undefined || value === true) return value; const text = String(value); if (/^(?:javascript|vbscript):/i.test(text.replace(/[\\u0000-\\u0020\\u007f-\\u009f]/g, ""))) { console.warn("LYNX blocked an unsafe URL:", text.slice(0, 80)); return "about:blank#blocked"; } return text; }
  const __attr = (name, value) => { if (value === false || value === null || value === undefined) return ""; if (value === true) return " " + name; if (name === "class") value = __classNames(value); if (name === "style" && value && typeof value === "object") value = Object.entries(value).filter(([,v]) => v !== null && v !== undefined && v !== false).filter(([k,v]) => /^(?:--[A-Za-z0-9_-]+|-?[A-Za-z][A-Za-z0-9_-]*)$/.test(k) && !/[;{}]/.test(String(v))).map(([k,v]) => k.replace(/[A-Z]/g, m => "-" + m.toLowerCase()) + ":" + v).join(";"); return " " + name + '=\"' + __esc(value) + '\"'; };
  const __list = value => Array.isArray(value) ? value : (value == null ? [] : (typeof value[Symbol.iterator] === "function" ? Array.from(value) : Object.entries(value)));
  const __event = config => { const id = __handlers.length, occurrence = __eventSiteCounts.get(config.site) || 0; __eventSiteCounts.set(config.site, occurrence + 1); config.key = config.site + ":" + occurrence; __handlers.push(config); return config.target === "element" ? " data-lynx-event-" + id : ""; };
  const __bind = config => { const occurrence = __bindSiteCounts.get(config.site) || 0; __bindSiteCounts.set(config.site, occurrence + 1); const key = config.site + ":" + occurrence; __bindings.set(key, config); return " data-lynx-bind=\\\"" + key + "\\\""; };
  const __dispatch = (name, detail, origin) => (origin && origin.dispatchEvent ? origin : __root).dispatchEvent(new CustomEvent(name, { detail, bubbles: true }));
  const __queueRender = () => { if (__scheduled) return; __scheduled = true; queueMicrotask(() => { __scheduled = false; __safeRender(); }); };
  const __report = error => { console.error("LYNX runtime error", error); let panel = document.getElementById("lynx-runtime-error"); if (!panel && document.body) { panel = document.createElement("pre"); panel.id = "lynx-runtime-error"; panel.setAttribute("role", "alert"); document.body.appendChild(panel); } if (panel) panel.textContent = "LYNX runtime error: " + (error && error.message ? error.message : String(error)); try { if (__root) __root.dispatchEvent(new CustomEvent("lynx:error", { detail: error, bubbles: true })); } catch (_) {} };
  const __clearError = () => { const panel = document.getElementById("lynx-runtime-error"); if (panel && panel.remove) panel.remove(); };
  const __passes = (entry, event) => { const mods = entry.modifiers; if (mods.includes("self") && event.target !== event.currentTarget) return false; if (mods.includes("ctrl") && !event.ctrlKey) return false; if (mods.includes("shift") && !event.shiftKey) return false; if (mods.includes("alt") && !event.altKey) return false; if (mods.includes("meta") && !event.metaKey) return false; const keyboardEvent = /^key(?:down|up|press)$/i.test(entry.type); if (keyboardEvent) { const keyMap = ${JSON.stringify(KEY_FILTERS)}; const eventKey = event.key === "Esc" ? "Escape" : event.key === "Spacebar" ? " " : event.key; for (const key of Object.keys(keyMap)) if (mods.includes(key) && eventKey !== keyMap[key]) return false; } else { const buttons = { left: 0, middle: 1, right: 2 }; for (const key of Object.keys(buttons)) if (mods.includes(key) && event.button !== buttons[key]) return false; } return true; };
  const __invoke = (entry, event) => { const key = entry.key; if (__restoringFocus) return; if (!__passes(entry, event) || (entry.modifiers.includes("once") && __onceFired.has(key))) return; if (entry.modifiers.includes("prevent") && event.cancelable !== false) event.preventDefault(); if (entry.modifiers.includes("stop")) event.stopPropagation(); const run = () => { if (entry.modifiers.includes("once")) __onceFired.add(key); const previousEvent = __currentEvent; __currentEvent = event; try { entry.handler(event); __queueRender(); } catch (error) { __report(error); } finally { __currentEvent = previousEvent; } }; if (entry.debounce) { clearTimeout(__debounceTimers.get(key)); __debounceTimers.set(key, window.setTimeout(() => { __debounceTimers.delete(key); run(); }, entry.debounce)); return; } if (entry.throttle) { const now = Date.now(), last = __throttleTimes.get(key) || 0; if (now - last < entry.throttle) return; __throttleTimes.set(key, now); } run(); };
  function __safeRender() { if (__rendering) return; if (!__root) { __report(new Error("LYNX root element was not found.")); return; } try { __rendering = true; __clearError(); __render(); } catch (error) { __report(error); } finally { __rendering = false; } }
  function __render() {
    const __activeElement = document.activeElement; const __activeInside = !!(__activeElement && __activeElement !== __root && __root.contains && __root.contains(__activeElement)); let __activeEventKey = null; if (__activeInside && __activeElement.attributes) for (const attribute of Array.from(__activeElement.attributes)) { const match = /^data-lynx-event-(\\d+)$/.exec(attribute.name); if (match && __handlers[Number(match[1])]) { __activeEventKey = __handlers[Number(match[1])].key; break; } } const __activeId = __activeInside && __activeElement.id ? __activeElement.id : null; const __activeBindKey = __activeElement && __activeElement.getAttribute ? __activeElement.getAttribute("data-lynx-bind") : null; const __selection = __activeElement && typeof __activeElement.selectionStart === "number" ? [__activeElement.selectionStart, __activeElement.selectionEnd] : null;
    __globalCleanups.forEach(fn => fn()); __globalCleanups = []; __handlers = []; __bindings = new Map(); __eventSiteCounts = new Map(); __bindSiteCounts = new Map();
    ${computed}
    __root.innerHTML = \`${bodyTemplate}\`;
    for (let id = 0; id < __handlers.length; id += 1) { const entry = __handlers[id]; const listener = event => __invoke(entry, event); const options = { capture: entry.modifiers.includes("capture"), passive: entry.modifiers.includes("passive") }; if (entry.target === "element") { const element = __root.querySelector("[data-lynx-event-" + id + "]"); if (element) element.addEventListener(entry.type, listener, options); } else { const target = entry.target === "window" ? window : document; target.addEventListener(entry.type, listener, options); __globalCleanups.push(() => target.removeEventListener(entry.type, listener, options)); } }
    __root.querySelectorAll("[data-lynx-bind]").forEach(element => { const key = element.getAttribute("data-lynx-bind"), binding = __bindings.get(key); if (!binding) return; const property = binding.property === "auto" ? (element.type === "checkbox" || element.type === "radio" ? "checked" : "value") : binding.property; const value = binding.getter(); if (element[property] !== value && String(element[property]) !== String(value ?? "")) element[property] = value ?? ""; const eventName = binding.modifiers.includes("lazy") || property === "checked" || element.tagName === "SELECT" ? "change" : "input"; element.addEventListener(eventName, () => { let next = element[property]; if (binding.modifiers.includes("trim") && typeof next === "string") next = next.trim(); if (binding.modifiers.includes("number")) next = next === "" ? null : Number(next); binding.setter(next); __queueRender(); }); });
    if (__activeBindKey !== null) { const next = __root.querySelector('[data-lynx-bind="' + __activeBindKey + '"]'); if (next) { __restoringFocus = true; try { next.focus(); } finally { __restoringFocus = false; } if (__selection && typeof next.setSelectionRange === "function") try { next.setSelectionRange(__selection[0], __selection[1]); } catch (_) {} } } else if (__activeEventKey !== null || __activeId !== null) { let next = null; if (__activeEventKey !== null) for (let id = 0; id < __handlers.length && !next; id += 1) if (__handlers[id].key === __activeEventKey && __handlers[id].target === "element") next = __root.querySelector("[data-lynx-event-" + id + "]"); if (!next && __activeId !== null) next = Array.from(__root.querySelectorAll("[id]")).find(element => element.id === __activeId) || null; if (next && typeof next.focus === "function" && document.activeElement !== next) { __restoringFocus = true; try { next.focus(); } finally { __restoringFocus = false; } } }
  }
  __safeRender();
  try { ${ready}${doc.ready.length ? " __queueRender();" : ""} } catch (error) { __report(error); }
})(Promise, Reflect, Object);`;
    try { new Function(runtime); }
    catch (cause) { throw errorAt(context, "LNX603", `The generated runtime is invalid: ${cause.message}`, 1, 1, "Check declaration names and report this compiler issue if valid LYNX produced the error.", null, cause); }
    const safeRuntime = runtime.replace(/<\/script/gi, "<\\/script"); const safeCss = css.replace(/<\/style/gi, "<\\/style"); const generator = options.generatorComment === false ? "" : `\n  <meta name="generator" content="LYNX ${VERSION}">`;
    return `<!doctype html>\n<html lang="${escapeAttribute(doc.lang)}">\n<head>\n  <meta charset="utf-8">\n  <meta name="viewport" content="width=device-width, initial-scale=1">${generator}\n  <title>${escapeHtml(doc.title)}</title>\n  <style>\n${indentText(safeCss, 4)}\n  </style>\n</head>\n<body>\n  <div id="lynx-root"></div>\n  <script>${safeRuntime}\n  </script>\n</body>\n</html>\n`;
  }

  function generateStyles(rules, plugins = []) {
    const base = `* { box-sizing: border-box; }\n[hidden] { display: none !important; }\n.lynx-row { display: flex; align-items: center; gap: 1rem; }\n.lynx-column, .lynx-stack { display: flex; flex-direction: column; gap: 1rem; }\n#lynx-runtime-error { position: fixed; z-index: 2147483647; right: 1rem; bottom: 1rem; max-width: min(42rem, calc(100vw - 2rem)); max-height: 40vh; overflow: auto; margin: 0; padding: 1rem; border: 1px solid #ff7b7b; border-radius: .7rem; color: #ffeaea; background: #5b1010; white-space: pre-wrap; font: 13px/1.5 ui-monospace, monospace; }`;
    const custom=rules.map(rule=>flattenRule(rule,null)).filter(Boolean).join("\n\n");const pluginCss=plugins.map(x=>x.styles).filter(Boolean).join("\n\n");return [base,pluginCss,custom].filter(Boolean).join("\n\n");
  }

  function flattenRule(rule, parentSelector) {
    if (rule.selector.startsWith("@")) { const declarations = rule.items.filter(x => x.type === "declaration"); const rules = rule.items.filter(x => x.type === "rule"); const direct = declarations.length ? (parentSelector ? `${parentSelector} {\n${declarations.map(x => `  ${x.property}: ${x.value};`).join("\n")}\n}` : declarations.map(x => `${x.property}: ${x.value};`).join("\n")) : ""; const inside = [direct, ...rules.map(x => flattenRule(x, parentSelector))].filter(Boolean).join("\n\n"); return `${rule.selector} {\n${indentText(inside, 2)}\n}`; }
    const selector = parentSelector ? (rule.selector.includes("&") ? rule.selector.replaceAll("&", parentSelector) : `${parentSelector} ${rule.selector}`) : rule.selector;
    const declarations = rule.items.filter(x => x.type === "declaration"), children = rule.items.filter(x => x.type === "rule");
    const own = declarations.length ? `${selector} {\n${declarations.map(x => `  ${x.property}: ${x.value};`).join("\n")}\n}` : "";
    return [own, children.map(child => flattenRule(child, selector)).filter(Boolean).join("\n\n")].filter(Boolean).join("\n\n");
  }

  function compileNodes(nodes, env) {
    let output = "";
    for (let i = 0; i < nodes.length; i += 1) {
      const node = nodes[i];
      if (node.type === "if") {
        const branches = [{ expression: node.expression, children: node.children }]; let elseChildren = null;
        while (nodes[i + 1] && nodes[i + 1].type === "elseif") { i += 1; branches.push({ expression: nodes[i].expression, children: nodes[i].children }); }
        if (nodes[i + 1] && nodes[i + 1].type === "else") { i += 1; elseChildren = nodes[i].children; }
        let expression = elseChildren ? `\`${compileNodes(elseChildren, env)}\`` : "``";
        for (let b = branches.length - 1; b >= 0; b -= 1) expression = `((${branches[b].expression}) ? \`${compileNodes(branches[b].children, env)}\` : ${expression})`;
        output += `\${${expression}}`;
      } else if (node.type === "elseif" || node.type === "else") throw new LynxError(`${node.type} must follow if at the same indentation.`, { code: "LNX515", line: node.line });
      else if (node.type === "each") output += `\${__list(${node.expression}).map((${node.item}, ${node.indexName}) => \`${compileNodes(node.children, env)}\`).join("")}`;
      else if (node.type === "element") output += compileElement(node, env);
      else if (node.type === "slot") output += env.slot || "";
      else throw new LynxError(`${node.type} can only appear inside an element.`, { code: "LNX516", line: node.line, hint: "Indent it under the element it belongs to." });
    }
    return output;
  }

  function compileElement(node, env) {
    const component = env.componentMap.get(node.originalTag); if (component) return compileComponent(node, component, env);
    const attributes = node.children.filter(x => x.type === "attribute"), events = node.children.filter(x => x.type === "event"), bindings = node.children.filter(x => x.type === "bind"), content = node.children.filter(x => !["attribute", "event", "bind", "prop"].includes(x.type));
    const classAttribute = attributes.find(attr => attr.name === "class");
    let attrs = ""; if (node.id) attrs += ` id="${escapeAttribute(node.id)}"`;
    if (classAttribute) attrs += `\${__attr("class", __classNames(${JSON.stringify(node.classes.join(" "))}, ${compileValueExpression(classAttribute.value)}))}`;
    else if (node.classes.length) attrs += ` class="${escapeAttribute(node.classes.join(" "))}"`;
    for (const attr of attributes) if (attr !== classAttribute) attrs += `\${__attr(${JSON.stringify(attr.name)}, ${URL_ATTRIBUTES.has(attr.name.toLowerCase()) && isDynamicValue(attr.value) ? `__url(${compileValueExpression(attr.value)})` : compileValueExpression(attr.value, attr.name.toLowerCase() === "style")})}`;
    for (const event of events) attrs += `\${__event(${compileEventConfig(event, env.context)})}`;
    if (bindings.length) { const binding = bindings[0]; attrs += `\${__bind({ site: ${JSON.stringify("bind:" + binding.line)}, getter: () => ${binding.name}, setter: value => { ${binding.name} = value; }, property: ${JSON.stringify(binding.property)}, modifiers: ${JSON.stringify(binding.modifiers)} })}`; }
    if (VOID_TAGS.has(node.tag)) { if (node.text || content.length) throw new LynxError(`<${node.tag}> cannot contain text or child elements.`, { code: "LNX517", line: node.line, hint: "Put the text next to it instead. For an image description, use @alt:." }); return `<${node.tag}${attrs}>`; }
    const inline = node.text === null || node.text === "" ? "" : compileText(node.text); return `<${node.tag}${attrs}>${inline}${compileNodes(content, env)}</${node.tag}>`;
  }

  function compileComponent(node, component, env) {
    if (env.componentStack.length >= MAX_DEPTH) throw new LynxError(`Components are nested more than ${MAX_DEPTH} levels deep.`, { code: "LNX527", line: node.line, hint: "Flatten the component structure so fewer components sit inside each other." });
    if (env.componentStack.includes(component.name)) throw new LynxError(`Recursive component cycle: ${[...env.componentStack, component.name].join(" -> ")}`, { code: "LNX518", line: node.line, hint: "Recursive components are not supported. Remove the cycle between these components." });
    const props = new Map(node.children.filter(x => x.type === "prop").map(x => [x.name, x]));
    const slotNodes = node.children.filter(x => !["prop", "attribute", "event", "bind"].includes(x.type));
    const inlineSlot = node.text === null || node.text === "" ? "" : compileText(node.text);
    const slot = inlineSlot + compileNodes(slotNodes, env);
    const entries = component.params.filter(param => props.has(param.name)).map(param => `${JSON.stringify(param.name)}: ${compileValueExpression(props.get(param.name).value)}`);
    const args = component.params.map(param => param.defaultExpression ? `${param.name} = (${param.defaultExpression})` : param.name).join(", ");
    const body = compileNodes(component.children, { ...env, slot, componentStack: [...env.componentStack, component.name] });
    return `\${(({ ${args} }) => \`${body}\`)({ ${entries.join(", ")} })}`;
  }

  function compileEventConfig(event, context) {
    const code = compileActions(event.actions, context); return `{ site: ${JSON.stringify("event:" + event.line)}, type: ${JSON.stringify(event.event)}, target: ${JSON.stringify(event.target)}, modifiers: ${JSON.stringify(event.modifiers)}, debounce: ${event.debounce}, throttle: ${event.throttle}, handler: event => { ${code} } }`;
  }

  function compileActions(actions, context = {}) {
    return actions.map(action => {
      const text=action.text.trim();
      for(const plugin of context.plugins||[])for(const [name,fn] of Object.entries(plugin.actions))if(text===name||text.startsWith(name+" ")){try{const code=fn({text,argument:text.slice(name.length).trim(),plugin:{name:plugin.name,version:plugin.version}});if(typeof code!=="string"||!code.trim())throw new Error("action compiler returned no code");return /[;}\n]$/.test(code.trim())?code:code+";";}catch(cause){throw new LynxError(`Plugin ${plugin.name} action “${name}” failed: ${cause.message}`,{code:"LNX707",line:action.line,hint:"Check the plugin action syntax."});}}
      let match = text.match(/^set\s+(.+?)\s*=\s*(.+)$/); if (match) return `${match[1]} = ${match[2]};`;
      match = text.match(/^toggle\s+(.+)$/); if (match) return `${match[1]} = !(${match[1]});`;
      match = text.match(/^increment\s+(.+?)(?:\s+by\s+(.+))?$/); if (match) return `${match[1]} += (${match[2] || "1"});`;
      match = text.match(/^decrement\s+(.+?)(?:\s+by\s+(.+))?$/); if (match) return `${match[1]} -= (${match[2] || "1"});`;
      match = text.match(/^append\s+(.+)\s+to\s+([A-Za-z_$][\w$]*)$/); if (match) return `${match[2]} = [...${match[2]}, ${match[1]}];`;
      match = text.match(/^remove\s+(.+)\s+from\s+([A-Za-z_$][\w$]*)$/); if (match) return `${match[2]} = ${match[2]}.filter((_, __index) => __index !== (${match[1]}));`;
      match = text.match(/^clear\s+([A-Za-z_$][\w$]*)$/); if (match) return `${match[1]} = Array.isArray(${match[1]}) ? [] : "";`;
      match = text.match(/^show\s+(.+)$/); if (match) return `alert(${match[1]});`;
      match = text.match(/^log\s+(.+)$/); if (match) return `console.log(${match[1]});`;
      match = text.match(/^go\s+(.+)$/); if (match) return `window.location.href = __url(${match[1]});`;
      match = text.match(/^dispatch\s+(.+?)(?:\s+with\s+(.+))?$/); if (match) return `__dispatch(${match[1]}, ${match[2] || "null"}, __currentEvent && __currentEvent.currentTarget ? __currentEvent.currentTarget : __root);`;
      if (text === "prevent") return "if (__currentEvent && __currentEvent.cancelable !== false) __currentEvent.preventDefault();"; if (text === "stop") return "if (__currentEvent) __currentEvent.stopPropagation();";
      return /[;{}]$/.test(text) ? text : `${text};`;
    }).join(" ");
  }

  function compileValueExpression(value, css = false) {
    const trimmed = value.trim(); if (!trimmed) return '""'; const expression = trimmed.match(/^\{([\s\S]+)\}$/); if (expression) return `(${expression[1]})`;
    const unquoted = stripQuotes(trimmed); if (unquoted !== trimmed || /^['"`]/.test(trimmed)) return compileRawString(unquoted, css);
    if (["true", "false", "null", "undefined"].includes(trimmed) || /^-?\d+(?:\.\d+)?$/.test(trimmed)) return trimmed;
    return JSON.stringify(trimmed);
  }

  // Splits quoted text into literal parts and {expression} parts. \{ and \} are
  // literal braces. Braces inside an expression's strings, template literals and
  // object literals are understood, so {'}'} and { {a: 1}.a } work. An empty {} stays
  // literal text, as before. Returns null for unbalanced braces.
  function splitInterpolation(text) {
    const legacy = splitInterpolation03(text); if (legacy) return legacy;
    const parts = []; let literal = "", i = 0;
    while (i < text.length) {
      const ch = text[i];
      if (ch === "\\" && (text[i + 1] === "{" || text[i + 1] === "}")) { literal += text[i + 1]; i += 2; continue; }
      if (ch === "}") return null;
      if (ch !== "{") { literal += ch; i += 1; continue; }
      if (text[i + 1] === "}") { literal += "{}"; i += 2; continue; }
      // Keep the 0.3 reading when the next } closes a brace-free expression that
      // parses, so regex literals and comments with quotes keep working.
      const close = text.indexOf("}", i + 1), open = text.indexOf("{", i + 1);
      let end = close > i + 1 && (open < 0 || open > close) && parsesAsExpression(text.slice(i + 1, close)) ? close : findExpressionEnd(text, i + 1);
      if (end < 0) return null;
      if (literal) parts.push({ type: "text", value: literal }); literal = "";
      parts.push({ type: "expr", value: text.slice(i + 1, end) }); i = end + 1;
    }
    if (literal) parts.push({ type: "text", value: literal });
    return parts;
  }
  // The 0.3 reading: each brace-free {expression} is a value and every other brace
  // is literal text. Text that compiled in 0.3 and has no \\{ or \\} keeps exactly
  // that meaning, so {{name}} still shows the value inside literal braces.
  function splitInterpolation03(text) {
    if (/\\[{}]/.test(text)) return null;
    const opens = (text.match(/\{/g) || []).length, closes = (text.match(/\}/g) || []).length; if (opens !== closes) return null;
    const parts = [], regex = /\{([^{}]+)\}/g; let cursor = 0, match;
    while ((match = regex.exec(text))) {
      if (!parsesAsExpression(match[1])) return null;
      if (match.index > cursor) parts.push({ type: "text", value: text.slice(cursor, match.index) });
      parts.push({ type: "expr", value: match[1] }); cursor = match.index + match[0].length;
    }
    if (cursor < text.length) parts.push({ type: "text", value: text.slice(cursor) });
    return parts;
  }
  function parsesAsExpression(code) { try { new Function(`return (${code}\n);`); return true; } catch { return false; } }
  function findExpressionEnd(text, start) {
    const stack = ["{"];
    for (let i = start; i < text.length; i += 1) {
      const ch = text[i], top = stack[stack.length - 1];
      if (top === "'" || top === '"') { if (ch === "\\") i += 1; else if (ch === top) stack.pop(); continue; }
      if (top === "`") { if (ch === "\\") i += 1; else if (ch === "`") stack.pop(); else if (ch === "$" && text[i + 1] === "{") { stack.push("{"); i += 1; } continue; }
      if (ch === "'" || ch === '"' || ch === "`") stack.push(ch);
      else if (ch === "{") stack.push("{");
      else if (ch === "}") { stack.pop(); if (!stack.length) return i; }
    }
    return -1;
  }
  function compileRawString(text, css = false) {
    let output = ""; for (const part of splitInterpolation(text) || [{ type: "text", value: text }]) output += part.type === "text" ? escapeTemplate(part.value) : css ? `\${__cssPart(${part.value})}` : `\${String(${part.value} ?? "")}`;
    return `\`${output}\``;
  }

  function compileText(text) {
    text = stripQuotes(text.trim()); let output = "";
    for (const part of splitInterpolation(text) || [{ type: "text", value: text }]) output += part.type === "text" ? escapeTemplate(escapeHtml(part.value)) : `\${__esc(${part.value})}`;
    return output;
  }

  function format(source, indentSize = 2) {
    const raw = String(source).replace(/\r\n?/g, "\n").split("\n"); const stack = [0]; const out = [];
    for (const line of raw) {
      if (!line.trim()) { if (out.length && out[out.length - 1] !== "") out.push(""); continue; }
      const spaces = line.match(/^ */)[0].length; while (stack.length > 1 && spaces < stack[stack.length - 1]) stack.pop();
      if (spaces > stack[stack.length - 1]) stack.push(spaces); const level = Math.max(0, stack.indexOf(spaces) >= 0 ? stack.indexOf(spaces) : stack.length - 1);
      out.push(" ".repeat(level * indentSize) + line.trimEnd().trimStart());
    }
    while (out.length && !out[out.length - 1]) out.pop(); return out.join("\n") + "\n";
  }

  function nearest(input, choices) { let best = null, score = Infinity; for (const choice of choices) { const d = distance(input.toLowerCase(), choice.toLowerCase()); if (d < score) { score = d; best = choice; } } return score <= Math.max(2, Math.floor(input.length / 2)) ? best : null; }
  function distance(a, b) { const dp = Array.from({ length: a.length + 1 }, (_, i) => [i]); for (let j = 1; j <= b.length; j += 1) dp[0][j] = j; for (let i = 1; i <= a.length; i += 1) for (let j = 1; j <= b.length; j += 1) dp[i][j] = Math.min(dp[i-1][j]+1, dp[i][j-1]+1, dp[i-1][j-1]+(a[i-1] === b[j-1] ? 0 : 1)); return dp[a.length][b.length]; }
  function stripQuotes(value) { if (value.length >= 2 && ((value.startsWith('"') && value.endsWith('"')) || (value.startsWith("'") && value.endsWith("'")) || (value.startsWith("`") && value.endsWith("`")))) return value.slice(1, -1); return value; }
  function escapeHtml(value) { return String(value).replaceAll("&", "&amp;").replaceAll("<", "&lt;").replaceAll(">", "&gt;"); }
  function escapeAttribute(value) { return escapeHtml(value).replaceAll('"', "&quot;").replaceAll("'", "&#39;"); }
  function escapeTemplate(value) { return String(value).replaceAll("\\", "\\\\").replaceAll("`", "\\`").replaceAll("${", "\\${"); }
  function indentText(value, spaces) { const prefix = " ".repeat(spaces); return value.split("\n").map(line => prefix + line).join("\n"); }

  // Link to the code's entry in docs/diagnostics.md, or null for a string that isn't a LYNX code.
  function diagnosticUrl(code) {
    return /^LNXW?\d{2,3}$/.test(String(code)) ? `${DIAGNOSTICS_URL}#${String(code).toLowerCase()}` : null;
  }
  // Word lists for editors (Studio autocomplete, later the VS Code extension). Copies, so callers can't change the compiler's.
  function vocabulary() {
    return { topLevel: TOP_LEVEL.slice(), aliases: Object.keys(ALIASES), elements: [...KNOWN_ELEMENTS], modifiers: [...KNOWN_MODIFIERS], keyFilters: Object.keys(KEY_FILTERS), mouseButtons: ["left", "middle", "right"], bindProperties: ["value", "checked"], bindModifiers: BIND_MODIFIERS.slice(), actionWords: ACTION_WORDS.slice() };
  }
  return { compile, compileDetailed, validate, format, registerPlugin, unregisterPlugin, listPlugins, diagnosticUrl, vocabulary, version: VERSION, LynxError };
});
