import Foundation
final class StudioMonitor {
    private let callback: (String) -> Void
    init(onStatus: @escaping (String) -> Void) { callback = onStatus }
    func start() { callback("work") }
    func stop() {}
}
