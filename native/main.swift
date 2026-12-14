import AppKit
import WebKit
import Foundation

private let logicalSize = NSSize(width: 280, height: 270)
private let modeSets: [(String, [(String,String)])] = [
    ("日常", [("idle","独处"),("clock","此刻时间"),("tea","下午茶"),("sleep","打盹"),("glitch","信号故障"),("reboot","重启")]),
    ("工作", [("work","工作轮播"),("read","翻阅档案"),("inspect","细看资料"),("notes","做笔记"),("seal","盖印归档"),
            ("waiting","等你回应"),("review","检查结果"),("failed","任务出错")]),
    ("小剧场", [("wave","打招呼"),("shush","嘘"),("laugh","偷笑"),("curious","好奇"),
            ("ribbon","时光胶片"),("secret","秘密"),("hop","浮空"),("startle","吓一跳"),
            ("ponder","思索"),("count","摇指"),("yawn","哈欠"),("scan","探听"),("poise","等风来")])
]
private let modeLabels = Dictionary(uniqueKeysWithValues:
    [("auto","跟随 Codex"),("demo","全部动作巡演")] + modeSets.flatMap { $0.1 })
private let statusLabels = ["idle":"空闲","work":"工作中","waiting":"等你回应","review":"已完成","failed":"出错"]
private let invocation = Array(CommandLine.arguments.dropFirst())
private func option(_ key: String) -> String? {
    guard let i = invocation.firstIndex(of:key), invocation.indices.contains(i+1),
          !invocation[i+1].hasPrefix("--") else { return nil }
    return invocation[i+1]
}
private let testing = invocation.contains("--self-test")
private let checking = invocation.contains("--check")
private func failTest(_ report: String) -> Never {
    FileHandle.standardError.write(Data((report+"\n").utf8))
    exit(1)
}
private func format(_ x: CGFloat) -> String {
    String(format:"%.2f", locale:Locale(identifier:"en_US_POSIX"), Double(x))
}

@MainActor private final class PetPanel: NSPanel {
    override var canBecomeKey: Bool { false }
    override var canBecomeMain: Bool { false }
}

@MainActor private final class MouseSurface: NSView {
    weak var owner: Desktop?
    private var downPoint: NSPoint?
    private var windowStart = NSPoint.zero
    private var previous = NSPoint.zero
    private var didMove = false
    private var pendingTap: DispatchWorkItem?
    var holding: Bool { downPoint != nil }

    override var acceptsFirstResponder: Bool { false }
    override var mouseDownCanMoveWindow: Bool { false }
    override func acceptsFirstMouse(for event: NSEvent?) -> Bool { true }
    override func resetCursorRects() { addCursorRect(bounds, cursor: .openHand) }

    override func mouseDown(with event: NSEvent) {
        pendingTap?.cancel()
        if event.modifierFlags.contains(.control) || event.clickCount == 2 {
            rightMouseDown(with:event)
            return
        }
        guard let window = window else { return }
        windowStart = window.frame.origin
        previous = NSEvent.mouseLocation
        downPoint = previous
        didMove = false
    }
    override func mouseDragged(with event: NSEvent) {
        guard let start = downPoint, let window = window else { return }
        let p = NSEvent.mouseLocation
        let dx = p.x - start.x, dy = p.y - start.y
        guard didMove || hypot(dx,dy) > 2.8 else { return }
        didMove = true
        NSCursor.closedHand.set()
        window.setFrameOrigin(NSPoint(x:windowStart.x+dx,y:windowStart.y+dy))
        owner?.drag(p.x - previous.x, previous.y - p.y)
        previous = p
    }
    override func mouseUp(with event: NSEvent) {
        guard downPoint != nil else { return }
        if !didMove {
            let item = DispatchWorkItem { [weak self] in self?.owner?.tap() }
            pendingTap = item
            DispatchQueue.main.asyncAfter(deadline:.now()+NSEvent.doubleClickInterval, execute:item)
        }
        finishDrag()
    }
    func finishDrag() {
        downPoint = nil
        if didMove {
            NSCursor.openHand.set()
            owner?.finishDrag()
            didMove = false
        }
    }
    override func rightMouseDown(with event: NSEvent) {
        pendingTap?.cancel()
        finishDrag()
        owner?.popup(with:event, in:self)
    }
}

@MainActor private final class Desktop: NSObject, NSApplicationDelegate, NSMenuDelegate, WKNavigationDelegate {
    private let prefs = UserDefaults.standard
    private let surface = MouseSurface(frame: .zero)
    private var panel: PetPanel!
    private var web: WKWebView!
    private var item: NSStatusItem?
    private var timer: Timer?
    private var monitor: StudioMonitor?
    private var mode = "auto"
    private var state = "idle"
    private var paused = false
    private var hidden = false
    private var ready = false
    private var studyingMouse = false
    private var pointerWas: NSPoint?
    private var lastHoverAt: TimeInterval = 0
    private var recovering = 0
    private var scale: CGFloat = 1.0
    private var opacity: CGFloat = 1.0
    private var passAll = false
    private let glitchLabels = ["关闭","偶尔","约一半","频繁"]
    private var glitchRate = 2
    private var detection = true
    private var requestedSample = false

    func applicationDidFinishLaunching(_ notification: Notification) {
        if checking {
            let checkMonitor = StudioMonitor { [weak self] value in
                DispatchQueue.main.async { self?.state = value; self?.requestedSample = true }
            }
            monitor = checkMonitor
            checkMonitor.start()
            DispatchQueue.main.asyncAfter(deadline:.now()+2.5) { [weak self] in
                guard let self else { exit(1) }
                self.monitor?.stop()
                print("StudioMonitor status=\(self.state) received=\(self.requestedSample)")
                exit(0)
            }
            return
        }
        if !testing {
            scale = savedFactor("scale", low:0.7, high:1.6)
            opacity = savedFactor("opacity", low:0.5, high:1)
            passAll = prefs.bool(forKey:"passAll")
            if let n = prefs.object(forKey:"glitchRate") as? Int, glitchLabels.indices.contains(n) { glitchRate=n }
            detection = !prefs.bool(forKey:"disableMonitor")
            installMenu()
        } else {
            if let desired = option("--mode") {
                guard modeLabels[desired] != nil else { failTest("Unknown test mode \(desired)") }
                mode = desired
            }
            if let value = option("--status"), statusLabels[value] != nil { state = value }
            if let value = option("--scale"), let f = Double(value) { scale = min(1.6,max(0.7,f)) }
            DispatchQueue.main.asyncAfter(deadline:.now()+18) { failTest("WebKit self-test timeout") }
        }
        configurePanel()
        loadArtwork()
        if testing && invocation.contains("--live") { startMonitor() }
        if !testing {
            NotificationCenter.default.addObserver(self, selector:#selector(screenChanged),
                    name:NSApplication.didChangeScreenParametersNotification, object:nil)
            NSWorkspace.shared.notificationCenter.addObserver(self, selector:#selector(screenChanged),
                    name:NSWorkspace.didWakeNotification, object:nil)
            startMonitor()
            watchMouse()
        }
    }
    func applicationShouldHandleReopen(_ sender: NSApplication, hasVisibleWindows flag: Bool) -> Bool {
        if !testing && !checking { show() }
        return false
    }
    func applicationWillTerminate(_ notification: Notification) {
        timer?.invalidate()
        monitor?.stop()
        if !testing && !checking { savePosition() }
        if let item { NSStatusBar.system.removeStatusItem(item) }
    }
    private func savedFactor(_ key:String, low:CGFloat, high:CGFloat) -> CGFloat {
        let v=CGFloat(prefs.double(forKey:key))
        return v >= low && v <= high ? v : 1
    }
    private var desiredSize:NSSize {
        NSSize(width:round(logicalSize.width*scale),height:round(logicalSize.height*scale))
    }
    private func configurePanel() {
        panel = PetPanel(contentRect:NSRect(origin:.zero,size:desiredSize),
                         styleMask:[.borderless,.nonactivatingPanel],
                         backing:.buffered, defer:false)
        panel.title = "Miss Minutes"
        panel.isOpaque = false
        panel.backgroundColor = .clear
        panel.hasShadow = false
        panel.isFloatingPanel = true
        panel.isMovable = false
        panel.hidesOnDeactivate = false
        panel.isReleasedWhenClosed = false
        panel.isExcludedFromWindowsMenu = true
        panel.animationBehavior = .none
        panel.ignoresMouseEvents = true
        panel.level = .floating
        panel.collectionBehavior = [.canJoinAllSpaces, .fullScreenAuxiliary, .canJoinAllApplications, .ignoresCycle]
        panel.alphaValue = testing ? 0.01 : opacity
        let parent=NSView(frame:NSRect(origin:.zero,size:desiredSize))
        panel.contentView = parent
        let config=WKWebViewConfiguration()
        config.websiteDataStore = .nonPersistent()
        config.suppressesIncrementalRendering = true
        config.allowsAirPlayForMediaPlayback = false
        config.mediaTypesRequiringUserActionForPlayback = .all
        config.preferences.javaScriptCanOpenWindowsAutomatically = false
        if #available(macOS 14.0, *) { config.preferences.inactiveSchedulingPolicy = .none }
        web = WKWebView(frame:parent.bounds, configuration:config)
        web.navigationDelegate = self
        web.underPageBackgroundColor = .clear
        // The under-page color only affects overscroll. Guard the macOS WebKit background setting.
        if web.responds(to:NSSelectorFromString("setDrawsBackground:")) || web.responds(to:NSSelectorFromString("_setDrawsBackground:")) {
            web.setValue(false, forKey:"drawsBackground")
        }
        web.autoresizingMask = [.width,.height]
        parent.addSubview(web)
        surface.owner = self
        surface.frame = parent.bounds
        surface.autoresizingMask = [.width,.height]
        parent.addSubview(surface,positioned:.above,relativeTo:web)
        if !testing && prefs.object(forKey:"originX") != nil && prefs.object(forKey:"originY") != nil {
            panel.setFrameOrigin(NSPoint(x:prefs.double(forKey:"originX"),y:prefs.double(forKey:"originY")))
            fitToDisplay()
        } else {
            setHome()
            if !testing && panel.frame.minX > (panel.screen?.visibleFrame.minX ?? 0) + 168 {
                panel.setFrameOrigin(NSPoint(x:panel.frame.minX-165, y:panel.frame.minY))
            }
        }
        panel.orderFrontRegardless()
    }
    private func loadArtwork() {
        ready = false
        panel.ignoresMouseEvents = true
        guard let url=Bundle.main.url(forResource:"index",withExtension:"html",subdirectory:"web"),
              let html=try? String(contentsOf:url,encoding:.utf8) else {
            if testing { failTest("Missing bundled web/index.html") }
            return
        }
        web.loadHTMLString(html,baseURL:url.deletingLastPathComponent())
    }
    func webView(_ webView:WKWebView, decidePolicyFor navigationAction:WKNavigationAction,
                 decisionHandler:@escaping (WKNavigationActionPolicy) -> Void) {
        let u=navigationAction.request.url
        let local=u?.isFileURL == true && u?.standardizedFileURL.path.hasPrefix(Bundle.main.bundlePath+"/Contents/Resources/web") == true
        decisionHandler(local || u?.absoluteString == "about:blank" ? .allow : .cancel)
    }
    func webView(_ webView:WKWebView, didFail navigation:WKNavigation!,withError error:Error) {
        if testing { failTest("Navigation error: \(error)") }
    }
    func webView(_ webView:WKWebView, didFailProvisionalNavigation navigation:WKNavigation!,withError error:Error) {
        if testing { failTest("Navigation error: \(error)") }
    }
    func webViewWebContentProcessDidTerminate(_ webView: WKWebView) {
        ready=false
        if testing { failTest("WebKit content process stopped") }
        recovering += 1
        if recovering <= 3 {
            DispatchQueue.main.asyncAfter(deadline:.now()+1) { [weak self] in self?.loadArtwork() }
        }
    }
    func webView(_ webView:WKWebView,didFinish navigation:WKNavigation!) {
        let inspect = """
        (()=>{const p=window.pet;
          return ['setMode','setStatus','setPaused','pointer','tap','drag'].filter(k=>!p||typeof p[k]!=='function').join(',');
        })()
        """
        webView.evaluateJavaScript(inspect) { [weak self] value, error in
            guard let self else { return }
            guard value as? String == "" && error == nil else {
                if testing { failTest("Missing JS pet API \(String(describing:value)), \(String(describing:error))") }
                return
            }
            self.ready=true
            self.updateTitle()
            self.pointerWas=nil
            self.send("pet.setGlitch?.(\(self.glitchRate));pet.setMode('\(self.mode)');pet.setStatus('\(self.state)');pet.setPaused(\(self.paused || self.hidden));")
            if testing { self.probe() }
        }
    }
    private func send(_ code:String) {
        guard ready else { return }
        if testing {
            web.evaluateJavaScript(code) { _,error in if let error { failTest("JS error \(error)") } }
        } else { web.evaluateJavaScript(code,completionHandler:nil) }
    }
    private func probe() {
        let delay=min(10,max(0.16,Double(option("--delay") ?? "0.65") ?? 0.65))
        DispatchQueue.main.asyncAfter(deadline:.now()+delay) { [weak self] in
            guard let self else { return }
            self.web.evaluateJavaScript("""
            JSON.stringify({viewport:[innerWidth,innerHeight],scale:devicePixelRatio,readyState:document.readyState,
            live:window.pet.inspect?.(),canvas:Array.from(document.querySelectorAll('canvas')).map(c=>[c.width,c.height]),hit:window.pet.hitTest?.(140,130)??null})
            """) { result,error in
                if let error { failTest("Probe error \(error)") }
                let modelMenu=NSMenu(title:"Miss Minutes")
                self.populate(modelMenu)
                print("Native menu \(modelMenu.items.count) controls, \(modeLabels.count) modes")
                print("Bridge OK \(self.mode), status \(self.state) \(result ?? "nil")")
                guard let snapshot=option("--self-test") else { exit(0) }
                let spec=WKSnapshotConfiguration()
                spec.afterScreenUpdates=true
                self.web.takeSnapshot(with:spec) { image,error in
                    guard let image, let tiff=image.tiffRepresentation,
                          let pixels=NSBitmapImageRep(data:tiff),
                          let data=pixels.representation(using:.png,properties:[:]) else {
                        failTest("WebKit snapshot error \(String(describing:error))")
                    }
                    do {
                        try data.write(to:URL(fileURLWithPath:snapshot),options:.atomic)
                        let sampleAlpha = Int(round((pixels.colorAt(x:0,y:0)?.alphaComponent ?? 1) * 255))
                        print("Corner alpha \(sampleAlpha)")
                        print("Saved snapshot \(pixels.pixelsWide) × \(pixels.pixelsHigh), alpha \(pixels.hasAlpha)")
                        exit(0)
                    } catch { failTest("Unable to write snapshot \(error)") }
                }
            }
        }
    }

    private func startMonitor() {
        guard detection, monitor == nil else { return }
        let obj = StudioMonitor { [weak self] stage in
            DispatchQueue.main.async { self?.updateStatus(stage) }
        }
        monitor = obj
        obj.start()
    }
    private func updateStatus(_ next:String) {
        guard detection, statusLabels[next] != nil, state != next else { return }
        state=next
        send("pet.setStatus('\(next)')")
        updateTitle()
    }
    private func watchMouse() {
        timer?.invalidate()
        let t = Timer(timeInterval:1/30.0,repeats:true) { [weak self] _ in
            MainActor.assumeIsolated { self?.trackPointer() }
        }
        t.tolerance=0.007
        RunLoop.main.add(t,forMode:.common)
        timer=t
    }
    private func trackPointer() {
        guard !hidden, ready else { return }
        if surface.holding {
            if NSEvent.pressedMouseButtons & 1 == 0 { surface.finishDrag() }
            return
        }
        let pointer = NSEvent.mouseLocation
        let box=panel.frame
        let within=box.contains(pointer) && !passAll
        if !within && !panel.ignoresMouseEvents { panel.ignoresMouseEvents=true }
        guard !studyingMouse else { return }
        let now=ProcessInfo.processInfo.systemUptime
        let moved=pointerWas != pointer
        guard moved || (within && now - lastHoverAt > 0.16) else { return }
        let x=(pointer.x-box.minX)/scale,y=(box.maxY-pointer.y)/scale
        let a=format(x),b=format(y)
        pointerWas=pointer
        var code = ""
        if !paused && moved && !passAll && hypot(x-140,y-111)<650 { code="pet.pointer(\(a),\(b));" }
        guard within else {
            if !code.isEmpty { send(code) }
            return
        }
        lastHoverAt=now
        let fallback = hypot(x-140,y-121)<77 || (abs(x-140)<36 && y >= 177 && y<239)
        if panel.ignoresMouseEvents && moved && fallback { panel.ignoresMouseEvents=false }
        studyingMouse=true
        web.evaluateJavaScript("(()=>{\(code) return typeof pet.hitTest==='function'?!!pet.hitTest(\(a),\(b)):\(fallback)})()") {
            [weak self] result,_ in
            guard let self else { return }
            self.studyingMouse=false
            guard !self.surface.holding else { return }
            let allowed = !self.hidden && !self.passAll && self.panel.frame.contains(NSEvent.mouseLocation)
            let pass = !allowed || !(result as? Bool ?? fallback)
            if self.panel.ignoresMouseEvents != pass { self.panel.ignoresMouseEvents=pass }
        }
    }
    func tap() { if !paused { send("pet.tap()") } }
    func drag(_ dx:CGFloat,_ dy:CGFloat) {
        if !paused { send("pet.drag(\(format(dx/scale)),\(format(dy/scale)))") }
    }
    func finishDrag() {
        send("pet.drag(0,0)")
        fitToDisplay()
        savePosition()
        pointerWas=nil
    }
    private func savePosition() {
        guard let panel, !testing && !checking else { return }
        prefs.set(panel.frame.minX,forKey:"originX")
        prefs.set(panel.frame.minY,forKey:"originY")
    }
    @objc private func screenChanged() {
        DispatchQueue.main.asyncAfter(deadline:.now()+0.4) { [weak self] in
            self?.fitToDisplay()
            self?.pointerWas=nil
        }
    }
    private func setHome() {
        guard let screen=NSScreen.main ?? NSScreen.screens.first else { return }
        let region=screen.visibleFrame
        panel.setFrameOrigin(NSPoint(x:region.maxX-panel.frame.width-12,y:region.minY+6))
        fitToDisplay()
    }
    private func fitToDisplay() {
        let frame=panel.frame
        let best=NSScreen.screens.max { a,b in
            let x=a.visibleFrame.intersection(frame),y=b.visibleFrame.intersection(frame)
            return (x.isNull ? 0:x.width*x.height) < (y.isNull ? 0:y.width*y.height)
        }
        guard let screen=best, !screen.visibleFrame.intersection(frame).isEmpty else {
            if let current=NSScreen.main ?? NSScreen.screens.first {
                let v=current.visibleFrame
                panel.setFrameOrigin(NSPoint(x:v.maxX-frame.width-12,y:v.minY+6))
            }
            return
        }
        let safe=screen.visibleFrame
        let pt=NSPoint(x:max(safe.minX,min(frame.minX,safe.maxX-frame.width)),
                       y:max(safe.minY,min(frame.minY,safe.maxY-frame.height)))
        if pt != frame.origin { panel.setFrameOrigin(pt) }
    }
    private func resize(to factor:CGFloat) {
        let frame=panel.frame
        scale=factor
        let sz=desiredSize
        let pt=NSPoint(x:round(frame.midX-sz.width/2), y:round(frame.midY-sz.height/2))
        panel.setFrame(NSRect(origin:pt,size:sz),display:true)
        fitToDisplay()
        savePosition()
        pointerWas=nil
        prefs.set(scale,forKey:"scale")
    }
    private func installMenu() {
        let status=NSStatusBar.system.statusItem(withLength:NSStatusItem.squareLength)
        item=status
        let art=NSImage(size:NSSize(width:19,height:19),flipped:false) { _ in
            NSColor.black.set()
            let ring=NSBezierPath(ovalIn:NSRect(x:1.65,y:1.65,width:15.7,height:15.7))
            ring.lineWidth=1.35
            ring.stroke()
            let arms=NSBezierPath()
            arms.lineWidth=1.45
            arms.lineCapStyle = .round
            arms.move(to:NSPoint(x:9.5,y:14.6))
            arms.line(to:NSPoint(x:9.5,y:9.5))
            arms.line(to:NSPoint(x:13,y:7.8))
            arms.stroke()
            NSBezierPath(ovalIn:NSRect(x:8.44,y:8.44,width:2.12,height:2.12)).fill()
            for deg in [0.0,90,180,270] {
                let a = deg * Double.pi / 180
                let p=NSPoint(x:9.5+6.2*cos(a),y:9.5+6.2*sin(a))
                NSBezierPath(ovalIn:NSRect(x:p.x-0.51,y:p.y-0.51,width:1.02,height:1.02)).fill()
            }
            return true
        }
        art.isTemplate=true
        status.button?.image=art
        status.button?.setAccessibilityLabel("Miss Minutes")
        let menu=NSMenu(title:"Miss Minutes")
        menu.delegate=self
        status.menu=menu
        updateTitle()
    }
    private var liveLabel:String {
        if !ready { return "正在加载" }
        if !detection { return "已关闭联动" }
        return statusLabels[state] ?? "空闲"
    }
    private func updateTitle() {
        item?.button?.toolTip = "Miss Minutes  ·  " + (hidden ? "已隐藏" : paused ? "已暂停" : mode == "auto" ? liveLabel : (modeLabels[mode] ?? "独处"))
    }
    func menuNeedsUpdate(_ menu:NSMenu) { populate(menu) }
    func popup(with event:NSEvent,in parent:NSView) {
        let menu=NSMenu(title:"Miss Minutes")
        populate(menu)
        NSMenu.popUpContextMenu(menu,with:event,for:parent)
    }
    @discardableResult private func action(_ menu:NSMenu,_ title:String,_ command:String,
                                           mark:Bool=false,image:String?=nil,shortcut:String="") -> NSMenuItem {
        let choice=NSMenuItem(title:title,action:#selector(chosen(_:)),keyEquivalent:shortcut)
        choice.target=self
        choice.representedObject=command
        choice.state=mark ? .on:.off
        if let image { choice.image=NSImage(systemSymbolName:image,accessibilityDescription:nil) }
        menu.addItem(choice)
        return choice
    }
    private func group(_ parent:NSMenu,_ title:String,_ symbol:String)->NSMenu {
        let sub=NSMenu(title:title)
        let choice=NSMenuItem(title:title,action:nil,keyEquivalent:"")
        choice.image=NSImage(systemSymbolName:symbol,accessibilityDescription:nil)
        choice.submenu=sub
        parent.addItem(choice)
        return sub
    }
    private func caption(_ menu:NSMenu,_ title:String) {
        let text=NSMenuItem(title:title,action:nil,keyEquivalent:"")
        text.isEnabled=false
        menu.addItem(text)
    }
    private func populate(_ menu:NSMenu) {
        menu.removeAllItems()
        caption(menu,"Miss Minutes    ·    " + liveLabel)
        if !ready { action(menu,"重新载入动画","reload",image:"arrow.clockwise") }
        action(menu,hidden ? "显示桌宠":"隐藏桌宠","visible",image:hidden ? "eye":"eye.slash")
        action(menu,paused ? "继续播放":"暂停动画","pause",image:paused ? "play":"pause")
        menu.addItem(.separator())
        action(menu,"跟随 Codex","mode-auto",mark:mode=="auto" && detection,image:"bolt")
        action(menu,"全部动作巡演","mode-demo",mark:mode=="demo",image:"play.rectangle")
        let current=mode=="auto" ? "" : "    ·    " + (modeLabels[mode] ?? "独处")
        let choice=group(menu,"指定动作"+current,"theatermasks")
        for (index,section) in modeSets.enumerated() {
            if index>0 { choice.addItem(.separator()) }
            caption(choice,section.0)
            for (key,title) in section.1 { action(choice,title,"mode-"+key,mark:mode==key) }
        }
        menu.addItem(.separator())
        let glitchMenu=group(menu,"闲时故障    " + glitchLabels[glitchRate],"waveform.path")
        for (n,title) in glitchLabels.enumerated() {
            action(glitchMenu,title,"glitchrate-\(n)",mark:glitchRate==n)
        }
        let sizeMenu=group(menu,"大小    \(Int(round(scale*100)))%","arrow.up.left.and.arrow.down.right")
        for p in [70,85,100,115,130,145,160] {
            action(sizeMenu,"\(p)%","scale-\(p)",mark:abs(scale*100-CGFloat(p))<0.1)
        }
        let fadeMenu=group(menu,"不透明度    \(Int(round(opacity*100)))%","circle.lefthalf.filled")
        for p in [100,90,80,70,60,50] {
            action(fadeMenu,"\(p)%","opacity-\(p)",mark:abs(opacity*100-CGFloat(p))<0.1)
        }
        action(menu,"回到屏幕右下角","home",image:"arrow.down.right.square")
        action(menu,"鼠标穿透","passthrough",mark:passAll,image:"cursorarrow.rays")
        action(menu,"检测本机 Codex 任务","monitor",mark:detection,image:"point.3.connected.trianglepath.dotted")
        menu.addItem(.separator())
        action(menu,"使用说明","help",image:"questionmark.circle")
        action(menu,"退出 Miss Minutes","quit",image:"power",shortcut:"q")
    }
    private func show() {
        let reveal = hidden
        hidden=false
        fitToDisplay()
        panel.orderFrontRegardless()
        if reveal { watchMouse() }
        pointerWas=nil
        send("pet.setPaused(\(paused))")
        updateTitle()
    }
    private func detect(_ flag:Bool) {
        detection=flag
        prefs.set(!detection,forKey:"disableMonitor")
        if detection { startMonitor() }
        else {
            monitor?.stop()
            monitor=nil
            state="idle"
            send("pet.setStatus('idle')")
            if mode=="auto" { mode="idle"; send("pet.setMode('idle')") }
        }
    }
    @objc private func chosen(_ sender:NSMenuItem) {
        guard let command=sender.representedObject as? String else { return }
        if command.hasPrefix("mode-") {
            let key=String(command.dropFirst(5))
            guard modeLabels[key] != nil else { return }
            if key=="auto" && !detection { detect(true) }
            mode=key
            paused=false
            show()
            send("pet.setMode('\(mode)');pet.setStatus('\(state)');")
        } else if command.hasPrefix("glitchrate-"), let n=Int(command.dropFirst(11)), glitchLabels.indices.contains(n) {
            glitchRate=n
            prefs.set(glitchRate,forKey:"glitchRate")
            send("pet.setGlitch(\(glitchRate))")
        } else if command.hasPrefix("scale-"),let v=Double(command.dropFirst(6)) {
            resize(to:v/100)
        } else if command.hasPrefix("opacity-"),let v=Double(command.dropFirst(8)) {
            opacity=CGFloat(v/100)
            panel.alphaValue=opacity
            prefs.set(opacity,forKey:"opacity")
        } else {
            switch command {
            case "visible":
                if hidden { show() } else {
                    hidden=true
                    timer?.invalidate()
                    timer=nil
                    send("pet.setPaused(true)")
                    panel.orderOut(nil)
                }
            case "pause":
                paused.toggle()
                if hidden { paused=false; show() }
                else { send("pet.setPaused(\(paused))") }
            case "home": setHome(); savePosition(); show()
            case "passthrough":
                passAll.toggle()
                prefs.set(passAll,forKey:"passAll")
                panel.ignoresMouseEvents=true
                pointerWas=nil
            case "monitor":
                detect(!detection)
                if detection { mode="auto"; send("pet.setMode('auto');pet.setStatus('\(state)')") }
            case "reload": recovering=0; loadArtwork(); show()
            case "help": help()
            case "quit": NSApp.terminate(nil)
            default: break
            }
        }
        updateTitle()
    }
    private func help() {
        let alert=NSAlert()
        alert.messageText="Miss Minutes"
        alert.informativeText="""
        单击和她互动，拖动她可以换位置。双击、右键或点菜单栏的钟表都能打开菜单。启用鼠标穿透后，可从菜单栏取消。

        选「跟随 Codex」让她响应本机任务，选「指定动作」试播喜欢的动作。切回自动模式时，任务检测会重新开启。

        「此刻时间」会让她变成一只真正的钟。慢慢单击三次可以解锁秘密，第四次会重启。

        任务检测只使用本机的状态记录。关闭「检测本机 Codex 任务」后仍可独立播放。
        """
        alert.addButton(withTitle:"知道了")
        alert.window.level = .floating
        alert.runModal()
    }
}

MainActor.assumeIsolated {
    let app = NSApplication.shared
    app.setActivationPolicy(.accessory)
    if !testing && !checking, let id=Bundle.main.bundleIdentifier {
        let other=NSRunningApplication.runningApplications(withBundleIdentifier:id).contains {
            !$0.isTerminated && $0.processIdentifier != ProcessInfo.processInfo.processIdentifier
        }
        if other { exit(0) }
    }
    let controller=Desktop()
    app.delegate=controller
    withExtendedLifetime(controller) { app.run() }
}
