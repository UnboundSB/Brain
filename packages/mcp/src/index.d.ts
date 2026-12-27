/**
 * Nexus MCP server (stdio).
 *
 * Exposes one canonical tool set so any MCP client (Claude Code, opencode,
 * Codex, Cursor, Zed, Continue …) can operate any Nexus node. Connects to
 * the relay as an agent and forwards `cmd` frames to target nodes.
 *
 * Usage:
 *   nexus-mcp --relay ws://localhost:8080 --room dev --token secret
 *   # then add to your MCP client:
 *   # claude mcp add nexus -- nexus-mcp --relay … --room … --token …
 */
export {};
