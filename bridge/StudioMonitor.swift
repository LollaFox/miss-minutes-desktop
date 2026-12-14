// Miss Minutes — local, opt-out activity bridge for Codex on macOS.
// SQLite is opened read-only. No transcript, command, prompt, title, project,
// login data, or tool result is queried. Only a status string leaves this file.
import Foundation
import SQLite3
import Darwin

/// Detect activity over the private local index without installing hooks or
/// touching client settings. Every query is short lived, including during WAL
/// rotation. The app works in manual mode if these indexes are unavailable.
final class StudioMonitor {
    private let onStatus: (String) -> Void
    private let root: URL
    private var timer: DispatchSourceTimer?
    private var generation: UInt = 0
    private let worker = DispatchQueue(label: "io.github.kosliin.missminutes.turn-state", qos: .utility)

    convenience init(onStatus: @escaping (String) -> Void) {
        let custom = ProcessInfo.processInfo.environment["CODEX_HOME"] ?? ""
        let home = custom.hasPrefix("/") ? URL(fileURLWithPath: custom, isDirectory: true)
            : FileManager.default.homeDirectoryForCurrentUser.appendingPathComponent(".codex", isDirectory: true)
        self.init(root: home, onStatus: onStatus)
    }

    init(root: URL, onStatus: @escaping (String) -> Void) {
        self.root = root
        self.onStatus = onStatus
    }

    // These methods belong to the same main-thread lifecycle as the pet panel.
    func start() {
        guard timer == nil else { return }
        generation &+= 1
        let token = generation
        let source = DispatchSource.makeTimerSource(queue: worker)
        let reader = StudioActivitySource(root: root)
        var last: String?
        source.setEventHandler { [weak self] in
            let state = reader.status(at: Date().timeIntervalSince1970)
            guard state != last else { return }
            last = state
            DispatchQueue.main.async { [weak self] in
                guard let self = self, self.timer != nil, self.generation == token else { return }
                self.onStatus(state)
            }
        }
        source.schedule(deadline: .now(), repeating: .milliseconds(850), leeway: .milliseconds(125))
        timer = source
        source.resume()
    }

    func stop() {
        generation &+= 1
        timer?.cancel()
        timer = nil
    }

    deinit { timer?.cancel() }
}

private enum StudioReadError: Error { case unavailable }

/// We intentionally use SQLite's live WAL view instead of immutable=1, which
/// would ignore recent activity. Never CREATE a database, ATTACH other files,
/// run migrations, make checkpoint requests, or wait for the client to unlock.
private final class StudioIndex {
    private let handle: OpaquePointer

    init(_ file: URL) throws {
        var candidate: OpaquePointer?
        let flags = SQLITE_OPEN_READONLY | SQLITE_OPEN_NOMUTEX | SQLITE_OPEN_NOFOLLOW
        guard sqlite3_open_v2(file.path, &candidate, flags, nil) == SQLITE_OK,
              let connection = candidate, sqlite3_db_readonly(connection, "main") == 1 else {
            if let candidate = candidate { sqlite3_close_v2(candidate) }
            throw StudioReadError.unavailable
        }
        handle = connection
        sqlite3_busy_timeout(handle, 9)
        sqlite3_exec(handle, "PRAGMA query_only=ON; PRAGMA trusted_schema=OFF; PRAGMA temp_store=MEMORY;", nil, nil, nil)
    }
    deinit { sqlite3_close_v2(handle) }
    func statement(_ sql: String) throws -> OpaquePointer {
        var statement: OpaquePointer?
        guard sqlite3_prepare_v2(handle, sql, -1, &statement, nil) == SQLITE_OK, let st = statement else {
            throw StudioReadError.unavailable
        }
        return st
    }
}

private struct StudioTurn: Equatable {
    let id: String
    let state: String
    let updated: TimeInterval
    let ended: TimeInterval
    var busy: Bool { state == "work" || state == "waiting" }
}

private struct StudioFileStamp: Equatable {
    var ino: UInt64 = 0
    var length: Int64 = 0
    var seconds: Int = 0
    var nanos: Int = 0
    init(_ path: String) {
        var info = stat()
        if lstat(path, &info) == 0, (info.st_mode & S_IFMT) == S_IFREG {
            ino = UInt64(info.st_ino)
            length = info.st_size
            seconds = info.st_mtimespec.tv_sec
            nanos = info.st_mtimespec.tv_nsec
        }
    }
}

/// All state is in memory and lives only until the watcher is stopped.
/// Internal visibility allows exercising real SQLite and synthetic timelines
/// with the test driver, independently of the window or web view.
final class StudioActivitySource {
    private let threadsFile: URL
    private let turnsFile: URL
    private let files: [String]
    private var stamps: [StudioFileStamp]?
    private var firstFailure: TimeInterval?
    private var lastGood = -Double.infinity
    private var lastPoll = -Double.infinity
    private var startupFloor = -Double.infinity
    private var turns = [String: StudioTurn]()
    private var reaction: (state: String, until: TimeInterval)?
    private static let staleAfter: TimeInterval = 45 * 60
    private static let maxRun: TimeInterval = 24 * 3600
    private static let transient = unsafeBitCast(-1, to: sqlite3_destructor_type.self)

    init(root: URL) {
        threadsFile = root.appendingPathComponent("state_5.sqlite")
        turnsFile = root.appendingPathComponent("thread_history_1.sqlite")
        files = [threadsFile.path, turnsFile.path].flatMap { [$0, $0 + "-wal"] }
    }

    private static func value(_ st: OpaquePointer, _ i: Int32) -> String {
        guard let s = sqlite3_column_text(st, i) else { return "" }
        return String(cString: s)
    }

    private static func bind(_ st: OpaquePointer, _ index: Int32, _ id: String) {
        sqlite3_bind_text(st, index, id, -1, transient)
    }

    private static func classification(_ raw: String) -> String {
        switch raw {
        case "inProgress", "in_progress", "running", "active": return "work"
        case "waiting", "waitingForApproval", "waitingForUserInput", "needsInput": return "waiting"
        case "completed": return "review"
        case "failed", "error": return "failed"
        default: return "idle" // Includes cancelled and interrupted turns.
        }
    }

    private static func seconds(_ raw: Int64) -> TimeInterval {
        return raw > 10_000_000_000 ? Double(raw) / 1_000 : Double(raw)
    }

    private func snapshot(_ now: TimeInterval) throws -> [String: StudioTurn] {
        let registry = try StudioIndex(threadsFile)
        let history = try StudioIndex(turnsFile)
        // The inner LIMIT caps work even for very old and large installations.
        // Explicitly exclude spawned agents so an individual agent completing
        // its job cannot make the main character leave the reading animation.
        let recent = try registry.statement("""
          SELECT id, updated_at FROM (
              SELECT id, updated_at, source, archived FROM threads
              WHERE updated_at >= ?1 ORDER BY updated_at DESC LIMIT 192
          ) WHERE archived=0 AND source IN ('vscode','cli','chatgpt','{"custom":"chatgpt"}','{"custom":"atlas"}')
          """)
        defer { sqlite3_finalize(recent) }
        sqlite3_bind_int64(recent, 1, Int64(now - Self.staleAfter))
        let latest = try history.statement("""
          SELECT turn_id, status, started_at, completed_at FROM thread_turns
          WHERE thread_id=?1 ORDER BY rollout_ordinal DESC LIMIT 1
          """)
        defer { sqlite3_finalize(latest) }
        let action = try? history.statement("""
          SELECT item_type, completed_at_ms IS NULL FROM thread_items
          WHERE thread_id=?1 AND turn_id=?2 ORDER BY rollout_ordinal DESC LIMIT 1
          """)
        defer { if let action = action { sqlite3_finalize(action) } }
        var result = [String: StudioTurn]()
        var row = sqlite3_step(recent)
        while row == SQLITE_ROW {
            let thread = Self.value(recent, 0)
            let updated = Self.seconds(sqlite3_column_int64(recent, 1))
            sqlite3_reset(latest)
            Self.bind(latest, 1, thread)
            let status = sqlite3_step(latest)
            if status == SQLITE_ROW {
                let turn = Self.value(latest, 0)
                let started = Self.seconds(sqlite3_column_int64(latest, 2))
                let end = Self.seconds(sqlite3_column_int64(latest, 3))
                var state = Self.classification(Self.value(latest, 1))
                if started <= now + 15 && started >= now - Self.maxRun && updated <= now + 15 {
                    if state == "work", let action = action {
                        sqlite3_reset(action)
                        Self.bind(action, 1, thread)
                        Self.bind(action, 2, turn)
                        if sqlite3_step(action) == SQLITE_ROW, sqlite3_column_int(action, 1) != 0 {
                            switch Self.value(action, 0) {
                            case "requestUserInput", "approvalRequest", "permissionRequest", "requestApproval":
                                state = "waiting"
                            case "sleep": state = "idle"
                            default: break
                            }
                        }
                    }
                    result[thread] = StudioTurn(id: turn, state: state, updated: updated, ended: end)
                }
            } else if status != SQLITE_DONE {
                throw StudioReadError.unavailable
            }
            row = sqlite3_step(recent)
        }
        if row != SQLITE_DONE { throw StudioReadError.unavailable }
        return result
    }

    func status(at now: TimeInterval) -> String {
        let resumed = now - lastPoll > 12 || now < lastPoll
        if resumed {
            // After opening the companion or waking the computer, wait for
            // fresh activity before trusting an old leftover in-progress turn.
            startupFloor = now - min(180, ProcessInfo.processInfo.systemUptime)
        }
        lastPoll = now
        let stamp = files.map { StudioFileStamp($0) }
        let age = now - lastGood
        // Four stat calls per tick when idle. Read a bounded metadata snapshot
        // on DB change or on a periodic refresh, even if mtime was preserved.
        if firstFailure != nil || stamp != stamps || age >= 15 || resumed {
            do {
                let next = try snapshot(now)
                let cold = stamps == nil || resumed
                if cold {
                    reaction = nil
                } else {
                    let terminal = next.filter { pair in
                        let value = pair.value
                        guard value.state == "review" || value.state == "failed",
                              value.ended >= now - 6, value.ended <= now + 2 else { return false }
                        guard let previous = turns[pair.key] else { return value.ended > lastGood }
                        return previous.id != value.id || previous.state != value.state
                    }.values.max { $0.ended < $1.ended }
                    if let terminal = terminal {
                        reaction = (terminal.state, now + (terminal.state == "failed" ? 5 : 4))
                    }
                }
                turns = next
                stamps = stamp
                firstFailure = nil
                lastGood = now
            } catch {
                // Brief WAL locks should not flash idle. Never retry in a loop.
                if firstFailure == nil || resumed { firstFailure = now }
                if resumed || now - (firstFailure ?? now) >= 4 {
                    turns.removeAll()
                    reaction = nil
                    stamps = nil
                }
            }
        }
        let active = turns.values.filter { $0.busy && $0.updated >= max(startupFloor, now - Self.staleAfter) }
        if !active.isEmpty {
            reaction = nil
            return active.contains(where: { $0.state == "waiting" }) ? "waiting" : "work"
        }
        if let r = reaction, now < r.until { return r.state }
        reaction = nil
        return "idle"
    }
}
