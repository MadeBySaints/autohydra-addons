# AutoHydra prefab library

The downloadable office-prefab catalog the AutoHydra dashboard reads. AutoHydra itself does not
contain this folder — the app fetches `catalog.json` and one category file at a time from this
repository's `main` branch, under the `prefabs/` subfolder, and caches them locally. This repo
(`autohydra-addons`) also holds the sibling catalog for downloadable scripts under `scripts/`; the
agent-profile catalog still lives in its own separate repository,
[`AutoHydra-Profiles`](https://github.com/MadeBySaints/AutoHydra-Profiles), for now.

A prefab here is a template for an **Office → Studio(s) → Department(s) → Crew(s) → Agent(s)**
structure that AutoHydra can "apply" to actually create that structure for a user. Applying a
prefab builds the studios, departments and crews it describes, and staffs each crew's agents from
a `profileId` — a real built-in AutoHydra profile, or one pulled from the sibling
`AutoHydra-Profiles` library. A prefab is a template, not a fixed identity: the user chooses the
target office and can rename anything the prefab proposes at apply time (see `SCHEMA.md`).

## Layout

```
catalog.json                 generated: the index the app reads first
categories/<id>.json         one file per category, with every prefab in full
tools/build-catalog.mjs      validates every prefab, checks for overlaps, rewrites catalog.json
tools/check-overlap.mjs      flags a prefab that restates a built-in or another prefab
SCHEMA.md                    what a prefab must contain
```

## Adding a prefab

1. Open the category file it belongs in (`categories/<id>.json`) and append the prefab object.
2. Keep `id` unique and kebab-case, `category` exactly the category's display name.
3. Every `profileId` under `office.studios[].departments[].crews[].agents[]` must resolve to a
   real built-in AutoHydra profile id or a real id from the `AutoHydra-Profiles` library — a prefab
   that references a made-up id will fail to apply. `build-catalog.mjs` can only check the id's
   *shape*, not whether it actually exists; cross-check it against the profile library yourself
   before committing.
4. Write `doc` for the person deciding whether to apply this prefab: what kind of project it fits,
   what it sets up, and who would want it. `SCHEMA.md` documents the length and tone.
5. Run `node tools/build-catalog.mjs`. It refuses to write when a prefab breaks the schema or when
   two prefabs read as the same office, and prints what is wrong with the file and the prefab id.
6. Do not add a second version of a prefab AutoHydra already ships with — `SCHEMA.md` names the
   three built-ins that exist today (described by role, not by their real names) and the check
   below compares against them.
7. Commit both the category file and the regenerated `catalog.json`.

### The overlap check

`node tools/check-overlap.mjs` reports the same comparison on its own: every prefab's name and
summary against the other prefabs in the library and against AutoHydra's known built-in prefabs,
with the words that made it match. It exits `1` when something is flagged, so it can gate a
pre-commit hook or CI.

- `--explain` also prints the eight closest pairs with their scores, which is how the limits were
  set and how to argue with a flag.
- It is deliberately strict about names and summaries, not structure: two prefabs can lay out
  different studios and departments and still be the same offer on a card.
- The built-ins list (`KNOWN_BUILTINS` in `tools/check-overlap.mjs`) is a small hand-maintained
  array, not a live import from the app repo — this library doesn't have access to AutoHydra's
  real built-in prefab list (or their final names), so that array has to be kept in sync by hand,
  described by role, as built-ins are added or renamed.
- Accepting an overlap is **per pair**: `node tools/build-catalog.mjs --allow-overlap=my-office:solo-dev-office`
  (the order of the two ids does not matter) writes the catalog with that one pair accepted and
  still refuses on every other overlap in the same run. `--allow-overlap` without a value does
  nothing. Both tools take the flag the same way, so `check-overlap.mjs` can be run first to see it
  report `allowed: …` for the named pair only.
- Use it only for a pair that really is different work sharing vocabulary, say why in the commit
  message, and expect the flag to be removed again if the pair is later reworked.

A new category is a new `categories/<id>.json` file plus an entry in `tools/build-catalog.mjs`
`CATEGORIES` (id, display name, icon, one-line blurb) — the builder writes it into the catalog.

## Rules for `doc`

- Written for the person deciding whether to apply this prefab, not a wall of marketing copy: what
  kind of project it fits, what it actually sets up (studios, departments, crews, roughly how many
  agents), and who would want it.
- No company names, dates, prices or other claims that go stale.
- Say plainly what gets created. Do not imply the prefab fixes names or scale the user hasn't
  chosen yet — the office/studio/department/crew names in a prefab are a starting template, and the
  target office itself is picked by the user at apply time (see `SCHEMA.md`).
