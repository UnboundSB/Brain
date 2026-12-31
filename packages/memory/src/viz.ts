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

import * as child_process from 'node:child_process';
import * as fs from 'node:fs';
import * as http from 'node:http';
import * as path from 'node:path';
import { fileURLToPath } from 'node:url';
import { MemoryStore } from './store.js';

export interface VizOptions {
  file?: string;          // memory journal path (default: BRAIN_MEMORY_FILE / .brain/memory.jsonl)
  port?: number;          // server mode port (default 4177)
  out?: string;           // snapshot mode: write self-contained html to this path
  open?: boolean;         // server mode: open the browser (default true)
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

const ASSETS_DIR = path.join(path.dirname(fileURLToPath(import.meta.url)), 'viz');
const DEFAULT_PORT = 4177;
const MAX_DEPTH = 50; // effectively unbounded for human-sized trees

function readAsset(name: string): string {
  return fs.readFileSync(path.join(ASSETS_DIR, name), 'utf8');
}

export function buildPayload(store: MemoryStore, file: string): VizPayload {
  return {
    generatedAt: Date.now(),
    file,
    stats: store.stats(),
    tree: store.tree(undefined, MAX_DEPTH, true),
  };
}

/** Inline all assets + data into one self-contained html document. */
export function renderSnapshot(payload: VizPayload): string {
  const html = readAsset('index.html');
  const css = readAsset('style.css');
  const js = readAsset('viz.js');
  const dataJson = JSON.stringify(payload).replace(/</g, '\\u003c'); // keep the script block safe
  return html
    .replace('<!--VIZ:STYLE-->', () => `<style>\n${css}\n</style>`)
    .replace('<!--VIZ:ASSETS-->', () => `<script>\n${js}\n</script>`)
    .replace('<!--VIZ:DATA-->', () => `<script>window.__BRAIN_VIZ_DATA__=${dataJson};</script>`);
}

/** Live mode: html shell references /viz.css and /viz.js; data comes from /api/tree. */
function renderShell(): string {
  const html = readAsset('index.html');
  return html
    .replace('<!--VIZ:STYLE-->', () => '<link rel="stylesheet" href="/viz.css">')
    .replace('<!--VIZ:ASSETS-->', () => '<script src="/viz.js" defer></script>')
    .replace('<!--VIZ:DATA-->', () => '');
}

export function runViz(opts: VizOptions, io: VizIO): number {
  const file = path.resolve(opts.file ?? process.env.BRAIN_MEMORY_FILE ?? '.brain/memory.jsonl');
  const store = new MemoryStore({ file });

  if (opts.out) {
    let snapshot: string;
    try {
      snapshot = renderSnapshot(buildPayload(store, file));
    } catch (e: any) {
      io.err(`memory ui: ${e?.message ?? String(e)}\n`);
      return 1;
    }
    fs.writeFileSync(opts.out, snapshot, 'utf8');
    io.out(`snapshot written: ${path.resolve(opts.out)} (${Buffer.byteLength(snapshot)} bytes)\n`);
    return 0;
  }

  const shell = renderShell();
  const css = readAsset('style.css');
  const js = readAsset('viz.js');
  const port = opts.port ?? DEFAULT_PORT;

  const server = http.createServer((req, res) => {
    const url = (req.url ?? '/').split('?')[0];
    if (req.method !== 'GET' && req.method !== 'HEAD') {
      res.writeHead(405, { 'content-type': 'text/plain' }).end('method not allowed');
      return;
    }
    try {
      if (url === '/' || url === '/index.html') {
        res.writeHead(200, { 'content-type': 'text/html; charset=utf-8', 'cache-control': 'no-store' }).end(shell);
      } else if (url === '/viz.css') {
        res.writeHead(200, { 'content-type': 'text/css; charset=utf-8', 'cache-control': 'no-store' }).end(css);
      } else if (url === '/viz.js') {
        res.writeHead(200, { 'content-type': 'text/javascript; charset=utf-8', 'cache-control': 'no-store' }).end(js);
      } else if (url === '/api/tree') {
        const payload = buildPayload(store, file); // tree()/stats() re-sync from the journal
        res.writeHead(200, { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store' }).end(JSON.stringify(payload));
      } else {
        res.writeHead(404, { 'content-type': 'text/plain' }).end('not found');
      }
    } catch (e: any) {
      res.writeHead(500, { 'content-type': 'application/json' }).end(JSON.stringify({ error: e?.message ?? String(e) }));
    }
  });

  server.on('error', (e: any) => {
    io.err(`memory ui: ${e?.code === 'EADDRINUSE' ? `port ${port} is already in use — pass --port <n>` : e?.message ?? String(e)}\n`);
    process.exitCode = 1;
    server.close();
  });

  server.listen(port, '127.0.0.1', () => {
    const url = `http://127.0.0.1:${port}`;
    io.out(`brain task tree → ${url}\nmemory: ${file}\nctrl-c to stop\n`);
    if (opts.open !== false) openBrowser(url, io);
  });
  return 0;
}

function openBrowser(url: string, io: VizIO): void {
  const cmd = process.platform === 'win32' ? 'cmd' : process.platform === 'darwin' ? 'open' : 'xdg-open';
  const args = process.platform === 'win32' ? ['/c', 'start', '', url] : [url];
  child_process.spawn(cmd, args, { detached: true, stdio: 'ignore' }).unref();
}
