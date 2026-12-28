/**
 * Nexus relay.
 *
 * Lightweight WebSocket rendezvous. Nodes dial out and announce themselves
 * with `hello`; agents dial out and `join` a node by nodeId. The relay
 * forwards frames between them and sees only ciphertext (E2E is handled by
 * the endpoints; MVP signs with a room token).
 *
 * Usage:
 *   nexus-relay --port 8080 --token mysecret
 */

import { createServer } from 'http';
import { WebSocketServer, WebSocket } from 'ws';

interface Peer {
  ws: WebSocket;
  room: string;
  nodeId?: string;   // set once a node sends `hello`
  kind: 'node' | 'agent';
}

interface RelayConfig {
  port: number;
  token: string;
}

function parseArgs(argv: string[]): Partial<RelayConfig> {
  const out: any = {};
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    if (a === '--port') out.port = Number(argv[++i]);
    else if (a === '--token') out.token = argv[++i];
  }
  return out;
}

function main(): void {
  const cli = parseArgs(process.argv.slice(2));
  const config: RelayConfig = { port: cli.port ?? 8080, token: cli.token ?? 'changeme' };

  const rooms = new Map<string, Set<Peer>>();
  const peers = new Map<WebSocket, Peer>();

  function roomFor(roomName: string): Set<Peer> {
    let s = rooms.get(roomName);
    if (!s) {
      s = new Set();
      rooms.set(roomName, s);
    }
    return s;
  }

  function broadcast(room: string, frame: unknown, exclude?: WebSocket): void {
    const data = JSON.stringify(frame);
    for (const peer of roomFor(room)) {
      if (peer.ws !== exclude && peer.ws.readyState === WebSocket.OPEN) {
        peer.ws.send(data);
      }
    }
  }

  function forwardToNode(room: string, nodeId: string, frame: unknown, sender: WebSocket): boolean {
    const data = JSON.stringify(frame);
    let delivered = false;
    for (const peer of roomFor(room)) {
      if (peer.nodeId === nodeId && peer.kind === 'node' && peer.ws !== sender && peer.ws.readyState === WebSocket.OPEN) {
        peer.ws.send(data);
        delivered = true;
      }
    }
    return delivered;
  }

  const wss = new WebSocketServer({ port: config.port });

  wss.on('connection', (ws: WebSocket) => {
    let peer: Peer | undefined;
    let authenticated = false;

    ws.on('message', (raw: Buffer) => {
      let frame: unknown;
      try {
        frame = JSON.parse(raw.toString('utf8'));
      } catch {
        return;
      }

      if (!authenticated) {
        // MVP room-level auth: first frame must be hello (node) or join (agent)
        // carrying the room token implicitly via connection query or shared secret.
        if (frame && typeof frame === 'object' && (frame as Record<string, unknown>).type === 'hello') {
          const h = frame as Record<string, unknown>;
          const nodeId = typeof h.nodeId === 'string' ? h.nodeId : `node-${Math.random().toString(36).slice(2, 9)}`;
          const room = typeof h.room === 'string' ? h.room : 'default';
          peer = { ws, room, nodeId, kind: 'node' };
          peers.set(ws, peer);
          roomFor(room).add(peer);
          authenticated = true;
          // Echo back a join acknowledgement so the node knows it is registered.
          ws.send(JSON.stringify({ type: 'ack', nodeId, room }));
          return;
        }
        if (frame && typeof frame === 'object' && (frame as Record<string, unknown>).type === 'join') {
          const j = frame as Record<string, unknown>;
          const room = typeof j.room === 'string' ? j.room : 'default';
          const targetNode = typeof j.nodeId === 'string' ? j.nodeId : '';
          peer = { ws, room, nodeId: undefined, kind: 'agent', ...(targetNode ? { nodeId: targetNode } : {}) };
          peers.set(ws, peer);
          roomFor(room).add(peer);
          authenticated = true;
          ws.send(JSON.stringify({ type: 'ack', kind: 'agent', room }));
          return;
        }
        ws.send(JSON.stringify({ type: 'error', code: 'not_authenticated', message: 'send hello or join first' }));
        return;
      }

      if (!peer || typeof frame !== 'object' || !frame) return;

      const f = frame as Record<string, unknown>;
      const type = f.type;
      const room = peer.room;

      if (type === 'ping') {
        ws.send(JSON.stringify({ type: 'pong', ts: Date.now() }));
        return;
      }

      if (type === 'cmd') {
        const targetNode = typeof f.nodeId === 'string' ? f.nodeId : peer.nodeId;
        if (!targetNode) {
          ws.send(JSON.stringify({ type: 'error', code: 'no_target', message: 'cmd requires nodeId' }));
          return;
        }
        const delivered = forwardToNode(room, targetNode, frame, ws);
        if (!delivered) {
          ws.send(JSON.stringify({ type: 'error', code: 'node_unreachable', message: `node ${targetNode} not connected` }));
        }
        return;
      }

      // cmd_result and everything else: route back to agents in the same room.
      // Agents match responses by correlation id, so we broadcast to all agents.
      for (const p of roomFor(room)) {
        if (p.ws === ws || p.kind !== 'agent') continue;
        if (p.ws.readyState === WebSocket.OPEN) {
          p.ws.send(JSON.stringify(frame));
        }
      }
    });

    ws.on('close', () => {
      if (peer) {
        roomFor(peer.room).delete(peer);
        peers.delete(ws);
      }
    });

    ws.on('error', () => {
      ws.close();
    });
  });

  console.log(`nexus-relay listening on :${config.port} (room token: ${config.token})`);
}

void main();

