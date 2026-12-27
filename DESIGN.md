# Nexus Design

## 1. Problem statement

AI agents are powerful but trapped: most can only touch files and shells on the machine they run on. To make an agent "work on any computer" you currently need a different tool per agent vendor, per OS, and often a cloud account or open firewall ports. Nexus is one open layer: **any MCP client, any computer**.

## 2. Goals & non-goals

**Goals**
- Agent-agnostic: works through MCP, so Claude Code, opencode, Codex, Cursor, Zed, Continue, and custom agents all use the same tools.
- Computer-agnostic: one canonical tool schema across Windows, macOS, Linux (Android later).
- No inbound ports / no public IP: nodes connect outbound; relay is optional and self-hostable.
- Safe by default: read-only `plan` mode, scoped permissions, approvals, audit log, human preemption ("the human always wins").
- Transparent: every action returns evidence (screenshots, exit codes, before/after file hashes).

**Non-goals (Phase 1)**
- A hosted cloud service (self-hostable by design; relay may be run by anyone).
- Bypassing security software, DRM, or anti-cheat; automating games; accessing computers you don't own or aren't authorized to administer.
- A home-grown computer-use model; audio sync; per-display multi-monitor granularity (v1 targets primary display).

## 3. Architecture

### Node (`packages/node`)
Single executable installed on each computer. Runs as a normal process or system service. Responsibilities:

- Dial out to the relay (WebSocket), authenticate, announce `nodeId`, OS, tags, capabilities.
- Maintain a long-lived session; heartbeats.
- Execute commands from authorized agents: `system.info`, `shell.exec`, `file.*`, `computer.*` (screenshot/click/type/key/scroll/drag), `git.*`.
- Enforce safety mode, allow/deny lists, and approval gates.
- Append every action to an audit log (`logs/audit.jsonl`).
- Optionally serve a local stdio MCP endpoint for agents on the same machine.

### Relay (`packages/relay`)
Lightweight WebSocket server.

- Rooms keyed by token; nodes and agents join a room.
- Introduces node ↔ agent pairs; forwards encrypted frames.
- Fallback relay when direct NAT traversal fails (Phase 2: P2P hole punching).
- Sees only ciphertext; cannot read commands, file contents, or screenshots.

### MCP server (`packages/mcp`)
stdio MCP server (and Streamable-HTTP option). One instance per agent session or shared.

- Tools: `node_list`, `node_info`, `shell_exec`, `file_read`, `file_write`, `file_list`, `computer_screenshot`, `computer_click`, `computer_move`, `computer_type`, `computer_key`, `computer_scroll`, `git_status`, `git_pull`.
- Forwards `cmd` frames to the target node via the relay, waits for `cmd_result`, returns structured MCP content (text + images).

### Protocol (shared)
JSON frames over WebSocket: `hello` (node announces), `join` (agent subscribes to a node), `cmd` / `cmd_result` (request/response with correlation id), `ping`/`pong`, `error`. Future: end-to-end encryption with X25519 + XChaCha20-Poly1305; MVP uses AES-256-GCM with a room-derived key (relay still sees ciphertext).

## 4. Safety model

**Modes** (per node, configurable at runtime):
- `plan` — read-only: `system.info`, `file.read`, `file.list`, `computer.screenshot`, `git.status`. All mutating actions rejected.
- `edit` — writes allowed; `file.write` keeps a timestamped backup; shell commands audited.
- `bypass` — unrestricted except the hard deny-list (below). Intended for your own trusted machines.
- `disabled` — node rejects all agent operations.

**Hard deny-list (always blocked, even in `bypass`):**
- Commands: `format`, `del /f /s /q`, `rm -rf /`, `shutdown`, `reboot`, `bcdedit`, `net stop`, `sc stop`, `cipher /w`, `mkfs`, `dd` to block devices.
- Paths outside declared `roots` (file roots) or system directories (`Windows\System32`, `Program Files`, `/etc`, `/boot`, `~/.ssh` without explicit grant).

**Approvals:**
- `shell.exec` requires approval unless the command is on the node's allow-list.
- `computer.*` input actions require approval by default on remote (non-local) targets.
- Approvals are time-scoped and revocable; audit-logged.

**Human preemption:** a human physically using the computer always wins. The node can pause agent input on local activity (configurable) and expose a browser viewer where a human can watch and take over (Phase 3).

## 5. Cross-platform support matrix (Phase 1 → Phase 2)

| Capability | Windows (Phase 1) | macOS (Phase 2) | Linux (Phase 2) |
|---|---|---|---|
| shell + exit codes | ✓ | ✓ | ✓ |
| file read/write/list (roots) | ✓ | ✓ | ✓ |
| screenshot | ✓ (Desktop Duplication API / GDI) | ScreenCaptureKit | X11 + Wayland portals |
| click / type / key | SendInput + UIA | CGEvent + AX | XTEST + AT-SPI / ydotool / libei |
| browser control | extension (later) | extension (later) | extension (later) |
| git | ✓ | ✓ | ✓ |

Known industry gap we will not repeat: Linux Wayland single-window capture and per-window keyboard input are missing in most tools; Nexus targets `grim`/slurp-style screencopy + `ydotool`/`libei` paths plus AT-SPI for accessibility on Linux.

## 6. Security notes

- Nodes only accept commands from agents that present the room token and are authorized by the target node's access control (allow-list of agent key fingerprints in Phase 2; token-based in MVP).
- Audit log is append-only and rotated; stored on the node, not the relay.
- Do not run Nexus on machines you do not own or administer. See `DISCLAIMER.md` (to be added).
