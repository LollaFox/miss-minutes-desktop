'use strict'

// Keep the local indexes in the main process. Only a short animation state
// crosses the callback boundary. Never query a transcript or tool payload.
const fs = require('node:fs')
const os = require('node:os')
const path = require('node:path')

const STALE = 45 * 60
const PENDING = new Set(['requestUserInput', 'approvalRequest', 'permissionRequest', 'requestApproval'])
const seconds = value => value > 1e10 ? value / 1000 : Number(value)

function classify(value) {
  switch (value) {
    case 'inProgress': case 'in_progress': case 'running': case 'active': return 'work'
    case 'waiting': case 'waitingForApproval': case 'waitingForUserInput': case 'needsInput': return 'waiting'
    case 'completed': return 'review'
    case 'failed': case 'error': return 'failed'
    default: return 'idle'
  }
}

function stamp(file) {
  const st = fs.lstatSync(file, { bigint: true, throwIfNoEntry: false })
  if (!st) return ''
  if (!st.isFile()) throw new Error('Unsupported index file')
  return [st.ino, st.size, st.mtimeNs].join(':')
}

function snapshot(Database, files, now) {
  // Read the live WAL view. An immutable connection would miss active turns.
  const connections = []
  try {
    for (const file of files) {
      stamp(file + '-shm')
      const db = new Database(file, { readOnly: true, timeout: 9, allowExtension: false })
      connections.push(db)
      db.exec('PRAGMA query_only = ON; PRAGMA trusted_schema = OFF; PRAGMA temp_store = MEMORY;')
    }
    const [registry, history] = connections
    const threads = registry.prepare(`
      SELECT id, updated_at FROM (
        SELECT id, updated_at, source, archived FROM threads
        WHERE updated_at >= ? ORDER BY updated_at DESC LIMIT 192
      ) WHERE archived=0 AND source IN ('vscode','cli','chatgpt','{"custom":"chatgpt"}','{"custom":"atlas"}')
    `).all(Math.floor(now - STALE))
    const latest = history.prepare(`
      SELECT turn_id, status, started_at, completed_at FROM thread_turns
      WHERE thread_id=? ORDER BY rollout_ordinal DESC LIMIT 1
    `)
    let action
    try {
      action = history.prepare(`
        SELECT item_type, completed_at_ms IS NULL AS pending FROM thread_items
        WHERE thread_id=? AND turn_id=? ORDER BY rollout_ordinal DESC LIMIT 1
      `)
    } catch {
      // Some index versions only have per-turn state.
    }

    const turns = new Map()
    for (const thread of threads) {
      const updated = seconds(thread.updated_at)
      if (!(updated >= now - STALE && updated <= now + 15)) continue
      const row = latest.get(thread.id)
      if (!row) continue
      const started = seconds(row.started_at)
      if (!(started >= now - 86400 && started <= now + 15)) continue
      let state = classify(row.status)
      if (state === 'work' && action) {
        const item = action.get(thread.id, row.turn_id)
        if (item?.pending && PENDING.has(item.item_type)) state = 'waiting'
        if (item?.pending && item.item_type === 'sleep') state = 'idle'
      }
      turns.set(thread.id, { id: row.turn_id, updated, state, ended: seconds(row.completed_at) })
    }
    return turns
  } finally {
    for (const db of connections) {
      try { db.close() } catch { /* no persistent handle retained */ }
    }
  }
}

function reader(root, Database) {
  const files = ['state_5.sqlite', 'thread_history_1.sqlite'].map(file => path.join(root, file))
  const paths = files.flatMap(file => [file, file + '-wal'])
  // Windows can defer last-write timestamps on open handles. Limit the extra
  // lag with a periodic refresh even if the database/WAL stamps stand still.
  const refresh = process.platform === 'win32' ? 3 : 15
  let stamps, firstFailure, reaction
  let lastPoll = -Infinity, lastGood = -Infinity, startupFloor = -Infinity
  let turns = new Map()

  return function read(now) {
    const resumed = now < lastPoll || now - lastPoll > 12
    if (resumed) {
      let recent = 180
      try { recent = Math.min(recent, os.uptime()) } catch { /* restricted host */ }
      startupFloor = now - recent
    }
    lastPoll = now
    try {
      const marks = paths.map(stamp)
      const key = marks.join('|')
      if (!marks[0] || !marks[2]) throw new Error('Missing index')
      if (resumed || key !== stamps || firstFailure != null || now - lastGood >= refresh) {
        const next = snapshot(Database, files, now)
        if (stamps == null || resumed) {
          reaction = undefined
        } else {
          let terminal
          for (const [thread, turn] of next) {
            if (turn.state !== 'review' && turn.state !== 'failed') continue
            if (!(turn.ended >= now - 6 && turn.ended <= now + 2)) continue
            const previous = turns.get(thread)
            if (previous ? previous.id === turn.id && previous.state === turn.state : turn.ended <= lastGood) continue
            if (!terminal || turn.ended > terminal.ended) terminal = turn
          }
          if (terminal) reaction = { state: terminal.state, until: now + (terminal.state === 'failed' ? 5 : 4) }
        }
        turns = next
        stamps = key
        firstFailure = undefined
        lastGood = now
      }
    } catch {
      // A brief lock should not interrupt a reading animation.
      if (resumed || firstFailure == null) firstFailure = now
      if (resumed || now - firstFailure >= 4) {
        turns.clear()
        stamps = reaction = undefined
      }
    }

    let working = false
    for (const turn of turns.values()) {
      if (turn.updated < Math.max(startupFloor, now - STALE)) continue
      if (turn.state === 'waiting') {
        reaction = undefined
        return 'waiting'
      }
      if (turn.state === 'work') working = true
    }
    if (working) {
      reaction = undefined
      return 'work'
    }
    if (reaction && now < reaction.until) return reaction.state
    reaction = undefined
    return 'idle'
  }
}

function sqlite() {
  try { return require('node:sqlite').DatabaseSync } catch { return null }
}

function createMonitor(onStatus, options = {}) {
  const now = options.now ?? (() => Date.now() / 1000)
  let active = false, timer, read, last

  function poll() {
    if (!active) return
    const state = read ? read(now()) : 'idle'
    if (state === last) return
    last = state
    onStatus(state)
  }

  function start() {
    if (active) return
    active = true
    const custom = process.env.CODEX_HOME || ''
    const root = options.root ?? (path.isAbsolute(custom) ? custom : path.join(os.homedir(), '.codex'))
    const Database = options.Database === undefined ? sqlite() : options.Database
    if (Database && path.isAbsolute(root) && !(process.platform === 'win32' && /^[\\/]{2}/.test(root))) {
      read = reader(root, Database)
      timer = (options.setInterval ?? setInterval)(poll, 850)
      timer?.unref?.()
    }
    poll()
  }

  function stop() {
    if (timer != null) (options.clearInterval ?? clearInterval)(timer)
    active = false
    timer = read = last = undefined
  }

  return { start, stop }
}

module.exports = { createMonitor }
