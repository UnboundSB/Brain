/**
 * Brain wire protocol.
 *
 * All frames are single JSON objects sent over WebSocket (node <-> relay <-> agent).
 * Every request carries a correlation `id` so the MCP server can match results.
 */
export const READ_ONLY_TOOLS = [
    'system.info',
    'file.read',
    'file.list',
    'computer.screenshot',
    'computer.parse_screen',
    'computer.mouse_get_position',
    'git.status',
];
/** Patterns that are never allowed to execute, in any safety mode. */
export const HARD_DENY_SHELL = [
    /format\s/i,
    /rm\s+-rf\s*\//i,
    /shutdown/i,
    /reboot/i,
    /bcdedit/i,
    /net\s+stop/i,
    /sc\s+stop/i,
    /cipher\s/i,
    /mkfs/i,
    /dd\s/i,
];
export function isReadOnlyTool(tool) {
    return READ_ONLY_TOOLS.includes(tool);
}
export function shellHardDenied(command) {
    return HARD_DENY_SHELL.some((re) => re.test(command));
}
export function makeFrameId() {
    return `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`;
}
export function isFrame(obj) {
    return (typeof obj === 'object' &&
        obj !== null &&
        typeof obj.type === 'string');
}
