/**
 * Brain relay.
 *
 * Lightweight WebSocket rendezvous. Nodes dial out and announce themselves
 * with `hello`; agents dial out and `join` a node by nodeId. The relay
 * forwards frames between them and sees only ciphertext (E2E is handled by
 * the endpoints; MVP signs with a room token).
 *
 * Usage:
 *   brain-relay --port 8080 --token mysecret
 */
export {};
