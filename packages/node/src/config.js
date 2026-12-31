import * as fs from 'fs';
import * as os from 'os';
import * as path from 'path';
export const DEFAULT_NODE_ID = `brain-${process.platform}-${Math.random().toString(36).slice(2, 10)}`;
export const DEFAULT_CONFIG = {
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
function osHostname() {
    try {
        return os.hostname();
    }
    catch {
        return 'host';
    }
}
export function loadConfig(configPath) {
    const defaults = { ...DEFAULT_CONFIG };
    if (!fs.existsSync(configPath)) {
        saveConfig(configPath, defaults);
        return defaults;
    }
    try {
        const raw = fs.readFileSync(configPath, 'utf8');
        const parsed = JSON.parse(raw);
        return { ...defaults, ...parsed };
    }
    catch {
        return defaults;
    }
}
export function saveConfig(configPath, config) {
    const dir = path.dirname(configPath);
    if (!fs.existsSync(dir))
        fs.mkdirSync(dir, { recursive: true });
    fs.writeFileSync(configPath, JSON.stringify(config, null, 2), 'utf8');
}
