/**
 * Brain agent node library.
 *
 * Pure library entry point: exports handleTool and RelayClient without
 * auto-running main(). CLI entry is packages/node/src/cli.ts.
 */

import { RelayClient } from './transport.js';
export { RelayClient } from './transport.js';
export type { TransportEvents } from './transport.js';

import { loadConfig, saveConfig, type NodeConfig } from './config.js';
export { loadConfig, saveConfig };
export type { NodeConfig, SafetyMode } from './config.js';

import { handleTool, type CommandContext } from './commands.js';
export { handleTool };
export type { CommandContext } from './commands.js';

import { makeFrameId } from './shared/index.js';
export { makeFrameId };


