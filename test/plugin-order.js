"use strict";
// Plugin transforms run before semantic validation (#19). These tests pin
// both halves of that contract before the compiler is split into stages:
// a plugin can supply something validation needs, and validation still
// catches a mistake a plugin introduces.
const assert = require("assert");
const LYNX = require("../compiler/lynx.js");

function element(tag, text, line, children = []) {
  return { type: "element", originalTag: tag, tag, id: null, classes: [], text, children, line };
}

// 1. A transform supplies a component that the source uses but never declares.
const supplier = {
  name: "badge-supplier",
  version: "1.0.0",
  transformDocument(doc) {
    doc.components.push({ name: "Badge", params: [{ name: "label", defaultExpression: null }], children: [element("text", '"Badge: {label}"', 1)], line: 1 });
  },
};
const usesBadge = 'page "order"\nuse "badge-supplier"\nview:\n  Badge:\n    prop label: "new"';
// Without the plugin, the same source is rejected as an unknown component.
assert.throws(() => LYNX.compile('page "order"\nview:\n  Badge:\n    prop label: "new"'), e => e.code === "LNX506");
const supplied = LYNX.compile(usesBadge, { plugins: [supplier] });
assert(supplied.includes("Badge: "), "the plugin-supplied component should render");
assert(supplied.includes("new"), "the prop passed to the plugin-supplied component should render");

// 2. A transform introduces a mistake, and validation still reports it.
const renamer = {
  name: "prop-renamer",
  version: "1.0.0",
  transformDocument(doc) {
    for (const node of doc.view) for (const child of node.children) if (child.type === "prop") child.name = "subtitle";
  },
};
const usesCard = 'page "order"\nuse "prop-renamer"\ncomponent Card(title):\n  text: "{title}"\nview:\n  Card:\n    prop title: "Hi"';
assert.doesNotThrow(() => LYNX.compile(usesCard.replace('use "prop-renamer"\n', "")), "the source is valid before the transform");
assert.throws(() => LYNX.compile(usesCard, { plugins: [renamer] }), e => e.code === "LNX508" && /subtitle/.test(e.message), "a prop the plugin renames to an unknown name must still be rejected");

// A transform that references a component nobody declares is also caught.
const ghost = { name: "ghost-component", version: "1.0.0", transformDocument(doc) { doc.view.push(element("Ghost", "", 1)); } };
assert.throws(() => LYNX.compile('page "order"\nuse "ghost-component"\nview:\n  text: "x"', { plugins: [ghost] }), e => e.code === "LNX506");

console.log("Plugin-order tests passed.");
