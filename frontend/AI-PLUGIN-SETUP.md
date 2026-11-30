# AI agent setup: circleone-frontend plugin

The frontend standards are packaged as a plugin in [`claude-plugin/circleone-frontend/`](./claude-plugin/circleone-frontend/). This repo is the marketplace for both **Claude Code** and **Cursor**. Once installed, the agent loads the standards when a task matches the skill description (any frontend code work). You can also invoke it explicitly with `/circleone-frontend:frontend-standards`.

**Why a plugin instead of a plain skill?** A skill copied into each project's `.claude/skills/` or `.cursor/skills/` goes stale the moment the guidelines change. A plugin is installed from this repo, so every project gets one install, centralized updates on every commit, and team auto-enable.

## One-time setup (repo maintainer)

Marketplace manifests live at the **root** of `Development-Guidelines` (not inside `frontend/`):

- Claude Code: [`.claude-plugin/marketplace.json`](../.claude-plugin/marketplace.json)
- Cursor: [`.cursor-plugin/marketplace.json`](../.cursor-plugin/marketplace.json)

The plugin directory also has both manifests:

- [`.claude-plugin/plugin.json`](./claude-plugin/circleone-frontend/.claude-plugin/plugin.json)
- [`.cursor-plugin/plugin.json`](./claude-plugin/circleone-frontend/.cursor-plugin/plugin.json)

Edit those files directly. They are the source of truth, so they are not copied into this guide.

**1. Validate and test Claude Code locally** from the repo root:

```bash
claude plugin validate .
claude plugin marketplace add /path/to/Development-Guidelines
claude plugin install circleone-frontend@circleone
```

Then in any Claude Code session, ask something like *"How should I wire a select field in a form?"* — Claude should consult the skill and answer from `rules/code/forms.md`. You can also invoke it explicitly with `/circleone-frontend:frontend-standards`.

**2. Commit and push.** After local testing, remove the local Claude marketplace (`claude plugin marketplace remove circleone`) and re-add from GitHub (below).

## Claude Code: adding it to a project (recommended: team auto-install)

In each frontend project repo, commit `.claude/settings.json`:

```json
{
  "extraKnownMarketplaces": {
    "circleone": {
      "source": {
        "source": "github",
        "repo": "EMSCompany/Development-Guidelines"
      },
      "autoUpdate": true
    }
  },
  "enabledPlugins": {
    "circleone-frontend@circleone": true
  }
}
```

When a teammate opens the project and accepts the workspace trust dialog, Claude Code registers the `circleone` marketplace with auto-update on. `enabledPlugins` turns the plugin on, but it doesn't install it. Each teammate runs this once per clone:

```bash
claude plugin install circleone-frontend@circleone --scope project
```

With `"autoUpdate": true`, Claude Code refreshes the marketplace in the background and picks up every new commit. New versions load on the next launch, or right away after `/reload-plugins`.

Auto-update needs git credentials that work without a prompt (see [Private repo note](#private-repo-note)). Without `autoUpdate`, auto-update is off for this marketplace by default, because it's not an Anthropic marketplace.

For zero setup across the whole team, an admin can put the same `extraKnownMarketplaces` and `enabledPlugins` keys in managed settings. Claude Code then registers the marketplace and installs the plugin at the start of each user's next session.

## Claude Code: adding it manually (individual developer)

```bash
claude plugin marketplace add EMSCompany/Development-Guidelines
claude plugin install circleone-frontend@circleone
```

Or interactively inside Claude Code with `/plugin marketplace add EMSCompany/Development-Guidelines` then `/plugin install circleone-frontend@circleone`.

Then turn on auto-update: run `/plugin`, open **Marketplaces**, select `circleone`, and turn on auto-update.

## Cursor: team marketplace (recommended)

Cursor distributes this plugin through a **team marketplace**, not per-project `extraKnownMarketplaces`. A Teams/Enterprise admin does this once:

1. Open [Cursor Dashboard → Plugins & MCPs](https://cursor.com/dashboard/plugins).
2. Under **Team Marketplaces**, click **Add Marketplace** → **Import from Repo**.
3. Paste `https://github.com/EMSCompany/Development-Guidelines`. Set **Branch** only if the team publishes from a branch other than the default.
4. Confirm `circleone-frontend` is listed, then save.
5. Under **Marketplace Settings**, turn on **Enable Auto Refresh**.
6. In the plugin's details, turn on **On by default** or **Required for the team** (older UI: **Plugin Installation** → Default On / Required), then **Save**.

Auto Refresh needs the [Cursor GitHub App](https://cursor.com/docs/integrations/github) installed on `EMSCompany` with access to `Development-Guidelines`. Cursor re-indexes at most once every 10 minutes after a push to the tracked branch. Teammates pick up updates on the next window focus or **Developer: Reload Window**.

Use the **Required for the team** or **On by default** switch to roll the plugin out. A per-repo `.cursor/settings.json` `plugins` key is not documented by Cursor; don't rely on it.

## Cursor: local testing (individual developer)

For a checkout that is not yet on the team marketplace, copy the plugin into `~/.cursor/plugins/local/circleone-frontend`, so that folder contains `.cursor-plugin/plugin.json` and `skills/`. Then reload the Cursor window.

- On Enterprise plans, an admin must allow local plugin imports first.
- If the team-marketplace copy is also installed, Cursor loads both. Uninstall it while testing.
- Copy the files. A symlink to a checkout outside that folder doesn't load.

Do not use `/add-plugin` for this repo: it pins a stale git ref, and Update/Reinstall will not move it forward.

## Companion plugins

Some third-party plugins complement these standards. Each developer installs them alongside `circleone-frontend`. When a companion conflicts with these standards, these standards win; the skill tells the agent so.

| Plugin | Stacks | What it adds | Install |
| --- | --- | --- | --- |
| Modern Web Guidance (`modern-web-guidance@googlechrome`) | A, B | Current web platform APIs and best practices, maintained by the Chrome, Edge, Firefox and MDN teams | Claude Code: `/plugin marketplace add GoogleChrome/modern-web-guidance`, then `/plugin install modern-web-guidance@googlechrome`, then turn on auto-update for `googlechrome` under `/plugin` → **Marketplaces**. Cursor and other agents: `npx modern-web-guidance@latest install`. |

To propose a companion, open a PR that adds a row: what it covers, which stacks, and why these standards don't already cover it. Companions stay out of the committed project settings unless the team agrees to trust that marketplace for every developer.

## Private repo note

Claude Code reads this private repo through your git credentials and never prompts for them.
- **Developers:** run `gh auth login`, then `gh auth setup-git`, so git's credential helper holds a token. Over SSH, keep your key loaded in `ssh-agent`.
- **Background auto-update** uses the same credential helper. An exported `GITHUB_TOKEN` or `GH_TOKEN` alone doesn't authenticate it.
- **CI:** the default GitHub Actions token can only read its own repository. Export a personal access token or GitHub App token with read access to `Development-Guidelines` as `GH_TOKEN`, then run `gh auth setup-git`.

Cursor team marketplace import of a private repo uses the Cursor GitHub App, not `GITHUB_TOKEN`.

## Updating the standards

The plugin bundles **generated copies** of the guideline files (installed plugins are copied into a cache, and files outside the plugin directory are not copied), in two layers: `rules/` — compact digests with the ✅/❌ example blocks stripped, which the skill reads by default — and `references/` — verbatim copies, opened on demand when an example is needed. Whenever guidelines change:

```bash
node frontend/claude-plugin/circleone-frontend/scripts/sync-references.mjs
```

Commit the regenerated `rules/` and `references/` together with the guideline change. Because the plugin omits a `version` field, every commit counts as a new version. With auto-update on, Claude Code users get each commit in the background and load it on their next launch (or after `/reload-plugins`). Without it, they run `/plugin marketplace update circleone` and then `/reload-plugins`. Cursor users pick it up from team marketplace Auto Refresh (or a manual **Refresh** on the marketplace).

CI keeps the copies from drifting. [`.github/workflows/standards.yml`](../.github/workflows/standards.yml) regenerates them and fails if they differ from what is committed. It also checks every Markdown link and validates the plugin.

## Adding a new standards file

The sync script picks up new files inside `code/` and `architecture/` automatically. A new top-level file must be added to the `include` list in the sync script. Every new file needs a row in the routing table in `SKILL.md`.