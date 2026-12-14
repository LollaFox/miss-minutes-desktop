import Foundation
import SQLite3

private final class DummyFile {
    var handle: OpaquePointer? = nil
    init(_ url: URL, _ schema: String) {
        precondition(sqlite3_open(url.path, &handle) == SQLITE_OK)
        exec("PRAGMA journal_mode=WAL; PRAGMA wal_autocheckpoint=0; "+schema)
    }
    func exec(_ sql: String) {
        precondition(sqlite3_exec(handle, sql, nil, nil, nil) == SQLITE_OK)
    }
    deinit { sqlite3_close(handle) }
}

@main struct Test {
    static func main() throws {
        let root = URL(fileURLWithPath: FileManager.default.currentDirectoryPath).appendingPathComponent("build/bridge-tests/Simulation-"+UUID().uuidString)
        try FileManager.default.createDirectory(at: root, withIntermediateDirectories: false)
        defer { try? FileManager.default.removeItem(at: root) }
        let source = StudioActivitySource(root: root)
        let t = Int(Date().timeIntervalSince1970)
        var offset = 0, count = 0
        func expect(_ s: String, skip: Int = 1) {
            offset += skip
            let result = source.status(at: Double(t + offset))
            precondition(s == result, "case " + String(count) + " got: " + result + ", expected " + s)
            count += 1
        }

        expect("idle")
        precondition((try? FileManager.default.contentsOfDirectory(atPath: root.path)) == [])
        let threads = DummyFile(root.appendingPathComponent("state_5.sqlite"), """
          CREATE TABLE threads(id TEXT PRIMARY KEY, archived INTEGER, source TEXT, updated_at INTEGER);
          CREATE INDEX idx_threads_updated_at ON threads(updated_at);
          """)
        let turns = DummyFile(root.appendingPathComponent("thread_history_1.sqlite"), """
          CREATE TABLE thread_turns(thread_id TEXT,turn_id TEXT,status TEXT,started_at INTEGER,completed_at INTEGER,rollout_ordinal INTEGER);
          CREATE INDEX idx_thread_turns_page ON thread_turns(thread_id,rollout_ordinal);
          CREATE TABLE thread_items(thread_id TEXT,turn_id TEXT,item_type TEXT,completed_at_ms INTEGER,rollout_ordinal INTEGER);
          CREATE INDEX idx_thread_items_by_turn_page ON thread_items(thread_id,turn_id,rollout_ordinal);
          """)
        func begin(_ id: String, mode: String = "inProgress", origin: String = "vscode", archived: Int = 0, since: Int = 0, turn: Int = 1) {
            let date = String(t + offset - since)
            let finished = (mode == "completed" || mode == "failed") ? date : "NULL"
            threads.exec("INSERT OR REPLACE INTO threads VALUES ('"+id+"',"+String(archived)+",'"+origin+"',"+date+");")
            turns.exec("INSERT INTO thread_turns VALUES ('"+id+"','t"+id+"','"+mode+"',"+date+","+finished+","+String(turn)+");")
        }
        func finish(_ id: String, _ mode: String) {
            turns.exec("UPDATE thread_turns SET status='"+mode+"', completed_at="+String(t+offset)+" WHERE thread_id='"+id+"';")
        }
        begin("startup",mode:"completed")
        begin("recent-stale",since:300)
        begin("old",since:4000)
        begin("agent",origin:"subagent")
        begin("archived",archived:1)
        expect("idle")
        begin("a")
        expect("work")
        begin("b",origin:"cli")
        expect("work")
        finish("a","completed")
        expect("work")
        turns.exec("INSERT INTO thread_items VALUES ('b','tb','requestUserInput',NULL,10)")
        expect("waiting")
        turns.exec("UPDATE thread_items SET completed_at_ms=123")
        expect("work")
        finish("b","interrupted")
        expect("idle")
        begin("c",mode:"waitingForApproval")
        expect("waiting")
        finish("c","failed")
        expect("failed")
        expect("idle",skip:5)
        begin("c",turn:2)
        expect("work")
        expect("work",skip:8)
        expect("work",skip:6)
        finish("c","completed")
        expect("review")
        expect("idle",skip:4)
        begin("c",turn:3)
        expect("work")
        // Simulate desktop wake. No stale activity or old terminal reactions.
        expect("idle",skip:300)
        threads.exec("UPDATE threads SET updated_at="+String(t+offset)+" WHERE id='c'")
        expect("work")
        turns.exec("UPDATE thread_turns SET status='completed',completed_at="+String(t+offset)+" WHERE thread_id='c';")
        expect("review")
        expect("idle",skip:5)
        let fresh = StudioActivitySource(root:root)
        precondition(fresh.status(at:Double(t + offset)) == "idle")
        // The grace period starts on the first failure, even after a quiet turn.
        begin("lock")
        expect("work")
        expect("work",skip:7)
        turns.exec("ALTER TABLE thread_turns RENAME TO offline")
        expect("work")
        expect("work",skip:2)
        turns.exec("ALTER TABLE offline RENAME TO thread_turns")
        expect("work")
        turns.exec("ALTER TABLE thread_turns RENAME TO offline")
        expect("work")
        expect("idle",skip:5)
        turns.exec("ALTER TABLE offline RENAME TO thread_turns")
        expect("work")
        finish("lock","interrupted")
        expect("idle")
        // Real asynchronous timer marks startup work, then resets cleanly.
        begin("last",since:offset)
        var statuses = [String]()
        let monitor = StudioMonitor(root: root) { state in
            precondition(Thread.isMainThread)
            statuses.append(state)
        }
        monitor.start()
        monitor.start()
        RunLoop.main.run(until:Date().addingTimeInterval(1.1))
        monitor.stop()
        precondition(statuses==["work"])
        finish("last","interrupted")
        monitor.start()
        RunLoop.main.run(until:Date().addingTimeInterval(0.6))
        monitor.stop()
        precondition(statuses==["work","idle"])
        print("Pass: " + String(count) + " watcher transitions, cold start, WAL updates, concurrent work, main queue and restart")
    }
}
