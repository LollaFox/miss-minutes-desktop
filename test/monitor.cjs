'use strict'

// All reads and writes in this test use two temporary fixture databases.
const assert = require('node:assert/strict')
const fs = require('node:fs')
const os = require('node:os')
const path = require('node:path')
const { DatabaseSync } = require('node:sqlite')
const { createMonitor } = require('../windows/monitor.cjs')

const root = fs.mkdtempSync(path.join(os.tmpdir(), 'minutes-monitor-'))
const stateFile = path.join(root, 'state_5.sqlite')
const historyFile = path.join(root, 'thread_history_1.sqlite')
let time = 1800000000
let registry, history, timer
let checks = 0, intervals = 0, opens = 0
const states = []

class TestDB extends DatabaseSync {
  constructor(file, flags) {
    assert.ok([stateFile, historyFile].includes(file))
    assert.equal(flags.readOnly, true)
    assert.equal(flags.allowExtension, false)
    super(file, flags)
    opens++
  }
  prepare(sql) {
    assert.equal(super.prepare('PRAGMA query_only').get().query_only, 1)
    assert.equal(super.prepare('PRAGMA trusted_schema').get().trusted_schema, 0)
    assert.match(sql, /^\s*SELECT /)
    assert.doesNotMatch(sql, /\*|text|title|body|payload|prompt|output/i)
    return super.prepare(sql)
  }
}
const monitor = createMonitor(state => states.push(state), {
  root,
  Database: TestDB,
  now: () => time,
  setInterval(fn, ms) {
    assert.equal(ms, 850)
    assert.equal(timer, undefined)
    intervals++
    timer = fn
    return 1
  },
  clearInterval(id) {
    assert.equal(id, 1)
    timer = undefined
  }
})

function expect(state, step = 1) {
  const count = states.length
  const old = states.at(-1)
  time += step
  timer()
  assert.equal(states.at(-1), state, 'snapshot ' + (checks + 1))
  assert.equal(states.length, count + Number(state !== old))
  checks++
}
function touch() {
  // Windows may keep write times unchanged while SQLite writers are open.
  if (process.platform === 'win32') fs.utimesSync(historyFile, time, time)
}
function add(id, status = 'inProgress', source = 'vscode', archived = 0, ago = 0, turn = 1) {
  const at = time - ago
  registry.prepare('INSERT OR REPLACE INTO threads VALUES (?,?,?,?)').run(id, archived, source, at)
  const ended = status === 'completed' || status === 'failed' ? at : null
  history.prepare('INSERT INTO thread_turns VALUES (?,?,?,?,?,?)').run(id, id + turn, status, at, ended, turn)
  touch()
}
function finish(id, state) {
  history.prepare('UPDATE thread_turns SET status=?, completed_at=? WHERE thread_id=?').run(state, time, id)
  touch()
}
function mutate(sql) {
  history.exec(sql)
  touch()
}

try {
  const unsupported = createMonitor(state => states.push(state), { root, Database: null })
  unsupported.start()
  unsupported.start()
  unsupported.stop()
  assert.deepEqual(states.splice(0), ['idle'])

  monitor.start()
  monitor.start()
  assert.equal(intervals, 1)
  assert.deepEqual(states, ['idle'])
  assert.deepEqual(fs.readdirSync(root), [])
  registry = new DatabaseSync(stateFile)
  history = new DatabaseSync(historyFile)
  for (const db of [registry, history]) db.exec('PRAGMA journal_mode=WAL; PRAGMA wal_autocheckpoint=0;')
  registry.exec(`
    CREATE TABLE threads(id TEXT PRIMARY KEY, archived INTEGER, source TEXT, updated_at INTEGER);
    CREATE INDEX idx_threads_updated_at ON threads(updated_at);
  `)
  history.exec(`
    CREATE TABLE thread_turns(thread_id TEXT, turn_id TEXT, status TEXT, started_at INTEGER, completed_at INTEGER, rollout_ordinal INTEGER);
    CREATE INDEX idx_thread_turns_page ON thread_turns(thread_id, rollout_ordinal);
    CREATE TABLE thread_items(thread_id TEXT, turn_id TEXT, item_type TEXT, completed_at_ms INTEGER, rollout_ordinal INTEGER);
    CREATE INDEX idx_thread_items_by_turn_page ON thread_items(thread_id, turn_id, rollout_ordinal);
  `)
  add('early', 'completed')
  add('stale', 'inProgress', 'cli', 0, 480)
  add('old', 'inProgress', 'cli', 0, 4000)
  add('archived', 'inProgress', 'cli', 1)
  add('child', 'inProgress', 'subagent')
  expect('idle')
  add('a')
  expect('work')
  add('b', 'active', 'cli')
  expect('work')
  finish('a', 'completed')
  expect('work')
  mutate("INSERT INTO thread_items VALUES ('b','b1','requestUserInput',NULL,10)")
  expect('waiting')
  mutate('UPDATE thread_items SET completed_at_ms=123')
  expect('work')
  mutate("INSERT INTO thread_items VALUES ('b','b1','sleep',NULL,11)")
  expect('idle')
  finish('b', 'interrupted')
  expect('idle')
  add('c', 'waitingForApproval')
  expect('waiting')
  finish('c', 'failed')
  expect('failed')
  expect('idle', 5)
  add('c', 'running', 'chatgpt', 0, 0, 2)
  expect('work')
  expect('work', 8)
  expect('work', 6)
  finish('c', 'completed')
  expect('review')
  expect('idle', 4)
  add('c', 'in_progress', '{"custom":"chatgpt"}', 0, 0, 3)
  expect('work')
  expect('idle', 300)
  registry.prepare('UPDATE threads SET updated_at=? WHERE id=?').run(time * 1000, 'c')
  touch()
  expect('work')
  finish('c', 'completed')
  expect('review')
  expect('idle', 4)
  add('lock')
  expect('work')
  expect('work', 7)
  mutate('ALTER TABLE thread_turns RENAME TO offline')
  expect('work')
  expect('work', 2)
  mutate('ALTER TABLE offline RENAME TO thread_turns')
  expect('work')
  mutate('ALTER TABLE thread_turns RENAME TO offline')
  expect('work')
  expect('idle', 5)
  mutate('ALTER TABLE offline RENAME TO thread_turns')
  expect('work')
  finish('lock', 'interrupted')
  expect('idle')
  mutate('DROP TABLE thread_items')
  add('last')
  expect('work')
  const oldTimer = timer
  const oldOpens = opens
  const before = states.length
  monitor.stop()
  monitor.stop()
  finish('last', 'completed')
  assert.equal(timer, undefined)
  oldTimer()
  assert.equal(opens, oldOpens)
  assert.equal(states.length, before)
  monitor.start()
  assert.equal(intervals, 2)
  assert.equal(states.at(-1), 'idle')
  assert.equal(opens, oldOpens + 2)
  assert.ok(states.every(s => ['idle', 'work', 'waiting', 'failed', 'review'].includes(s)))
  console.log('Pass:', checks, 'simulated snapshots, WAL, concurrent tasks, startup, errors, stop and restart')
} finally {
  monitor.stop()
  history?.close()
  registry?.close()
  fs.rmSync(root, { recursive: true, force: true, maxRetries: 3 })
}
