# Prefab schema

One prefab object. A prefab is a template for a whole **Office → Studio(s) → Department(s) →
Crew(s) → Agent(s)** structure that AutoHydra can "apply" to actually create that structure for a
user — it is not an agent profile (see `AutoHydra-Profiles`) and not a script (see the sibling
`scripts/` folder in this same repo); it is the thing that builds the org chart those agents live in.

```json
{
  "id": "indie-game-studio",
  "name": "Indie game studio",
  "category": "Creative & media",
  "summary": "A small game studio office: one dev crew, one art crew, one playtest crew.",
  "doc": "Fits a solo or small-team indie game project that has outgrown a single agent but doesn't need a full publisher-scale org. Applying this creates one studio with three departments — Engineering, Art and QA — each holding one crew of two to three agents. Good for a team that wants separate lanes for code, art and playtesting without standing up more structure than that.",
  "tags": ["games", "small-team", "creative"],
  "office": {
    "name": "Game Studio",
    "accent": "violet",
    "studios": [
      {
        "name": "Main Studio",
        "departments": [
          {
            "name": "Engineering",
            "crews": [
              {
                "name": "Gameplay crew",
                "agents": [
                  { "profileId": "game-developer", "count": 2 }
                ]
              }
            ]
          },
          {
            "name": "Art",
            "crews": [
              {
                "name": "Art crew",
                "agents": [
                  { "profileId": "frontend-designer", "count": 1 }
                ]
              }
            ]
          },
          {
            "name": "QA",
            "crews": [
              {
                "name": "Playtest crew",
                "agents": [
                  { "profileId": "qa-tester", "count": 1 }
                ]
              }
            ]
          }
        ]
      }
    ]
  }
}
```

| Field | Rule |
| --- | --- |
| `id` | kebab-case, unique across the whole library |
| `name` | sentence case, at most 48 characters |
| `category` | exactly the category's display name |
| `summary` | one sentence, at most 140 characters, says what office it builds |
| `doc` | Markdown, 200–3000 characters. What kind of project this fits, what it actually sets up, and who'd want it |
| `tags` | 2–5 lowercase tags |
| `office.name` | string, 1–60 characters — a template default, not a fixed identity (see below) |
| `office.accent` | one of `cyan`, `violet`, `ember`, `moss`, `slate` |
| `office.studios` | array, at least one studio |
| `office.studios[].name` | string, 1–60 characters |
| `office.studios[].departments` | array, at least one department |
| `office.studios[].departments[].name` | string, 1–60 characters |
| `office.studios[].departments[].crews` | array, at least one crew |
| `office.studios[].departments[].crews[].name` | string, 1–60 characters |
| `office.studios[].departments[].crews[].agents` | array, at least one agent |
| `office.studios[].departments[].crews[].agents[].profileId` | kebab-case id — must resolve to a real profile (see below) |
| `office.studios[].departments[].crews[].agents[].count` | integer, 1–50 |

## `profileId` must resolve to a real profile

Every `profileId` has to be a real id — either one of AutoHydra's built-in agent profiles, or a
real id from the sibling [`AutoHydra-Profiles`](https://github.com/MadeBySaints/AutoHydra-Profiles)
library. `profileId` is not a free-text label and not a new profile definition: a prefab does not
carry its own agent instructions, it only references agents that already exist elsewhere. **A
prefab that references a made-up id will fail to apply** — AutoHydra looks the id up when the
prefab is applied and has nothing to create the agent from if it doesn't exist.

`tools/build-catalog.mjs` can only check that a `profileId` is *shaped* like a real id (kebab-case,
non-empty); it cannot check that the id actually exists, because this library has no access to
the live profile catalog at build time. Check a new `profileId` against the current
`AutoHydra-Profiles` catalog (or AutoHydra's built-in list) by hand before committing.

## The office/studio/department/crew nesting is a template, not a fixed identity

A prefab's `office`, `studios[].name`, `departments[].name` and `crews[].name` values are
**defaults for a template**, not names AutoHydra is required to create verbatim. The actual target
office — which office in the user's workspace this gets applied into, whether it's a brand-new
office or an existing one being extended, and what anything ends up renamed to — is chosen by the
user at apply time, not fixed by the prefab. A prefab fixes the *shape*: how many studios,
departments and crews, how they nest, and which agent profiles staff each crew. It does not fix
scale or identity beyond that template — don't design a prefab around the assumption that its
proposed names are the names a user will actually end up with.

## Do not duplicate a built-in

A prefab must **not** duplicate one of AutoHydra's own built-in prefabs. Today there are exactly
three, described here by role since their final shipped names aren't settled yet:

- **a solo-dev setup** — one studio, minimal departments, built for a single person running their
  own small project end to end.
- **a content/creative pipeline** — studios and crews organized around producing creative output
  (writing, video, audio, or similar) on a repeating cadence.
- **a small ops/security-research setup** — a compact office built around operations and
  security-research work rather than product delivery.

`tools/check-overlap.mjs` flags a name or summary that restates one of these (via the
hand-maintained `KNOWN_BUILTINS` stand-in, the same spirit as the Scripts repo's own stand-in list)
or another library prefab, and `tools/build-catalog.mjs` refuses to write the catalog until the
pair is fixed or explicitly allowed (see the README for `--allow-overlap`). Offer a different kind
of office, a different department layout, or a different set of agent roles — not a second version
of one of those three.

## Category files

```json
{
  "id": "general",
  "name": "General",
  "icon": "🏢",
  "blurb": "One line shown on the category chip.",
  "prefabs": [ { …prefab… } ]
}
```
