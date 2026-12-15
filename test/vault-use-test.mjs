// Checks the two paths out of a saved login in the vault, straight from the shipped app.js:
// inside the APK it must sign in through the hidden browser and say so; in a browser it must keep
// the old tab-and-copy behaviour. Run with: node test/vault-use-test.mjs
import fs from "fs";

const src = fs.readFileSync(new URL("../app/app.js", import.meta.url), "utf8");
const start = src.indexOf("vaultUse = async function (id) {");
if (start < 0) throw new Error("vaultUse not found in app.js");
const end = src.indexOf("\n};", start);
if (end < 0) throw new Error("vaultUse body not closed");
const body = src.slice(start, end + 3);

function makeEnv({ wrapper, native }) {
  const log = { said: [], opened: [], copied: [], sheetClosed: 0, signInArgs: null };
  const env = {
    log,
    isWrapper: wrapper,
    V: { entries: [{ id: "e1", site: "qureo.education", user: "u@x", pass: "p@ss" }] },
    vaultTouch: () => {},
    closeSheet: () => { log.sheetClosed++; },
    sysSay: (t) => { log.said.push(String(t)); },
    toast: () => {},
    startSignIn: (N, url, u, p, site) => { log.signInArgs = [url, u, p, site]; return "started"; },
    esc: (s) => String(s),
    sheetPage: () => {},
    grp: () => "",
    row2: () => "",
    $: () => ({ onclick: null }),
    navigator: { clipboard: { writeText: (t) => { log.copied.push(t); return Promise.resolve(); } } },
    window: {
      Native: native ? {
        signIn: (...a) => { log.signInArgs = a; return "started"; },
      } : undefined,
      open: (...a) => { log.opened.push(a); },
    },
    setTimeout: () => 0,
  };
  const fn = new Function(...Object.keys(env), body + "\nreturn vaultUse;");
  return { env, vaultUse: fn(...Object.keys(env).map((k) => env[k])) };
}

let fails = 0;
const check = (name, ok, extra) => {
  console.log((ok ? "ok   " : "FAIL ") + name + (ok || !extra ? "" : "  -> " + extra));
  if (!ok) fails++;
};

// 1) inside the APK: invisible sign-in, nothing opened, one line in the chat
{
  const { env, vaultUse } = makeEnv({ wrapper: true, native: true });
  await vaultUse("e1");
  check("apk: Native.signIn called once", env.log.signInArgs !== null);
  check("apk: signIn got url, user, pass, site",
    JSON.stringify(env.log.signInArgs) === JSON.stringify(["https://qureo.education", "u@x", "p@ss", "qureo.education"]),
    JSON.stringify(env.log.signInArgs));
  check("apk: no tab opened", env.log.opened.length === 0);
  check("apk: password not put on the clipboard", env.log.copied.length === 0);
  check("apk: sheet closed", env.log.sheetClosed === 1);
  check("apk: one fact line, names the site", env.log.said.length === 1 && env.log.said[0].includes("qureo.education"), JSON.stringify(env.log.said));
}

// 2) in a browser: the old behaviour stays (tab + copy)
{
  const { env, vaultUse } = makeEnv({ wrapper: false, native: false });
  await vaultUse("e1");
  check("web: no native call", env.log.signInArgs === null);
  check("web: tab opened at the site", env.log.opened.length === 1 && env.log.opened[0][0] === "https://qureo.education");
  check("web: password copied", env.log.copied[0] === "p@ss");
}

// 3) the app but no bridge (older wrapper): falls back to the browser path instead of dying
{
  const { env, vaultUse } = makeEnv({ wrapper: true, native: false });
  await vaultUse("e1");
  check("apk without bridge: falls back to a tab", env.log.opened.length === 1);
}

// 4) closing a session must not touch the clipboard
{
  const cs = src.slice(src.indexOf("async function closeSession(host)"), src.indexOf("async function closeSession(host)") + 1200);
  check("closeSession: no clipboard write", !/navigator\.clipboard/.test(cs));
}

console.log(fails ? fails + " failed" : "all passed");
process.exit(fails ? 1 : 0);
