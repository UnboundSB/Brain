# The Brain

**Give any AI agent a body — voice, eyes, hands, and a shell on any computer.**

[![License: MIT](https://img.shields.io/badge/license-MIT-green.svg)](./LICENSE)
[![Node](https://img.shields.io/badge/node-18%2B-brightgreen.svg)](https://nodejs.org)
[![MCP](https://img.shields.io/badge/MCP-ready-blue.svg)](https://modelcontextprotocol.io)

**The Brain** is an open, self-hostable agent-to-computer layer — the mind (memory, skills, planning) plus the body (a relay, an MCP server, and a node on each computer). It lets **any** AI agent — Claude Code, opencode, Codex, Cursor, Zed, Continue, or your own — talk, listen, see the screen, control the mouse and keyboard, run shell commands, edit files, and drive git on any registered computer.

No inbound ports. No public IP. No vendor lock-in. Your computer stays yours.

> **Star the repo** if you want agents that can actually *do* things: **https://github.com/UnboundSB/Brain**

---

## Why The Brain?

- **One tool surface, any agent.** A single canonical MCP tool set (`shell.exec`, `file.*`, `computer.*`, `git.*`) works with any MCP client.
- **Local voice, built in.** Agents speak aloud (`computer.speak`), hear you (`computer.listen`), and show a **live caption bar** while they listen — fully local TTS + STT, no cloud keys.
- **Refreshable agent memory.** A fast goal tree + link graph that holds the **core task in hand**, open subtasks, blockers, questions, and pinned facts. Agents reload a compact working-memory snapshot every turn with `memory.context` and update it with `memory.add` / `memory.complete` — the focus auto-advances when a task finishes.
- **Outbound-only networking.** Nodes dial out to a lightweight relay, so there are no open inbound ports to firewall, tunnel, or expose.
- **Safety you can actually inspect.** Per-node permission modes (`plan` / `edit` / `bypass` / `disabled`), root-confined files, allow/deny lists, hard-blocked destructive commands, approval gates, and an append-only audit log (`logs/audit.jsonl`).
- **A real body, not a demo.** Screen capture, mouse/keyboard control, speech, shell, files, and git — all callable from the same agent loop.
- **Windows first, cross-platform next.** Built and tested on Windows 11; macOS, Linux (including Wayland), browser control, and fleet orchestration are on the roadmap.

---

## What works today

| Body part | Capability | Tools |
|-----------|------------|-------|
| **Voice** | Local TTS, local STT, live caption overlay, mic-ready ACK | `computer.speak`, `computer.listen` |
| **Sight** | Screen capture as PNG | `computer.screenshot` |
| **Hands** | Click, move, scroll, type, hotkeys, mouse paths | `computer.click`, `computer.move`, `computer.scroll`, `computer.type`, `computer.key`, `computer.mouse_*` |
| **Limbs** | Shell commands with real exit codes, file read/write/list confined to roots, git status/pull/commit | `shell.exec`, `file.read`, `file.write`, `file.list`, `git.status`, `git.pull`, `git.commit` |
| **Nervous system** | Outbound-only relay + stdio MCP server + node daemon | `brain-relay`, `brain-node`, `brain-mcp` |
| **Terminal utility** | Standalone `brain` CLI: run shell commands, execute code snippets, interactive shell | `brain run`, `brain code`, `brain shell` |
| **Memory** | Refreshable working-memory graph: ordered n-ary task tree with depth-first priority, focus task, typed links, budgeted context, search | `memory.context`, `memory.add`, `memory.complete`, `memory.reorder`, `memory.plan`, `memory.link`, `memory.search`, `memory.tree`, … (`brain memory`) |
| **Skills** | Reusable agent procedures: built-in playbooks (`shell.run`, `deploy_static_site`, …), OpenCode/Agent Skills (`SKILL.md`), trace-to-skill learning, CLI | `skill.list`, `skill.get`, `skill.search`, `skill.run`, `skill.add` (`brain skill`) |
| **Safety** | Modes, roots, deny-lists, approvals, audit log | Built into every node command |

Native desktop actions (`computer.click`, `type`, `key`, `screenshot`, …) require `robotjs` and `screenshot-desktop` native builds; voice requires the Python audio dependencies listed in [`packages/audio/INSTALL.md`](./packages/audio/INSTALL.md).

---

## Quick start

### 1. Build

```bash
npm install
npm run build
```

### 2. Start the relay (one machine)

```bash
npm run relay -- --port 8080 --token mysecret
```

### 3. Start a node on each computer you want agents to control

```bash
npm run node -- --relay ws://localhost:8080 --room dev --token mysecret \
  --name workstation-1 --tags windows,dev --mode edit
```

`brain.config.json` is created in the working directory. Edit `roots` to declare which folders the node may touch.

### 4. Connect your MCP agent

```bash
opencode mcp add brain --global \
  --env BRAIN_RELAY=ws://localhost:8080 \
  --env BRAIN_ROOM=dev \
  --env BRAIN_TOKEN=mysecret \
  -- node packages/mcp/src/index.js
```

Or register `node packages/mcp/src/index.js` with any other MCP client and pass the same environment variables (or `--relay`, `--room`, `--token` arguments).

### 5. Use the CLI

```bash
# run general Windows commands (PowerShell by default on Windows)
npm run cli -- run "dir"
npm run cli -- run -s cmd "ipconfig /all"
npm run cli -- run -C ./packages -t 30s "npm test"

# execute code snippets or script files (Python, Node, PowerShell, Bash, CMD)
npm run cli -- code -l python "print(6 * 7)"
npm run cli -- code "console.log(6 * 7)"          # auto-detects language
npm run cli -- code --file scripts/demo.py

# interactive terminal with directory tracking
npm run cli -- shell
```

After `npm link` (or `npm install -g .`) the same commands are available directly as `brain run …`, `brain code …`, and `brain shell`. See `brain help` for all options, including `--json` output for scripting.

---

## Agent memory graph

Agents forget between turns. `memory.*` is a fast, local working-memory utility they can **re-read and update** at any time. It is stored as an append-only JSONL journal (`.brain/memory.jsonl`, override with `BRAIN_MEMORY_FILE`), replayed into an in-memory graph, so reads are instant and the CLI and MCP server always share one live state.

**Shape of the memory**

- **Ordered n-ary tree:** every node hangs off a root `goal` via `parentId` — goals → tasks → subtasks, with facts, decisions, questions, notes, entities, and artifacts attached where they belong. Children are **priority-ordered left to right**: `order: 0` is leftmost and highest priority.
- **Depth-first work order:** the next thing to do is the **leftmost deepest leaf**. You fully explore the leftmost branch (deepest leaf first) before moving to the second child, then the third, and so on — a whole branch is eliminated before the next begins.
- **Auto-completing branches:** finishing a leaf marks ancestor task/subtask branches `done` as soon as their last open child finishes (goals stay open until explicitly completed).
- **Focus:** one node is the **core task in hand**. Adding the first task takes focus; `memory.focus` switches it; completing the focus **auto-advances** to the next work item in depth-first order (leftmost deepest first), or clears when nothing is left.
- **Graph:** typed edges (`depends_on`, `blocks`, `relates_to`, `produces`, `answers`, `supersedes`, `derived_from`, …) cross-link nodes beyond the tree.
- **Refresh:** `memory.context` re-renders a compact, char-budgeted document (focus, ordered task tree, numbered **Next up** work order, blocked items, open questions, pinned facts/decisions, links) from the latest state on every call.

**Example task graph**

```
App                                  ← goal
├─ Backend                           ← task (leftmost = first branch)
│  ├─ Auth
│  │  ├─ Login      ← do this first (leftmost deepest leaf)
│  │  └─ Signup     ← then this; Auth auto-completes
│  └─ API           ← then this; Backend auto-completes, focus moves to Frontend
└─ Frontend
   └─ Landing       ← last
```

Add with `position: 0` to insert at the front; `memory.reorder` moves a node to another slot or parent; `memory.plan` returns the live numbered execution order (`nextId` + `path` per item).

**MCP tools** (run locally inside the MCP server — no `nodeId`, no relay round-trip):

| Tool | Purpose |
|------|---------|
| `memory.context` | Refresh the working memory (call first each turn) |
| `memory.add` | Add a node; `position: 0` = leftmost/highest priority; `focus: true` makes it the core task |
| `memory.update` | Edit title/body/status/tags/kind/parent; `done` on focus advances it |
| `memory.focus` | Set or read the core task in hand |
| `memory.complete` | Mark done (optionally noting the outcome); finished branches auto-complete and focus advances depth-first |
| `memory.reorder` | Move a node among siblings (`position: 0` = leftmost) or under another parent |
| `memory.plan` | Live depth-first work order: `nextId`, numbered leaves, paths |
| `memory.link` / `memory.unlink` | Add/remove typed relations |
| `memory.search` | Ranked text search with kind/status filters |
| `memory.tree` | Indented goal/task tree plus links |
| `memory.remove` / `memory.stats` | Delete a node (children reattach) / inspect counts |

**CLI** (`brain memory …`, same journal as the MCP tools):

```bash
brain memory context --budget 4000
brain memory add goal "Launch the product"
brain memory add task "Write the docs" --focus
brain memory add subtask "Draft outline" --parent <task-id> --position 0   # leftmost = first
brain memory add subtask "Publish" --parent <task-id>
brain memory add fact "Users want offline mode" --pinned
brain memory plan                    # 1. Draft outline  2. Publish
brain memory complete <outline-id>   # focus stays on Publish; completing it completes the task branch
brain memory reorder <publish-id> 0  # make Publish the highest priority instead
brain memory link <from-id> <to-id> --rel depends_on
brain memory tree
```

Storage details: each mutation appends one JSON-serialized op with a version number; other processes sync by reading only the new bytes since their last offset and fall back to a full reload on any version gap. A partial trailing line from a crash is trimmed on load, and the journal auto-compacts to a single snapshot line when it grows much larger than the live graph.

---

## Skills

Skills are reusable procedures the Brain (or any agent) can run instead of replanning from scratch. Two formats live in one registry:

- **Playbooks** (`skill.yaml`) — parameterised procedures whose steps are body tool calls (`shell.exec`, `file.write`, `computer.speak`, …). Six built-ins ship with the repo: `shell.run`, `file.read_write`, `web.search`, `deploy_static_site`, `git_commit_push`, `speak_with_captions`.
- **Agent Skills** (`SKILL.md`) — Markdown instructions with frontmatter (name, description, triggers, tags), optional `references/` and `scripts/`. Same format OpenCode/Claude Code/Codex load, so a skill written once works for both the Brain registry and the host agent. Seven frontend skills ship in `.opencode/skills/`: `frontend-design`, `site-themes`, `scroll-motion`, `explode-effects`, `site-interactions`, `webgl-3d`, `frontend-effects-catalog`.

A directory may hold both (`SKILL.md` + `skill.yaml`): the playbook drives execution, the Markdown supplies guidance.

**Discovery** (low → high precedence): built-in playbooks → `~/.config/brain/skills` → `~/.config/opencode/skills` → project `.brain/skills`, `.opencode/skills`, `.agents/skills`, `.claude/skills` (walking up from cwd) → `$BRAIN_SKILLS_DIR` → `--skills-dir`.

**MCP tools** (run locally in the MCP server; `skill.run` with `execute: true` forwards node steps through the relay):

| Tool | Purpose |
|------|---------|
| `skill.list` | List discovered skills; filter by query, tag, kind, source |
| `skill.get` | Full skill: instructions body + files, or playbook vars/steps |
| `skill.search` | Ranked search by intent ("explode scroll", "gsap", "deploy site") |
| `skill.run` | Resolve vars into concrete steps; `execute: true` runs node tools via a `nodeId` |
| `skill.add` | Save a playbook from explicit steps or a successful tool-call trace |

**CLI** (`brain skill …`):

```bash
brain skill list                              # all discovered skills
brain skill search explode                    # ranked search
brain skill show scroll-motion                # full instructions or playbook
brain skill run deploy_static_site --var siteDir=./site   # dry-run plan
brain skill run deploy_static_site --var siteDir=./site --execute  # run it
brain skill learn my_flow --description "..." --trace trace.json   # learn from a trace
brain skill add ./my-skill --dir .opencode/skills            # install into a skills root
brain skill validate                          # check every skill for errors
```

**Trace learning:** after a task succeeds, `skill.add` (or `brain skill learn`) converts the successful tool-call trace into a reusable playbook — failed calls are dropped, `nodeId` becomes `{{nodeId}}`, and the result is written to `.brain/skills/<name>/skill.yaml`.

---

## Voice chat for any agent

`computer.speak` and `computer.listen` turn any MCP client into a hands-free assistant:

```jsonc
// Agent calls computer.speak
{ "nodeId": "workstation-1", "text": "Voice chat online. I'm listening." }

// Agent calls computer.listen
{ "nodeId": "workstation-1", "lang": "en", "silenceMs": 3000, "initialSilenceMs": 30000 }
```

How listening behaves:

- The **caption bar appears immediately** and turns to `MIC ACTIVE — speak now` as soon as the microphone is live (`mic_ready: true` is returned in the result).
- The **mic opens instantly**; Whisper loads in the background while audio is already being captured, and the model stays warm in a persistent audio sidecar between calls.
- Partial captions stream into the bar as you talk. Keep talking and it keeps listening.
- After you stop, **3 seconds of silence** (`silenceMs`) ends the utterance, finalizes the transcript, and returns the text to the agent.
- If you never start, it waits up to `initialSilenceMs` (default 30 s); `durationMs` (default 60 s) is only a safety ceiling.
- `computer.speak` uses pyttsx3 by default (zero extra downloads) and automatically prefers Piper voices if `.onnx` voices are placed in `packages/audio/voices/`.

Audio setup: see [`packages/audio/INSTALL.md`](./packages/audio/INSTALL.md).

---

## Architecture

```
┌─────────────────┐       outbound WebSocket        ┌──────────────────┐
│  Agent (any MCP │ ──────────────────────────────► │      Relay       │
│  client)        │      (self-hostable, no         │  (rendezvous)    │
└─────────────────┘       inbound ports)            └────────┬─────────┘
                                                             │
                                                    ┌────────▼─────────┐
                                                    │    Brain Node    │
                                                    │  Windows / macOS │
                                                    │     / Linux      │
                                                    └────────┬─────────┘
                                                             │ local execution
                              ┌──────────────┬───────────────┼───────────────┐
                              ▼              ▼               ▼               ▼
                         Shell / Files   GUI / Screen    Git            Audio sidecar
                         /  Git          (robotjs)      (status/pull/   (TTS + STT +
                                                            commit)       caption bar)
```

### Packages

- `packages/node` — node daemon: executes tools subject to the safety policy and audit log
- `packages/relay` — lightweight outbound-only rendezvous relay
- `packages/mcp` — stdio MCP server bridging any MCP client to nodes (includes `skill.*` tools)
- `packages/cli` — standalone `brain` command-line utility (`run`, `code`, `shell`, `memory`, `skill`)
- `packages/memory` — refreshable agent memory graph (JSONL journal, goal tree, focus, links, MCP tools)
- `packages/skills` — reusable skill registry: built-in playbooks, Agent Skills (`SKILL.md`), trace learning, CLI
- `packages/audio` — local speech sidecar (pyttsx3/Piper TTS, faster-whisper STT, caption overlay)
- `packages/shared` — protocol frames, types, helpers

---

## Safety model

- `mode` per node: `plan` (read-only), `edit` (default), `bypass`, `disabled`.
- `roots`: file reads/writes/lists are confined to declared directories.
- `file.write` in `edit` mode keeps `.brain-bak-<timestamp>` backups.
- `shell.exec` checks a hard deny-list (format, shutdown, etc.) plus per-node `denyList`/`allowList`.
- Desktop input actions can require approval (`approveInput`).
- Every tool call is written to `logs/audit.jsonl` with agent ID, tool, args hash, status, and timestamp.

---

## Roadmap

| Phase | Goal |
|-------|------|
| 1 (MVP) | Windows node + relay + MCP server: shell, files, screenshot, input control, safety, audit |
| 2 | Voice + captions + browser viewer captions bridge, macOS & Linux nodes (X11 + Wayland), P2P NAT traversal |
| 3 | Brain core: natural-language planner, executor, reflector, memory |
| 4 | Browser control, desktop vision, file watchers, git awareness |
| 5 | Reusable skills — **done**: `skill.yaml` playbooks + Agent Skills (`SKILL.md`), registry, trace learning, CLI, MCP tools |
| 6 | Multi-agent sub-tasks + fleet targeting + human-in-the-loop approvals |
| 7 | One-command installer, browser viewer, benchmarks, full docs |

Full task list and acceptance criteria live in [`BUILD_LIST.md`](./BUILD_LIST.md). Contributions are welcome — pick an open task, follow its acceptance criteria, and open a PR.

---

## Acknowledgments

Brain / The Brain builds on these open-source projects. They are **not** part of this repository; install them separately.

| Component | Project | License | Role |
|-----------|---------|---------|------|
| **Piper TTS** | https://github.com/rhasspy/piper | MIT | Fast local neural text-to-speech, CPU real-time |
| **faster-whisper** | https://github.com/SYSTRAN/faster-whisper | MIT | CTranslate2 Whisper for local speech-to-text |
| **pyttsx3** | https://github.com/madmaze/pyttsx3 | MIT | Zero-install system TTS (Windows SAPI / macOS NSSpeech / Linux espeak) |
| **espeak-ng** | https://github.com/espeak-ng/espeak-ng | GPL | Lightweight TTS fallback |
| **whisper.cpp** | https://github.com/ggerganov/whisper.cpp | MIT | Alternative STT backend |
| **robotjs** | https://github.com/octalmage/robotjs | MIT | Desktop mouse/keyboard control |
| **screenshot-desktop** | https://github.com/williamkapke/screenshot-desktop | MIT | Screen capture |
| **ws** | https://github.com/websockets/ws | MIT | WebSocket client/server for the Brain relay |
| **uuid** | https://github.com/uuidjs/uuid | MIT | Correlation IDs and node/agent identities |

Audio setup instructions: [`packages/audio/INSTALL.md`](./packages/audio/INSTALL.md).

---

## License

MIT — build on it, self-host it, keep your computers yours.

Canonical home: **https://github.com/UnboundSB/Brain**
