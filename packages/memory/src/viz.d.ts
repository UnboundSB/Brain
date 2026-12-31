/**
 * Task Tree visualizer for The Brain.
 *
 *   brain memory ui                 Start a local viewer (default port 4177)
 *   brain memory ui --port 5000     Pick a port
 *   brain memory ui --no-open       Don't open the browser
 *   brain memory ui --out tree.html Export a self-contained snapshot page
 *
 * The viewer renders the same data as `brain memory tree --json` (root + orphans
 * + edges + workOrder) — the live mode polls /api/tree so the canvas updates
 * itself as the Brain journal grows; snapshot mode inlines state + assets into
 * a single shareable .html.
 *
 * Zero new dependencies: node:http serving three static assets from src/viz/.
 */
import { MemoryStore } from './store.js';
export interface VizOptions {
    file?: string;
    port?: number;
    out?: string;
    open?: boolean;
}
export interface VizIO {
    out: (s: string) => void;
    err: (s: string) => void;
}
export interface VizPayload {
    generatedAt: number;
    file: string;
    stats: ReturnType<MemoryStore['stats']>;
    tree: ReturnType<MemoryStore['tree']>;
}
export declare function buildPayload(store: MemoryStore, file: string): VizPayload;
/** Inline all assets + data into one self-contained html document. */
export declare function renderSnapshot(payload: VizPayload): string;
export declare function runViz(opts: VizOptions, io: VizIO): number;
