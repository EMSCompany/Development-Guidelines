# circleone-frontend plugin

Claude Code and Cursor plugin that makes AI agents follow [Circleone's frontend standards](../../README.md).

## What's inside

- `skills/frontend-standards/SKILL.md` — the skill agents load when a task matches its description (any frontend code work). It routes them to the right rule files per task.
- `skills/frontend-standards/rules/` — **generated** compact digests (all rules, no example code). What agents read by default.
- `skills/frontend-standards/references/` — **generated** verbatim copies including the ✅/❌ examples. Agents open these on demand when a pattern is ambiguous.
- `scripts/sync-references.mjs` — generates both directories from the guideline sources. Never edit `rules/` or `references/` directly.

`frontend/README.md`, `AI-PLUGIN-SETUP.md`, and `changelogs/` are not bundled: `SKILL.md` is the router, and changelogs record what changed, not the rules.

## Updating

1. Edit the guideline files in `frontend/` as usual (via PR).
2. Run `node frontend/claude-plugin/circleone-frontend/scripts/sync-references.mjs`.
3. Commit the guideline change and the regenerated `rules/` + `references/` in the same PR.

No version bump needed — the plugin omits `version`, so every commit counts as a new release. Claude Code users with auto-update on (see the setup guide) and Cursor users on the team marketplace get it automatically.

Install in one step (Claude Code 2.1.275 or later): `/plugin install circleone-frontend --marketplace EMSCompany/Development-Guidelines`. Team setup, auto-update, and Cursor: see [`frontend/AI-PLUGIN-SETUP.md`](../../AI-PLUGIN-SETUP.md).
