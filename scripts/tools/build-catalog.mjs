#!/usr/bin/env node
/**
 * Rebuild catalog.json from categories/*.json, refusing to write when a script is invalid.
 *
 * The dashboard reads catalog.json first, then only the category file the user opens, so the
 * index stays small however large the library grows.
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { findOverlaps, describeOverlap, pairKey, parseAllow } from './check-overlap.mjs';

const here = path.dirname(fileURLToPath(import.meta.url));
const root = path.resolve(here, '..');
const CATEGORIES = [
  { id: 'automation', name: 'Automation', icon: '⚙️', blurb: 'Small, scope-gated automations an agent can call as a tool.' },
  { id: 'text-processing', name: 'Text Processing', icon: '📝', blurb: 'Small, focused edits and reports on one text or data file at a time.' },
  { id: 'security', name: 'Security', icon: '🔒', blurb: "Read-only checks that flag things worth a human's attention." },
];

const RUNTIMES = ['node', 'bash', 'cmd'];
const SCOPE_KEYS = ['machine', 'workspace', 'vm'];
const problems = [];
const seen = new Map();
const text = (value) => String(value ?? '').trim();

const check = (where, script) => {
  const bad = (message) => problems.push(`${where}: ${message}`);
  const id = text(script.id);
  if (!/^[a-z0-9]+(-[a-z0-9]+)+$/.test(id)) bad(`id "${id}" is not kebab-case`);
  if (seen.has(id)) bad(`id "${id}" is also used in ${seen.get(id)}`);
  else seen.set(id, where);
  if (!text(script.name) || text(script.name).length > 48) bad(`name missing or longer than 48 characters (${id})`);
  const summary = text(script.summary);
  if (!summary || summary.length > 140) bad(`summary missing or longer than 140 characters (${id})`);
  const doc = text(script.doc);
  if (doc.length < 300 || doc.length > 4000) {
    bad(`doc is ${doc.length} characters, need 300-4000 (${id})`);
  }
  if (/starnet/i.test(doc)) bad(`doc mentions StarNet (${id})`);
  if (!RUNTIMES.includes(script.runtime)) bad(`runtime must be one of ${RUNTIMES.join(', ')} (${id})`);
  const scopes = script.scopes && typeof script.scopes === 'object' ? script.scopes : {};
  const badScopeKeys = Object.keys(scopes).filter((key) => !SCOPE_KEYS.includes(key));
  if (badScopeKeys.length) bad(`scopes has unknown key(s) ${badScopeKeys.join(', ')} (${id})`);
  for (const key of SCOPE_KEYS) {
    if (typeof scopes[key] !== 'boolean') bad(`scopes.${key} must be true or false (${id})`);
  }
  if (!SCOPE_KEYS.some((key) => scopes[key] === true)) bad(`scopes needs at least one true (${id})`);
  const tags = Array.isArray(script.tags) ? script.tags : [];
  if (tags.length < 2 || tags.length > 5) bad(`needs 2-5 tags (${id})`);
  if (tags.some((tag) => text(tag) !== text(tag).toLowerCase())) bad(`tags must be lowercase (${id})`);
  const code = text(script.code);
  if (!code) bad(`code is missing (${id})`);
  if (code.length > 20000) bad(`code is ${code.length} characters, over the 20000 cap (${id})`);
  return {
    id,
    name: text(script.name),
    category: text(script.category),
    summary,
    doc,
    runtime: script.runtime,
    scopes: {
      machine: Boolean(scopes.machine),
      workspace: Boolean(scopes.workspace),
      vm: Boolean(scopes.vm),
    },
    tags: tags.map(text),
    code,
  };
};

const categories = [];
for (const meta of CATEGORIES) {
  const file = path.join(root, 'categories', `${meta.id}.json`);
  if (!fs.existsSync(file)) {
    problems.push(`categories/${meta.id}.json is missing`);
    continue;
  }
  let parsed;
  try {
    parsed = JSON.parse(fs.readFileSync(file, 'utf8'));
  } catch (error) {
    problems.push(`categories/${meta.id}.json is not JSON: ${error.message}`);
    continue;
  }
  if (text(parsed.name) !== meta.name) problems.push(`categories/${meta.id}.json has name "${parsed.name}", expected "${meta.name}"`);
  const scripts = Array.isArray(parsed.scripts) ? parsed.scripts : [];
  for (const script of scripts) {
    if (text(script.category) !== meta.name) {
      problems.push(`categories/${meta.id}.json: ${script.id} says category "${script.category}", expected "${meta.name}"`);
    }
    check(`categories/${meta.id}.json`, script);
  }
  categories.push({ ...meta, file: `categories/${meta.id}.json`, count: scripts.length });
}

if (problems.length) {
  console.error(`catalog not written — ${problems.length} problem(s):`);
  for (const problem of problems) console.error(`  - ${problem}`);
  process.exit(1);
}

// A valid script can still be a second copy of one that already exists (or of a built-in script).
// The check lives in its own tool so it can be read and run alone; here it gates the write.
// Accepting a pair is per pair, never whole-run: `--allow-overlap=auto-foo:queue-pop` names exactly
// the two ids a reviewer has looked at, and every other script is still checked in the same build.
const allow = parseAllow(process.argv);
const overlaps = await findOverlaps({ root, allow });
for (const key of overlaps.unused) console.log(`--allow-overlap=${key} matched nothing (already fixed, or a typo?)`);
if (overlaps.flagged.length) {
  console.error(`catalog not written — ${overlaps.flagged.length} script(s) restate another script:`);
  for (const verdict of overlaps.flagged) console.error(`\n${describeOverlap(verdict)}`);
  console.error('\nGive one of them a different job, input or deliverable, or drop it.');
  console.error('To keep one specific pair, rerun with --allow-overlap=<id>:<id> and say why in the commit;');
  console.error('that names the pair only, so every other script is still checked.');
  process.exit(1);
}
for (const verdict of overlaps.allowed) console.log(`accepted overlap ${pairKey(verdict)} — ${verdict.reasons.join('; ')}`);

const catalog = {
  schema: 1,
  updated: new Date().toISOString().slice(0, 10),
  count: categories.reduce((total, category) => total + category.count, 0),
  categories,
};
fs.writeFileSync(path.join(root, 'catalog.json'), `${JSON.stringify(catalog, null, 2)}\n`);
console.log(`catalog.json written — ${catalog.count} script(s) in ${categories.length} categories`);
for (const category of categories) console.log(`  ${category.icon} ${category.name}: ${category.count}`);
