# AutoHydra skill library

The downloadable skill catalog the AutoHydra dashboard reads. AutoHydra itself does not contain this
folder — the app fetches `catalog.json` and one category file at a time from this repository's `main`
branch, under the `skills/` subfolder, and caches them locally. This repo (`autohydra-addons`) also
holds the sibling catalogs for downloadable agent profiles, office prefabs and scripts, each in its
own subfolder.

A skill here is a **named set of tools** an agent may use: `list_files`, `read_file`, `sql`, `notify`
and so on. It has no code, no file and no process, and it can add no capability the app does not
already have. It only narrows what an agent is offered — which is why it needs no risk warning. A
skill that needs to *do* something new is a script (`../scripts/`), not a skill.

## Layout

```
catalog.json                 generated: the index the app reads first
categories/<id>.json         one file per category, with every skill in full
tools/build-catalog.mjs      validates every skill and rewrites catalog.json
tools/tools.json             generated: snapshot of the app's tool registry
SCHEMA.md                    what a skill must contain
```

## Adding a skill

1. Open the category file it belongs in (`categories/<id>.json`) and append the skill object.
2. Keep `id` unique, kebab-case, at least two words, and never a built-in station id
   (`vm`, `files`, `sql`, …). Keep `category` exactly the category's display name.
3. Pick the tools. They must be real tool names from `tools/tools.json`, at most 24, and the bundle
   should be **narrower** than a built-in station — that is the only honest reason for it to exist.
   Name only static tools: a connector tool (`custom_*`) belongs to the Connections station.
4. Write `blurb` and `summary` so a reader knows what the bundle can and cannot do. "Reads files,
   runs, tasks and the studio log; writes nothing" is the shape: one sentence, both halves of the
   truth.
5. Run `node tools/build-catalog.mjs`. It refuses to write when a skill breaks the schema, names a
   tool the app does not have, repeats an id, or carries a script field such as `code`, and it
   prints every problem with the file and the skill id.
6. Commit both the category file and the regenerated `catalog.json`.

## Regenerating `tools/tools.json`

That file is a snapshot of the app's live tool registry: every tool name, the station that offers it,
and its real description. The app checks a catalog entry against the build that is running, so this
snapshot is only the build-time copy of the same truth.

It is generated, never hand-written. From the AutoHydra checkout's `autohydra-vm/platform` folder:

```sh
node -e "
const m = await import('./custom-skills.mjs');
const op = await import('./operator.mjs');
const out = {
  schema: 1,
  generated: new Date().toISOString().slice(0, 10),
  note: 'Snapshot of the tool names AutoHydra can offer, taken from the app itself (custom-skills.mjs toolCatalog). Regenerate it when the app adds or removes a tool.',
  builtins: op.SKILLS.map((s) => ({ id: s.id, name: s.name, tools: s.tools })),
  tools: m.toolCatalog(),
};
process.stdout.write(JSON.stringify(out, null, 2) + '\n');
" > <this folder>/tools/tools.json
```

Regenerate it in the same change that adds or removes a tool in the app. `builtins` is what the
build script compares a skill id against, so it must stay the app's own list.

## Rules

- A skill lists **tool names only**. No code, no file, no runtime, no scope. Anything that runs is a
  script.
- No second copy of an existing station, and no duplicate of another library skill. Offer a narrower
  job, not a renamed station.
- A downloaded skill is read-only in the app: to update one, publish the new shape here and the owner
  reinstalls it.
- Installing grants nothing. The owner still switches the skill on for an agent, and the tools keep
  their own approvals.
- No company names, dates, prices or other claims that go stale.

A new category is a new `categories/<id>.json` file plus an entry in `tools/build-catalog.mjs`
`CATEGORIES` (id, display name, icon, one-line blurb) — the builder writes it into the catalog.
