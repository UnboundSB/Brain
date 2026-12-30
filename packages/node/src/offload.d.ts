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
export interface OffloadableResource {
    id: string;
    /** Idle threshold in ms for this resource. */
    getIdleMs: () => number;
    /** True while the resource is currently loaded (e.g. its sidecar process is up). */
    isLoaded: () => boolean;
    /** Free the resource (kill the sidecar / unload the model). */
    offload: () => void;
    /** Internal: last-used timestamp (epoch ms). */
    lastUsedAt: number;
}
export interface OffloadEvent {
    id: string;
    idleMs: number;
    thresholdMs: number;
}
export interface OffloadStatus {
    id: string;
    loaded: boolean;
    idleMs: number;
    thresholdMs: number;
}
/** Default idle threshold: $BRAIN_OFFLOAD_IDLE_MS, else 5 minutes. */
export declare function defaultIdleMs(): number;
export declare function registerResource(r: Omit<OffloadableResource, 'lastUsedAt'>): void;
/** Mark a resource as used right now (call on every job). */
export declare function touch(id: string): void;
export declare function unregisterResource(id: string): void;
/** Check every loaded resource and offload the idle ones. Returns what was freed. */
export declare function sweep(now?: number): OffloadEvent[];
/** Snapshot of every registered resource (for system.info / debugging). */
export declare function status(now?: number): OffloadStatus[];
/** Test/teardown helper: drop all resources and stop the sweep timer. */
export declare function resetOffloader(): void;
