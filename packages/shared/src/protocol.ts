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

export type Frame =
  | HelloFrame
  | JoinFrame
  | CmdFrame
  | CmdResultFrame
  | PingFrame
  | PongFrame
  | ErrorFrame;

export type ToolName =
  | 'system.info'
  | 'shell.exec'
  | 'file.read'
  | 'file.write'
  | 'file.list'
  | 'computer.screenshot'
  | 'computer.parse_screen'
  | 'computer.click'
  | 'computer.move'
  | 'computer.drag'
  | 'computer.scroll'
  | 'computer.type'
  | 'computer.key'
  | 'computer.speak'
  | 'computer.listen'
  | 'computer.mouse_move_to'
  | 'computer.mouse_move_by'
  | 'computer.mouse_get_position'
  | 'computer.mouse_drag_path'
  | 'git.status'
  | 'git.pull'
  | 'git.commit';

export const READ_ONLY_TOOLS: ToolName[] = [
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

export function isReadOnlyTool(tool: ToolName): boolean {
  return READ_ONLY_TOOLS.includes(tool);
}

export function shellHardDenied(command: string): boolean {
  return HARD_DENY_SHELL.some((re) => re.test(command));
}

export function makeFrameId(): string {
  return `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`;
}

export function isFrame(obj: unknown): obj is Frame {
  return (
    typeof obj === 'object' &&
    obj !== null &&
    typeof (obj as Record<string, unknown>).type === 'string'
  );
}

