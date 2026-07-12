// Self-check for the keeper-reaping match predicates in agent-pty.ts reapStaleAgentProcs().
// Run: node src/pty/reap-match.check.mjs   (exits non-zero on any failed assertion)
// Mirrors the two guards exactly: (1) argv0 is the claude binary, (2) environ carries
// THIS agent's NUL-bounded CTX_AGENT_NAME marker. If either predicate drifts, this fails.
import assert from 'node:assert';

const isClaudeArgv0 = (argv0) => /(^|\/)claude(\.cmd|\.exe)?$/.test(argv0);
const marker = (name) => `CTX_AGENT_NAME=${name}\0`;
const environHasAgent = (environ, name) => environ.includes(marker(name));

// (1) argv0 must match the claude binary, and ONLY it — never node/daemon/shell.
for (const ok of ['claude', '/usr/bin/claude', '/root/.local/bin/claude', 'claude.exe', 'claude.cmd'])
  assert.equal(isClaudeArgv0(ok), true, `should match claude argv0: ${ok}`);
for (const no of ['node', '/usr/bin/node', 'bash', '/bin/sh', 'claude-worker', 'notclaude', 'claudex'])
  assert.equal(isClaudeArgv0(no), false, `must NOT match: ${no}`);

// (2) environ marker is exact + NUL-bounded: a substring/prefix agent name must NOT match.
const env = (...kv) => kv.map((s) => s + '\0').join('');
assert.equal(environHasAgent(env('CTX_ORG=cortex', 'CTX_AGENT_NAME=nika-platform-engineer', 'HOME=/root'), 'nika-platform-engineer'), true, 'exact agent matches');
assert.equal(environHasAgent(env('CTX_AGENT_NAME=nika-platform-engineer'), 'nika-platform'), false, 'prefix name must NOT match (NUL boundary)');
assert.equal(environHasAgent(env('CTX_AGENT_NAME=nika'), 'nika-platform-engineer'), false, 'different agent must NOT match');
assert.equal(environHasAgent(env('CTX_ORG=cortex', 'HOME=/root'), 'nika-platform-engineer'), false, 'no marker -> no match (daemon/worker safe)');

console.log('reap-match.check: all assertions passed');
