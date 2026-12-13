# autohydra-addons

Downloadable content for [AutoHydra](https://github.com/MadeBySaints/AutoHydra)'s Acquire tab —
things you can enable or apply, not code the app ships with.

This repository holds four catalogs, one per subfolder, each independent and fetched separately:

- **[`profiles/`](profiles/)** — downloadable agent profiles (name, instructions, model, scope and
  so on) the New agent form can prefill from.
- **[`prefabs/`](prefabs/)** — whole office templates (an Office → Studio(s) → Department(s) →
  Crew(s) → Agent(s) structure) that AutoHydra can apply in one step.
- **[`scripts/`](scripts/)** — small, documented, scope-gated programs an agent can call as a tool,
  or a human can run by hand.
- **[`skills/`](skills/)** — named sets of tool names a bundle can switch on for an agent: no code,
  no new tools, only a narrower slice of what the app already offers.

`profiles/` was migrated here from its own former repository,
[`AutoHydra-Profiles`](https://github.com/MadeBySaints/AutoHydra-Profiles) (kept around for history;
no longer where the app fetches from — see that repo's own README for a pointer here).

Each subfolder is self-contained: its own `README.md`, `SCHEMA.md`, `catalog.json`, `categories/`
and `tools/`. AutoHydra fetches `<subfolder>/catalog.json` first, then only the one
`<subfolder>/categories/<id>.json` file a user opens, so the index stays small however large either
catalog grows. Read a subfolder's own `README.md` before contributing to it — the schemas are
different shapes (a prefab is not a script, and a skill is neither).
