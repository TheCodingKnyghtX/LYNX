"use strict";
// The words and element sets the LYNX language knows. Plain data, shared by
// every stage; nothing here depends on a compile in progress.

const VOID_TAGS = new Set(["area", "base", "br", "col", "embed", "hr", "img", "input", "link", "meta", "param", "source", "track", "wbr"]);
// Null prototype, so names like `constructor` or `toString` are not aliases.
const ALIASES = Object.assign(Object.create(null), {
  box: { tag: "div", classes: [] }, row: { tag: "div", classes: ["lynx-row"] },
  column: { tag: "div", classes: ["lynx-column"] }, stack: { tag: "div", classes: ["lynx-stack"] },
  text: { tag: "p", classes: [] }, title: { tag: "h1", classes: [] }, subtitle: { tag: "h2", classes: [] },
  link: { tag: "a", classes: [] }, image: { tag: "img", classes: [] }, field: { tag: "input", classes: [] }
});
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

module.exports = { VOID_TAGS, ALIASES, CODE_ATTRIBUTE, URL_ATTRIBUTES, BIND_PROPERTIES, PHRASING_ONLY, INLINE_ONLY, BLOCK_TAGS, RESERVED, JS_RESERVED, KEY_FILTERS, KNOWN_MODIFIERS, TOP_LEVEL, BIND_MODIFIERS, ACTION_WORDS, KNOWN_ELEMENTS };
