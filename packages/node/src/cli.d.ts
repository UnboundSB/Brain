/**
 * Brain agent node CLI entry point.
 *
 * Runs on each computer. Dials out to the relay (no inbound ports), announces
 * its capabilities, and executes agent commands subject to the safety policy.
 *
 * Usage:
 *   brain-node --relay ws://localhost:8080 --room dev --token secret \
 *       --name workstation-1 --tags windows,dev --mode edit
 *
 * Dev mode (no relay): brain-node --exec shell.exec --args '{"command":"dir"}'
 */
export {};
