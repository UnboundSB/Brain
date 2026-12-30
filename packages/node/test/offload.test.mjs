import { test, after } from 'node:test';
import assert from 'node:assert/strict';
import {
  registerResource,
  touch,
  sweep,
  status,
  unregisterResource,
  resetOffloader,
  defaultIdleMs,
} from '../src/offload.js';

after(() => resetOffloader());

test('defaultIdleMs honors BRAIN_OFFLOAD_IDLE_MS and falls back to 5 minutes', () => {
  const orig = process.env.BRAIN_OFFLOAD_IDLE_MS;
  try {
    delete process.env.BRAIN_OFFLOAD_IDLE_MS;
    assert.equal(defaultIdleMs(), 5 * 60 * 1000);
    process.env.BRAIN_OFFLOAD_IDLE_MS = '1234';
    assert.equal(defaultIdleMs(), 1234);
    process.env.BRAIN_OFFLOAD_IDLE_MS = 'not-a-number';
    assert.equal(defaultIdleMs(), 5 * 60 * 1000);
    process.env.BRAIN_OFFLOAD_IDLE_MS = '-5';
    assert.equal(defaultIdleMs(), 5 * 60 * 1000);
  } finally {
    if (orig === undefined) delete process.env.BRAIN_OFFLOAD_IDLE_MS;
    else process.env.BRAIN_OFFLOAD_IDLE_MS = orig;
  }
});

test('sweep offloads loaded+idle resources, skips busy and unloaded', () => {
  resetOffloader();
  const killed = [];
  const state = { idle: true, busy: true, unloaded: false };
  registerResource({ id: 'idle', getIdleMs: () => 0, isLoaded: () => state.idle, offload: () => { state.idle = false; killed.push('idle'); } });
  registerResource({ id: 'busy', getIdleMs: () => Infinity, isLoaded: () => state.busy, offload: () => { state.busy = false; killed.push('busy'); } });
  registerResource({ id: 'unloaded', getIdleMs: () => 0, isLoaded: () => state.unloaded, offload: () => { state.unloaded = false; killed.push('unloaded'); } });
  const events = sweep();
  assert.deepEqual(killed, ['idle']);
  assert.equal(state.busy, true);
  assert.equal(state.unloaded, false);
  assert.equal(events.length, 1);
  assert.equal(events[0].id, 'idle');
});

test('status reports loaded/idle/threshold per resource', () => {
  resetOffloader();
  registerResource({ id: 'x', getIdleMs: () => 999, isLoaded: () => true, offload: () => {} });
  const s = status();
  assert.equal(s.length, 1);
  assert.equal(s[0].id, 'x');
  assert.equal(s[0].loaded, true);
  assert.equal(s[0].thresholdMs, 999);
  assert.ok(s[0].idleMs >= 0 && s[0].idleMs < 1000);
});

test('touch refreshes lastUsed so a just-used resource is not offloaded', () => {
  resetOffloader();
  let offloaded = false;
  registerResource({ id: 't', getIdleMs: () => 50, isLoaded: () => true, offload: () => { offloaded = true; } });
  touch('t');
  sweep(Date.now() + 10); // just used -> under threshold
  assert.equal(offloaded, false);
  sweep(Date.now() + 5000); // now idle past threshold
  assert.equal(offloaded, true);
});

test('a throwing offload does not break the sweep for others', () => {
  resetOffloader();
  const killed = [];
  registerResource({ id: 'bad', getIdleMs: () => 0, isLoaded: () => true, offload: () => { throw new Error('boom'); } });
  registerResource({ id: 'good', getIdleMs: () => 0, isLoaded: () => true, offload: () => { killed.push('good'); } });
  const events = sweep();
  assert.deepEqual(killed, ['good']);
  assert.deepEqual(events.map((e) => e.id), ['good']);
});

test('unregisterResource removes it', () => {
  resetOffloader();
  registerResource({ id: 'r', getIdleMs: () => 0, isLoaded: () => true, offload: () => {} });
  assert.equal(status().length, 1);
  unregisterResource('r');
  assert.equal(status().length, 0);
});
