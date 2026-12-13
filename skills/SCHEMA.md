# Skill schema

One skill object. A skill is a **named set of tools** an agent may use — nothing more. It names
tools AutoHydra already has; it never ships one, never ships a file, and never runs anything of its
own. If you want a new capability, write a **script** (`../scripts/`), not a skill.

```json
{
  "id": "read-only-analyst",
  "name": "Read-only analyst",
  "category": "Research",
  "blurb": "Reads files, runs, tasks and the studio log; writes nothing.",
  "summary": "Looks without touching: lists and reads workspace files, reads one of this agent's own runs, the studio's task cards and the permanent run log. No write, no shell, no delivery.",
  "tools": ["list_files", "read_file", "read_run", "read_tasks", "read_studio_log"],
  "tags": ["read-only", "audit", "research"]
}
```

| Field | Rule |
| --- | --- |
| `id` | kebab-case, at least two words, unique across the whole library, and never a built-in station id (`vm`, `files`, `sql`, …) |
| `name` | sentence case, at most 60 characters |
| `category` | exactly the category's display name |
| `blurb` | one sentence, at most 200 characters, says what the bundle can and cannot do |
| `summary` | at most 200 characters, the card body: what the bundle is for, in plain words |
| `tools` | 1–24 tool names, every one present in `tools/tools.json`, no repeats |
| `tags` | at most 6, lowercase |

No other field is allowed. `code`, `runtime`, `scopes`, a file path or anything else that belongs
to a script entry is a build failure — a skill has no code to run.

## Tool names are checked twice

`tools/tools.json` is a snapshot of the app's own tool registry: every tool name, the station that
offers it, and its real description. `tools/build-catalog.mjs` refuses to write `catalog.json` when
an entry names a tool that is not in that file.

The app checks again, at install time, against the **build that is running**. A catalog entry that
names a tool an older or newer install does not have is refused with the names, and nothing is
stored. So a skill can never grant a tool the app cannot call — and adding a tool to the app means
regenerating `tools/tools.json` here.

Two things are deliberately not nameable:

- **Connector tools** (`custom_<name>_read`, `custom_<name>_write`) exist only while a connection is
  open. They are granted by the built-in **Connections** station, never by a bundle.
- **Anything the build does not have**: a tool name is what the app validates, not the shape of the
  entry, so a plausible-sounding name still fails.

## What installing does, and does not, do

Installing adds one entry to the owner's skills list, marked as coming from the library. It grants
nothing by itself: the owner still ticks it on for an agent, the same way a skill they made
themselves works. A downloaded skill is read-only in the app — to change its name, blurb or tools,
publish a new version here and reinstall it.

There is no risk acknowledgement for a skill, and that is on purpose. Every tool it names already
has its own approval and danger policy, and its own station switch. A skill narrows what an agent is
offered; it cannot widen what a tool may do.

## Do not duplicate a built-in station

A skill is worth a card only when it is **narrower** than a built-in station: Files minus its two
writes, the database answer without a shell, a watcher that only reads and reports. A bundle that
lists the same tools as a station is not a new offer — leave it out, or give it a real narrower job.
`tools/build-catalog.mjs` refuses an id that is a built-in station id; the wording of a name and
summary is a reviewer's call.

## Category files

```json
{
  "id": "research",
  "name": "Research",
  "icon": "🔎",
  "blurb": "One line shown on the category chip.",
  "skills": [ { …skill… } ]
}
```

The file name, its `id` and its entry in `tools/build-catalog.mjs` `CATEGORIES` must agree, and
every skill's `category` must be that file's display name.
