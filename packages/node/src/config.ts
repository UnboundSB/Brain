import * as fs from 'fs';
import * as os from 'os';
import * as path from 'path';
import type { NodeOs } from './shared/index.js';

export type SafetyMode = 'plan' | 'edit' | 'bypass' | 'disabled';

export interface NodeConfig {
  nodeId: string;
  relayUrl: string;
  room: string;
  token: string;
  name: string;
  tags: string[];
  mode: SafetyMode;
  roots: string[];
  allowList: string[];      // shell commands exempt from approval
  denyList: string[];       // extra shell deny patterns (regex strings)
  approveInput: boolean;    // require approval for computer input actions
  version: string;
}

export const DEFAULT_NODE_ID = `brain-${process.platform}-${Math.random().toString(36).slice(2, 10)}`;

export const DEFAULT_CONFIG: NodeConfig = {
  nodeId: DEFAULT_NODE_ID,
  relayUrl: 'ws://localhost:8080',
  room: 'default',
  token: 'changeme',
  name: `brain-${osHostname()}`,
  tags: [],
  mode: 'plan',
  roots: [process.platform === 'win32' ? process.env.USERPROFILE ?? 'C:\\' : process.env.HOME ?? '/'],
  allowList: [],
  denyList: [],
  approveInput: true,
  version: '0.1.0',
};

function osHostname(): string {
  try {
    return os.hostname();
  } catch {
    return 'host';
  }
}

export function loadConfig(configPath: string): NodeConfig {
  const defaults = { ...DEFAULT_CONFIG };
  if (!fs.existsSync(configPath)) {
    saveConfig(configPath, defaults);
    return defaults;
  }
  try {
    const raw = fs.readFileSync(configPath, 'utf8');
    const parsed = JSON.parse(raw) as Partial<NodeConfig>;
    return { ...defaults, ...parsed };
  } catch {
    return defaults;
  }
}

export function saveConfig(configPath: string, config: NodeConfig): void {
  const dir = path.dirname(configPath);
  if (!fs.existsSync(dir)) fs.mkdirSync(dir, { recursive: true });
  fs.writeFileSync(configPath, JSON.stringify(config, null, 2), 'utf8');
}


