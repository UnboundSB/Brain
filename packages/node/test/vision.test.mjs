import { test } from 'node:test';
import assert from 'node:assert/strict';
import { isReadOnlyTool } from '../src/shared/index.js';

test('computer.parse_screen is read-only (plan-mode safe, needs no permit)', () => {
  // Sensing tool — like computer.screenshot — so it must be allowed in plan mode
  // and never require a permit.
  assert.equal(isReadOnlyTool('computer.parse_screen'), true);
  assert.equal(isReadOnlyTool('computer.screenshot'), true);
  // Mutating tools must NOT be read-only (control assertions).
  assert.equal(isReadOnlyTool('computer.click'), false);
  assert.equal(isReadOnlyTool('computer.type'), false);
  assert.equal(isReadOnlyTool('shell.exec'), false);
  assert.equal(isReadOnlyTool('file.write'), false);
});

test('vision sidecar module loads and exports parseScreen', async () => {
  const vision = await import('../src/vision.js');
  assert.equal(typeof vision.parseScreen, 'function');
});
