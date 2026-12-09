# Product OS

Every new AI agent session starts from scratch: you keep re-explaining your product, customer notes get buried in old chats, and models blend observed facts with guesses.

**Product OS** fixes this with plain local files, 8 focused agent skills, and a local browser console. Your agent saves product context, customer segments, competitors, and original sources in one structured workspace — and reads them back on demand in future chats.

- **Local-first & private:** everything stays as plain Markdown and JSON files on your machine. No cloud account, no subscription, no telemetry.
- **Evidence-first:** every claim links back to its source in `sources/` or `reports/`. Assumptions stay marked as hypotheses until real customer evidence backs them up.
- **Works with any agent or model:** uses standard `SKILL.md` skills, `AGENTS.md` / `CLAUDE.md` workspace rules, and a plain Node.js CLI — works with Claude Code, Codex, Cursor, Windsurf, or any other agent/model that can read files and run shell commands. Install once, share across as many product folders as you want.

---

## Quick start

Requires **Git** and **Node.js 22+**.

### 1. Install once

Run in your terminal (or ask your agent to run it):

```sh
npx --yes --package=github:izmailovilya/product-os-public product-os install --agent both
```

- Installs standard Agent Skills into `~/.agents/skills` (used by Codex and most AI coding agents) and `~/.claude/skills` (Claude Code), plus the CLI/console runtime in `~/.agents/product-os-tools` and `~/.claude/skills/product-os-tools`.
- Use `--agent codex` or `--agent claude` for a single target; for any other agent, point it at `~/.agents/skills` or use a project-local install (`product-os install <workspace>`). Re-run the same command to update (your custom skills and product data stay intact).
- Restart your agent session if the new skills do not show up immediately.

### 2. Set up a product folder

Open an empty or existing folder for your product in your AI agent and ask:

> Set up Product OS using the context of our conversation through `os-setup` and show me the console.

The agent creates the workspace files, asks only for missing details, and starts the local console on `localhost` (its URL appears in the terminal).

The console has five views: **Product**, **Segments**, **Competitors**, **Job map**, and **Library** (Design board + Reference collections). It defaults to English; set `PRODUCT_OS_LANG=ru` before launching to switch the interface to Russian. Saved user materials always stay in their original language.

---

## What you can do (8 bundled skills)

| Skill | What it does | Example prompt |
| --- | --- | --- |
| `os-setup` | Creates a product workspace and passport (`PRODUCT.md`) | *"Set up Product OS here and open the console."* |
| `product-context` | Saves notes, interviews, screens, and facts with exact source links | *"Save these customer notes through `product-context`."* |
| `product-status` | Summarizes where you are and recommends one concrete next step | *"Where are we and what should we check next?"* |
| `product-research` | Investigates one focused question using public sources, noting gaps and counterarguments | *"Research how teams currently handle X and save the sources."* |
| `product-segment-hypotheses` | Maps customer segments and runs an independent critique | *"Propose customer segments for this product."* |
| `product-job-map` | Maps customer jobs, alternatives, and where the product fits or stops | *"Build a strategic job map for this product."* |
| `product-brand-identity` | Develops a brand brief, visual directions, logo, and identity system | *"Create a brand identity brief and directions."* |
| `product-reference-library` | Collects sourced UI/UX examples of how other products solve a task | *"Collect sourced UI references for onboarding flows."* |

*Note: Specialized bulk interview processing, full market sizing workflows, and content production skills are outside this public edition; your agent's own general capabilities remain available.*

---

## Workspace layout

Each product lives in its own folder:

```text
my-product/
  PRODUCT.md           Product summary, business goal, constraints
  AGENTS.md            Workspace rules for AI agents (standard AGENTS.md)
  CLAUDE.md            Workspace rules for Claude Code
  sources/             Immutable original materials (notes, transcripts, exports)
  reports/             Generated analyses and research notes with source links
  research-graph.json  Structured product memory (edited only via graph-write)
  MOVES.md             Active next moves and verification checks
  IDEAS.md             Deferred ideas not yet selected
```

---

## CLI reference (for agents and power users)

Replace `<tools>` with the installed runtime path (`~/.agents/product-os-tools` or `~/.claude/skills/product-os-tools`):

```sh
# Open the local console for a product folder
node <tools>/bin/product-os.js <workspace>

# Initialize product data & agent instructions without copying skills
node <tools>/bin/product-os.js init <workspace> --agent both

# Install a project-local copy instead of a global user install
node <tools>/bin/product-os.js install <workspace> --agent both

# Import an original file into sources/ (deduplicates by bytes, preserves exact copy)
node <tools>/bin/product-os.js import <workspace> /path/to/notes.md
node <tools>/bin/product-os.js sources <workspace>

# Validate the workspace graph
node <tools>/bin/product-os.js graph-write <workspace> --check

# Read a registered reference library without launching an agent
node <tools>/bin/product-os.js references read <workspace> productId=<id> track=onboarding
```

---

## Custom skills and team sharing

- **Add your own skills:** ask your agent to create or import a custom skill. Custom skills live separately from the 8 bundled skills and survive updates. Publishing back to `community-skills/` is strictly opt-in. See [docs/CUSTOM-SKILLS.md](docs/CUSTOM-SKILLS.md) and [CONTRIBUTING.md](CONTRIBUTING.md).
- **Share a read-only console snapshot:** ask your agent to share the console with teammates. It builds a static snapshot (excluding `sources/` by default) for Cloudflare Workers with optional password protection — your laptop can be turned off once published. See [docs/SHARING.md](docs/SHARING.md).

---

## Privacy, limits, and development

- **No telemetry:** Product OS never sends usage, install, or skill events. When you invoke your AI agent, your agent provider's own privacy and retention settings apply.
- **Honest status:** saving notes or running web research does not turn a hypothesis into validated demand — the console and skills keep hypotheses, web findings, and real customer evidence distinct.
- **Release integrity:** `PUBLIC-RELEASE.json` records every shipped file and its SHA-256 checksum.

To run checks locally in this repository:

```sh
npm install
npm test
npm run test:design-system   # UI checks use installed Google Chrome
```

MIT licensed — see [LICENSE](LICENSE). Bundled fonts and libraries keep their own licenses alongside the files in `bin/console/public/assets/`.
