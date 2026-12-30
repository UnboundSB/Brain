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
export interface VisionResult {
    ok: boolean;
    output?: unknown;
    error?: string;
}
/**
 * Parse the current screen into structured context. `ocr: false` runs the UIA
 * tier only (fastest); `ocr` defaults to true. `maxUia` / `maxOcr` cap element
 * counts so the result stays token-friendly.
 */
export declare function parseScreen(args: Record<string, unknown>): Promise<VisionResult>;
