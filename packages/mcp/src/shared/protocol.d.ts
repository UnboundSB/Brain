/**
 * Brain wire protocol.
 *
 * All frames are single JSON objects sent over WebSocket (node <-> relay <-> agent).
 * Every request carries a correlation `id` so the MCP server can match results.
 */
export type NodeOs = 'windows' | 'macos' | 'linux' | 'android' | 'unknown';
export interface Caps {
    shell: boolean;
    filesystem: boolean;
    computer: boolean;
    git: boolean;
}
export interface HelloFrame {
    type: 'hello';
    nodeId: string;
    room: string;
    name: string;
    os: NodeOs;
    arch: string;
    version: string;
    tags: string[];
    caps: Caps;
    mode: 'plan' | 'edit' | 'bypass' | 'disabled';
    ts: number;
}
export interface JoinFrame {
    type: 'join';
    nodeId: string;
    room: string;
    ts: number;
}
export interface CmdFrame {
    type: 'cmd';
    id: string;
    nodeId: string;
    tool: string;
    args: unknown;
    ts: number;
    requiresApproval?: boolean;
}
export interface CmdResultFrame {
    type: 'cmd_result';
    id: string;
    nodeId?: string;
    ok: boolean;
    output?: unknown;
    error?: string;
    ts: number;
}
export interface PingFrame {
    type: 'ping';
    ts: number;
}
export interface PongFrame {
    type: 'pong';
    ts: number;
}
export interface ErrorFrame {
    type: 'error';
    code: string;
    message: string;
}
export type Frame = HelloFrame | JoinFrame | CmdFrame | CmdResultFrame | PingFrame | PongFrame | ErrorFrame;
export type ToolName = 'system.info' | 'shell.exec' | 'file.read' | 'file.write' | 'file.list' | 'computer.screenshot' | 'computer.parse_screen' | 'computer.click' | 'computer.move' | 'computer.drag' | 'computer.scroll' | 'computer.type' | 'computer.key' | 'computer.speak' | 'computer.listen' | 'computer.mouse_move_to' | 'computer.mouse_move_by' | 'computer.mouse_get_position' | 'computer.mouse_drag_path' | 'git.status' | 'git.pull' | 'git.commit';
export declare const READ_ONLY_TOOLS: ToolName[];
/** Patterns that are never allowed to execute, in any safety mode. */
export declare const HARD_DENY_SHELL: RegExp[];
export declare function isReadOnlyTool(tool: ToolName): boolean;
export declare function shellHardDenied(command: string): boolean;
export declare function makeFrameId(): string;
export declare function isFrame(obj: unknown): obj is Frame;
