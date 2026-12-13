# autohydra-addons

Downloadable content for [AutoHydra](https://github.com/MadeBySaints/AutoHydra)'s Acquire tab —
things you can enable or apply, not code the app ships with.

This repository holds two catalogs, one per subfolder, each independent and fetched separately:

- **[`prefabs/`](prefabs/)** — whole office templates (an Office → Studio(s) → Department(s) →
  Crew(s) → Agent(s) structure) that AutoHydra can apply in one step.
- **[`scripts/`](scripts/)** — small, documented, scope-gated programs an agent can call as a tool,
  or a human can run by hand.

The agent-profile catalog (the third thing the Acquire tab can download) still lives in its own
separate repository, [`AutoHydra-Profiles`](https://github.com/MadeBySaints/AutoHydra-Profiles), for
now — folding it in here is a planned, later migration.

Each subfolder is self-contained: its own `README.md`, `SCHEMA.md`, `catalog.json`, `categories/`
and `tools/`. AutoHydra fetches `<subfolder>/catalog.json` first, then only the one
`<subfolder>/categories/<id>.json` file a user opens, so the index stays small however large either
catalog grows. Read a subfolder's own `README.md` before contributing to it — the two schemas are
different shapes (a prefab is not a script).
