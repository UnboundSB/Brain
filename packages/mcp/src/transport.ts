/**
 * WebSocket client to the Brain relay.
 *
 * Nodes dial out only (no listening ports). Agents connect the same way and
 * are matched to a node by nodeId through the relay.
 */

import WebSocket from 'ws';
import { makeFrameId, type Frame, type CmdResultFrame, type CmdFrame } from './shared/index.js';

export interface TransportEvents {
  onFrame?: (frame: Frame) => void;
  onOpen?: () => void;
  onClose?: () => void;
}

export class RelayClient {
  private url: string;
  private ws?: WebSocket;
  private pending = new Map<string, { resolve: (value: Frame) => void; reject: (err: Error) => void }>();
  private handlers: Array<(frame: Frame) => void> = [];
  private closeHandlers: Array<() => void> = [];
  private connectResolve?: (value: void) => void;
  private connectReject?: (err: Error) => void;
  private pingTimer?: NodeJS.Timeout;
  private pongReceived = true;

  constructor(url: string, events: TransportEvents = {}) {
    this.url = url;
    if (events.onFrame) this.handlers.push(events.onFrame);
    if (events.onOpen) this.handlers.push(() => events.onOpen!());
    if (events.onClose) this.closeHandlers.push(events.onClose);
  }

  connect(timeoutMs = 15000): Promise<void> {
    return new Promise((resolve, reject) => {
      this.connectResolve = resolve;
      this.connectReject = reject;
      const ws = new WebSocket(this.url);
      this.ws = ws;

      ws.on('open', () => {
        this.startHeartbeat();
        if (this.connectResolve) this.connectResolve();
      });

      ws.on('message', (raw: Buffer) => {
        let frame: Frame;
        try {
          frame = JSON.parse(raw.toString('utf8'));
        } catch {
          return; // ignore malformed frames
        }
        if (frame.type === 'cmd_result') {
          const entry = this.pending.get((frame as CmdResultFrame).id);
          if (entry) {
            this.pending.delete((frame as CmdResultFrame).id);
            entry.resolve(frame);
          }
        } else if (frame.type === 'pong') {
          this.pongReceived = true;
        } else {
          for (const h of this.handlers) h(frame);
        }
      });

      ws.on('error', (err) => {
        if (this.connectReject) this.connectReject(err);
      });

      ws.on('close', () => {
        this.stopHeartbeat();
        for (const entry of this.pending.values()) {
          entry.reject(new Error('connection closed'));
        }
        this.pending.clear();
        for (const h of this.closeHandlers) h();
      });

      setTimeout(() => {
        if (!this.ws?.readyState) {
          reject(new Error('connect timeout'));
        }
      }, timeoutMs);
    });
  }

  isOpen(): boolean {
    return !!this.ws && this.ws.readyState === WebSocket.OPEN;
  }

  send(frame: Frame): boolean {
    if (!this.ws || this.ws.readyState !== WebSocket.OPEN) return false;
    this.ws.send(JSON.stringify(frame));
    return true;
  }

  /** Send a command and wait for the matching result. Non-finite timeoutMs = wait forever. */
  request(frame: CmdFrame, timeoutMs = 60000): Promise<CmdResultFrame> {
    return new Promise((resolve, reject) => {
      const id = frame.id || makeFrameId();
      (frame as CmdFrame).id = id;
      let timer: NodeJS.Timeout | undefined;
      if (Number.isFinite(timeoutMs)) {
        timer = setTimeout(() => {
          this.pending.delete(id);
          reject(new Error(`command timeout: ${frame.tool}`));
        }, timeoutMs);
      }
      this.pending.set(id, {
        resolve: (frame) => {
          if (timer) clearTimeout(timer);
          resolve(frame as CmdResultFrame);
        },
        reject: (err) => {
          if (timer) clearTimeout(timer);
          reject(err);
        },
      });
      if (!this.send(frame)) {
        if (timer) clearTimeout(timer);
        this.pending.delete(id);
        reject(new Error('not connected to relay'));
      }
    });
  }

  close(): void {
    this.stopHeartbeat();
    this.ws?.close();
  }

  private startHeartbeat(): void {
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

  private stopHeartbeat(): void {
    if (this.pingTimer) clearInterval(this.pingTimer);
    this.pingTimer = undefined;
  }
}


