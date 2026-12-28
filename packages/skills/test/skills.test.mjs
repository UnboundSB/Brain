import { test, after } from 'node:test';
import assert from 'node:assert/strict';
import * as fs from 'node:fs';
import * as os from 'node:os';
import * as path from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  SkillRegistry,
  parseSkillMarkdown,
  parsePlaybook,
  resolvePlaybook,
  planPlaybook,
  executePlaybook,
  playbookSpecFromTrace,
  serializePlaybook,
  savePlaybook,
  learnPlaybook,
  installSkill,
  createLocalRunner,
  runSkillsCli,
} from '../src/index.js';

const here = path.dirname(fileURLToPath(import.meta.url));
const repoRoot = path.resolve(here, '..', '..', '..');
const tmpRoot = fs.mkdtempSync(path.join(os.tmpdir(), 'brain-skills-test-'));
after(() => fs.rmSync(tmpRoot, { recursive: true, force: true }));

let seq = 0;
function tmpDir(label = 'skills') {
  const dir = path.join(tmpRoot, `${label}-${++seq}`);
  fs.mkdirSync(dir, { recursive: true });
  return dir;
}

function writeFile(file, content) {
  fs.mkdirSync(path.dirname(file), { recursive: true });
  fs.writeFileSync(file, content, 'utf8');
  return file;
}

function makeSkillDir(root, id, { md, yaml, files = {} } = {}) {
  const dir = path.join(root, id);
  if (md !== undefined) writeFile(path.join(dir, 'SKILL.md'), md);
  if (yaml !== undefined) writeFile(path.join(dir, 'skill.yaml'), yaml);
  for (const [rel, content] of Object.entries(files)) writeFile(path.join(dir, rel), content);
  return dir;
}

const SKILL_MD = `---
name: Demo Skill
description: A demo skill for tests
triggers: [demo, test]
tags: [demo, quality]
---
# Demo
Body line.
`;

const DEMO_PLAYBOOK = `name: demo.run
description: Run a demo
triggers: [demo, run]
tags: [demo]
vars:
  target:
    default: "{{cwd}}/out.txt"
  message:
    default: hello
  loud:
    default: false
  shout:
    default: "{{message}}!"
steps:
  - name: Write
    tool: file.write
    args:
      path: "{{target}}"
      content: "{{shout}}"
  - name: Read
    tool: file.read
    args:
      path: "{{target}}"
  - name: Loud
    when: { var: loud, equals: true }
    tool: shell.exec
    args:
      command: echo LOUD
`;

function cliIo(extra = {}) {
  let out = '';
  let err = '';
  return {
    io: { out: (s) => (out += s), err: (s) => (err += s), includeGlobal: false, ...extra },
    get out() {
      return out;
    },
    get err() {
      return err;
    },
  };
}

/* ------------------------------------------------------------------ */
/* Parsing                                                             */
/* ------------------------------------------------------------------ */

test('parseSkillMarkdown reads frontmatter, body, triggers and tags', () => {
  const skill = parseSkillMarkdown(SKILL_MD, path.join(tmpRoot, 'demo', 'SKILL.md'), 'demo', 'project');
  assert.equal(skill.id, 'demo');
  assert.equal(skill.name, 'Demo Skill');
  assert.equal(skill.description, 'A demo skill for tests');
  assert.equal(skill.kind, 'instructions');
  assert.deepEqual(skill.triggers, ['demo', 'test']);
  assert.deepEqual(skill.tags, ['demo', 'quality']);
  assert.match(skill.body, /# Demo/);
  assert.equal(skill.source, 'project');
});

test('parseSkillMarkdown rejects non-mapping frontmatter and handles CRLF', () => {
  assert.throws(() => parseSkillMarkdown('---\n- a\n- b\n---\nbody'), /must be a mapping/);
  const crlf = parseSkillMarkdown('---\r\nname: X\r\ndescription: Y\r\n---\r\nHello\r\n', '/tmp/x/SKILL.md', 'x');
  assert.equal(crlf.description, 'Y');
  assert.equal(crlf.body, 'Hello');
});

test('parsePlaybook normalises steps, shorthand args, vars and snake_case fields', () => {
  const skill = parsePlaybook(
    `name: t.pb
description: test
required_roots: [cwd]
safety_mode: plan
vars:
  name: world
  count:
    default: 2
    description: how many
    required: false
  must:
    required: true
steps:
  - name: Say hi
    tool: shell.exec
    command: echo {{name}}
    continue_on_error: true
    when: { var: name, notEquals: nobody }
  - tool: file.list
    args: { path: "." }
`,
    '/tmp/t.pb/skill.yaml',
    't.pb'
  );
  assert.equal(skill.kind, 'playbook');
  assert.deepEqual(skill.requiredRoots, ['cwd']);
  assert.equal(skill.safetyMode, 'plan');
  assert.equal(skill.vars.name.default, 'world');
  assert.equal(skill.vars.count.default, 2);
  assert.equal(skill.vars.must.required, true);
  assert.equal(skill.steps.length, 2);
  assert.deepEqual(skill.steps[0].args, { command: 'echo {{name}}' });
  assert.equal(skill.steps[0].continueOnError, true);
  assert.deepEqual(skill.steps[0].when, { var: 'name', notEquals: 'nobody' });
  assert.deepEqual(skill.steps[1].args, { path: '.' });
});

test('parsePlaybook reports missing name, missing steps and missing tool', () => {
  assert.throws(() => parsePlaybook('description: no name\nsteps: [{ tool: x }]', 'f', undefined), /missing "name"/);
  assert.throws(() => parsePlaybook('name: x\ndescription: d\nsteps: []', 'f'), /no steps/);
  assert.throws(() => parsePlaybook('name: x\ndescription: d\nsteps: [{ name: n }]', 'f'), /missing "tool"/);
});

/* ------------------------------------------------------------------ */
/* Discovery, precedence, search, validation                           */
/* ------------------------------------------------------------------ */

test('registry discovers built-in playbooks and repo .opencode frontend skills', () => {
  const reg = new SkillRegistry({ cwd: repoRoot, includeGlobal: false });
  assert.deepEqual(reg.errors, []);
  for (const id of [
    'shell.run',
    'file.read_write',
    'web.search',
    'deploy_static_site',
    'git_commit_push',
    'speak_with_captions',
  ]) {
    const s = reg.get(id);
    assert.ok(s, `missing builtin ${id}`);
    assert.equal(s.kind, 'playbook');
    assert.equal(s.source, 'builtin');
    assert.ok(s.steps.length >= 1);
    assert.ok(s.description.length > 20);
  }
  for (const id of [
    'frontend-design',
    'site-themes',
    'scroll-motion',
    'explode-effects',
    'site-interactions',
    'webgl-3d',
    'frontend-effects-catalog',
  ]) {
    const s = reg.get(id);
    assert.ok(s, `missing frontend skill ${id}`);
    assert.equal(s.kind, 'instructions');
    assert.ok(s.description.length > 50, `${id} description too thin`);
    assert.ok(s.body.length > 500, `${id} body too thin`);
    assert.ok(s.triggers.length >= 1);
    assert.ok(s.files.some((f) => f.startsWith('references/')), `${id} should ship references`);
  }
});

test('hybrid directory exposes playbook steps plus SKILL.md body and supporting files', () => {
  const root = tmpDir();
  makeSkillDir(root, 'hybrid', {
    md: SKILL_MD,
    yaml: DEMO_PLAYBOOK,
    files: { 'references/guide.md': '# Guide', 'assets/note.txt': 'x' },
  });
  const reg = new SkillRegistry({ cwd: root, includeBuiltin: false, includeGlobal: false, env: {}, dirs: [root] });
  const s = reg.get('hybrid');
  assert.ok(s);
  assert.equal(s.kind, 'playbook');
  assert.equal(s.description, 'Run a demo');
  assert.match(s.body, /# Demo/);
  assert.deepEqual(s.triggers, ['demo', 'run', 'test']);
  assert.ok(s.files.includes('references/guide.md'));
  assert.ok(s.files.includes('assets/note.txt'));
  assert.ok(!s.files.includes('SKILL.md') && !s.files.includes('skill.yaml'));
});

test('later directories override earlier ones and project discovery walks up from cwd', () => {
  const project = tmpDir('proj');
  const nested = path.join(project, 'apps', 'web');
  fs.mkdirSync(nested, { recursive: true });
  makeSkillDir(path.join(project, '.opencode', 'skills'), 'shared', {
    md: '---\nname: Shared\ndescription: from project\n---\nproject body',
  });
  makeSkillDir(path.join(project, '.opencode', 'skills'), 'flat-dir', {
    md: '---\nname: Flat\ndescription: flat file skill\n---\nflat body',
  });
  writeFile(path.join(project, '.opencode', 'skills', 'single.md'), '---\nname: Single\ndescription: flat root file\n---\nhi');

  const low = tmpDir('low');
  const high = tmpDir('high');
  makeSkillDir(low, 'shared', { md: '---\nname: Low\ndescription: low version\n---\nlow' });
  makeSkillDir(high, 'shared', { md: '---\nname: High\ndescription: high version\n---\nhigh' });
  makeSkillDir(high, 'only-high', { md: '---\nname: HighOnly\ndescription: only high\n---\n' });

  const projectOnly = new SkillRegistry({ cwd: nested, includeBuiltin: false, includeGlobal: false, env: {} });
  assert.deepEqual(projectOnly.errors, []);
  assert.equal(projectOnly.get('shared').source, 'project');
  assert.match(projectOnly.get('shared').body, /project body/);
  assert.equal(projectOnly.get('flat-dir').name, 'Flat');
  assert.equal(projectOnly.get('single').kind, 'instructions');
  assert.deepEqual(projectOnly.get('single').source, 'project');

  // env overrides project, explicit dirs override env
  const reg = new SkillRegistry({
    cwd: nested,
    includeBuiltin: false,
    includeGlobal: false,
    env: { BRAIN_SKILLS_DIR: high },
    dirs: [low],
  });
  assert.deepEqual(reg.errors, []);
  assert.equal(reg.get('shared').source, 'custom');
  assert.equal(reg.get('shared').description, 'low version');
  assert.equal(reg.get('shared').baseDir, path.join(low, 'shared'));
  assert.equal(reg.get('only-high').source, 'env');
});

test('env dir overrides project and explicit dirs override env', () => {
  const project = tmpDir('p');
  const envDir = tmpDir('e');
  const custom = tmpDir('c');
  makeSkillDir(path.join(project, '.opencode', 'skills'), 'shared', { md: '---\nname: P\ndescription: p\n---\np' });
  makeSkillDir(envDir, 'shared', { md: '---\nname: E\ndescription: e\n---\ne' });
  const envOnly = new SkillRegistry({ cwd: project, includeBuiltin: false, includeGlobal: false, env: { BRAIN_SKILLS_DIR: envDir } });
  assert.equal(envOnly.get('shared').source, 'env');
  assert.equal(envOnly.get('shared').description, 'e');
  makeSkillDir(custom, 'shared', { md: '---\nname: C\ndescription: c\n---\nc' });
  const withCustom = new SkillRegistry({
    cwd: project,
    includeBuiltin: false,
    includeGlobal: false,
    env: { BRAIN_SKILLS_DIR: envDir },
    dirs: [custom],
  });
  assert.equal(withCustom.get('shared').source, 'custom');
  assert.equal(withCustom.get('shared').description, 'c');
});

test('discoverSkillDirs orders builtin, global, project, env, custom', () => {
  const cwd = tmpDir('order');
  const envDir = tmpDir('envdir');
  const custom = tmpDir('customdir');
  const home = tmpDir('home');
  const reg = new SkillRegistry({
    cwd,
    builtinDir: path.join(cwd, 'builtin'),
    homeDir: home,
    env: { BRAIN_SKILLS_DIR: envDir },
    dirs: [custom],
  });
  const sources = reg.dirs.map((d) => d.source);
  assert.equal(sources[0], 'builtin');
  assert.ok(sources.indexOf('global') < sources.indexOf('project'));
  assert.ok(sources.lastIndexOf('project') < sources.indexOf('env'));
  assert.ok(sources.indexOf('env') < sources.indexOf('custom'));
  assert.equal(reg.dirs.at(-1).dir, custom);
});

test('malformed skills are collected in registry.errors without breaking valid ones', () => {
  const root = tmpDir();
  makeSkillDir(root, 'good', { md: '---\nname: Good\ndescription: fine\n---\nbody' });
  makeSkillDir(root, 'bad', { yaml: 'name: bad\ndescription: no steps\nsteps: []\n' });
  makeSkillDir(root, 'badmd', { md: '---\nname: [unclosed\ndescription: x\n---\nbody' });
  const reg = new SkillRegistry({ cwd: root, includeBuiltin: false, includeGlobal: false, env: {}, dirs: [root] });
  assert.ok(reg.get('good'));
  assert.equal(reg.get('bad'), null);
  assert.equal(reg.get('badmd'), null);
  assert.equal(reg.errors.length, 2);
});

test('registry search ranks ids/triggers and list filters by tag, kind and query', () => {
  const reg = new SkillRegistry({ cwd: repoRoot, includeGlobal: false });
  const explode = reg.search('explode', 10);
  assert.equal(explode[0].skill.id, 'explode-effects');
  const scroll = reg.search('animation scroll', 5);
  assert.equal(scroll[0].skill.id, 'scroll-motion');
  const deploy = reg.search('deploy static site', 5);
  assert.equal(deploy[0].skill.id, 'deploy_static_site');
  assert.ok(reg.list({ kind: 'playbook' }).every((s) => s.kind === 'playbook'));
  assert.ok(reg.list({ tag: 'frontend' }).some((s) => s.id === 'deploy_static_site'));
  assert.ok(reg.list({ query: 'glassmorphism' }).some((s) => s.id === 'site-themes'));
  assert.equal(reg.search('zzzz-nothing-matches').length, 0);
  assert.equal(reg.search('   ').length, 0);
});

/* ------------------------------------------------------------------ */
/* Resolution & conditions                                             */
/* ------------------------------------------------------------------ */

function demoSkill(overrides = {}) {
  return parsePlaybook(
    `name: demo.pb
description: demo
vars:
  a: hello
  b: "{{a}} world"
  target: "{{cwd}}/out.txt"
  flag: false
steps:
  - tool: file.write
    args:
      path: "{{target}}"
      content: "{{b}}"
      nested: { list: ["{{a}}", 2, true] }
  - tool: shell.exec
    when: { var: flag, equals: true }
    args: { command: "echo {{b}}" }
  - tool: file.list
    when: { var: flag, notEquals: true }
    args: { path: "{{cwd}}" }
${overrides.extra ?? ''}`,
    '/tmp/demo/skill.yaml',
    'demo.pb'
  );
}

test('resolvePlaybook resolves nested defaults, typed whole placeholders and when conditions', () => {
  const skill = demoSkill();
  const resolved = resolvePlaybook(skill, { flag: true }, { cwd: '/work' });
  assert.equal(resolved.vars.a, 'hello');
  assert.equal(resolved.vars.b, 'hello world');
  assert.equal(resolved.vars.target, '/work/out.txt');
  assert.deepEqual(resolved.steps[0].args, {
    path: '/work/out.txt',
    content: 'hello world',
    nested: { list: ['hello', 2, true] },
  });
  assert.equal(resolved.steps[1].active, true);
  assert.equal(resolved.steps[1].args.command, 'echo hello world');
  assert.equal(resolved.steps[2].active, false);

  const typed = parsePlaybook(
    `name: typed
description: typed
vars:
  count: 2
steps:
  - tool: shell.exec
    args:
      timeoutMs: "{{count}}"
      label: "n={{count}}"
`,
    '/tmp/typed/skill.yaml',
    'typed'
  );
  const r = resolvePlaybook(typed);
  assert.equal(r.steps[0].args.timeoutMs, 2);
  assert.equal(r.steps[0].args.label, 'n=2');
  assert.equal(planPlaybook(typed).steps[0].status, 'planned');
});

test('resolvePlaybook rejects missing required vars, unknown vars and cycles', () => {
  const required = parsePlaybook(
    `name: req
description: req
vars:
  needed: { required: true, description: "the thing" }
steps: [{ tool: shell.exec, args: { command: "echo {{needed}}" } }]
`,
    '/tmp/req/skill.yaml',
    'req'
  );
  assert.throws(() => resolvePlaybook(required), /requires variable "needed" — the thing/);
  assert.equal(resolvePlaybook(required, { needed: 'ok' }).steps[0].args.command, 'echo ok');

  const unknown = parsePlaybook(
    'name: u\ndescription: u\nsteps: [{ tool: shell.exec, args: { command: "echo {{nope}}" } }]\n',
    '/tmp/u/skill.yaml',
    'u'
  );
  assert.throws(() => resolvePlaybook(unknown), /Unknown variable "\{\{nope\}\}"/);

  const cycle = parsePlaybook(
    'name: c\ndescription: c\nvars:\n  a: "{{b}}"\n  b: "{{a}}"\nsteps: [{ tool: shell.exec, args: { command: "{{a}}" } }]\n',
    '/tmp/c/skill.yaml',
    'c'
  );
  assert.throws(() => resolvePlaybook(cycle), /Circular variable reference/);

  const condUnknown = parsePlaybook(
    'name: cu\ndescription: cu\nsteps: [{ tool: shell.exec, when: { var: ghost }, args: { command: "echo hi" } }]\n',
    '/tmp/cu/skill.yaml',
    'cu'
  );
  assert.throws(() => resolvePlaybook(condUnknown), /Condition references unknown variable "ghost"/);

  const instructions = parseSkillMarkdown(SKILL_MD, '/tmp/demo/SKILL.md', 'demo');
  assert.throws(() => resolvePlaybook(instructions), /not a playbook/);
});

/* ------------------------------------------------------------------ */
/* Execution                                                           */
/* ------------------------------------------------------------------ */

test('executePlaybook runs steps in order, injects cwd and skips conditional steps', async () => {
  const skill = demoSkill();
  const seen = [];
  const res = await executePlaybook(
    skill,
    { flag: false },
    (step) => {
      seen.push(step.tool);
      return { status: 'ok', output: `ran:${step.tool}` };
    },
    { cwd: '/proj' }
  );
  assert.equal(res.ok, true);
  assert.equal(res.executed, true);
  assert.deepEqual(seen, ['file.write', 'file.list']);
  assert.deepEqual(res.steps.map((s) => s.status), ['ok', 'skipped', 'ok']);
  assert.equal(res.steps[0].args.path, '/proj/out.txt');
  assert.equal(res.steps[1].error, 'condition not met');
});

test('executePlaybook stops on first error unless continueOnError, marking later steps skipped', async () => {
  const skill = parsePlaybook(
    `name: fail
description: fail
steps:
  - tool: shell.exec
    args: { command: "one" }
  - tool: shell.exec
    continueOnError: true
    args: { command: "two" }
  - tool: shell.exec
    args: { command: "three" }
  - tool: shell.exec
    args: { command: "four" }
`,
    '/tmp/fail/skill.yaml',
    'fail'
  );
  const ran = [];
  const res = await executePlaybook(skill, {}, async (step) => {
    ran.push(step.args.command);
    if (step.args.command === 'one') return { status: 'error', error: 'boom one' };
    if (step.args.command === 'two') return { status: 'error', error: 'boom two' };
    return { status: 'ok' };
  });
  assert.equal(res.ok, false);
  assert.deepEqual(ran, ['one', 'two']);
  assert.deepEqual(res.steps.map((s) => s.status), ['error', 'error', 'skipped', 'skipped']);
  assert.equal(res.steps[1].error, 'boom two');
  assert.equal(res.steps[2].error, 'previous step failed');
});

test('executePlaybook treats agent outcomes as non-fatal and flags needsAgent', async () => {
  const skill = parsePlaybook(
    `name: agent
description: agent
steps:
  - tool: web.search
    args: { query: "x" }
  - tool: computer.speak
    args: { text: "done" }
  - tool: shell.exec
    args: { command: "echo after" }
`,
    '/tmp/agent/skill.yaml',
    'agent'
  );
  const res = await executePlaybook(skill, {}, (step) => {
    if (step.tool === 'web.search') return { status: 'agent', output: { message: 'search it' } };
    if (step.tool === 'computer.speak') return { status: 'agent', output: { message: 'speak it' } };
    return { status: 'ok', output: 'after' };
  });
  assert.equal(res.ok, true);
  assert.equal(res.needsAgent, true);
  assert.deepEqual(res.steps.map((s) => s.status), ['agent', 'agent', 'ok']);
});

/* ------------------------------------------------------------------ */
/* Local runner                                                        */
/* ------------------------------------------------------------------ */

test('local runner executes file.write/read/list and shell.exec locally and marks node tools agent', async () => {
  const dir = tmpDir('run');
  const runner = createLocalRunner({ cwd: dir });
  const write = await runner({ index: 0, label: 'w', tool: 'file.write', active: true, args: { path: 'sub/hello.txt', content: 'hi brain' } }, {});
  assert.equal(write.status, 'ok');
  const read = await runner({ index: 1, label: 'r', tool: 'file.read', active: true, args: { path: 'sub/hello.txt' } }, {});
  assert.equal(read.status, 'ok');
  assert.equal(read.output.content, 'hi brain');
  const list = await runner({ index: 2, label: 'l', tool: 'file.list', active: true, args: { path: 'sub' } }, {});
  assert.equal(list.status, 'ok');
  assert.ok(list.output.entries.some((e) => e.name === 'hello.txt' && e.isDirectory === false));

  const shell = await runner(
    { index: 3, label: 's', tool: 'shell.exec', active: true, args: { command: process.platform === 'win32' ? 'Write-Output ok-shell' : 'echo ok-shell' } },
    {}
  );
  assert.equal(shell.status, 'ok');
  assert.match(shell.output.stdout, /ok-shell/);

  const bad = await runner({ index: 4, label: 'b', tool: 'shell.exec', active: true, args: { command: process.platform === 'win32' ? 'exit 3' : 'exit 3' } }, {});
  assert.equal(bad.status, 'error');
  assert.match(bad.error, /exited with code 3/);

  const speak = await runner({ index: 5, label: 'v', tool: 'computer.speak', active: true, args: { text: 'hi' } }, {});
  assert.equal(speak.status, 'agent');
  const search = await runner({ index: 6, label: 'q', tool: 'web.search', active: true, args: { query: 'x' } }, {});
  assert.equal(search.status, 'agent');
  const unknown = await runner({ index: 7, label: 'u', tool: 'mystery.tool', active: true, args: {} }, {});
  assert.equal(unknown.status, 'error');
});

test('local runner repairs git-style commits only when called; file.write creates parent directories', async () => {
  const dir = tmpDir('run2');
  const runner = createLocalRunner({ cwd: dir });
  const res = await runner({ index: 0, label: 'w', tool: 'file.write', active: true, args: { path: 'a/b/c.txt', content: '' } }, {});
  assert.equal(res.status, 'ok');
  assert.ok(fs.existsSync(path.join(dir, 'a', 'b', 'c.txt')));
  const missing = await runner({ index: 1, label: 'r', tool: 'file.read', active: true, args: { path: 'nope.txt' } }, {});
  assert.equal(missing.status, 'error');
});

/* ------------------------------------------------------------------ */
/* Saving skills & trace learning                                      */
/* ------------------------------------------------------------------ */

test('playbookSpecFromTrace keeps successful calls and turns nodeId into {{nodeId}}', () => {
  const spec = playbookSpecFromTrace(
    [
      { tool: 'shell.exec', args: { command: 'npm run build', cwd: 'D:/site', nodeId: 'workstation-1' }, ok: true, name: 'Build' },
      { tool: 'shell.exec', args: { command: 'npm test' }, status: 'error' },
      { tool: 'memory.add', args: { title: 'x' } },
      { tool: 'skill.run', args: { id: 'x' } },
      { tool: 'file.list', args: { path: '.' }, status: 'skipped' },
      { tool: 'computer.speak', args: { text: 'done', nodeId: 'box' } },
    ],
    { name: 'publish_site', description: 'Build and speak' }
  );
  assert.equal(spec.steps.length, 2);
  assert.equal(spec.steps[0].tool, 'shell.exec');
  assert.deepEqual(spec.steps[0].args, { command: 'npm run build', cwd: 'D:/site', nodeId: '{{nodeId}}' });
  assert.equal(spec.steps[0].name, 'Build');
  assert.equal(spec.steps[1].tool, 'computer.speak');
  assert.throws(() => playbookSpecFromTrace([{ tool: 'memory.add', ok: true }], { description: 'x', name: 'n' }), /no successful tool calls/);
});

test('savePlaybook writes YAML, validates it, refuses overwrite unless asked, and round-trips', () => {
  const root = tmpDir('saved');
  const saved = savePlaybook(
    {
      name: 'demo.saved',
      description: 'Saved demo',
      triggers: ['save', 'demo'],
      vars: { who: 'world' },
      steps: [
        { name: 'Say', tool: 'shell.exec', args: { command: 'echo {{who}}' } },
        { tool: 'file.list', when: { var: 'who', equals: 'world' }, args: { path: '.' } },
      ],
    },
    { dir: root }
  );
  assert.equal(saved.id, 'demo.saved');
  assert.ok(fs.existsSync(saved.path));
  assert.equal(saved.skill.kind, 'playbook');
  assert.equal(saved.skill.vars.who.default, 'world');
  assert.equal(saved.skill.steps[1].when.equals, 'world');
  const reg = new SkillRegistry({ cwd: root, includeBuiltin: false, includeGlobal: false, env: {}, dirs: [root] });
  assert.equal(reg.get('demo.saved').description, 'Saved demo');
  assert.throws(() => savePlaybook({ name: 'demo.saved', description: 'again', steps: [{ tool: 'shell.exec' }] }, { dir: root }), /already exists/);
  const overwritten = savePlaybook(
    { name: 'demo.saved', description: 'again', steps: [{ tool: 'shell.exec' }] },
    { dir: root, overwrite: true }
  );
  assert.equal(overwritten.skill.description, 'again');
});

test('serializePlaybook rejects invalid ids and empty steps; supports id separate from name', () => {
  assert.throws(() => serializePlaybook({ id: 'bad id!', description: 'x', steps: [{ tool: 'file.list' }] }), /invalid skill id/);
  assert.throws(() => serializePlaybook({ name: 'ok', description: 'x', steps: [] }), /at least one step/);
  const { id, yaml } = serializePlaybook({
    id: 'my-skill',
    name: 'My Skill',
    description: 'desc',
    vars: { x: 'val' },
    steps: [{ tool: 'file.list', args: { path: '.' }, when: { var: 'x', equals: 'val' } }],
  });
  assert.equal(id, 'my-skill');
  assert.match(yaml, /name: My Skill/);
  assert.match(yaml, /id: my-skill/);
  const parsed = parsePlaybook(yaml, '/tmp/my-skill/skill.yaml', 'my-skill');
  assert.equal(parsed.name, 'My Skill');
  assert.equal(parsed.steps[0].when.equals, 'val');
});

test('learnPlaybook builds from a trace and installSkill copies directories or single files', () => {
  const root = tmpDir('learn');
  const saved = learnPlaybook(
    {
      name: 'learned_flow',
      description: 'From trace',
      trace: [
        { tool: 'shell.exec', args: { command: 'echo hi', nodeId: 'n1' }, ok: true },
        { tool: 'web.search', args: { query: 'x' }, status: 'error' },
      ],
    },
    { dir: path.join(root, 'skills') }
  );
  assert.equal(saved.skill.steps.length, 1);
  assert.equal(saved.skill.steps[0].args.nodeId, '{{nodeId}}');

  // install directory
  const srcDir = makeSkillDir(tmpDir('src'), 'my-skill', {
    md: SKILL_MD,
    files: { 'references/a.md': '# A' },
  });
  const installRoot = path.join(root, 'installed');
  const installed = installSkill(srcDir, { dir: installRoot });
  assert.equal(installed.id, 'my-skill');
  assert.ok(fs.existsSync(path.join(installRoot, 'my-skill', 'SKILL.md')));
  assert.ok(fs.existsSync(path.join(installRoot, 'my-skill', 'references', 'a.md')));
  assert.throws(() => installSkill(srcDir, { dir: installRoot }), /already exists/);
  installSkill(srcDir, { dir: installRoot, id: 'renamed', overwrite: true });
  assert.ok(fs.existsSync(path.join(installRoot, 'renamed', 'SKILL.md')));

  // install flat markdown file
  const flat = writeFile(path.join(tmpDir('flat'), 'review-notes.md'), '---\nname: Review\ndescription: review code\n---\nbody');
  const flatInstalled = installSkill(flat, { dir: installRoot });
  assert.equal(flatInstalled.id, 'review-notes');
  assert.ok(fs.existsSync(path.join(installRoot, 'review-notes', 'SKILL.md')));

  // install standalone yaml
  const yamlFile = writeFile(
    path.join(tmpDir('yaml'), 'skill.yaml'),
    'name: solo\nid: solo\ndescription: solo playbook\nsteps: [{ tool: file.list, args: { path: "." } }]\n'
  );
  const yamlInstalled = installSkill(yamlFile, { dir: installRoot, id: 'solo' });
  assert.equal(yamlInstalled.path, path.join(installRoot, 'solo', 'skill.yaml'));
  assert.equal(yamlInstalled.skill.kind, 'playbook');
});

/* ------------------------------------------------------------------ */
/* CLI                                                                 */
/* ------------------------------------------------------------------ */

test('CLI list/search/show/validate/dirs work with --skills-dir and --json', async () => {
  const cwd = tmpDir('cli');
  const custom = tmpDir('custom');
  makeSkillDir(custom, 'alpha', { md: SKILL_MD, files: { 'references/r.md': 'ref' } });

  const list = cliIo({ cwd, includeBuiltin: false, env: {} });
  assert.equal(await runSkillsCli(['list', '--skills-dir', custom, '--json'], list.io), 0);
  const listJson = JSON.parse(list.out);
  assert.equal(listJson.count, 1);
  assert.equal(listJson.skills[0].id, 'alpha');
  assert.equal(listJson.skills[0].kind, 'instructions');

  const search = cliIo({ cwd, includeBuiltin: false, env: {} });
  assert.equal(await runSkillsCli(['search', 'demo', '--skills-dir', custom], search.io), 0);
  assert.match(search.out, /alpha/);

  const show = cliIo({ cwd, includeBuiltin: false, env: {} });
  assert.equal(await runSkillsCli(['show', 'alpha', '--json', '--skills-dir', custom], show.io), 0);
  const showJson = JSON.parse(show.out);
  assert.match(showJson.body, /# Demo/);
  assert.deepEqual(showJson.files, ['references/r.md']);

  const showText = cliIo({ cwd, includeBuiltin: false, env: {} });
  assert.equal(await runSkillsCli(['show', 'alpha', '--skills-dir', custom], showText.io), 0);
  assert.match(showText.out, /id:\s+alpha/);
  assert.match(showText.out, /# Demo/);

  const runInstr = cliIo({ cwd, includeBuiltin: false, env: {} });
  assert.equal(await runSkillsCli(['run', 'alpha', '--skills-dir', custom], runInstr.io), 0);
  assert.match(runInstr.out, /# Demo/);
  assert.match(runInstr.out, /Supporting files: references\/r\.md/);

  const validate = cliIo({ cwd, includeBuiltin: false, env: {} });
  assert.equal(await runSkillsCli(['validate', '--json', '--skills-dir', custom], validate.io), 0);
  const valJson = JSON.parse(validate.out);
  assert.equal(valJson.ok, true);
  assert.equal(valJson.skills, 1);

  const dirs = cliIo({ cwd, includeBuiltin: false, env: {} });
  assert.equal(await runSkillsCli(['dirs', '--json', '--skills-dir', custom], dirs.io), 0);
  const dirsJson = JSON.parse(dirs.out);
  assert.equal(dirsJson.dirs.at(-1).dir, custom);

  const missing = cliIo({ cwd, includeBuiltin: false, env: {} });
  assert.equal(await runSkillsCli(['show', 'nope', '--skills-dir', custom], missing.io), 1);
  assert.match(missing.err, /no skill "nope"/);

  const help = cliIo({ cwd, includeBuiltin: false, env: {} });
  assert.equal(await runSkillsCli(['help'], help.io), 0);
  assert.match(help.out, /brain skill/);
});

test('CLI list without --skills-dir discovers repo skills from cwd and marks bad skills in validate', async () => {
  const badRoot = tmpDir('badcli');
  makeSkillDir(badRoot, 'broken', { yaml: 'name: broken\ndescription: x\nsteps: []\n' });
  const io = cliIo({ cwd: badRoot, includeBuiltin: false, env: {} });
  assert.equal(await runSkillsCli(['validate', '--json', '--skills-dir', badRoot], io.io), 1);
  const json = JSON.parse(io.out);
  assert.equal(json.ok, false);
  assert.equal(json.errors.length, 1);
});

test('CLI run resolves variables, plans by default, and executes locally with --execute', async () => {
  const cwd = tmpDir('clirun');
  const skillsRoot = path.join(cwd, 'my-skills');
  makeSkillDir(skillsRoot, 'demo.run', { yaml: DEMO_PLAYBOOK });

  const plan = cliIo({ cwd, includeBuiltin: false, env: {} });
  assert.equal(
    await runSkillsCli(['run', 'demo.run', '--var', 'message=hi there', '--var', 'loud=true', '--skills-dir', skillsRoot, '--json'], plan.io),
    0
  );
  const planJson = JSON.parse(plan.out);
  assert.equal(planJson.executed, false);
  assert.equal(planJson.steps[0].status, 'planned');
  assert.equal(planJson.steps[0].args.content, 'hi there!');
  assert.equal(planJson.steps[1].status, 'planned');
  assert.equal(planJson.steps[2].status, 'planned');
  assert.equal(path.normalize(planJson.steps[0].args.path), path.join(cwd, 'out.txt'));

  const exec = cliIo({ cwd, includeBuiltin: false, env: {} });
  assert.equal(
    await runSkillsCli(['run', 'demo.run', '--var', 'message=exec ok', '--execute', '--json', '--skills-dir', skillsRoot], exec.io),
    0
  );
  const execJson = JSON.parse(exec.out);
  assert.equal(execJson.executed, true);
  assert.equal(execJson.ok, true);
  assert.deepEqual(execJson.steps.map((s) => s.status), ['ok', 'ok', 'skipped']);
  assert.equal(execJson.steps[1].output.content, 'exec ok!');
  assert.equal(fs.readFileSync(path.join(cwd, 'out.txt'), 'utf8'), 'exec ok!');

  // text output + --cwd override + default task vars reachable
  const text = cliIo({ cwd, includeBuiltin: false, env: {} });
  assert.equal(await runSkillsCli(['run', 'demo.run', '--execute', '--skills-dir', skillsRoot], text.io), 0);
  assert.match(text.out, /demo\.run \(demo\.run\) — completed/);

  // missing required variable fails cleanly
  const reqRoot = path.join(cwd, 'req-skills');
  makeSkillDir(reqRoot, 'needs', {
    yaml: 'name: needs\ndescription: n\nvars:\n  thing: { required: true }\nsteps: [{ tool: shell.exec, args: { command: "echo {{thing}}" } }]\n',
  });
  const req = cliIo({ cwd, includeBuiltin: false, env: {} });
  assert.equal(await runSkillsCli(['run', 'needs', '--skills-dir', reqRoot], req.io), 1);
  assert.match(req.err, /requires variable "thing"/);
});

test('CLI learn from trace JSON and add install a skill, then list discovers it', async () => {
  const cwd = tmpDir('clilearn');
  const traceFile = writeFile(
    path.join(cwd, 'trace.json'),
    JSON.stringify([
      { tool: 'file.write', args: { path: 'from-trace.txt', content: 'learned' }, ok: true },
      { tool: 'file.read', args: { path: 'from-trace.txt' }, ok: true },
      { tool: 'shell.exec', args: { command: 'bad' }, status: 'error' },
    ])
  );
  const learned = cliIo({ cwd, includeBuiltin: false, env: {} });
  assert.equal(
    await runSkillsCli(
      ['learn', 'trace_flow', '--description', 'Learned from a trace', '--trace', 'trace.json', '--triggers', 'trace,learned', '--json'],
      learned.io
    ),
    0
  );
  const savedJson = JSON.parse(learned.out);
  assert.equal(savedJson.id, 'trace_flow');
  assert.equal(savedJson.path, path.join(cwd, '.brain', 'skills', 'trace_flow', 'skill.yaml'));
  assert.equal(savedJson.skill.stepCount, 2);

  const exec = cliIo({ cwd, includeBuiltin: false, env: {} });
  assert.equal(await runSkillsCli(['run', 'trace_flow', '--execute', '--json'], exec.io), 0);
  const execJson = JSON.parse(exec.out);
  assert.equal(execJson.ok, true);
  assert.equal(fs.readFileSync(path.join(cwd, 'from-trace.txt'), 'utf8'), 'learned');

  // add copies an outside skill into .brain/skills (and .opencode/skills when --dir is given)
  const outside = tmpDir('outside');
  const src = makeSkillDir(outside, 'external-skill', {
    md: '---\nname: External\ndescription: external skill\n---\nexternal body',
    files: { 'references/x.md': 'x' },
  });
  const added = cliIo({ cwd, includeBuiltin: false, env: {} });
  assert.equal(await runSkillsCli(['add', src, '--json'], added.io), 0);
  const addedJson = JSON.parse(added.out);
  assert.equal(addedJson.id, 'external-skill');
  assert.ok(fs.existsSync(path.join(cwd, '.brain', 'skills', 'external-skill', 'SKILL.md')));

  const addedOpen = cliIo({ cwd, includeBuiltin: false, env: {} });
  assert.equal(await runSkillsCli(['add', src, '--dir', '.opencode/skills'], addedOpen.io), 0);
  assert.ok(fs.existsSync(path.join(cwd, '.opencode', 'skills', 'external-skill', 'references', 'x.md')));

  const listed = cliIo({ cwd, includeBuiltin: false, env: {} });
  assert.equal(await runSkillsCli(['list', '--json'], listed.io), 0);
  const ids = JSON.parse(listed.out).skills.map((s) => s.id);
  assert.ok(ids.includes('trace_flow'));
  assert.ok(ids.includes('external-skill'));
});
