// The pieces of node:path the browser code touches, without a filesystem behind them.
export const sep = '/';
export const join = (...p) => p.filter((x) => x != null && x !== '').join('/').replace(/\/+/g, '/');
export const resolve = (...p) => join(...p);
export const dirname = (p) => String(p).replace(/\/[^/]*$/, '') || '.';
export const basename = (p) => String(p).split('/').pop();
export const extname = (p) => { const b = basename(p); const i = b.lastIndexOf('.'); return i > 0 ? b.slice(i) : ''; };
export const isAbsolute = (p) => String(p).startsWith('/');
export const normalize = (p) => join(p);
export default { sep, join, resolve, dirname, basename, extname, isAbsolute, normalize };
