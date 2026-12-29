/**
 * Brain MCP server (stdio).
 *
 * Exposes one canonical tool set so any MCP client (Claude Code, opencode,
 * Codex, Cursor, Zed, Continue …) can operate any Brain node. Connects to
 * the relay as an agent and forwards `cmd` frames to target nodes.
 *
 * Usage:
 *   brain-mcp --relay ws://localhost:8080 --room dev --token secret
 *   # then add to your MCP client:
 *   # claude mcp add brain -- brain-mcp --relay … --room … --token …
 */
export {};
