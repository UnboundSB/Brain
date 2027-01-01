/**
 * WebSocket client to the Brain relay.
 *
 * Nodes dial out only (no listening ports). Agents connect the same way and
 * are matched to a node by nodeId through the relay.
 */
import { type Frame, type CmdResultFrame, type CmdFrame } from './shared/index.js';
export interface TransportEvents {
    onFrame?: (frame: Frame) => void;
    onOpen?: () => void;
    onClose?: () => void;
}
export declare class RelayClient {
    private url;
    private ws?;
    private pending;
    private handlers;
    private closeHandlers;
    private connectResolve?;
    private connectReject?;
    private pingTimer?;
    private pongReceived;
    constructor(url: string, events?: TransportEvents);
    connect(timeoutMs?: number): Promise<void>;
    isOpen(): boolean;
    send(frame: Frame): boolean;
    /** Send a command and wait for the matching result. Non-finite timeoutMs = wait forever. */
    request(frame: CmdFrame, timeoutMs?: number): Promise<CmdResultFrame>;
    close(): void;
    private startHeartbeat;
    private stopHeartbeat;
}
