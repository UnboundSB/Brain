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
    allowList: string[];
    denyList: string[];
    approveInput: boolean;
    version: string;
}
export declare const DEFAULT_NODE_ID: string;
export declare const DEFAULT_CONFIG: NodeConfig;
export declare function loadConfig(configPath: string): NodeConfig;
export declare function saveConfig(configPath: string, config: NodeConfig): void;
