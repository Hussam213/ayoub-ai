// The full-screen image viewer, straight from the shipped app.js: any image bubble opens, closing
// puts the conversation back where it was, zoom and pan stay inside the picture, and the chrome is
// the app's own brown rather than a blue viewer. Run with: node test/image-viewer-test.mjs
import fs from "fs";

let fails = 0;
function check(name, ok, extra) {
  console.log((ok ? "ok   " : "FAIL ") + name + (ok || !extra ? "" : "  -> " + extra));
  if (!ok) fails++;
}

const src = fs.readFileSync(new URL("../app/app.js", import.meta.url), "utf8");
const code = src.slice(src.indexOf("/* ---------- part36")).replace('Object.assign(EN, { "إغلاق": "Close" });', "");

function fakeEl(tag) {
  const el = {
    tag, style: {}, dataset: {}, children: [],
    classList: {
      _s: new Set(),
      add(c) { this._s.add(c); },
      remove(c) { this._s.delete(c); },
      contains(c) { return this._s.has(c); },
    },
    setAttribute(k, v) { el[k] = v; },
    getAttribute(k) { return el[k]; },
    appendChild(c) { el.children.push(c); return c; },
    addEventListener() {},
    querySelector() { return fakeEl("button"); },
    set innerHTML(v) { el._html = v; },
    get innerHTML() { return el._html || ""; },
    scrollTop: 0,
  };
  return el;
}

const registry = {};
const doc = {
  body: fakeEl("body"),
  head: fakeEl("head"),
  createElement: (t) => fakeEl(t),
  getElementById: (id) => registry[id] || doc.body.children.find((c) => c.id === id) || doc.head.children.find((c) => c.id === id) || null,
  addEventListener: () => {},
};
const list = fakeEl("main"); list.scrollTop = 740; registry["list"] = list;
const win = { innerWidth: 412, innerHeight: 900 };
const S = { msgs: [{ id: "m1", media: { kind: "image", thumb: "data:image/jpeg;base64,AAA" } }] };

const fn = new Function("document", "window", "S", "idb", "EN",
  code + "\nreturn { openImage, closeImage, IV, ivApply, ivClamp };");
const api = fn(doc, win, S, { get: async () => null }, {});

// the overlay is created on first open, and the image element with it
registry["imgView"] = null;
const before = list.scrollTop;
await api.openImage("m1");
const overlay = doc.body.children.find((c) => c.id === "imgView") || null;
check("overlay exists after opening", !!overlay);
check("overlay is shown", overlay && overlay.classList.contains("on"));
check("starts unzoomed", api.IV.scale === 1 && api.IV.tx === 0 && api.IV.ty === 0, JSON.stringify(api.IV));

api.closeImage();
check("closing hides the overlay", !overlay.classList.contains("on"));
check("closing restores the scroll position", list.scrollTop === before, list.scrollTop + " vs " + before);

// zoom is clamped so the picture still covers the screen
api.IV.scale = 3; api.IV.tx = 500; api.IV.ty = 500;
api.ivApply();
check("panning cannot push the picture off screen", api.IV.tx <= 0 && api.IV.ty <= 0, JSON.stringify({ tx: api.IV.tx, ty: api.IV.ty }));
api.IV.scale = 0.4; api.ivApply();
check("zoom cannot go below the whole picture", api.IV.scale === 1 && api.IV.tx === 0, JSON.stringify(api.IV));

// the chrome is the palette, not a blue viewer
const css = (doc.head.children.find((c) => c.tag === "style") || { _html: "" })._html || "";
const colours = css.match(/#[0-9a-fA-F]{3,8}/g) || [];
const cool = colours.filter((h) => {
  const s = h.slice(1);
  if (s.length < 6) return false;
  const r = parseInt(s.slice(0, 2), 16), g = parseInt(s.slice(2, 4), 16), b = parseInt(s.slice(4, 6), 16);
  return b > r + 12 || g > r + 12;
});
check("no blue or green in the viewer chrome", cool.length === 0, JSON.stringify(colours));

console.log(fails ? fails + " failed" : "all passed");
process.exit(fails ? 1 : 0);
