/**
 * Dynamic offloader — frees long-lived resources when they go idle.
 *
 * The audio (Whisper) and vision (RapidOCR) sidecars are deliberately kept warm
 * so the next call is fast instead of paying model-load latency. The cost is that
 * they hold model weights in RAM "just in case." This module reclaims that: after
 * a resource has been unused for longer than its idle threshold, the sweeper
 * offloads it (kills the sidecar process, freeing the model memory). The sidecar
 * managers already start lazily on demand, so the next call transparently
 * restarts it — you only pay the reload cost after a real idle gap.
 *
 * Resources self-register; the sweeper runs on an unref'd interval so it never
 * keeps a short-lived (dev-mode) process alive. In daemon mode the relay loop
 * keeps the event loop alive and the sweep fires normally.
 *
 * Idle threshold: BRAIN_OFFLOAD_IDLE_MS (default 5 minutes), or per-resource via
 * getIdleMs().
 */
const resources = new Map();
let sweepTimer = null;
const SWEEP_INTERVAL_MS = 30_000;
/** Default idle threshold: $BRAIN_OFFLOAD_IDLE_MS, else 5 minutes. */
export function defaultIdleMs() {
    const v = Number(process.env.BRAIN_OFFLOAD_IDLE_MS);
    return Number.isFinite(v) && v > 0 ? v : 5 * 60 * 1000;
}
export function registerResource(r) {
    resources.set(r.id, { ...r, lastUsedAt: Date.now() });
    ensureSweep();
}
/** Mark a resource as used right now (call on every job). */
export function touch(id) {
    const r = resources.get(id);
    if (r)
        r.lastUsedAt = Date.now();
}
export function unregisterResource(id) {
    resources.delete(id);
}
function ensureSweep() {
    if (sweepTimer)
        return;
    sweepTimer = setInterval(() => {
        sweep();
    }, SWEEP_INTERVAL_MS);
    // Never keep the process alive on our account; the daemon's relay loop keeps it
    // alive in production, and dev mode exits after one call.
    if (typeof sweepTimer.unref === 'function')
        sweepTimer.unref();
}
/** Check every loaded resource and offload the idle ones. Returns what was freed. */
export function sweep(now = Date.now()) {
    const offloaded = [];
    for (const r of resources.values()) {
        let loaded = false;
        try {
            loaded = r.isLoaded();
        }
        catch {
            loaded = false;
        }
        if (!loaded)
            continue;
        const idle = now - r.lastUsedAt;
        const threshold = r.getIdleMs();
        if (idle >= threshold) {
            try {
                r.offload();
                offloaded.push({ id: r.id, idleMs: idle, thresholdMs: threshold });
            }
            catch {
                // an offload failure must not stop the sweep
            }
        }
    }
    for (const e of offloaded) {
        process.stderr.write(`[offload] freed idle resource "${e.id}" (idle ${Math.round(e.idleMs / 1000)}s >= ${Math.round(e.thresholdMs / 1000)}s)\n`);
    }
    return offloaded;
}
/** Snapshot of every registered resource (for system.info / debugging). */
export function status(now = Date.now()) {
    const out = [];
    for (const r of resources.values()) {
        let loaded = false;
        try {
            loaded = r.isLoaded();
        }
        catch {
            loaded = false;
        }
        out.push({ id: r.id, loaded, idleMs: now - r.lastUsedAt, thresholdMs: r.getIdleMs() });
    }
    return out;
}
/** Test/teardown helper: drop all resources and stop the sweep timer. */
export function resetOffloader() {
    resources.clear();
    if (sweepTimer) {
        clearInterval(sweepTimer);
        sweepTimer = null;
    }
}
