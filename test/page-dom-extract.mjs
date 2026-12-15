// Pull the exact click/type scripts out of Page.java so the test runs the shipped code.
import fs from 'node:fs';
const SRC = fs.readFileSync('new URL('../android/page/Page.java', import.meta.url).pathname', 'utf8');

function decode(lit) {
  let out = '';
  for (let i = 0; i < lit.length; i++) {
    const c = lit[i];
    if (c !== '\\') { out += c; continue; }
    const n = lit[++i];
    if (n === 'u') { out += String.fromCharCode(parseInt(lit.slice(i + 1, i + 5), 16)); i += 4; }
    else if (n === 'n') out += '\n';
    else if (n === 't') out += '\t';
    else if (n === 'r') out += '\r';
    else if (n === '"') out += '"';
    else if (n === "'") out += "'";
    else if (n === '\\') out += '\\';
    else out += '\\' + n;
  }
  return out;
}

export function javaScript(anchor, subs) {
  const at = SRC.indexOf(anchor);
  if (at < 0) throw new Error('anchor not found: ' + anchor);
  const end = SRC.indexOf('new ValueCallback<String>()', at);
  const expr = SRC.slice(at, end);
  let out = '', i = 0;
  while (i < expr.length) {
    const c = expr[i];
    if (c === '"') {
      let j = i + 1, lit = '';
      while (j < expr.length && expr[j] !== '"') { if (expr[j] === '\\') { lit += expr[j] + expr[j + 1]; j += 2; } else { lit += expr[j]; j++; } }
      out += decode(lit); i = j + 1; continue;
    }
    if (c === '/' && expr[i + 1] === '/') { const nl = expr.indexOf('\n', i); i = nl < 0 ? expr.length : nl + 1; continue; }
    if (expr.startsWith('q(', i)) {
      const close = expr.indexOf(')', i);
      const name = expr.slice(i + 2, close).trim();
      out += subs[name]; i = close + 1; continue;
    }
    i++;
  }
  return out;
}
