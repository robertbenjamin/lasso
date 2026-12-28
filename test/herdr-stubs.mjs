// Node has no Herdr modules. The tests import the mods' pure rules, which load modules that
// import Herdr, so each Herdr module resolves to a stub of no-op functions.
import { registerHooks } from "node:module";

const STUBS = {
  herdr: [
    "agents",
    "appHome",
    "checking",
    "closeOverlay",
    "exec",
    "focused",
    "hc",
    "knownAgents",
    "layout",
    "nextCommand",
    "notify",
    "openOverlay",
    "panes",
    "props",
    "readTextFile",
    "run",
    "setAgentOrder",
    "setBadge",
    "setShared",
    "settings",
    "shared",
    "spaces",
    "terminals",
    "theme",
    "updates",
    "window",
    "writeTextFile",
  ],
  "gpui-kit": ["Background", "PathBuilder", "View", "div", "image", "svg"],
  "gpui-base": [
    "Input",
    "InputState",
    "Popup",
    "TextView",
    "Textarea",
    "TextareaState",
    "ScrollHandle",
    "h_flex",
    "v_flex",
  ],
};

// The UI kit's elements record what they hold (`__node`: { id, tip, src, kids }), and take any style
// call, so a test can draw a view and read its text (mods/context/render.test.mjs).
const ELEMENT = `const el = (src) => {
  const node = { src, kids: [] };
  const self = new Proxy(function () {}, {
    get(_target, key) {
      if (key === "__node") return node;
      if (key === "then") return undefined;
      if (key === "child") return (kid) => (node.kids.push(kid), self);
      if (key === "children") return (kids) => (node.kids.push(...(kids ?? [])), self);
      if (key === "when") return (yes, then) => (yes ? then(self) : self);
      if (key === "id") return (id) => ((node.id = id), self);
      if (key === "tooltip") return (tip) => ((node.tip = tip), self);
      return () => self;
    },
  });
  return self;
};
const made = { new: () => el() };`;
const ELEMENTS = {
  div: "el",
  svg: "el",
  image: "el",
  h_flex: "el",
  v_flex: "el",
  Input: "made",
  Popup: "made",
  TextView: "made",
  Textarea: "made",
  InputState:
    "{ new: () => ({ on() {}, value: () => '', set_value() {}, focus() {}, set_selected_range() {} }) }",
  TextareaState: "{ new: () => ({ on() {}, value: () => '', set_value() {}, focus() {} }) }",
  ScrollHandle: "{ new: () => ({ offset: () => ({ x: 0, y: 0 }) }) }",
};

registerHooks({
  resolve(specifier, context, next) {
    if (!(specifier in STUBS)) return next(specifier, context);
    const source = [
      ELEMENT,
      ...STUBS[specifier].map((name) => `export const ${name} = ${ELEMENTS[name] ?? "() => {}"};`),
    ].join("\n");
    return { url: `data:text/javascript,${encodeURIComponent(source)}`, shortCircuit: true };
  },
});
