#!/usr/bin/env node
/**
 * Rebuild catalog.json from categories/*.json, refusing to write when a prefab is invalid.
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
  { id: 'general', name: 'General', icon: '🏢', blurb: 'Whole office templates AutoHydra can apply to build a studio structure.' },
  { id: 'operations-admin', name: 'Operations & Admin', icon: '🗂', blurb: 'Front-office, scheduling and day-to-day admin coverage.' },
  { id: 'creative-media', name: 'Creative & Media', icon: '🎨', blurb: 'Audio, video and other creative production setups.' },
  { id: 'engineering', name: 'Engineering', icon: '🛠', blurb: 'Platform, API, QA and release-focused office setups.' },
];

const ACCENTS = ['cyan', 'violet', 'ember', 'moss', 'slate'];
const KEBAB = /^[a-z0-9]+(-[a-z0-9]+)+$/;
const problems = [];
const seen = new Map();
const text = (value) => String(value ?? '').trim();

const checkAgent = (where, id, agent, locator) => {
  const bad = (message) => problems.push(`${where}: ${message} (${id})`);
  const profileId = text(agent?.profileId);
  if (!KEBAB.test(profileId)) bad(`${locator}.profileId "${profileId}" is not kebab-case`);
  const count = Number(agent?.count);
  if (!Number.isInteger(count) || count < 1 || count > 50) bad(`${locator}.count must be an integer 1-50`);
};

const checkOffice = (where, id, office) => {
  const bad = (message) => problems.push(`${where}: ${message} (${id})`);
  if (!office || typeof office !== 'object') {
    bad('office is missing');
    return 0;
  }
  if (!text(office.name) || text(office.name).length > 60) bad('office.name is missing or longer than 60 characters');
  if (!ACCENTS.includes(office.accent)) bad(`office.accent must be one of ${ACCENTS.join(', ')}`);

  const studios = Array.isArray(office.studios) ? office.studios : [];
  if (!studios.length) bad('office.studios needs at least one studio');

  let agentCount = 0;
  studios.forEach((studio, si) => {
    const sLoc = `office.studios[${si}]`;
    if (!text(studio?.name) || text(studio?.name).length > 60) bad(`${sLoc}.name is missing or longer than 60 characters`);
    const departments = Array.isArray(studio?.departments) ? studio.departments : [];
    if (!departments.length) bad(`${sLoc}.departments needs at least one department`);
    departments.forEach((department, di) => {
      const dLoc = `${sLoc}.departments[${di}]`;
      if (!text(department?.name) || text(department?.name).length > 60) bad(`${dLoc}.name is missing or longer than 60 characters`);
      const crews = Array.isArray(department?.crews) ? department.crews : [];
      if (!crews.length) bad(`${dLoc}.crews needs at least one crew`);
      crews.forEach((crew, ci) => {
        const cLoc = `${dLoc}.crews[${ci}]`;
        if (!text(crew?.name) || text(crew?.name).length > 60) bad(`${cLoc}.name is missing or longer than 60 characters`);
        const agents = Array.isArray(crew?.agents) ? crew.agents : [];
        if (!agents.length) bad(`${cLoc}.agents needs at least one agent`);
        agents.forEach((agent, ai) => {
          checkAgent(where, id, agent, `${cLoc}.agents[${ai}]`);
          agentCount += 1;
        });
      });
    });
  });
  if (!agentCount) bad('office defines no agents at all');
  return agentCount;
};

const check = (where, prefab) => {
  const bad = (message) => problems.push(`${where}: ${message}`);
  const id = text(prefab.id);
  if (!KEBAB.test(id)) bad(`id "${id}" is not kebab-case`);
  if (seen.has(id)) bad(`id "${id}" is also used in ${seen.get(id)}`);
  else seen.set(id, where);
  if (!text(prefab.name) || text(prefab.name).length > 48) bad(`name missing or longer than 48 characters (${id})`);
  const summary = text(prefab.summary);
  if (!summary || summary.length > 140) bad(`summary missing or longer than 140 characters (${id})`);
  const doc = text(prefab.doc);
  if (doc.length < 200 || doc.length > 3000) {
    bad(`doc is ${doc.length} characters, need 200-3000 (${id})`);
  }
  if (/starnet/i.test(doc)) bad(`doc mentions StarNet (${id})`);
  const tags = Array.isArray(prefab.tags) ? prefab.tags : [];
  if (tags.length < 2 || tags.length > 5) bad(`needs 2-5 tags (${id})`);
  if (tags.some((tag) => text(tag) !== text(tag).toLowerCase())) bad(`tags must be lowercase (${id})`);

  checkOffice(where, id || '(no id)', prefab.office);

  return {
    id,
    name: text(prefab.name),
    category: text(prefab.category),
    summary,
    doc,
    tags: tags.map(text),
    office: prefab.office,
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
  const prefabs = Array.isArray(parsed.prefabs) ? parsed.prefabs : [];
  for (const prefab of prefabs) {
    if (text(prefab.category) !== meta.name) {
      problems.push(`categories/${meta.id}.json: ${prefab.id} says category "${prefab.category}", expected "${meta.name}"`);
    }
    check(`categories/${meta.id}.json`, prefab);
  }
  categories.push({ ...meta, file: `categories/${meta.id}.json`, count: prefabs.length });
}

if (problems.length) {
  console.error(`catalog not written — ${problems.length} problem(s):`);
  for (const problem of problems) console.error(`  - ${problem}`);
  process.exit(1);
}

// A valid prefab can still be a second copy of one that already exists (or of a built-in office).
// The check lives in its own tool so it can be read and run alone; here it gates the write.
// Accepting a pair is per pair, never whole-run: `--allow-overlap=my-office:solo-dev-office` names
// exactly the two ids a reviewer has looked at, and every other prefab is still checked in the
// same build.
const allow = parseAllow(process.argv);
const overlaps = await findOverlaps({ root, allow });
for (const key of overlaps.unused) console.log(`--allow-overlap=${key} matched nothing (already fixed, or a typo?)`);
if (overlaps.flagged.length) {
  console.error(`catalog not written — ${overlaps.flagged.length} prefab(s) restate another office:`);
  for (const verdict of overlaps.flagged) console.error(`\n${describeOverlap(verdict)}`);
  console.error('\nGive one of them a different job, layout or deliverable, or drop it.');
  console.error('To keep one specific pair, rerun with --allow-overlap=<id>:<id> and say why in the commit;');
  console.error('that names the pair only, so every other prefab is still checked.');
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
console.log(`catalog.json written — ${catalog.count} prefab(s) in ${categories.length} categories`);
for (const category of categories) console.log(`  ${category.icon} ${category.name}: ${category.count}`);
