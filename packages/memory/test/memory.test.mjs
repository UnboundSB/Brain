import { test, after } from 'node:test';
import assert from 'node:assert/strict';
import * as fs from 'node:fs';
import * as os from 'node:os';
import * as path from 'node:path';
import { MemoryStore, formatTree, runMemoryCli } from '../src/index.js';

const tmpRoot = fs.mkdtempSync(path.join(os.tmpdir(), 'brain-memory-test-'));
after(() => fs.rmSync(tmpRoot, { recursive: true, force: true }));

let seq = 0;
function tmpFile(label = 'mem') {
  return path.join(tmpRoot, `${label}-${++seq}`, 'memory.jsonl');
}

function makeStore(label = 'mem') {
  return new MemoryStore(tmpFile(label));
}

function cliIo() {
  let out = '';
  let err = '';
  return {
    io: { out: (s) => (out += s), err: (s) => (err += s) },
    get out() {
      return out;
    },
    get err() {
      return err;
    },
  };
}

test('add builds a goal-rooted tree and auto-focuses the first task', () => {
  const store = makeStore();
  const goal = store.add({ kind: 'goal', title: 'Ship Brain v1' });
  assert.equal(goal.rootId, goal.node.id);
  assert.equal(goal.focusId, goal.node.id); // first goal becomes focus
  assert.equal(goal.node.status, 'active');

  const task = store.add({ kind: 'task', title: 'Build memory graph', tags: ['core', 'core', ' memory '] });
  assert.equal(task.node.parentId, goal.node.id);
  assert.equal(task.focusId, task.node.id);
  assert.deepEqual(task.node.tags, ['core', 'memory']);
  assert.equal(store.get(goal.node.id).status, 'open'); // previous focus demoted

  const sub = store.add({ kind: 'subtask', title: 'Write tests' });
  assert.equal(sub.node.parentId, task.node.id);
  assert.equal(sub.focusId, task.node.id); // focus stays on the core task

  const fact = store.add({ kind: 'fact', title: 'Whisper tiny runs realtime', pinned: true });
  assert.equal(fact.node.parentId, task.node.id);

  const tree = store.tree();
  assert.equal(tree.root.id, goal.node.id);
  assert.equal(tree.root.children.length, 1);
  assert.equal(tree.root.children[0].children.length, 2);
  assert.equal(tree.orphans.length, 0);
});

test('focus switches core task and complete auto-advances child -> sibling -> next task -> null', () => {
  const store = makeStore();
  const goal = store.add({ kind: 'goal', title: 'Goal' });
  const a = store.add({ kind: 'task', title: 'Task A', focus: true });
  const a1 = store.add({ kind: 'subtask', title: 'Sub A1' });
  const a2 = store.add({ kind: 'subtask', title: 'Sub A2' });
  const b = store.add({ kind: 'task', title: 'Task B' });

  // Completing the focus picks its first open child.
  let res = store.complete(a.node.id, 'shipped core');
  assert.equal(res.completed.status, 'done');
  assert.match(res.completed.body, /shipped core/);
  assert.equal(res.focusId, a1.node.id);
  assert.equal(res.focus.status, 'active');

  // Then the sibling (after a1 finishes, a1 has no children -> sibling a2).
  res = store.complete(a1.node.id);
  assert.equal(res.focusId, a2.node.id);

  // Then the next open task on the same level.
  res = store.complete(a2.node.id);
  assert.equal(res.focusId, b.node.id);
  assert.equal(res.focus.status, 'active');

  // All tasks done -> focus clears instead of falling back to the goal container.
  res = store.complete(b.node.id);
  assert.equal(res.focusId, null);
  assert.equal(res.focus, null);
  assert.equal(store.get(goal.node.id).status, 'open');
});

test('update status done on focus auto-advances; update validates fields', () => {
  const store = makeStore();
  store.add({ kind: 'goal', title: 'Goal' });
  const a = store.add({ kind: 'task', title: 'A', focus: true });
  const b = store.add({ kind: 'task', title: 'B' });

  const res = store.update(a.node.id, { status: 'done' });
  assert.equal(res.node.status, 'done');
  assert.equal(res.focusId, b.node.id);

  assert.throws(() => store.update(b.node.id, { status: 'nonsense' }), /Unknown memory status/);
  assert.throws(() => store.update(b.node.id, { title: '   ' }), /title cannot be empty/);
  assert.throws(() => store.update(b.node.id, { id: 'x' }), /cannot be updated/);
  assert.throws(() => store.update('missing', { title: 'x' }), /No memory node/);
});

test('focus(id) demotes previous active focus; focus() reads current; focus on done node allowed', () => {
  const store = makeStore();
  const goal = store.add({ kind: 'goal', title: 'Goal' });
  const a = store.add({ kind: 'task', title: 'A', focus: true });
  const b = store.add({ kind: 'task', title: 'B', parentId: goal.node.id });

  const set = store.focus(b.node.id);
  assert.equal(set.focusId, b.node.id);
  assert.equal(set.previousId, a.node.id);
  assert.equal(store.get(a.node.id).status, 'open');
  assert.equal(store.get(b.node.id).status, 'active');

  store.complete(b.node.id);
  const read = store.focus();
  assert.equal(read.focusId, a.node.id);
  assert.equal(read.focus.title, 'A');

  // Re-focusing a done node is allowed for review but does not reopen it.
  const done = store.focus(b.node.id);
  assert.equal(done.focus.status, 'done');
  assert.equal(store.get(a.node.id).status, 'open');

  // New task added while focus is a done node still parents under focus and can become focus.
  const c = store.add({ kind: 'task', title: 'C', focus: true });
  assert.equal(c.node.parentId, goal.node.id);
  assert.equal(c.focusId, c.node.id);
});

test('links: typed edges, dedupe, validation, unlink, blockers rendered in context', () => {
  const store = makeStore();
  store.add({ kind: 'goal', title: 'Goal' });
  const a = store.add({ kind: 'task', title: 'Deploy relay', focus: true });
  const b = store.add({ kind: 'task', title: 'Write docs' });

  const l1 = store.link(b.node.id, a.node.id, 'blocks', 'docs pending');
  assert.equal(l1.created, true);
  assert.equal(l1.edge.rel, 'blocks');
  const l2 = store.link(b.node.id, a.node.id, 'blocks');
  assert.equal(l2.created, false);

  assert.throws(() => store.link(a.node.id, a.node.id, 'relates_to'), /itself/);
  assert.throws(() => store.link(a.node.id, b.node.id, 'Not A Rel!'), /Invalid relation/);
  assert.throws(() => store.link(a.node.id, 'nope', 'relates_to'), /No memory node/);

  store.update(a.node.id, { status: 'blocked' });
  const ctx = store.context().text;
  assert.match(ctx, /## Blocked/);
  assert.match(ctx, /Deploy relay — blocked by \[task-[a-z0-9]+\] Write docs/);
  assert.match(ctx, /## Links/);
  assert.match(ctx, /—blocks→/);

  assert.equal(store.unlink(b.node.id, a.node.id).removed, 1);
  assert.equal(store.edgesFor(a.node.id).length, 0);
  assert.equal(store.unlink(b.node.id, a.node.id).removed, 0);
});

test('reparenting rejects cycles and missing parents', () => {
  const store = makeStore();
  const goal = store.add({ kind: 'goal', title: 'Goal' });
  const a = store.add({ kind: 'task', title: 'A' });
  const b = store.add({ kind: 'subtask', title: 'B', parentId: a.node.id });

  assert.throws(() => store.update(goal.node.id, { parentId: b.node.id }), /cycle/);
  assert.throws(() => store.update(a.node.id, { parentId: a.node.id }), /its own parent/);
  assert.throws(() => store.update(a.node.id, { parentId: 'missing' }), /No memory node/);

  // Moving B out from under A works and shows up in the tree.
  store.update(b.node.id, { parentId: goal.node.id });
  const root = store.tree().root;
  assert.equal(root.children.find((c) => c.id === b.node.id)?.title, 'B');
  assert.equal(root.children.find((c) => c.id === a.node.id).children.length, 0);
});

test('remove reattaches children, clears links, and advances focus', () => {
  const store = makeStore();
  const goal = store.add({ kind: 'goal', title: 'Goal' });
  const parent = store.add({ kind: 'task', title: 'Parent', focus: true });
  const child1 = store.add({ kind: 'subtask', title: 'Child 1', parentId: parent.node.id });
  const child2 = store.add({ kind: 'subtask', title: 'Child 2', parentId: parent.node.id });
  const other = store.add({ kind: 'task', title: 'Other' });
  store.link(parent.node.id, other.node.id, 'relates_to');

  const res = store.remove(parent.node.id);
  assert.equal(res.removed.id, parent.node.id);
  assert.equal(store.get(parent.node.id), null);
  assert.equal(store.get(child1.node.id).parentId, goal.node.id);
  assert.equal(store.get(child2.node.id).parentId, goal.node.id);
  assert.equal(store.edgesFor(other.node.id).length, 0);
  assert.equal(res.focusId, child1.node.id); // focus advanced to the first child

  // Removing the root re-roots the tree.
  const removedGoal = store.remove(goal.node.id);
  assert.ok(removedGoal.rootId);
  assert.notEqual(removedGoal.rootId, goal.node.id);
});

test('persistence: a new store replays the journal to identical state', () => {
  const file = tmpFile('persist');
  const a = new MemoryStore({ file });
  const goal = a.add({ kind: 'goal', title: 'Goal' });
  const task = a.add({ kind: 'task', title: 'Task', tags: ['x'] });
  const fact = a.add({ kind: 'fact', title: 'A fact', body: 'details', pinned: true });
  a.link(fact.node.id, task.node.id, 'derived_from');
  a.focus(task.node.id);
  const stripHeader = (text) => text.replace(/^# Working memory[^\n]*\n/, '');
  const before = a.context().text;

  const b = new MemoryStore({ file });
  assert.equal(b.stats().version, a.stats().version);
  assert.equal(stripHeader(b.context().text), stripHeader(before));
  assert.equal(b.stats().nodeCount, 3);
  assert.equal(b.stats().edgeCount, 1);
  assert.equal(b.stats().rootId, goal.node.id);
  assert.equal(b.stats().focusId, task.node.id);
});

test('multi-process sync: two stores on one file see each other incrementally', () => {
  const file = tmpFile('sync');
  const a = new MemoryStore({ file });
  const b = new MemoryStore({ file });

  const goal = a.add({ kind: 'goal', title: 'Shared goal' });
  assert.equal(b.stats().rootId, goal.node.id); // B had the file empty at construction
  assert.equal(b.stats().version, a.stats().version);

  const task = b.add({ kind: 'task', title: 'From B', focus: true });
  assert.equal(b.get(task.node.id).status, 'active');
  assert.equal(a.stats().focusId, task.node.id);
  assert.equal(a.get(task.node.id).title, 'From B');

  a.complete(task.node.id, 'done in A');
  const seen = b.get(task.node.id);
  assert.equal(seen.status, 'done');
  assert.match(seen.body, /done in A/);
  assert.equal(b.stats().focusId, null);
});

test('compaction writes a single snapshot and stays consistent across writers', () => {
  const file = tmpFile('compact');
  const store = new MemoryStore({ file, autoCompact: false });
  store.add({ kind: 'goal', title: 'Goal' });
  const a = store.add({ kind: 'task', title: 'A', focus: true });
  for (let i = 0; i < 30; i++) {
    store.update(a.node.id, { body: `line ${i}` });
  }
  const linesBefore = fs.readFileSync(file, 'utf8').trim().split('\n').length;
  assert.ok(linesBefore > 30);

  store.compact();
  const linesAfter = fs.readFileSync(file, 'utf8').trim().split('\n');
  assert.equal(linesAfter.length, 1);
  const snapshot = JSON.parse(linesAfter[0]);
  assert.equal(snapshot.op, 'snapshot');

  // Existing process keeps working after compact and a fresh process sees the same state.
  store.update(a.node.id, { body: 'after compact' });
  assert.match(store.context().text, /after compact/);
  const fresh = new MemoryStore({ file });
  assert.match(fresh.context().text, /after compact/);
  assert.equal(fresh.stats().version, store.stats().version);

  // A second writer that was reading before compaction picks up the snapshot + tail.
  const peer = new MemoryStore({ file });
  store.update(a.node.id, { body: 'second change' });
  peer.update(a.node.id, { body: 'peer change' });
  assert.equal(store.get(a.node.id).body, 'peer change');
  assert.equal(peer.get(a.node.id).body, 'peer change');
});

test('auto-compaction triggers after many updates', () => {
  const file = tmpFile('autocompact');
  const store = new MemoryStore({ file, compactThresholdLines: 10 });
  store.add({ kind: 'goal', title: 'Goal' });
  const a = store.add({ kind: 'task', title: 'A', focus: true });
  for (let i = 0; i < 25; i++) store.update(a.node.id, { title: `A${i}` });
  const lines = fs.readFileSync(file, 'utf8').trim().split('\n');
  assert.ok(lines.length < 25, `expected compaction, got ${lines.length} lines`);
  const fresh = new MemoryStore({ file });
  assert.equal(fresh.get(a.node.id).title, 'A24');
});

test('a partial trailing journal line is repaired on load', () => {
  const file = tmpFile('repair');
  const store = new MemoryStore({ file });
  const goal = store.add({ kind: 'goal', title: 'Goal' });
  fs.appendFileSync(file, '{"op":"node.add","v":2,"node":{"id":"trunc', 'utf8');

  const reopened = new MemoryStore({ file });
  assert.equal(reopened.get(goal.node.id).title, 'Goal');
  const task = reopened.add({ kind: 'task', title: 'After repair' });
  assert.equal(reopened.get(task.node.id).title, 'After repair');

  const third = new MemoryStore({ file });
  assert.equal(third.get(task.node.id).title, 'After repair');
  assert.equal(third.stats().nodeCount, 2);
});

test('context is budgeted, compact, and includes focus, tree, questions, pins', () => {
  const store = makeStore();
  const goal = store.add({ kind: 'goal', title: 'Launch Brain' });
  const task = store.add({ kind: 'task', title: 'Build memory', body: 'Focus body details', focus: true });
  const done = store.add({ kind: 'subtask', title: 'Old done thing', parentId: task.node.id });
  store.add({ kind: 'question', title: 'Which STT backend?', body: 'whisper vs cloud' });
  store.add({ kind: 'decision', title: 'Use JSONL journal', body: 'append-only, replay on load', pinned: true });
  const fact = store.add({ kind: 'fact', title: 'Node 26 is installed' });
  store.add({ kind: 'entity', title: 'Relay', body: 'ws://localhost:8080' });
  store.complete(done.node.id); // parent stays active because other children are open

  const ctx = store.context();
  assert.equal(ctx.focusId, task.node.id);
  assert.equal(ctx.rootId, goal.node.id);
  assert.match(ctx.text, /^# Working memory · v\d+/);
  assert.match(ctx.text, /FOCUS\s+\[task-[a-z0-9]+\] Build memory \(task · active\)/);
  assert.match(ctx.text, /Focus body details/);
  assert.match(ctx.text, /ROOT\s+\[goal-[a-z0-9]+\] Launch Brain/);
  assert.match(ctx.text, /●/);
  assert.match(ctx.text, /Build memory \(active\) ● \(\+1 done\)/);
  assert.doesNotMatch(ctx.text, /Old done thing \(done\)/); // done nodes hidden by default
  assert.match(ctx.text, /## Open questions/);
  assert.match(ctx.text, /Which STT backend\?/);
  assert.match(ctx.text, /## Key memory/);
  assert.match(ctx.text, /★ \(decision\)/);
  assert.match(ctx.text, /Use JSONL journal/);
  assert.ok(ctx.text.includes(fact.node.id));

  // includeDone reveals completed nodes.
  assert.match(store.context({ includeDone: true }).text, /Old done thing \(done\)/);

  // Tight budgets are respected.
  for (const budget of [400, 700, 1200]) {
    const small = store.context({ budget });
    assert.ok(small.text.length <= budget, `context length ${small.text.length} exceeded budget ${budget}`);
    assert.match(small.text, /^# Working memory/);
  }

  // Empty store renders a helpful stub.
  const empty = new MemoryStore(tmpFile('empty'));
  assert.match(empty.context().text, /\(empty\)/);
});

test('search ranks title > tags > body and honours filters', () => {
  const store = makeStore();
  const bodyOnly = store.add({ kind: 'fact', title: 'Misc', body: 'whisper is mentioned here' });
  const tagOnly = store.add({ kind: 'note', title: 'Other', tags: ['whisper'] });
  const titleHit = store.add({ kind: 'fact', title: 'Whisper runs fast', body: 'cpu' });
  const other = store.add({ kind: 'task', title: 'Unrelated' });

  const hits = store.search('whisper');
  assert.equal(hits.length, 3);
  assert.equal(hits[0].node.id, titleHit.node.id);
  assert.equal(hits[1].node.id, tagOnly.node.id);
  assert.equal(hits[2].node.id, bodyOnly.node.id);
  assert.ok(hits[0].score > hits[1].score && hits[1].score > hits[2].score);

  assert.equal(store.search('whisper', { kind: 'note' }).length, 1);
  assert.equal(store.search('whisper', { status: 'done' }).length, 0);
  assert.equal(store.search('', { limit: 2 }).length, 2);
  assert.equal(store.search('zzzznothing').length, 0);
  assert.ok(store.search('').some((h) => h.node.id === other.node.id));
});

test('validation: bad kinds, empty titles, duplicate ids', () => {
  const store = makeStore();
  assert.throws(() => store.add({ kind: 'banana', title: 'x' }), /Unknown memory kind/);
  assert.throws(() => store.add({ kind: 'task', title: '   ' }), /title is required/);
  store.add({ kind: 'task', title: 'x', id: 'custom-1' });
  assert.throws(() => store.add({ kind: 'task', title: 'y', id: 'custom-1' }), /already exists/);
  assert.throws(() => store.add({ kind: 'task', title: 'z', parentId: 'missing' }), /No memory node/);
});

test('formatTree renders indentation, focus marker, and links', () => {
  const store = makeStore();
  store.add({ kind: 'goal', title: 'Goal' });
  const t = store.add({ kind: 'task', title: 'Task', focus: true });
  const done = store.add({ kind: 'subtask', title: 'Done child' });
  store.add({ kind: 'subtask', title: 'Open child' }); // keeps Task active when Done child finishes
  store.complete(done.node.id);
  const result = store.tree(undefined, 1);
  const text = formatTree(result, store.focus().focusId);
  assert.match(text, /\[goal-[a-z0-9]+\] Goal \(goal · open\)/);
  assert.match(text, /  - \[task-[a-z0-9]+\] Task \(task · active\) ●/);
  assert.match(text, /\(\+2 children\)/); // depth 1 hides the children but flags them
  assert.equal(result.root.children[0].children.length, 0);
  assert.equal(store.focus().focusId, t.node.id);
});

test('ordered n-ary tree: depth-first order takes the leftmost deepest leaf first, branch by branch', () => {
  const store = makeStore();
  const goal = store.add({ kind: 'goal', title: 'App' });
  const backend = store.add({ kind: 'task', title: 'Backend', parentId: goal.node.id });
  const auth = store.add({ kind: 'subtask', title: 'Auth', parentId: backend.node.id });
  const login = store.add({ kind: 'subtask', title: 'Login', parentId: auth.node.id });
  const signup = store.add({ kind: 'subtask', title: 'Signup', parentId: auth.node.id });
  const api = store.add({ kind: 'subtask', title: 'API', parentId: backend.node.id });
  const frontend = store.add({ kind: 'task', title: 'Frontend', parentId: goal.node.id });
  const landing = store.add({ kind: 'subtask', title: 'Landing', parentId: frontend.node.id });

  // Children are kept in insertion order (leftmost = added first).
  assert.deepEqual(
    store.tree().root.children.map((c) => c.title),
    ['Backend', 'Frontend']
  );

  const order = store.workOrder();
  assert.deepEqual(
    order.items.map((i) => i.title),
    ['Login', 'Signup', 'API', 'Landing']
  );
  assert.equal(order.nextId, login.node.id);
  assert.equal(order.items[0].position, 1);
  assert.equal(order.items[0].path, 'App › Backend › Auth');
  assert.equal(order.items[1].path, 'App › Backend › Auth');
  assert.equal(order.items[2].path, 'App › Backend');
  assert.equal(order.items[3].path, 'App › Frontend');

  // Focus starts on Backend (active task in hand, not a leaf).
  assert.equal(store.focus().focusId, backend.node.id);

  // Walking the leftmost branch: Login -> Signup (Auth auto-completes) -> API (Backend auto-completes, focus moves to Frontend's leaf Landing).
  let res = store.complete(login.node.id);
  assert.deepEqual(res.completedAncestors.map((n) => n.title), []);
  assert.equal(res.focusId, backend.node.id);

  res = store.complete(signup.node.id);
  assert.deepEqual(res.completedAncestors.map((n) => n.title), ['Auth']);
  assert.equal(store.get(auth.node.id).status, 'done');
  assert.equal(store.get(backend.node.id).status, 'active'); // API still open
  assert.equal(res.focusId, backend.node.id);

  res = store.complete(api.node.id);
  assert.deepEqual(res.completedAncestors.map((n) => n.title), ['Backend']);
  assert.equal(store.get(backend.node.id).status, 'done');
  assert.equal(res.focusId, landing.node.id); // second branch takes over
  assert.equal(store.get(landing.node.id).status, 'active');
  assert.equal(store.get(frontend.node.id).status, 'active');

  res = store.complete(landing.node.id);
  assert.deepEqual(res.completedAncestors.map((n) => n.title), ['Frontend']);
  assert.equal(res.focusId, null);
  assert.equal(store.get(goal.node.id).status, 'open'); // goals stay open until explicitly completed
  assert.equal(store.workOrder().items.length, 0);
  assert.ok(signup.node.id && api.node.id);
});

test('dropping the focused branch also advances focus in depth-first order', () => {
  const store = makeStore();
  const goal = store.add({ kind: 'goal', title: 'Goal' });
  const first = store.add({ kind: 'task', title: 'First', parentId: goal.node.id });
  store.add({ kind: 'subtask', title: 'First leaf', parentId: first.node.id });
  const second = store.add({ kind: 'task', title: 'Second', parentId: goal.node.id });
  const secondLeaf = store.add({ kind: 'subtask', title: 'Second leaf', parentId: second.node.id });

  assert.equal(store.focus().focusId, first.node.id);
  const res = store.update(first.node.id, { status: 'dropped' });
  assert.equal(res.node.status, 'dropped');
  assert.equal(res.focusId, secondLeaf.node.id); // dropped branch skipped, second branch takes over
  assert.equal(store.get(second.node.id).status, 'active');
  assert.deepEqual(store.workOrder().items.map((i) => i.title), ['Second leaf']);
});

test('reorder and position control priority, including moving across parents', () => {
  const store = makeStore();
  const goal = store.add({ kind: 'goal', title: 'Goal' });
  const t1 = store.add({ kind: 'task', title: 'One', parentId: goal.node.id });
  const t2 = store.add({ kind: 'task', title: 'Two', parentId: goal.node.id });
  const t3 = store.add({ kind: 'task', title: 'Three', parentId: goal.node.id });

  assert.deepEqual(store.workOrder().items.map((i) => i.title), ['One', 'Two', 'Three']);
  assert.deepEqual([t1.node.order, t2.node.order, t3.node.order], [0, 1, 2]);

  // Move Three to the front (leftmost = highest priority).
  store.reorder(t3.node.id, 0);
  assert.deepEqual(store.workOrder().items.map((i) => i.title), ['Three', 'One', 'Two']);
  assert.deepEqual(store.tree().root.children.map((c) => c.title), ['Three', 'One', 'Two']);
  assert.equal(store.get(t3.node.id).order, 0);

  // Insert a new highest-priority child at position 0: existing siblings shift right.
  const zero = store.add({ kind: 'task', title: 'Zero', parentId: goal.node.id, position: 0 });
  assert.equal(zero.node.order, 0);
  assert.deepEqual(store.workOrder().items.map((i) => i.title), ['Zero', 'Three', 'One', 'Two']);

  // Move Two under One as its first child.
  const moved = store.reorder(t2.node.id, 0, t1.node.id);
  assert.equal(moved.moved.parentId, t1.node.id);
  assert.equal(moved.moved.order, 0);
  assert.deepEqual(moved.siblings, [t2.node.id]);
  assert.deepEqual(store.tree().root.children.map((c) => c.title), ['Zero', 'Three', 'One']);
  assert.deepEqual(store.workOrder().items.map((i) => i.title), ['Zero', 'Three', 'Two']);
  assert.equal(store.workOrder().items[2].path, 'Goal › One');

  // Out-of-range positions clamp; cycles and self-parenting are rejected.
  store.reorder(t3.node.id, 99);
  assert.deepEqual(store.tree().root.children.map((c) => c.title), ['Zero', 'One', 'Three']);
  assert.throws(() => store.reorder(t1.node.id, 0, t2.node.id), /cycle/);
  assert.throws(() => store.reorder(t1.node.id, 0, t1.node.id), /own parent/);
  assert.throws(() => store.reorder(t1.node.id, 0, 'missing'), /No memory node/);
});

test('context includes the numbered Next up work order and respects it', () => {
  const store = makeStore();
  const goal = store.add({ kind: 'goal', title: 'App' });
  const backend = store.add({ kind: 'task', title: 'Backend', parentId: goal.node.id });
  const auth = store.add({ kind: 'subtask', title: 'Auth', parentId: backend.node.id });
  const login = store.add({ kind: 'subtask', title: 'Login', parentId: auth.node.id });
  store.add({ kind: 'subtask', title: 'Signup', parentId: auth.node.id });
  store.add({ kind: 'task', title: 'Frontend', parentId: goal.node.id });

  const ctx = store.context();
  assert.match(ctx.text, /## Task tree \(left = first\)/);
  assert.match(ctx.text, /## Next up \(leftmost deepest first\)/);
  const nextSection = ctx.text.split('## Next up')[1];
  const firstLine = nextSection.split('\n').find((l) => /^\d+\./.test(l));
  assert.match(firstLine, /^1\. \[sub-[a-z0-9]+\] Login \(open\) — App › Backend › Auth$/);
  assert.match(nextSection, /^2\. \[sub-[a-z0-9]+\] Signup \(open\) — App › Backend › Auth$/m);
  // Parent with open children is not listed as a work item.
  assert.doesNotMatch(nextSection, /\] Backend \(/);
  assert.doesNotMatch(nextSection, /\] Auth \(/);
  // Focus marker appears on the focus line while Backend is the core task.
  assert.match(ctx.text, /FOCUS\s+\[task-[a-z0-9]+\] Backend/);
  assert.ok(store.get(login.node.id));
});

test('legacy journals without child order are migrated by insertion order', () => {
  const file = tmpFile('legacy');
  const now = Date.now();
  const state = {
    version: 4,
    focusId: 'task-b',
    rootId: 'goal-a',
    nodes: {
      'goal-a': { id: 'goal-a', kind: 'goal', title: 'Legacy goal', body: '', status: 'open', parentId: null, tags: [], pinned: false, createdAt: now, updatedAt: now },
      'task-a': { id: 'task-a', kind: 'task', title: 'First', body: '', status: 'open', parentId: 'goal-a', tags: [], pinned: false, createdAt: now + 1, updatedAt: now + 1 },
      'task-b': { id: 'task-b', kind: 'task', title: 'Second', body: '', status: 'active', parentId: 'goal-a', tags: [], pinned: false, createdAt: now + 2, updatedAt: now + 2 },
    },
    edges: [],
  };
  fs.mkdirSync(path.dirname(file), { recursive: true });
  fs.writeFileSync(file, JSON.stringify({ op: 'snapshot', state }) + '\n', 'utf8');

  const store = new MemoryStore({ file });
  const tree = store.tree();
  assert.deepEqual(tree.root.children.map((c) => c.title), ['First', 'Second']);
  assert.deepEqual(tree.root.children.map((c) => c.order), [0, 1]);
  assert.equal(store.workOrder().nextId, 'task-a');

  const added = store.add({ kind: 'task', title: 'Third', parentId: 'goal-a' });
  assert.equal(added.node.order, 2);
  assert.deepEqual(store.workOrder().items.map((i) => i.title), ['First', 'Second', 'Third']);
});

test('CLI: add, context, complete, search, tree round-trip', async () => {
  const file = tmpFile('cli');

  let cap = cliIo();
  let code = await runMemoryCli(['--memory', file, 'add', 'goal', 'CLI Goal'], cap.io);
  assert.equal(code, 0);
  const goal = JSON.parse(cap.out).node;
  assert.match(goal.title, /CLI Goal/);

  cap = cliIo();
  code = await runMemoryCli(
    ['--memory', file, 'add', 'task', 'CLI Task', '--body', 'do the thing', '--focus', '--tags', 'cli,demo'],
    cap.io
  );
  assert.equal(code, 0);
  const task = JSON.parse(cap.out).node;

  cap = cliIo();
  code = await runMemoryCli(['--memory', file, 'context', '--budget', '2000'], cap.io);
  assert.equal(code, 0);
  assert.match(cap.out, /FOCUS\s+\[task-[a-z0-9]+\] CLI Task \(task · active\)/);
  assert.match(cap.out, /CLI Goal/);

  cap = cliIo();
  code = await runMemoryCli(['--memory', file, 'complete', task.id, '--note', 'finished in CLI'], cap.io);
  assert.equal(code, 0);
  const completed = JSON.parse(cap.out);
  assert.equal(completed.completed.status, 'done');
  assert.equal(completed.focusId, null);

  cap = cliIo();
  code = await runMemoryCli(['--memory', file, 'search', 'thing'], cap.io);
  assert.equal(code, 0);
  const found = JSON.parse(cap.out);
  assert.equal(found.count, 1);
  assert.equal(found.hits[0].node.id, task.id);

  cap = cliIo();
  code = await runMemoryCli(['--memory', file, 'tree', '--json'], cap.io);
  assert.equal(code, 0);
  const tree = JSON.parse(cap.out);
  assert.equal(tree.root.id, goal.id);

  // Position 0 + reorder + plan reflect the depth-first work order.
  cap = cliIo();
  code = await runMemoryCli(['--memory', file, 'add', 'task', 'Alpha', '--parent', goal.id, '--position', '0'], cap.io);
  assert.equal(code, 0);
  assert.equal(JSON.parse(cap.out).node.order, 0);
  cap = cliIo();
  code = await runMemoryCli(['--memory', file, 'add', 'task', 'Beta', '--parent', goal.id], cap.io);
  assert.equal(code, 0);
  const beta = JSON.parse(cap.out).node;
  assert.equal(beta.order, 2); // after Alpha (0) and the completed task (1)

  cap = cliIo();
  code = await runMemoryCli(['--memory', file, 'reorder', beta.id, '0'], cap.io);
  assert.equal(code, 0);
  assert.equal(JSON.parse(cap.out).moved.order, 0);

  cap = cliIo();
  code = await runMemoryCli(['--memory', file, 'plan'], cap.io);
  assert.equal(code, 0);
  assert.match(cap.out, /^NEXT\s+\[task-/m);
  assert.match(cap.out, /^\s*1\. \[task-[a-z0-9]+\] Beta \(task · open\)/m);
  assert.match(cap.out, /^\s*2\. \[task-[a-z0-9]+\] Alpha \(task · active\) ●/m);

  cap = cliIo();
  code = await runMemoryCli(['--memory', file, 'plan', '--json'], cap.io);
  assert.equal(code, 0);
  const plan = JSON.parse(cap.out);
  assert.deepEqual(plan.items.map((i) => i.title), ['Beta', 'Alpha']);
  assert.equal(plan.nextId, beta.id);

  cap = cliIo();
  code = await runMemoryCli(['--memory', file, 'reorder', beta.id], cap.io);
  assert.equal(code, 2);

  cap = cliIo();
  code = await runMemoryCli(['--memory', file, 'search'], cap.io);
  assert.equal(code, 2);
  assert.match(cap.err, /usage:/);

  cap = cliIo();
  code = await runMemoryCli(['--memory', file, 'update', 'missing-id', '--status', 'done'], cap.io);
  assert.equal(code, 1);
  assert.match(cap.err, /No memory node/);
});

test('brain CLI dispatches memory subcommands', async () => {
  // Exercised through the compiled brain CLI in cli tests; here we check help text.
  const cap = cliIo();
  const code = await runMemoryCli(['help'], cap.io);
  assert.equal(code, 0);
  assert.match(cap.out, /brain memory — fast, refreshable working memory/);
});
