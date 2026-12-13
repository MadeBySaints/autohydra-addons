#!/usr/bin/env node
/**
 * Rebuild catalog.json from categories/*.json, refusing to write when a skill is invalid.
 *
 * The dashboard reads catalog.json first, then only the category file the user opens, so the
 * index stays small however large the library grows.
 *
 * Two checks here are the whole point of a skill catalog. Every tool name must exist in
 * `tools/tools.json`, the snapshot of the app's own tool registry — a bundle can only name tools
 * AutoHydra already has, and the app checks again at install time against the build that is
 * running. And no skill may carry `code`, `runtime`, `scopes` or any other field from a script
 * entry: a skill is a list of tool names, never an implementation.
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const here = path.dirname(fileURLToPath(import.meta.url));
const root = path.resolve(here, '..');
const CATEGORIES = [
  { id: 'research', name: 'Research', icon: '🔎', blurb: 'Read-only bundles: look at the work and report, change nothing.' },
  { id: 'engineering', name: 'Engineering', icon: '🛠️', blurb: 'Bundles for one careful edit, and for a database answer.' },
];

const ID_RE = /^[a-z0-9]+(-[a-z0-9]+)+$/;
const NAME_MAX = 60;
const BLURB_MAX = 200;
const CATEGORY_MAX = 40;
const SUMMARY_MAX = 200;
const TAGS_MAX = 6;
const TOOLS_MIN = 1;
const TOOLS_MAX = 24;
// The fields a skill entry may use. Anything else is a sign a script was pasted in.
const FIELDS = ['id', 'name', 'category', 'summary', 'blurb', 'tools', 'tags'];

const problems = [];
const seen = new Map();
const text = (value) => String(value ?? '').trim();
const bad = (message) => problems.push(message);

const toolFile = path.join(here, 'tools.json');
if (!fs.existsSync(toolFile)) {
  console.error('catalog not written — tools/tools.json is missing (it is the snapshot of the app\'s tool registry).');
  process.exit(1);
}
let toolSnapshot;
try {
  toolSnapshot = JSON.parse(fs.readFileSync(toolFile, 'utf8'));
} catch (error) {
  console.error(`catalog not written — tools/tools.json is not JSON: ${error.message}`);
  process.exit(1);
}
const knownTools = new Set((Array.isArray(toolSnapshot.tools) ? toolSnapshot.tools : []).map((tool) => text(tool.name)));
const builtinIds = new Set((Array.isArray(toolSnapshot.builtins) ? toolSnapshot.builtins : []).map((skill) => text(skill.id)));
if (!knownTools.size) {
  console.error('catalog not written — tools/tools.json lists no tools.');
  process.exit(1);
}

const check = (where, skill) => {
  const at = (message) => bad(`${where}: ${message}`);
  const id = text(skill.id);
  if (!ID_RE.test(id)) at(`id "${id}" is not kebab-case with at least two words`);
  if (seen.has(id)) at(`id "${id}" is also used in ${seen.get(id)}`);
  else seen.set(id, where);
  if (builtinIds.has(id)) at(`id "${id}" is a built-in station id — a bundle must not restate a station`);

  const unknownFields = Object.keys(skill).filter((key) => !FIELDS.includes(key));
  if (unknownFields.length) {
    at(`unexpected field(s) ${unknownFields.join(', ')} — a skill lists tool names only, never code`);
  }

  const name = text(skill.name);
  if (!name) at(`name is missing (${id})`);
  else if (name.length > NAME_MAX) at(`name is ${name.length} characters, over the ${NAME_MAX} cap (${id})`);

  const blurb = text(skill.blurb);
  if (!blurb) at(`blurb is missing (${id})`);
  else if (blurb.length > BLURB_MAX) at(`blurb is ${blurb.length} characters, over the ${BLURB_MAX} cap (${id})`);

  const category = text(skill.category);
  if (!category) at(`category is missing (${id})`);
  else if (category.length > CATEGORY_MAX) at(`category is ${category.length} characters, over the ${CATEGORY_MAX} cap (${id})`);

  const summary = text(skill.summary);
  if (!summary) at(`summary is missing (${id})`);
  else if (summary.length > SUMMARY_MAX) at(`summary is ${summary.length} characters, over the ${SUMMARY_MAX} cap (${id})`);

  const tools = Array.isArray(skill.tools) ? skill.tools.map(text).filter(Boolean) : [];
  if (tools.length < TOOLS_MIN) at(`tools is empty (${id})`);
  if (tools.length > TOOLS_MAX) at(`tools lists ${tools.length} names, over the ${TOOLS_MAX} cap (${id})`);
  const duplicates = tools.filter((tool, index) => tools.indexOf(tool) !== index);
  if (duplicates.length) at(`tools repeats ${[...new Set(duplicates)].join(', ')} (${id})`);
  const unknown = tools.filter((tool) => !knownTools.has(tool));
  if (unknown.length) {
    at(`tools names ${unknown.join(', ')}, which this app does not have — see tools/tools.json (${id})`);
  }

  const tags = Array.isArray(skill.tags) ? skill.tags.map(text).filter(Boolean) : [];
  if (tags.length > TAGS_MAX) at(`tags lists ${tags.length} tags, over the ${TAGS_MAX} cap (${id})`);
  if (tags.some((tag) => tag !== tag.toLowerCase())) at(`tags must be lowercase (${id})`);

  return {
    id,
    name,
    category,
    blurb,
    summary,
    tools,
    tags,
  };
};

const categories = [];
for (const meta of CATEGORIES) {
  const file = path.join(root, 'categories', `${meta.id}.json`);
  if (!fs.existsSync(file)) {
    bad(`categories/${meta.id}.json is missing`);
    continue;
  }
  let parsed;
  try {
    parsed = JSON.parse(fs.readFileSync(file, 'utf8'));
  } catch (error) {
    bad(`categories/${meta.id}.json is not JSON: ${error.message}`);
    continue;
  }
  if (text(parsed.name) !== meta.name) {
    bad(`categories/${meta.id}.json has name "${parsed.name}", expected "${meta.name}"`);
  }
  const skills = Array.isArray(parsed.skills) ? parsed.skills : [];
  if (!skills.length) bad(`categories/${meta.id}.json has no skills`);
  for (const skill of skills) {
    if (text(skill.category) !== meta.name) {
      bad(`categories/${meta.id}.json: ${skill.id} says category "${skill.category}", expected "${meta.name}"`);
    }
    check(`categories/${meta.id}.json`, skill);
  }
  categories.push({ ...meta, file: `categories/${meta.id}.json`, count: skills.length });
}

if (problems.length) {
  console.error(`catalog not written — ${problems.length} problem(s):`);
  for (const problem of problems) console.error(`  - ${problem}`);
  process.exit(1);
}

const catalog = {
  schema: 1,
  updated: new Date().toISOString().slice(0, 10),
  count: categories.reduce((total, category) => total + category.count, 0),
  categories,
};
fs.writeFileSync(path.join(root, 'catalog.json'), `${JSON.stringify(catalog, null, 2)}\n`);
console.log(`catalog.json written — ${catalog.count} skill(s) in ${categories.length} categories`);
for (const category of categories) console.log(`  ${category.icon} ${category.name}: ${category.count}`);
