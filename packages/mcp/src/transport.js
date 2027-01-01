/**
 * WebSocket client to the Brain relay.
 *
 * Nodes dial out only (no listening ports). Agents connect the same way and
 * are matched to a node by nodeId through the relay.
 */
import WebSocket from 'ws';
import { makeFrameId } from './shared/index.js';
export class RelayClient {
    url;
    ws;
    pending = new Map();
    handlers = [];
    closeHandlers = [];
    connectResolve;
    connectReject;
    pingTimer;
    pongReceived = true;
    constructor(url, events = {}) {
        this.url = url;
        if (events.onFrame)
            this.handlers.push(events.onFrame);
        if (events.onOpen)
            this.handlers.push(() => events.onOpen());
        if (events.onClose)
            this.closeHandlers.push(events.onClose);
    }
    connect(timeoutMs = 15000) {
        return new Promise((resolve, reject) => {
            this.connectResolve = resolve;
            this.connectReject = reject;
            const ws = new WebSocket(this.url);
            this.ws = ws;
            ws.on('open', () => {
                this.startHeartbeat();
                if (this.connectResolve)
                    this.connectResolve();
            });
            ws.on('message', (raw) => {
                let frame;
                try {
                    frame = JSON.parse(raw.toString('utf8'));
                }
                catch {
                    return; // ignore malformed frames
                }
                if (frame.type === 'cmd_result') {
                    const entry = this.pending.get(frame.id);
                    if (entry) {
                        this.pending.delete(frame.id);
                        entry.resolve(frame);
                    }
                }
                else if (frame.type === 'pong') {
                    this.pongReceived = true;
                }
                else {
                    for (const h of this.handlers)
                        h(frame);
                }
            });
            ws.on('error', (err) => {
                if (this.connectReject)
                    this.connectReject(err);
            });
            ws.on('close', () => {
                this.stopHeartbeat();
                for (const entry of this.pending.values()) {
                    entry.reject(new Error('connection closed'));
                }
                this.pending.clear();
                for (const h of this.closeHandlers)
                    h();
            });
            setTimeout(() => {
                if (!this.ws?.readyState) {
                    reject(new Error('connect timeout'));
                }
            }, timeoutMs);
        });
    }
    isOpen() {
        return !!this.ws && this.ws.readyState === WebSocket.OPEN;
    }
    send(frame) {
        if (!this.ws || this.ws.readyState !== WebSocket.OPEN)
            return false;
        this.ws.send(JSON.stringify(frame));
        return true;
    }
    /** Send a command and wait for the matching result. Non-finite timeoutMs = wait forever. */
    request(frame, timeoutMs = 60000) {
        return new Promise((resolve, reject) => {
            const id = frame.id || makeFrameId();
            frame.id = id;
            let timer;
            if (Number.isFinite(timeoutMs)) {
                timer = setTimeout(() => {
                    this.pending.delete(id);
                    reject(new Error(`command timeout: ${frame.tool}`));
                }, timeoutMs);
            }
            this.pending.set(id, {
                resolve: (frame) => {
                    if (timer)
                        clearTimeout(timer);
                    resolve(frame);
                },
                reject: (err) => {
                    if (timer)
                        clearTimeout(timer);
                    reject(err);
                },
            });
            if (!this.send(frame)) {
                if (timer)
                    clearTimeout(timer);
                this.pending.delete(id);
                reject(new Error('not connected to relay'));
            }
        });
    }
    close() {
        this.stopHeartbeat();
        this.ws?.close();
    }
    startHeartbeat() {
        this.pongReceived = true;
        this.pingTimer = setInterval(() => {
            if (!this.pongReceived) {
                this.ws?.terminate();
                return;
            }
            this.pongReceived = false;
            this.send({ type: 'ping', ts: Date.now() });
        }, 30000);
    }
    stopHeartbeat() {
        if (this.pingTimer)
            clearInterval(this.pingTimer);
        this.pingTimer = undefined;
    }
}
