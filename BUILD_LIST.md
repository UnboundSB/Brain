# The Brain — Master Build List

Canonical home: **https://github.com/UnboundSB/Brain**

**Purpose:** A single source of truth for building *the Brain* — an agentic system that gives any AI agent a **body** so it can do almost anything when called right: speak, write captions, see the screen, operate the mouse/keyboard, run shells, edit files, drive browsers, and coordinate across computers.

**Architecture (core metaphor):**
- **Brain** = intelligence layer: intent parsing, planner, memory, safety gate, skill orchestrator. It decides *what* to do.
- **Body** = Nexus agent node + relay + MCP server: the eyes (screen preview/screenshots), ears (speech-to-text), voice (text-to-speech/captions), hands (mouse/keyboard/drag/scroll), and limbs (shell, files, git, browser). It executes *how* to do it.
- **Connection** = MCP so any AI agent client (Claude Code, opencode, Codex, Cursor, Zed, Continue, your own agent) can call the Brain and control the body.

**Living document:** Update status, add tasks, move items between phases. If you finish a task, mark `[x]` and add a 1-line note. If a task needs a user decision, add it to **Section 8. Open Questions** and tag `@user` before blocking.

---

## 0. Vision (Brain + Body)

> **You call the Brain:** *"File my taxes," "Debug this production incident," "Read this document aloud with captions," "Build me a landing page and deploy it."*
> 
> The Brain plans, uses the body's senses and limbs, writes code, drives computers (yours and remote ones), reads/writes files, executes shells, controls mouse/keyboard, speaks with captions, previews the screen, coordinates sub-agents, and remembers what it learned.
> 
> Runs locally by default, talks to any MCP client, and can operate any registered computer (Nexus node) without opening inbound ports.

---

## 1. How agents should use this file

1. Find the first phase where **all dependencies are `[x]`** and there is at least one task with status `[ ]`.
2. Read the task's **Acceptance Criteria**. That is the definition of done.
3. Implement, test, then mark `[x]` and write a short note (what changed, where).
4. If a task needs a decision not recorded here, add it to **Section 8. Open Questions** and tag `@user` before blocking.

---

## 2. Body Capability Matrix (the "limbs and senses")

| Modality | Body part | Status | Windows | macOS | Linux | Notes |
|----------|-----------|--------|---------|-------|-------|-------|
| Sight | Screen preview / screenshot | Implemented (source) | ✓ | Planned | Planned | Needs `screenshot-desktop` native build |
| Sight | Live screen preview stream | Not started | — | — | — | WebSocket stream to browser viewer |
| Sight | OCR / read text on screen | Not started | — | — | — | Tesseract or similar |
| Speech | Text-to-speech (agent speaks) | Implemented (source) | ✓ | ✓ (pyttsx3) | ✓ (pyttsx3/espeak) | `computer.speak`: pyttsx3, optional Piper .onnx voices |
| Speech | Speech-to-text (agent hears) | Implemented (source) | ✓ | Planned | Planned | `computer.listen`: faster-whisper tiny, live caption bar, 3s silence stop |
| Voice | Real-time captions/subtitles | Implemented (source) | ✓ | — | — | Desktop caption overlay; browser viewer stream still pending |
| Hands | Mouse click / move / drag | Implemented (source) | ✓ (robotjs) | Planned | Planned | robotjs on Windows |
| Hands | Keyboard type / key / hotkey | Implemented (source) | ✓ (robotjs) | Planned | Planned | robotjs on Windows |
| Hands | Scroll | Implemented (source) | ✓ | Planned | Planned | |
| Limbs | Shell exec (real exit codes) | Implemented (source) | ✓ | Planned | Planned | |
| Limbs | File read / write / list | Implemented (source) | ✓ | Planned | Planned | Confined to `roots` |
| Limbs | Git status / pull / commit | Implemented (source) | ✓ | Planned | Planned | |
| Limbs | Browser control | Not started | — | — | — | Via computer.* or Playwright |
| Nervous | Nexus relay (no open ports) | Implemented (source) | ✓ | Planned | Planned | Outbound-only, E2E ciphertext |
| Nervous | MCP server (any agent client) | Implemented (source) | ✓ | Planned | Planned | stdio JSON-RPC |

---

## 3. Build Phases

### Phase 1 — Foundation: Nexus body on Windows
*Goal: Any MCP client can run shell/file/computer/git on a registered Windows computer with zero open inbound ports. This is the basic "body."*

- [ ] **T-1.1** Repo hygiene: fix package `main` paths so `npm install` + `node packages/node/src/cli.js` just works.
  - AC: `npm install` succeeds; `node packages/relay/src/index.js --help` and `node packages/node/src/cli.js --help` run without module errors.
- [ ] **T-1.2** Add `.gitignore`, `LICENSE` (MIT), `CONTRIBUTING.md` (agent-friendly: how to read BUILD_LIST.md, how to run tests).
  - AC: Repo is installable by a fresh agent.
- [ ] **T-1.3** Root scripts: `npm run dev:relay`, `npm run dev:node`, `npm run dev:mcp`, `npm test`, `npm run lint`.
  - AC: All four scripts run without errors.
- [ ] **T-1.4** Relay `ack` handshake: nodes and agents receive `ack` with room/nodeId before sending frames.
  - AC: Test script connects as agent, receives `ack`, sends `cmd`, gets `cmd_result`.
- [ ] **T-1.5** Relay room isolation: frames for room `dev` never leak to room `prod`.
  - AC: Two agents in different rooms cannot see each other's frames.
- [ ] **T-1.6** Relay heartbeat + reconnect: if a node drops, pending commands error with `node_unreachable`; agent can re-join.
  - AC: Kill node; agent's pending `cmd` errors within ~10s; new node re-registers with same nodeId.
- [ ] **T-1.7** Node `system.info` returns OS/arch/tags/mode/hostname.
  - AC: Already verified via `test-direct.mjs`. Keep green.
- [ ] **T-1.8** Node `shell.exec` with real exit codes, stdout/stderr, timeout, detached mode.
  - AC: `echo hi` → stdout `hi`, exitCode 0; `exit 5` → exitCode 5; `sleep 100` with `timeoutMs: 1000` → error.
- [ ] **T-1.9** Node `file.read` / `file.write` / `file.list` confined to declared `roots`; `file.write` in `edit` mode makes `.nexus-bak-<ts>` backups.
  - AC: Writing outside roots rejected; backup file exists after edit-mode write.
- [ ] **T-1.10** Node `computer.screenshot` returns base64 PNG; `click`/`move`/`type`/`key`/`scroll` work via robotjs on Windows.
  - AC: Screenshot is valid base64 PNG > 0 bytes; Notepad click+type test works.
- [ ] **T-1.11** Node `git.status` / `git.pull` / `git.commit` inside declared roots.
  - AC: Inside a git repo, `git.status` returns porcelain; outside roots, rejected.
- [ ] **T-1.12** MCP `tools/list` returns all Nexus tools with JSON Schema input schemas.
  - AC: `claude mcp add` or equivalent can list tools.
- [ ] **T-1.13** MCP `tools/call` routes `cmd` to relay → node → result, returns image content for screenshots.
  - AC: MCP client calls `system.info` and gets structured text + ok flag.
- [ ] **T-1.14** MCP `node_list` / `node_info` to discover nodes in room.
  - AC: Agent can find `workstation-1` by calling `node_list`.
- [ ] **T-1.15** Safety modes `plan` / `edit` / `bypass` / `disabled` enforced per-node.
  - AC: In `plan` mode, `file.write` and `shell.exec` rejected; in `edit`, allowed with audit.
- [ ] **T-1.16** Hard deny-list (format, shutdown, rm -rf /, etc.) always blocks even in `bypass`.
  - AC: `rm -rf /` returns error in every mode.
- [ ] **T-1.17** Append-only audit log (`logs/audit.jsonl`) records every tool call: nodeId, agentId, tool, status, argsHash, ts.
  - AC: After 5 mixed calls, audit log has 5 lines.

**Phase 1 done when:** an MCP client can connect to the relay, list a Windows node, run `shell.exec`, `file.write`, `computer.screenshot`, `git.status`, and every action is audited.

---

### Phase 2 — Body: cross-platform + speech + captions + screen preview
*Goal: The body works on macOS and Linux, and gains senses beyond pixels: speech, captions, live screen preview.*

- [ ] **T-2.1** macOS node: ScreenCaptureKit screenshots, AXUIElement accessibility, CGEvent mouse/keyboard.
  - AC: Screenshot + click + type works on macOS (or CI mock if no Mac).
- [ ] **T-2.2** Linux X11 node: X11 screenshot + XTEST input + AT-SPI.
  - AC: Screenshot + click works on X11.
- [ ] **T-2.3** Linux Wayland node: `grim`/`slurp` screencopy, `ydotool`/`libei` input, AT-SPI for elements; native single-window capture where possible.
  - AC: On GNOME/KDE Wayland, screenshot + click at a point works. Document supported compositors.
- [ ] **T-2.4** Node `doctor`: prints platform, display server, permissions status, missing dependencies (`wtype`, `grim`, `robotjs`, TTS/STT).
  - AC: `nexus-node doctor` exits 0 when ready; non-zero with clear install instructions when missing.
- [ ] **T-2.5** P2P NAT hole-punching (QUIC/UDP) fallback to relay; relay only when punch fails.
  - AC: Two nodes behind different NATs connect without port forwarding (LAN or two VMs).
- [x] **T-2.6** Python audio sidecar (`packages/audio/`) — Piper TTS + faster-whisper STT + pyttsx3/espeak-ng fallback.
  - Done: `audio_service.py` implements `speak`, `listen`, `status`, `voices` over stdio JSON lines. Bundle script at `scripts/bundle_models.py`.
- [x] **T-2.7** Speech output (TTS): pyttsx3 (system voices) works immediately; Piper .onnx fallback when bundled.
  - Done: `computer.speak` returns `ok: true` with captions. Zero model downloads required on Windows/macOS.
- [x] **T-2.8** Speech input (STT): faster-whisper `tiny` model (~74 MB). Runs offline after first HF cache download.
  - Done: `computer.listen` returns transcribed text. `bundled: true` once cached.
- [x] **T-2.9** Node + MCP expose `computer.speak` and `computer.listen` tools.
  - Done: MCP `tools/list` includes speak/listen; dispatch routes them to the Python sidecar.
- [ ] **T-2.10** Real-time captions bridge to browser viewer (WebSocket) — pending viewer build.

**Phase 2 done when:** `nexus-node` installs and runs on Windows, macOS, and Linux (X11 + Wayland) with one command, and the body can speak, listen, caption, and stream screen preview.

**Phase 2 done when:** `nexus-node` installs and runs on Windows, macOS, and Linux (X11 + Wayland) with one command, and the body can speak, listen, caption, and stream screen preview.

---

### Phase 3 — Brain core: planner, memory, safety gate
*Goal: The actual "brain" — accepts a goal, plans steps, executes tools via Nexus MCP, reflects, remembers.*

- [ ] **T-3.1** Task intake: natural-language goal → structured task (`id`, `goal`, `plan[]`, `status`, `budget`, `roots`).
  - AC: `brain.create_task("File my taxes")` returns task id and initial plan.
- [ ] **T-3.2** Planner: LLM generates step-by-step plan using available body tools (`shell.exec`, `file.*`, `computer.*`, `git.*`, `browser.*`, `computer.speak`, `computer.listen`).
  - AC: For "create hello.txt and print it," plan includes `file.write` + `shell.exec`.
- [ ] **T-3.3** Executor: runs one plan step at a time via Nexus MCP, checks result, retries (max 3), escalates to human on approval gates.
  - AC: Executes the plan above end-to-end; file exists; shell output correct.
- [ ] **T-3.4** Reflector: after each step or failure, LLM writes short reflection: what happened, what to change, whether goal is met.
  - AC: Reflections stored in task memory and visible in `brain.get_task`.
- [ ] **T-3.5** Memory: short-term (current task context) + long-term (index of past tasks, solutions, failures).
  - In progress: working-memory graph implemented (`packages/memory`): **ordered n-ary task tree** (children priority-ordered left→right; work order is depth-first, leftmost deepest leaf first; finished branches auto-complete), typed links, auto-advancing focus, budgeted `memory.context` with numbered Next up, `memory.plan` / `memory.reorder`; persisted as append-only JSONL (`.brain/memory.jsonl`) with multi-process sync, compaction, search, CLI (`brain memory …`) and MCP tools (`memory.*`). Long-term recall index over past tasks still pending.
  - AC: `brain.recall("how did I deploy a node app?")` returns relevant past task summaries.
- [ ] **T-3.6** Safety gate: every executor step passes through Nexus safety modes; `plan` mode = read-only exploration only.
  - AC: In `plan` mode, Brain cannot write files or run destructive shell; only inspect.

**Phase 3 done when:** you can say "create a todo app in /tmp/brain-demo, init git, commit it" and the Brain plans, writes files, runs git, and reports done — all audited.

---

### Phase 4 — Senses & limbs expansion: browser + desktop vision + file watching
*Goal: The Brain can see what it's doing, not just blindly send input.*

- [ ] **T-4.1** Browser control via body: launch browser, navigate, click, read DOM text.
  - AC: Brain can open `https://example.com`, read the `<h1>`, report it.
- [ ] **T-4.2** Desktop vision: screenshot → caption/description model describes what's on screen; coordinates grounded in observed elements.
  - AC: After `computer.screenshot`, Brain can describe screen and pick a click target.
- [ ] **T-4.3** File watchers: body detects changes in `roots` and Brain can react.
  - AC: Dropping a file into a watched root triggers a Brain observation log entry.
- [ ] **T-4.4** Git awareness: Brain reads `git status`, `git diff`, repo structure before planning code changes.
  - AC: Brain can summarize uncommitted changes in a repo.

**Phase 4 done when:** Brain can browse the web, read the screen, and react to file/git changes without human input.

---

### Phase 5 — Skills: reusable agent procedures
*Goal: The Brain doesn't replan from scratch every time.*

- [x] **T-5.1** Skill format: `skill.yaml` (name, description, triggers, steps as body tool calls, required roots, safety mode, example) **and** Agent Skills (`SKILL.md` with frontmatter + Markdown body + `references/`).
  - Done: `packages/skills/src/registry.ts` parses both formats (YAML frontmatter for SKILL.md, full YAML for playbooks). Hybrid dirs (both files) merge: playbook drives execution, Markdown supplies guidance. Discovery walks builtin → global → project → env → custom dirs with id-based override.
- [x] **T-5.2** Skill registry: `skill.list`, `skill.get`, `skill.search`, `skill.run`, `skill.add` (MCP tools named `skill.*` for consistency with `memory.*`; CLI is `brain skill …`).
  - Done: Built-in playbooks: `shell.run`, `file.read_write`, `web.search`, `deploy_static_site`, `git_commit_push`, `speak_with_captions` (in `packages/skills/builtin/`). Seven frontend Agent Skills in `.opencode/skills/`: `frontend-design`, `site-themes`, `scroll-motion`, `explode-effects`, `site-interactions`, `webgl-3d`, `frontend-effects-catalog`. `skill.run` resolves `{{vars}}` (recursive, typed, cycle-detected), evaluates `when` conditions, plans or executes via local runner (CLI) or node relay (MCP). 26 tests pass.
- [x] **T-5.3** Skill learning: after successful task, save trace as reusable skill.
  - Done: `skill.add` (MCP) and `brain skill learn` (CLI) accept a successful tool-call trace, drop failed calls, convert `nodeId` → `{{nodeId}}`, and write `.brain/skills/<name>/skill.yaml`. Round-trip validated.

**Phase 5 done when:** common tasks are one-command skills, not multi-step replans.

---

### Phase 6 — Multi-agent + fleet
*Goal: One Brain can spawn sub-agents and manage a fleet of body nodes.*

- [ ] **T-6.1** Sub-agent spawning: Brain delegates sub-tasks to child agent instances (isolated context, shared memory).
  - AC: "Research 3 competitors" spawns 3 sub-agents, each returns a report.
- [ ] **T-6.2** Fleet targeting: `brain.fleet_run(tag="web-server", tool="shell.exec", args={...})` runs on all nodes with that tag.
  - AC: Running a shell command on 2+ registered nodes returns aggregated results.
- [ ] **T-6.3** Human-in-the-loop: pause/resume, approve/reject steps, take over desktop via browser viewer.
  - AC: Human can click "approve" on a `file.write` before it executes.

---

### Phase 7 — Distribution & polish
*Goal: Anyone can install and use the Brain in 60 seconds.*

- [ ] **T-7.1** One-command installer: `npx @brain/cli setup` installs node, relay, configures MCP for Claude Code/opencode/Codex.
  - AC: Fresh machine, one command, then `claude mcp add brain` works.
- [ ] **T-7.2** Browser viewer: React app to watch live screenshots, read captions, approve steps, take over control.
  - AC: Open `http://localhost:3000`, see active node screenshots + captions, click "approve" on pending action.
- [ ] **T-7.3** Benchmarks: standard tasks (create file, browse web, git commit, speak with captions) with pass/fail + cost.
  - AC: `npm run bench` runs 5 standard tasks and prints success rate + cost.
- [ ] **T-7.4** Docs: `docs/quickstart.md`, `docs/architecture.md`, `docs/safety.md`, `docs/skills.md`, `docs/body.md`.
  - AC: A new agent can read `docs/quickstart.md` and run the Brain end-to-end.

**Phase 7 done when:** the Brain is installable, usable, and demonstrable to a non-technical user.

---

## 4. Current status snapshot

| Phase | Status | Done | Blocked by |
|-------|--------|------|------------|
| 1 Foundation | In progress | T-1.1…T-1.14 (code exists), T-1.15…T-1.17 (safety code exists, untested E2E) | Native modules (`robotjs`/`screenshot-desktop`) need `allowScripts` + builds |
| 2 Body (cross-platform/speech/captions/preview) | In progress | T-2.6…T-2.9 done (voice chat, captions, MCP tools) | macOS/Linux nodes, browser caption stream |
| 3 Brain core | Not started | — | Phase 2 |
| 4 Senses & limbs | Not started | — | Phase 3 |
| 5 Skills | **Done** | T-5.1…T-5.3 done: skill.yaml + SKILL.md formats, registry, 6 built-in playbooks, 7 frontend skills, trace learning, CLI, MCP tools, 26 tests | — |
| 6 Fleet | Not started | — | Phase 5 |
| 7 Distribution | Not started | — | Phase 6 |

**Verified working today:**
- Relay ↔ Node WebSocket framing (hello/join/cmd/cmd_result).
- Node `system.info` returns correct identity over MCP-simulated JSON-RPC.
- Safety modes, hard deny-list, and audit log implemented in source (need end-to-end test).
- Skills registry: discovery, parsing, resolution, execution, trace learning — 61 tests pass (cli + memory + skills).

---

## 5. Open questions (tag `@user` before blocking)

- [ ] What LLM provider/models should the Brain default to? (OpenRouter? Local Ollama? Anthropic?)
- [ ] Should long-term memory use a vector DB (pgvector, Chroma) or simple keyword/JSONL?
- [ ] Browser control: Playwright/Puppeteer vs driving real browser via Nexus `computer.*`?
- [ ] TTS/STT: system APIs, edge-tts, or Whisper + Piper?
- [ ] Should the Brain have its own REST + WebSocket API server in addition to MCP?
- [ ] Windows code-signing for the node binary (antivirus false positives)?

---

## 6. Definition of "done" for the whole project

The Brain is done when a user can:
1. Run one install command on Windows/macOS/Linux.
2. Add the Nexus MCP server to Claude Code / opencode / Codex.
3. Say *"Research X, write a report, read it aloud with captions, and email it"* (or any computer task).
4. Watch the Brain plan, use the body's eyes/hands/voice across registered computers, ask for approval when needed, and finish — all logged and auditable.

That's what makes it more popular than REA: REA inspects software; **the Brain has a body and does work.**
