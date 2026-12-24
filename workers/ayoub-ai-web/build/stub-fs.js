// A browser we drive has no disk. Nothing in the fill path writes a file, so this stands in for
// node:fs and throws if it is ever reached, instead of pretending to work.
const no = () => { throw new Error('no filesystem in the worker'); };
const fs = { promises: { writeFile: no, readFile: no, mkdir: no, unlink: no, stat: no },
  writeFileSync: no, readFileSync: no, existsSync: () => false, mkdirSync: no, unlinkSync: no,
  createWriteStream: no, constants: {} };
export default fs;
export const promises = fs.promises;
export const writeFileSync = fs.writeFileSync;
export const readFileSync = fs.readFileSync;
export const existsSync = fs.existsSync;
export const mkdirSync = fs.mkdirSync;
export const unlinkSync = fs.unlinkSync;
export const createWriteStream = fs.createWriteStream;
export const constants = fs.constants;
