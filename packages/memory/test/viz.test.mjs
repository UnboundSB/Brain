import { test, after } from 'node:test';
import assert from 'node:assert/strict';
import * as fs from 'node:fs';
import * as os from 'node:os';
import * as path from 'node:path';
import { MemoryStore, renderSnapshot, buildPayload } from '../src/index.js';

const tmpRoot = fs.mkdtempSync(path.join(os.tmpdir(), 'brain-viz-test-'));
after(() => fs.rmSync(tmpRoot, { recursive: true, force: true }));

test('renderSnapshot embeds state and assets — no external references', () => {
  const file = path.join(tmpRoot, 'viz-mem', 'memory.jsonl');
  const store = new MemoryStore(file);
  const goal = store.add({ kind: 'goal', title: 'Ship the visualizer' });
  const task = store.add({ kind: 'task', title: 'Wire up /api/tree', parentId: goal.node.id, focus: true });
  store.link(task.node.id, goal.node.id, 'depends_on', 'task depends on the goal existing');

  const payload = buildPayload(store, file);
  assert.equal(payload.stats.nodeCount, 2);
  assert.ok(payload.tree.root, 'tree root is present');
  // workOrder holds actionable items only (the task); the goal itself is not work
  assert.equal(payload.tree.workOrder.length, 1);
  assert.equal(payload.tree.workOrder[0].id, task.node.id);

  const html = renderSnapshot(payload);
  // data embedded exactly once, and usable by the page
  assert.match(html, /window\.__BRAIN_VIZ_DATA__=\{/);
  assert.ok(html.includes('Ship the visualizer'), 'node title is embedded');
  // assets inlined — a snapshot must work from file:// with no network
  assert.ok(!html.includes('<script src='), 'no external script tags');
  assert.ok(!html.includes('<link rel="stylesheet"'), 'no external css links');
  assert.ok(html.includes('<style>'), 'css is inlined');
  // closing-script safety: embedded JSON must not contain a raw </script sequence
  const dataBlock = html.slice(html.indexOf('window.__BRAIN_VIZ_DATA__'));
  assert.ok(!dataBlock.split('</script>')[0].includes('</script'), 'embedded JSON is script-safe');
});

test('buildPayload reflects an empty journal without crashing', () => {
  const file = path.join(tmpRoot, 'viz-empty', 'memory.jsonl');
  const store = new MemoryStore(file);
  const payload = buildPayload(store, file);
  assert.equal(payload.stats.nodeCount, 0);
  assert.equal(payload.tree.root, null);
  assert.deepEqual(payload.tree.orphans, []);
  assert.doesNotThrow(() => renderSnapshot(payload));
});
