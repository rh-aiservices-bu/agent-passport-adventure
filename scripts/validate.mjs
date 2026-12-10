#!/usr/bin/env node
/**
 * Validates index.html — the whole project is one self-contained file, so the
 * main maintenance risk is a stray edit to the minified inline <script>/JSON
 * silently breaking the page (e.g. a dropped quote blanks the canvas animation).
 *
 * Checks:
 *   1. Every inline <script> (non-JSON) passes a JS syntax parse.
 *   2. The <script type="application/json"> guide-content block is valid JSON.
 *   3. No leftover de-branded terms (configurable in BANNED below).
 *
 * Usage: node scripts/validate.mjs [path-to-html]   (defaults to index.html)
 * Exits non-zero on any failure.
 */
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import vm from 'node:vm';

const file = process.argv[2] ?? 'index.html';
const html = readFileSync(file, 'utf8');

/** Terms that must no longer appear anywhere in the file. */
const BANNED = [/hermes/i];

const failures = [];
const note = (msg) => failures.push(msg);

// Report a 1-based line/col for an index into the source, for friendlier errors.
const locate = (idx) => {
  const before = html.slice(0, idx);
  const line = before.split('\n').length;
  const col = idx - before.lastIndexOf('\n');
  return `line ${line}, col ${col}`;
};

// --- 1 & 2: walk every <script> block ---
const scriptRe = /<script\b([^>]*)>([\s\S]*?)<\/script>/gi;
let m;
let scriptCount = 0;
let jsonCount = 0;
while ((m = scriptRe.exec(html)) !== null) {
  const attrs = m[1];
  const body = m[2];
  const bodyStart = m.index + m[0].indexOf('>') + 1;
  const isJson = /type\s*=\s*["']application\/json["']/i.test(attrs);

  if (isJson) {
    jsonCount++;
    try {
      JSON.parse(body);
    } catch (e) {
      note(`JSON <script> near ${locate(bodyStart)}: ${e.message}`);
    }
  } else {
    scriptCount++;
    try {
      // Compile only — never execute page code. Throws on syntax errors.
      new vm.Script(body, { filename: `${file}#script@${locate(bodyStart)}` });
    } catch (e) {
      note(`JS <script> near ${locate(bodyStart)}: ${e.message}`);
    }
  }
}

if (scriptCount === 0) note('No executable <script> blocks found — did the HTML structure change?');
if (jsonCount === 0) note('No application/json <script> block found (expected guide-content).');

// --- 3: banned leftover terms ---
for (const re of BANNED) {
  const hit = re.exec(html);
  if (hit) note(`Banned term ${re} found at ${locate(hit.index)}: "${hit[0]}"`);
}

// --- report ---
if (failures.length) {
  console.error(`✗ ${file}: ${failures.length} issue(s)`);
  for (const f of failures) console.error(`  - ${f}`);
  process.exit(1);
}
console.log(`✓ ${file}: ${scriptCount} script block(s) + ${jsonCount} JSON block(s) valid, no banned terms.`);
