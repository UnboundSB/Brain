/**
 * Nexus agent node library.
 *
 * Pure library entry point: exports handleTool and RelayClient without
 * auto-running main(). CLI entry is packages/node/src/cli.ts.
 */
export { RelayClient } from './transport.js';
import { loadConfig, saveConfig } from './config.js';
export { loadConfig, saveConfig };
import { handleTool } from './commands.js';
export { handleTool };
import { makeFrameId } from './shared/index.js';
export { makeFrameId };
