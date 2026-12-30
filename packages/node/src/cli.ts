/**
 * Brain agent node CLI entry point.
 *
 * Runs on each computer. Dials out to the relay (no inbound ports), announces
 * its capabilities, and executes agent commands subject to the safety policy.
 *
 * Usage:
 *   brain-node --relay ws://localhost:8080 --room dev --token secret \
 *       --name workstation-1 --tags windows,dev --mode edit
 *
 * Dev mode (no relay): brain-node --exec shell.exec --args '{"command":"dir"}'
 */

import * as fs from 'fs';
import * as path from 'path';

import { RelayClient } from './transport.js';
import { loadConfig, saveConfig, type NodeConfig } from './config.js';
import { handleTool, type CommandContext } from './commands.js';
import {
  makeFrameId,
  type Frame,
  type HelloFrame,
  type CmdFrame,
  type ToolName,
} from './shared/index.js';

function parseArgs(argv: string[]): Partial<NodeConfig> & { exec?: ToolName; argsJson?: string; config?: string } {
  const out: any = {};
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    if (a === '--relay') out.relayUrl = argv[++i];
    else if (a === '--room') out.room = argv[++i];
    else if (a === '--token') out.token = argv[++i];
    else if (a === '--name') out.name = argv[++i];
    else if (a === '--node-id') out.nodeId = argv[++i];
    else if (a === '--tags') out.tags = argv[++i].split(',').map((s: string) => s.trim()).filter(Boolean);
    else if (a === '--mode') out.mode = argv[++i] as 'plan' | 'edit' | 'bypass' | 'disabled';
    else if (a === '--config') out.config = argv[++i];
    else if (a === '--exec') out.exec = argv[++i] as ToolName;
    else if (a === '--args') out.argsJson = argv[++i];
  }
  return out;
}

async function main(): Promise<void> {
  const cli = parseArgs(process.argv.slice(2));
  const cwd = process.cwd();
  const configPath =
    cli.config ??
    ['brain.config.json', 'nexus.config.json'].map((n) => path.join(cwd, n)).find((p) => fs.existsSync(p)) ??
    path.join(cwd, 'brain.config.json');
  const config = loadConfig(configPath);

  const merged: NodeConfig = {
    ...config,
    ...(cli.nodeId ? { nodeId: cli.nodeId } : {}),
    ...(cli.relayUrl ? { relayUrl: cli.relayUrl } : {}),
    ...(cli.room ? { room: cli.room } : {}),
    ...(cli.token ? { token: cli.token } : {}),
    ...(cli.name ? { name: cli.name } : {}),
    ...(cli.tags ? { tags: cli.tags } : {}),
    ...(cli.mode ? { mode: cli.mode } : {}),
  };
  saveConfig(configPath, merged);

  if (cli.exec) {
    const result = await handleTool(cli.exec, cli.argsJson ? JSON.parse(cli.argsJson) : {}, {
      config: merged,
      configDir: path.dirname(configPath),
      agentId: 'local',
    });
    // One-shot dev mode. The audio/vision sidecars are long-lived and hold open
    // stdio pipes, so node would never exit on its own after a single call. Flush
    // stdout, then exit explicitly; the sidecar sees stdin EOF and shuts down too.
    const text = JSON.stringify(result, null, 2);
    process.stdout.write(text + '\n', () => process.exit(result.ok ? 0 : 1));
    return;
  }

  const hello: HelloFrame = {
    type: 'hello',
    nodeId: merged.nodeId,
    room: merged.room,
    name: merged.name,
    os: process.platform === 'win32' ? 'windows' : process.platform === 'darwin' ? 'macos' : 'linux',
    arch: process.arch,
    version: merged.version,
    tags: merged.tags,
    caps: { shell: true, filesystem: true, computer: true, git: true },
    mode: merged.mode,
    ts: Date.now(),
  };

  let reconnectTimer: NodeJS.Timeout | undefined;
  let shuttingDown = false;

  const client = new RelayClient(merged.relayUrl, {
    onFrame: (frame: Frame) => {
      if (frame.type === 'cmd') {
        void handleCmd(client, merged, path.dirname(configPath), frame);
      }
    },
    onClose: () => scheduleReconnect(),
  });

  function scheduleReconnect(): void {
    if (shuttingDown || reconnectTimer) return;
    reconnectTimer = setTimeout(() => {
      reconnectTimer = undefined;
      void connectLoop();
    }, 2000);
  }

  async function connectLoop(): Promise<void> {
    console.error(`brain-node connecting to ${merged.relayUrl} room=${merged.room} nodeId=${merged.nodeId}`);
    try {
      await client.connect();
    } catch (err) {
      console.error('brain-node connect failed:', err);
      scheduleReconnect();
      return;
    }
    console.error(`brain-node websocket connected`);
    client.send({ ...hello, ts: Date.now() });
    console.error(`brain-node registered: nodeId=${merged.nodeId} name=${merged.name} mode=${merged.mode}`);
  }

  process.on('SIGINT', () => {
    shuttingDown = true;
    if (reconnectTimer) clearTimeout(reconnectTimer);
    client.close();
    process.exit(0);
  });

  await connectLoop();
}

async function handleCmd(
  client: RelayClient,
  config: NodeConfig,
  configDir: string,
  frame: CmdFrame
): Promise<void> {
  const tool = frame.tool as ToolName;
  const ctx = { config, configDir, agentId: frame.id };
  const result = await handleTool(tool, frame.args, ctx);

  client.send({
    type: 'cmd_result',
    id: frame.id,
    nodeId: config.nodeId,
    ok: result.ok,
    output: result.output,
    error: result.error,
    ts: Date.now(),
  });
}

void main().catch((err) => {
  console.error('brain-node fatal:', err);
  process.exit(1);
});


