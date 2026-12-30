/**
 * Vision sidecar — the Brain's "eyes" (`computer.parse_screen`).
 *
 * Mirrors the audio sidecar: one long-lived Python process
 * (packages/vision/vision_service.py) that keeps the OCR model warm and is
 * spoken to over stdio JSON-lines. Each job carries an `id`; the sidecar echoes
 * it back as `ack` on the result line.
 *
 * parse_screen returns structured "screen -> context": the foreground window's
 * UIA control tree (buttons / fields with role + name + box + center) plus
 * RapidOCR text for canvas / terminal windows UIA cannot read. It is read-only
 * sensing (like computer.screenshot), so it needs no permit.
 */
import * as child_process from 'child_process';
import * as fs from 'fs';
import * as path from 'path';
import { fileURLToPath } from 'url';
import { registerResource, touch, defaultIdleMs } from './offload.js';
const __dirname = path.dirname(fileURLToPath(import.meta.url));
function findPython() {
    for (const c of ['python', 'python3', 'py']) {
        try {
            child_process.execSync(`${c} --version`, { stdio: 'pipe', timeout: 3000 });
            return c;
        }
        catch {
            // try next candidate
        }
    }
    throw new Error('python executable not found; install Python and add it to PATH');
}
function visionScriptPath() {
    // vision.js is at packages/node/src/; vision_service.py is at packages/vision/
    return path.join(__dirname, '..', '..', 'vision', 'vision_service.py');
}
// A single long-lived vision sidecar per node, so the RapidOCR model stays warm
// between parse_screen calls instead of reloading on every call.
let visionProc = null;
let visionStdoutBuf = '';
let visionStderrBuf = '';
let visionActiveJob = null;
const visionQueue = [];
let visionSeq = 0;
// Dynamic offloader: free the vision sidecar (and its warm RapidOCR model) once
// it has been idle. It restarts lazily on the next computer.parse_screen call.
registerResource({
    id: 'vision',
    getIdleMs: defaultIdleMs,
    isLoaded: () => visionProc !== null,
    offload: () => {
        if (visionProc) {
            try {
                visionProc.kill();
            }
            catch {
                // already gone
            }
            visionProc = null;
        }
    },
});
function ensureVisionProc() {
    if (visionProc && visionProc.exitCode === null && !visionProc.killed)
        return visionProc;
    const python = findPython();
    const script = visionScriptPath();
    if (!fs.existsSync(script)) {
        throw new Error(`vision service not found at ${script} — run scripts/setup_vision.py`);
    }
    visionStdoutBuf = '';
    visionStderrBuf = '';
    const child = child_process.spawn(python, ['-u', script], {
        stdio: ['pipe', 'pipe', 'pipe'],
        windowsHide: true,
    });
    visionProc = child;
    child.stdout.on('data', (d) => {
        visionStdoutBuf += d.toString('utf8');
        let nl;
        while ((nl = visionStdoutBuf.indexOf('\n')) >= 0) {
            const line = visionStdoutBuf.slice(0, nl).trim();
            visionStdoutBuf = visionStdoutBuf.slice(nl + 1);
            if (!line)
                continue;
            let obj;
            try {
                obj = JSON.parse(line);
            }
            catch {
                continue;
            }
            const job = visionActiveJob;
            if (!job)
                continue;
            job.lines.push(obj);
            if (obj.type === 'result' && (!obj.ack || obj.ack === job.cmdId)) {
                finishVisionJob(job);
            }
            else if (obj.type === 'error' && obj.ack === job.cmdId) {
                finishVisionJob(job, new Error(String(obj.error ?? 'vision service error')));
            }
        }
    });
    child.stderr.on('data', (d) => {
        visionStderrBuf = (visionStderrBuf + d.toString('utf8')).slice(-4000);
    });
    child.on('error', (err) => {
        if (visionProc === child)
            visionProc = null;
        if (visionActiveJob)
            finishVisionJob(visionActiveJob, err);
    });
    child.on('close', (code, signal) => {
        if (visionProc === child)
            visionProc = null;
        if (visionActiveJob) {
            const detail = visionStderrBuf.trim();
            const msg = detail
                ? `vision service exited (${code ?? signal}): ${detail}`
                : `vision service exited (${code ?? signal})`;
            finishVisionJob(visionActiveJob, new Error(msg));
        }
    });
    return child;
}
function finishVisionJob(job, err) {
    if (visionActiveJob !== job)
        return;
    if (job.timer)
        clearTimeout(job.timer);
    visionActiveJob = null;
    if (err)
        job.reject(err);
    else
        job.resolve(job.lines);
    setImmediate(pumpVisionQueue);
}
function pumpVisionQueue() {
    if (visionActiveJob || visionQueue.length === 0)
        return;
    const job = visionQueue.shift();
    let child;
    try {
        child = ensureVisionProc();
    }
    catch (e) {
        job.reject(e instanceof Error ? e : new Error(String(e)));
        setImmediate(pumpVisionQueue);
        return;
    }
    visionActiveJob = job;
    visionSeq += 1;
    job.cmdId = `vision-${visionSeq}`;
    job.cmd = { ...job.cmd, id: job.cmdId };
    job.timer = setTimeout(() => {
        if (visionActiveJob !== job)
            return;
        finishVisionJob(job, new Error('vision service timeout'));
        try {
            child.kill();
        }
        catch {
            // ignore
        }
        if (visionProc === child)
            visionProc = null;
    }, job.timeoutMs);
    try {
        child.stdin.write(JSON.stringify(job.cmd) + '\n');
    }
    catch (e) {
        finishVisionJob(job, e instanceof Error ? e : new Error(String(e)));
    }
}
function enqueueVision(cmdObj, timeoutMs) {
    touch('vision');
    return new Promise((resolve, reject) => {
        visionQueue.push({ cmd: cmdObj, timeoutMs, lines: [], resolve, reject });
        pumpVisionQueue();
    });
}
function extractResult(lines, cmd) {
    for (const obj of lines) {
        if (obj && obj.type === 'result' && obj.cmd === cmd)
            return obj;
    }
    return null;
}
/**
 * Parse the current screen into structured context. `ocr: false` runs the UIA
 * tier only (fastest); `ocr` defaults to true. `maxUia` / `maxOcr` cap element
 * counts so the result stays token-friendly.
 */
export async function parseScreen(args) {
    const cmd = { cmd: 'parse_screen', ocr: args.ocr !== false };
    if (typeof args.maxUia === 'number')
        cmd.maxUia = args.maxUia;
    if (typeof args.maxOcr === 'number')
        cmd.maxOcr = args.maxOcr;
    try {
        const lines = await enqueueVision(cmd, 60000);
        const res = extractResult(lines, 'parse_screen');
        if (!res)
            return { ok: false, error: 'no parse_screen result from vision service' };
        return { ok: res.ok !== false, output: res, error: res.error };
    }
    catch (e) {
        return { ok: false, error: e?.message ?? String(e) };
    }
}
