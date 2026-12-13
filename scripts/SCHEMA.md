# Script schema

One script object. A script is a small, documented, scope-gated automation AutoHydra can run —
enabled by a user, called as a tool by an agent, or run by hand. The `doc` field is written for the
agent that is deciding whether to call it, not only for the human reading the catalog page.

```json
{
  "id": "list-todo-comments",
  "name": "List TODO comments",
  "category": "Automation",
  "summary": "Scans the workspace for TODO/FIXME comments and returns them as structured JSON.",
  "doc": "Walks every text file under the workspace root (skipping `.git`, `node_modules`, `dist` and binary files) and collects every line containing `TODO`, `FIXME` or `XXX`, case-insensitive.\n\n**Args** (passed via the JSON args file — see the library README for the convention):\n- `root` (string, optional) — subfolder to scan, relative to the workspace root. Defaults to `.`.\n- `maxResults` (number, optional) — stop after this many matches. Defaults to `500`.\n\n**Returns** (stdout, JSON): `{ \"matches\": [ { \"file\": \"src/app.js\", \"line\": 42, \"text\": \"// TODO: handle retry\" }, ... ], \"truncated\": false }`.\n\n**Example args file:**\n```json\n{ \"root\": \"src\", \"maxResults\": 200 }\n```\n\nCall this instead of reading files directly when the only thing needed is the list of outstanding markers — it keeps a large tree out of the agent's own context. Safe to run repeatedly; it never writes anything.",
  "runtime": "node",
  "scopes": { "machine": false, "workspace": true, "vm": false },
  "tags": ["workspace", "todo", "search"],
  "code": "import fs from 'node:fs';\nimport path from 'node:path';\n\nconst args = JSON.parse(fs.readFileSync(process.argv[2], 'utf8'));\nconst root = path.resolve(args.root || '.');\nconst maxResults = Number(args.maxResults) > 0 ? Number(args.maxResults) : 500;\nconst SKIP = new Set(['.git', 'node_modules', 'dist', 'build']);\nconst pattern = /\\b(TODO|FIXME|XXX)\\b/i;\nconst matches = [];\n\nconst walk = (dir) => {\n  if (matches.length >= maxResults) return;\n  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {\n    if (SKIP.has(entry.name)) continue;\n    const full = path.join(dir, entry.name);\n    if (entry.isDirectory()) { walk(full); continue; }\n    if (matches.length >= maxResults) return;\n    let text;\n    try { text = fs.readFileSync(full, 'utf8'); } catch { continue; }\n    if (text.includes('\\u0000')) continue; // binary\n    const lines = text.split('\\n');\n    for (let i = 0; i < lines.length; i += 1) {\n      if (pattern.test(lines[i])) {\n        matches.push({ file: path.relative(root, full), line: i + 1, text: lines[i].trim() });\n        if (matches.length >= maxResults) break;\n      }\n    }\n  }\n};\n\nwalk(root);\nconsole.log(JSON.stringify({ matches, truncated: matches.length >= maxResults }, null, 2));\n"
}
```

| Field | Rule |
| --- | --- |
| `id` | kebab-case, unique across the whole library |
| `name` | sentence case, at most 48 characters |
| `category` | exactly the category's display name |
| `summary` | one sentence, at most 140 characters, says what it does |
| `doc` | Markdown, 300–4000 characters. Second person, written for an agent deciding whether to call this tool: what it does, its args and how they're passed in, an example args file, what it returns, and anything the agent should know before calling it (side effects, idempotency, what it refuses to do) |
| `runtime` | `node`, `bash` or `cmd` |
| `scopes` | object with `machine`, `workspace` and `vm` booleans; at least one must be `true` |
| `tags` | 2–5 lowercase tags |
| `code` | the full script source as a single string, at most 20000 characters |

## Execution environments (`scopes`)

- `workspace` — sandboxed to one project folder. The default. New contributions should be
  `workspace`-only unless the job genuinely cannot be done inside one folder.
- `vm` — the desktop VM only, not the host machine.
- `machine` — full host access. This is the highest-risk category. A script that sets `machine`
  to `true` needs a strong, explicit justification in its `doc` field: what it needs host access
  for, and why `workspace` or `vm` can't do the job. Reviewers should treat a `machine` scope
  request as the exception, not the default.

At least one scope must be `true`. A script can declare more than one if it genuinely behaves
safely in each.

## Args: how a script receives its input

AutoHydra invokes every script with **exactly one CLI argument**: the path to a JSON file holding
the args object. A script never receives flags, environment variables or stdin for its arguments —
it reads and parses that one file itself.

For `runtime: "node"`:

```js
import fs from 'node:fs';
const args = JSON.parse(fs.readFileSync(process.argv[2], 'utf8'));
```

For `runtime: "bash"`, the path is `$1`:

```bash
args_file="$1"
root=$(jq -r '.root // "."' "$args_file")
```

For `runtime: "cmd"`, the path is `%1`; parse the JSON with whatever is available in that
environment (for example, a `powershell -Command` call using `ConvertFrom-Json`).

A script's `doc` field must describe the shape of the args object it expects (field names, types,
which are optional) and what it prints or writes back, so both a human and an agent calling it know
how to build the args file and what to expect in return. Say in `doc` whether output goes to stdout,
a file, or both.

## Do not duplicate a built-in

A script must **not** duplicate one of AutoHydra's own built-in scripts. Today there is exactly one:

- **`queue-pop`** — pops a batch of lines off a text file into a small queue file, so an agent never
  has to read a huge source list into its own context.

`tools/check-overlap.mjs` flags a name or summary that restates `queue-pop` or another library
script, and `tools/build-catalog.mjs` refuses to write the catalog until the pair is fixed or
explicitly allowed (see the README for `--allow-overlap`). Offer a different job or a different
input, not a second version of a built-in.

## Category files

```json
{
  "id": "automation",
  "name": "Automation",
  "icon": "⚙️",
  "blurb": "One line shown on the category chip.",
  "scripts": [ { …script… } ]
}
```
