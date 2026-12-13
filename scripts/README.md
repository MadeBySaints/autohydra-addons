# AutoHydra script library

The downloadable script catalog the AutoHydra dashboard reads. AutoHydra itself does not contain
this folder — the app fetches `catalog.json` and one category file at a time from this
repository's `main` branch, under the `scripts/` subfolder, and caches them locally. This repo
(`autohydra-addons`) also holds the sibling catalog for downloadable office prefabs under
`prefabs/`; the agent-profile catalog still lives in its own separate repository,
[`AutoHydra-Profiles`](https://github.com/MadeBySaints/AutoHydra-Profiles), for now.

A script here is a small, documented, scope-gated automation: a user enables it, an agent can call
it as a tool, or a human can run it by hand. Each one declares which execution environment it's
allowed to run in (`machine`, `workspace` or `vm`) and ships with a `doc` field written for the
agent that has to decide whether to call it — not just a human-facing blurb.

## Layout

```
catalog.json                 generated: the index the app reads first
categories/<id>.json         one file per category, with every script in full
tools/build-catalog.mjs      validates every script, checks for overlaps, rewrites catalog.json
tools/check-overlap.mjs      flags a script that restates a built-in or another script
SCHEMA.md                    what a script must contain
```

## Adding a script

1. Open the category file it belongs in (`categories/<id>.json`) and append the script object.
2. Keep `id` unique and kebab-case, `category` exactly the category's display name.
3. Default to `scopes.workspace: true` and everything else `false`, unless the job genuinely needs
   `machine` or `vm` — see `SCHEMA.md` for what that justification needs to say in `doc`.
4. Write `doc` for the agent that will read it before calling the script: what it does, the shape
   of its args object, an example args file, what it returns, and anything risky or non-obvious.
   `SCHEMA.md` documents the args-passing convention your `code` must follow.
5. Run `node tools/build-catalog.mjs`. It refuses to write when a script breaks the schema or when
   two scripts read as the same job, and prints what is wrong with the file and the script id.
6. Do not add a second version of a script AutoHydra already ships with — `SCHEMA.md` names the
   one built-in that exists today (`queue-pop`) and the check below compares against it.
7. Commit both the category file and the regenerated `catalog.json`.

### The overlap check

`node tools/check-overlap.mjs` reports the same comparison on its own: every script's name and
summary against the other scripts in the library and against AutoHydra's known built-ins, with the
words that made it match. It exits `1` when something is flagged, so it can gate a pre-commit hook
or CI.

- `--explain` also prints the eight closest pairs with their scores, which is how the limits were
  set and how to argue with a flag.
- It is deliberately strict about names and summaries, not code: two scripts can be implemented
  differently and still be the same offer on a card.
- The built-ins list (`KNOWN_BUILTINS` in `tools/check-overlap.mjs`) is a small hand-maintained
  array, not a live import from the app repo — this library doesn't have access to AutoHydra's
  real built-in script list, so that array has to be kept in sync by hand as built-ins are added.
- Accepting an overlap is **per pair**: `node tools/build-catalog.mjs --allow-overlap=auto-foo:queue-pop`
  (the order of the two ids does not matter) writes the catalog with that one pair accepted and
  still refuses on every other overlap in the same run. `--allow-overlap` without a value does
  nothing. Both tools take the flag the same way, so `check-overlap.mjs` can be run first to see it
  report `allowed: …` for the named pair only.
- Use it only for a pair that really is different work sharing vocabulary, say why in the commit
  message, and expect the flag to be removed again if the pair is later reworked.

A new category is a new `categories/<id>.json` file plus an entry in `tools/build-catalog.mjs`
`CATEGORIES` (id, display name, icon, one-line blurb) — the builder writes it into the catalog.

## Rules for `doc`

- Second person, written for the agent deciding whether to call the script — not a human-facing ad
  for it. Say what it does, its args, how those args are passed in, an example args file, what it
  returns, and any side effect or risk worth knowing before calling it.
- No company names, dates, prices or other claims that go stale.
- State plainly whether the script writes anything, whether it's safe to re-run, and what it does
  when its inputs don't make sense — rather than leaving an agent to find out by running it.
