import { readFileSync, writeFileSync, readdirSync, mkdirSync } from 'node:fs';

const inDir = process.env.MAKEFUN_INPUT_DIR || '/input';
const outDir = process.env.MAKEFUN_OUTPUT_DIR || '/output';

const files = readdirSync(inDir);
let inName = files[0];
for (let i = 0; i < files.length; i++) {
  if (files[i].endsWith('.in')) { inName = files[i]; break; }
}
const outName = inName.endsWith('.in') ? inName.slice(0, -3) + '.out' : inName + '.out';

let buf = readFileSync(inDir + '/' + inName);
// Spec guarantees an LF after the last line; if it is missing, add one so
// the final partial line still gets its answer.
if (buf.length > 0 && buf[buf.length - 1] !== 10) {
  buf = Buffer.concat([buf, Buffer.from([10])]);
}
const n = buf.length;

// Output: at most 11 bytes per line ("XX INVALID\n"). Grow if needed
// (many empty lines can make the output larger than the input).
let cap = n + 64;
let out = Buffer.allocUnsafe(cap);
let op = 0;

// Per-line state.
let len = 0;        // non-space byte count (== char count when all-ASCII;
                    // any non-ASCII byte already makes the line invalid)
let ok = 1;         // pattern /^[A-Z]{2}\d{2}[A-Z0-9]+$/ still possible
let rem = 0;        // mod-97 over chars from position 4 onward
let f0 = 0, f1 = 0, f2 = 0, f3 = 0; // first four normalized bytes

for (let i = 0; i < n; i++) {
  const b = buf[i];
  if (b === 10) { // LF: emit answer for this line
    let valid = 0;
    if (ok === 1 && len >= 15 && len <= 34) {
      // Append the first four chars (LLDD) to the rearranged sequence.
      let r = (rem * 100 + (f0 - 55)) % 97;
      r = (r * 100 + (f1 - 55)) % 97;
      r = (r * 10 + (f2 - 48)) % 97;
      r = (r * 10 + (f3 - 48)) % 97;
      if (r === 1) valid = 1;
    }
    if (op + 11 > cap) {
      const bigger = Buffer.allocUnsafe(cap * 2);
      out.copy(bigger, 0, 0, op);
      out = bigger;
      cap *= 2;
    }
    if (f0 >= 65 && f0 <= 90 && f1 >= 65 && f1 <= 90) {
      out[op] = f0; out[op + 1] = f1;
    } else {
      out[op] = 88; out[op + 1] = 88; // "XX"
    }
    out[op + 2] = 32;
    if (valid === 1) {
      out[op + 3] = 86; out[op + 4] = 65; out[op + 5] = 76;
      out[op + 6] = 73; out[op + 7] = 68; out[op + 8] = 10;
      op += 9;
    } else {
      out[op + 3] = 73; out[op + 4] = 78; out[op + 5] = 86;
      out[op + 6] = 65; out[op + 7] = 76; out[op + 8] = 73;
      out[op + 9] = 68; out[op + 10] = 10;
      op += 11;
    }
    len = 0; ok = 1; rem = 0; f0 = 0; f1 = 0; f2 = 0; f3 = 0;
    continue;
  }
  // Once the line is certainly invalid and both leading bytes are known,
  // nothing later in the line can change the answer: skip to the LF
  // (spaces included, so this check comes before the space strip).
  if (ok === 0 && len >= 2) {
    const j = buf.indexOf(10, i);
    i = (j === -1 ? n : j) - 1;
    continue;
  }
  if (b === 32) continue; // strip spaces (U+0020 only)

  let c = b;
  if (c >= 97 && c <= 122) c -= 32; // upper-case a-z
  const isLetter = c >= 65 && c <= 90;
  const isDigit = c >= 48 && c <= 57;

  if (len === 0) { f0 = c; if (!isLetter) ok = 0; }
  else if (len === 1) { f1 = c; if (!isLetter) ok = 0; }
  else if (len === 2) { f2 = c; if (!isDigit) ok = 0; }
  else if (len === 3) { f3 = c; if (!isDigit) ok = 0; }
  else if (isDigit) rem = (rem * 10 + (c - 48)) % 97;
  else if (isLetter) rem = (rem * 100 + (c - 55)) % 97;
  else ok = 0;
  len++;
  if (len > 34) ok = 0;
}

mkdirSync(outDir, { recursive: true });
writeFileSync(outDir + '/' + outName, out.subarray(0, op));
