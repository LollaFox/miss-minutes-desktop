import Foundation

@main struct MonitorProbe {
    static func main() {
        let count = Int(CommandLine.arguments.dropFirst().first ?? "1") ?? 1
        let custom = ProcessInfo.processInfo.environment["CODEX_HOME"] ?? ""
        let home = custom.hasPrefix("/") ? URL(fileURLWithPath: custom, isDirectory: true)
            : FileManager.default.homeDirectoryForCurrentUser.appendingPathComponent(".codex", isDirectory: true)
        let src = StudioActivitySource(root: home)
        for n in 0..<count {
            let before = Date().timeIntervalSince1970
            let state = src.status(at: before)
            print(state, Int((Date().timeIntervalSince1970 - before)*1_000_000), "μs")
            if n+1 < count { Thread.sleep(forTimeInterval: 0.9) }
        }
    }
}
