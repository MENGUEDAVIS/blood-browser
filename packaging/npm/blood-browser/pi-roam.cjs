'use strict';
const fs = require('node:fs');
const path = require('node:path');
const { homedir } = require('node:os');
const { randomUUID } = require('node:crypto');
const { spawnSync } = require('node:child_process');
const { isDeepStrictEqual } = require('node:util');

const name = 'blood-browser';
const object = v => v !== null && typeof v === 'object' && !Array.isArray(v);
const entry = (bin, browse) => ({
  description: 'Managed by blood-browser mcp install pi-roam',
  command: bin,
  args: ['mcp', '--tools', browse ? 'tabs,tree,goto,extract' : 'tabs,tree'],
});

// Never start a command from the config file. Probe our own package directly.
function probe(bin, args) {
  const requests = [
    { id: 1, method: 'initialize', params: { protocolVersion: '2025-11-25', capabilities: {},
      clientInfo: { name: 'blood-browser-doctor', version: '1' } } },
    { method: 'notifications/initialized', params: {} },
    { id: 2, method: 'tools/list', params: {} },
  ];
  const input = requests.map(r => JSON.stringify({ jsonrpc: '2.0', ...r }) + '\n').join('');
  const result = spawnSync(bin, args, { input, encoding: 'utf8', timeout: 5000, killSignal: 'SIGKILL' });
  if (result.status !== 0) throw Error('MCP startup failed or timed out.');
  try {
    const replies = result.stdout.trim().split('\n').map(line => JSON.parse(line));
    const tools = replies.find(r => r.id === 2).result.tools.map(t => t.name);
    if (replies.find(r => r.id === 1).result.protocolVersion &&
        isDeepStrictEqual(tools.sort(), args[2].split(',').sort())) return;
  } catch {}
  throw Error('MCP discovery failed or listed unexpected tools.');
}

function read(file) {
  const stat = fs.lstatSync(file, { throwIfNoEntry: false });
  if (!stat) return null;
  if (!stat.isFile() || stat.nlink !== 1 || stat.uid !== process.getuid())
    throw Error('Expected a regular, single-link mcp.json owned by this user.');
  return fs.readFileSync(file);
}

function decode(bytes) {
  if (!bytes) return {};
  try {
    const text = new TextDecoder('utf-8', { fatal: true }).decode(bytes);
    const config = JSON.parse(text);
    // Reject duplicate keys and numbers that cannot round-trip through JS.
    const tokens = text.match(/"(?:[^"\\]|\\.)*"\s*:?|-?\d+(?:\.\d+)?(?:[eE][+-]?\d+)?/g) || [];
    const keyCount = tokens.filter(t => t.endsWith(':')).length;
    const normalized = JSON.stringify(config);
    const newKeys = normalized.match(/"(?:[^"\\]|\\.)*":?/g) || [];
    if (object(config) && keyCount === newKeys.filter(t => t.endsWith(':')).length &&
        tokens.every(t => t.startsWith('"') || JSON.stringify(Number(t)) === t)) return config;
  } catch {}
  throw Error('Cannot safely edit mcp.json. Check JSON syntax, duplicate keys and numeric precision.');
}

function save(file, before, config) {
  const tmp = file + '.' + randomUUID();
  const backup = tmp + '.bak';
  const fd = fs.openSync(tmp, 'wx', 0o600);
  try {
    try {
      fs.writeFileSync(fd, JSON.stringify(config, null, 2) + '\n');
      fs.fsyncSync(fd);
    } finally { fs.closeSync(fd); }
    if (!isDeepStrictEqual(read(file), before)) throw Error('Configuration changed. Retry.');
    if (before) {
      fs.writeFileSync(backup, before, { flag: 'wx', mode: 0o600 });
      console.log('Backup:', backup);
      fs.renameSync(tmp, file);
    } else {
      fs.linkSync(tmp, file);
    }
  } finally { fs.rmSync(tmp, { force: true }); }
}

module.exports = function configure(bin, action, flags) {
  if (process.platform === 'win32') throw Error('Run on a Linux or macOS Pi host.');
  const browse = flags.includes('--browse');
  if (flags.some(f => f !== '--dry-run' && !(action === 'install' && f === '--browse')) ||
      (action === 'doctor' && flags.length)) throw Error('Unexpected Pi Roam option.');
  const dir = path.join(homedir(), '.config', 'pi');
  const file = path.join(dir, 'mcp.json');
  const before = read(file);
  const config = decode(before);
  if (!Object.hasOwn(config, 'mcpServers')) config.mcpServers = {};
  const servers = config.mcpServers;
  if (!object(servers)) throw Error('Expected an mcpServers object.');
  const exists = Object.hasOwn(servers, name);
  if (exists && ![false, true].some(b => isDeepStrictEqual(servers[name], entry(bin, b))))
    throw Error('Existing blood-browser entry differs. Review it manually.');
  if (action === 'uninstall') {
    if (!exists) return console.log('Already absent.');
    delete servers[name];
  } else {
    if (Object.keys(servers).some(k => k !== name && k.replace(/[^a-zA-Z0-9]+/g, '_') === 'blood_browser'))
      throw Error('Another server uses the blood_browser alias.');
    if (action === 'doctor' && !exists) throw Error('No blood-browser registration.');
    if (action === 'install' && bin.split(path.sep).includes('_npx'))
      throw Error('Use a persistent npm install, not the temporary npx cache.');
    const next = action === 'doctor' ? servers[name] : entry(bin, browse);
    probe(bin, next.args);
    if (action === 'doctor') return console.log('Local MCP OK:', next.args[2], '(Pi session not checked)');
    if (isDeepStrictEqual(servers[name], next)) return console.log('Already configured.');
    servers[name] = next;
  }
  if (flags.includes('--dry-run')) return console.log('Would', action, name, 'in', file);
  fs.mkdirSync(dir, { recursive: true, mode: 0o700 });
  const lock = file + '.blood-browser.lock';
  fs.closeSync(fs.openSync(lock, 'wx', 0o600));
  try { save(file, before, config); } finally { fs.unlinkSync(lock); }
  console.log('Updated', file);
};
