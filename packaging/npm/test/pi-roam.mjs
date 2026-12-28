// node --test packaging/npm/test/pi-roam.mjs with BB_LAUNCHER pointing to an installed launcher.cjs.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import os from 'node:os';
import { spawnSync } from 'node:child_process';

function fixture(t, initial) {
  const home = fs.mkdtempSync(path.join(os.tmpdir(), 'pi test '));
  t.after(() => fs.rmSync(home, { recursive: true, force: true }));
  const dir = path.join(home, '.config/pi');
  const file = path.join(dir, 'mcp.json');
  if (initial !== undefined) {
    fs.mkdirSync(dir, { recursive: true });
    fs.writeFileSync(file, initial);
  }
  function run(action, ...flags) {
    const r = spawnSync(process.execPath, [process.env.BB_LAUNCHER, 'mcp', action, 'pi-roam', ...flags],
      { encoding: 'utf8', env: { ...process.env, HOME: home }, timeout: 10000 });
    assert.equal(r.status, 0, r.stderr);
    return r.stdout;
  }
  return { dir, file, run, read: () => JSON.parse(fs.readFileSync(file)) };
}

test('fresh home, dry run, probe, unchanged retries, explicit navigation and removal', t => {
  const { dir, file, run, read } = fixture(t);
  run('install', '--dry-run');
  assert.ok(!fs.existsSync(dir));
  run('install');
  assert.equal(fs.statSync(file).mode & 0o777, 0o600);
  assert.match(run('doctor'), /tabs,tree/);
  run('install');
  assert.deepEqual(fs.readdirSync(dir), ['mcp.json']);
  run('install', '--browse');
  assert.match(run('doctor'), /tabs,tree,goto,extract/);
  run('uninstall', '--dry-run');
  assert.ok(read().mcpServers['blood-browser']);
  run('uninstall');
  run('uninstall');
  assert.deepEqual(read().mcpServers, {});
});

test('keeps other entries and a private byte-for-byte backup', t => {
  const original = '{"mcpServers":{"other":{"command":"keep"}},"value":"private"}';
  const { dir, run, read } = fixture(t, original);
  assert.ok(!run('install').includes('private'));
  const backup = path.join(dir, fs.readdirSync(dir).find(n => n.endsWith('.bak')));
  assert.equal(fs.readFileSync(backup, 'utf8'), original);
  assert.equal(fs.statSync(backup).mode & 0o777, 0o600);
  run('uninstall');
  assert.deepEqual(read(), JSON.parse(original));
});

for (const [label, raw] of Object.entries({
  invalid: '{', array: '[]', duplicate: '{"x":1,"x":2}', precision: '{"x":9007199254740993}',
  conflict: '{"mcpServers":{"blood-browser":{"command":"keep"}}}',
  alias: '{"mcpServers":{"blood_browser":{}}}', invalidServers: '{"mcpServers":[]}',
})) test('refuses ' + label, t => {
  const { file, run } = fixture(t, raw);
  assert.throws(() => run('install'), /Cannot safely|Existing blood-browser|alias|Expected an mcpServers/);
  assert.equal(fs.readFileSync(file, 'utf8'), raw);
});

test('refuses symlinks', t => {
  const { file, run } = fixture(t, '{}');
  fs.renameSync(file, file + '.original');
  fs.symlinkSync(file + '.original', file);
  assert.throws(() => run('install'), /single-link/);
  assert.equal(fs.readFileSync(file + '.original', 'utf8'), '{}');
});

test('doctor and uninstall leave an unrelated command untouched', t => {
  const initial = '{"mcpServers":{"blood-browser":{"command":"manual"}}}';
  const { run, file } = fixture(t, initial);
  for (const action of ['doctor', 'uninstall']) assert.throws(() => run(action), /Review it manually/);
  assert.equal(fs.readFileSync(file, 'utf8'), initial);
});

test('rejects unknown flags before touching the home directory', t => {
  const { run, dir } = fixture(t);
  assert.throws(() => run('install', '--force'), /Unexpected Pi Roam option/);
  assert.ok(!fs.existsSync(dir));
});
