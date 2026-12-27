# Nexus (working title)

**Any agent. Any computer.**

Nexus is an open, self-hostable layer that lets AI agents (Claude Code, opencode, Codex, Cursor, Zed, Continue, or your own agent) operate *any* computer — Windows, macOS, Linux (and later Android/iOS) — without opening inbound ports, without a public IP, and without locking you into one agent vendor.

Inspired by REA (agent-driven inspection of your own software), remote-agents-mcp, RockDesk, MCP Desk, and the computer-use research (Cua Driver, Hybrid-Computer-Use, Agent S, OpenGCUA), Nexus focuses on what those tools leave fragmented:

- **One schema, any agent.** A canonical MCP tool set (`shell`, `file`, `computer.*`, `git`) so any MCP client can drive any registered computer.
- **No open ports.** Nodes dial out to a self-hostable relay; traffic is end-to-end encrypted (relay sees ciphertext only). P2P hole-punching planned.
- **Safety first.** Per-node permission scopes, `plan/edit/bypass/disabled` modes, allow- & deny-lists, human approvals for destructive actions, "human always wins" preemption, and an append-only audit log.
- **Cross-platform by design.** Windows first (this machine), then macOS and Linux. Linux Wayland support is treated as a first-class requirement, not an afterthought (it is broken in nearly every existing tool).

## Architecture

```
┌─────────────────┐      wss (E2E ciphertext)      ┌──────────────────┐
│  Agent (any MCP │ ─────────────────────────────► │    Relay         │
│   client)       │  (self-hostable, optional)     │  (rendezvous +   │
└─────────────────┘                                │   fallback relay)│
                                                   └────────┬─────────┘
                                                            │ direct/P2P or relayed
                                                   ┌────────▼─────────┐
                                                   │   Agent Node     │
                                                   │ (single binary)  │
                                                   │  Windows first   │
                                                   └────────┬─────────┘
                                                            │ local execution
                                                   ┌────────▼─────────┐
                                                   │  Shell / Files / │
                                                   │  GUI / Git …     │
                                                   └──────────────────┘
```

## Packages

- `packages/node` — agent daemon running on each computer
- `packages/relay` — rendezvous + fallback relay server
- `packages/mcp` — stdio/HTTP MCP server bridging agents to nodes
- `packages/shared` — protocol frames, crypto helpers, types

## Roadmap

| Phase | Goal |
|-------|------|
| 1 (MVP) | Windows node + relay + MCP server: shell, files, screenshot, click/type/key, safety modes, audit log, no inbound ports |
| 2 | macOS & Linux nodes (AT-SPI / X11 / Wayland portals), P2P NAT traversal, `git` tools |
| 3 | Python/TS SDK, browser viewer (watch + take over), fleet tag targeting, session continuity |
| 4 | Mobile (Android via accessibility, iOS), mobile/desktop VM control |

## Getting started (MVP)

```bash
# 1. Install deps
npm install

# 2. Build
npm run build

# 3. Start the relay (one machine, publicly reachable or on your LAN)
node dist/packages/relay/index.js --port 8080 --room-token mysecret

# 4. Start a node on each computer you want agents to work on
node dist/packages/node/index.js --relay wss://relay:8080 --room dev --token mysecret \
  --name workstation-1 --tags windows,dev --mode edit

# 5. Run the MCP server from any agent machine and add it to your MCP client
node dist/packages/mcp/index.js --relay wss://relay:8080 --room dev --token mysecret
# then: claude mcp add nexus -- node dist/packages/mcp/index.js …
```

## Acknowledgments

Nexus / The Brain builds on these open-source projects. They are **not** part of this repository; they are dependencies you install separately.

| Component | Project | License | Role |
|-----------|---------|---------|------|
| **Piper TTS** | https://github.com/rhasspy/piper | MIT | Fast local neural text-to-speech, 20+ languages, CPU real-time |
| **faster-whisper** | https://github.com/SYSTRAN/faster-whisper | MIT | CTranslate2 Whisper for live multilingual transcription |
| **pyttsx3** | https://github.com/madmaze/pyttsx3 | MIT | Zero-install system TTS fallback (Windows SAPI / macOS NSSpeech / Linux espeak) |
| **espeak-ng** | https://github.com/espeak-ng/espeak-ng | GPL | Tiny robotic TTS fallback (~2 MB) |
| **whisper.cpp** | https://github.com/ggerganov/whisper.cpp | MIT | Alternative STT backend |
| **robotjs** | https://github.com/octalmage/robotjs | MIT | Desktop mouse/keyboard control (Windows node) |
| **screenshot-desktop** | https://github.com/williamkapke/screenshot-desktop | MIT | Cross-platform screen capture |
| **ws** | https://github.com/websockets/ws | MIT | WebSocket client/server for the Nexus relay |
| **uuid** | https://github.com/uuidjs/uuid | MIT | Correlation IDs and node/agent identities |

See `packages/audio/INSTALL.md` for audio setup instructions.

## Related / Home repo

Canonical home: **https://github.com/UnboundSB/Brain**

This is the reference repository for the Brain + Nexus agentic body. If you're building on this, that's where issues, releases, and the official roadmap live.

## Acknowledgments

Nexus / The Brain builds on these open-source projects. They are **not** part of this repository; they are dependencies you install separately.

| Component | Project | License | Role |
|-----------|---------|---------|------|
| **Piper TTS** | https://github.com/rhasspy/piper | MIT | Fast local neural text-to-speech, 20+ languages, CPU real-time |
| **faster-whisper** | https://github.com/SYSTRAN/faster-whisper | MIT | CTranslate2 Whisper for live multilingual transcription |
| **pyttsx3** | https://github.com/madmaze/pyttsx3 | MIT | Zero-install system TTS fallback (Windows SAPI / macOS NSSpeech / Linux espeak) |
| **espeak-ng** | https://github.com/espeak-ng/espeak-ng | GPL | Tiny robotic TTS fallback (~2 MB) |
| **robotjs** | https://github.com/octalmage/robotjs | MIT | Desktop mouse/keyboard control (Windows node) |
| **screenshot-desktop** | https://github.com/williamkapke/screenshot-desktop | MIT | Cross-platform screen capture |
| **ws** | https://github.com/websockets/ws | MIT | WebSocket client/server for the Nexus relay |
| **uuid** | https://github.com/uuidjs/uuid | MIT | Correlation IDs and node/agent identities |

See `packages/audio/INSTALL.md` for audio setup instructions.

## License

MIT — build on it, self-host it, keep your computers yours.
