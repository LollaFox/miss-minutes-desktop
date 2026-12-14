'use strict'

const { app, BrowserWindow, Menu, Tray, ipcMain, nativeImage, screen, dialog } = require('electron')
const fs = require('node:fs')
const path = require('node:path')
const os = require('node:os')
const { createMonitor } = require('./monitor.cjs')
const testing = process.argv.includes('--self-test')
const root = fs.existsSync(path.join(__dirname, 'web', 'index.html')) ? __dirname : path.dirname(__dirname)
const art = path.join(root, 'web', 'index.html')
const iconPath = path.join(root, 'assets', 'icon.png')
const title = 'Miss Minutes'
app.setName(title)
if (testing) app.setPath('userData', fs.mkdtempSync(path.join(os.tmpdir(), 'miss-minutes-test-')))
if (process.platform === 'win32') app.setAppUserModelId('io.github.kosliin.missminutes')
const prefsPath = path.join(app.getPath('userData'), 'settings.json')
const groups = [
  ['日常', {idle:'独处',clock:'此刻时间',tea:'下午茶',sleep:'打盹',glitch:'信号故障',reboot:'重启'}],
  ['工作', {work:'工作轮播',read:'翻阅档案',inspect:'细看资料',notes:'做笔记',seal:'盖印归档',
    waiting:'等你回应',review:'检查结果',failed:'任务出错'}],
  ['小剧场', {wave:'打招呼',shush:'嘘',laugh:'偷笑',curious:'好奇',ribbon:'时光胶片',secret:'秘密',
    hop:'浮空',startle:'吓一跳',ponder:'思索',count:'摇指',yawn:'哈欠',scan:'探听',poise:'等风来'}]
]
const labels = Object.assign({auto:'跟随 Codex',demo:'全部动作巡演'}, ...groups.map(g => g[1]))
const statuses = {idle:'空闲',work:'工作中',waiting:'等你回应',review:'已完成',failed:'出错'}
const speeds = ['关闭','偶尔','约一半','频繁']
const sizes = [70,85,100,115,130,145,160]
const opacities = [100,90,80,70,60,50]
let win, tray, clock, ready = false, hidden = false, paused = false, transparent = true
let activeDrag, pendingTap, lastClick = 0, previous, busy = false, lastHover = 0, quitting = false
const settings = {size:100,alpha:100,link:true,pass:false,glitch:2}
if (!testing) {
  try {
    const s = JSON.parse(fs.readFileSync(prefsPath, 'utf8'))
    if (sizes.includes(s.size)) settings.size = s.size
    if (opacities.includes(s.alpha)) settings.alpha = s.alpha
    if ([0,1,2,3].includes(s.glitch)) settings.glitch = s.glitch
    if (typeof s.link === 'boolean') settings.link = s.link
    if (typeof s.pass === 'boolean') settings.pass = s.pass
    if (Number.isSafeInteger(s.x) && Number.isSafeInteger(s.y)) {
      settings.x = s.x
      settings.y = s.y
    }
  } catch { /* first launch or a damaged preferences file */ }
}
let state = 'idle', mode = settings.link ? 'auto' : 'idle'
const dims = () => ({width:Math.round(280 * settings.size / 100), height:Math.round(270 * settings.size / 100)})
const fit = (x, y) => {
  const size = dims()
  if (!Number.isFinite(x) || !Number.isFinite(y)) {
    const area = screen.getPrimaryDisplay().workArea
    x = area.x + area.width - size.width - 12
    y = area.y + area.height - size.height - 6
  }
  const rect = {x:Math.round(x),y:Math.round(y),...size}
  const area = screen.getDisplayMatching(rect).workArea
  rect.x = Math.max(area.x, Math.min(rect.x, area.x + area.width - rect.width))
  rect.y = Math.max(area.y, Math.min(rect.y, area.y + area.height - rect.height))
  return rect
}
function remember() {
  if (testing || !win || win.isDestroyed()) return
  const [x,y] = win.getPosition()
  try { fs.writeFileSync(prefsPath, JSON.stringify({...settings,x,y})) } catch { /* portable fallback */ }
}
function send(method, ...args) {
  if (!ready || !win || win.isDestroyed()) return Promise.resolve()
  // Only internal method names are used. The web page has no shell bridge.
  return win.webContents.executeJavaScript('window.pet.' + method + '(...' + JSON.stringify(args) + ')')
    .catch(error => { if (testing) throw error })
}
function ignore(value) {
  if (value !== transparent) {
    transparent = value
    win.setIgnoreMouseEvents(value, {forward:true})
  }
}
function tooltip() {
  if (!tray || tray.isDestroyed()) return
  const text = hidden ? '已隐藏' : paused ? '已暂停' : mode === 'auto' ? statuses[state] : labels[mode]
  tray.setToolTip(title + ' · ' + text)
}
const monitor = createMonitor(next => {
  state = next
  send('setStatus', state)
  tooltip()
})
function select(which) {
  if (!Object.hasOwn(labels, which)) return
  if (which === 'auto' && !settings.link) {
    settings.link = true
    monitor.start()
    remember()
  }
  mode = which
  paused = false
  visible(true)
  send('setStatus',state)
  send('setMode',mode)
}
function visible(show) {
  hidden = !show
  if (show) {
    win.showInactive()
    previous = null
  } else {
    finish(true)
    clearTimeout(pendingTap)
    win.hide()
  }
  send('setPaused',hidden || paused)
  tooltip()
}
function resize(size) {
  const b = win.getBounds()
  settings.size = size
  const d = dims()
  win.setBounds(fit(b.x + (b.width-d.width)/2,b.y + (b.height-d.height)/2))
  previous = null
  remember()
}
function menu() {
  const cmd = (label,click) => ({label,click})
  const check = (label,checked,click) => ({label,checked,type:'checkbox',click})
  const choice = key => check(labels[key], mode===key, () => select(key))
  const sep = {type:'separator'}
  const percent = (values, key, handle) => values.map(n => check(n+'%',settings[key]===n,()=>handle(n)))
  return Menu.buildFromTemplate([
    {label:title+' · '+(settings.link ? statuses[state] : '未联动'), enabled:false},
    cmd(hidden?'显示桌宠':'隐藏桌宠',()=>visible(hidden)),
    cmd(paused?'继续播放':'暂停动画',()=>{ paused=!paused; visible(true) }),
    sep, choice('auto'), choice('demo'),
    {label:'指定动作', submenu:groups.map(([label,group]) => ({label,submenu:Object.keys(group).map(choice)}))},
    sep,
    {label:'闲时故障 · '+speeds[settings.glitch], submenu:speeds.map((text,n) =>
      check(text,n===settings.glitch,()=>{ settings.glitch=n; send('setGlitch',n); remember() }))},
    {label:'大小 · '+settings.size+'%',submenu:percent(sizes,'size',resize)},
    {label:'不透明度 · '+settings.alpha+'%',submenu:percent(opacities,'alpha',n=>{
      settings.alpha=n; win.setOpacity(n/100); remember()
    })},
    cmd('回到屏幕右下角',()=>{ win.setBounds(fit()); visible(true); remember() }),
    check('鼠标穿透',settings.pass,()=>{ settings.pass=!settings.pass; ignore(true); previous=null; remember() }),
    check('检测本机 Codex 任务',settings.link,()=>{
      if (!settings.link) { select('auto'); return }
      settings.link=false
      monitor.stop()
      state='idle'
      send('setStatus',state)
      if (mode==='auto') select('idle')
      remember(); tooltip()
    }),
    sep,
    cmd('使用说明',()=>dialog.showMessageBox({title,message:title,detail:
      '拖动换位置，单击互动，双击或右键打开菜单。慢慢点三次有隐藏动作。\n\n托盘小钟可关闭鼠标穿透。任务联动只读本机 Codex 索引中的状态元数据，可在菜单中关闭。'})),
    cmd('退出 Miss Minutes',()=>app.quit())
  ])
}
function popup(fromTray=false) {
  clearTimeout(pendingTap); lastClick=0
  finish(true)
  if (fromTray) tray.popUpContextMenu(menu())
  else menu().popup({window:win})
}
function finish(cancel=false) {
  const d=activeDrag
  if (!d) return
  activeDrag=null
  if (d.moved) {
    win.setBounds(fit(...win.getPosition()))
    send('drag',0,0); remember()
  } else if (!cancel) {
    const now=Date.now()
    if (now-lastClick<420) { popup(); return }
    lastClick=now
    pendingTap=setTimeout(()=>{ if (!paused && !hidden) send('tap') },425)
  }
}
function track() {
  if (!ready || hidden || quitting || win.isDestroyed()) return
  const here=screen.getCursorScreenPoint()
  const same=previous && here.x===previous.x && here.y===previous.y
  const prev=previous || here
  previous=here
  if (activeDrag) {
    const d=activeDrag, dx=here.x-d.x, dy=here.y-d.y
    if (Math.hypot(dx,dy)>3 || d.moved) {
      d.moved=true
      if (!same) {
        win.setPosition(d.wx+dx,d.wy+dy)
        if (!paused) send('drag',here.x-prev.x,here.y-prev.y)
      }
    }
    return
  }
  const b=win.getBounds(), x=(here.x-b.x)*280/b.width, y=(here.y-b.y)*270/b.height
  const inside=x>=0 && x<280 && y>=0 && y<270 && !settings.pass
  if (!same && !paused && !settings.pass && Math.hypot(x-140,y-111)<650) send('pointer',x,y)
  if (!inside) { ignore(true); return }
  if (busy || (same && Date.now()-lastHover<135)) return
  lastHover=Date.now(); busy=true
  send('hitTest',x,y).then(hit=>{
    if (!quitting && !activeDrag && !win.isDestroyed()) ignore(!hit || settings.pass || hidden)
  }).finally(()=>{ busy=false })
}
ipcMain.on('pet:gesture',(event,kind)=>{
  if (!ready || event.sender!==win.webContents || hidden || settings.pass) return
  if (kind==='menu') { popup(); return }
  if (kind==='start') {
    clearTimeout(pendingTap)
    const {x,y}=screen.getCursorScreenPoint(), [wx,wy]=win.getPosition()
    activeDrag={x,y,wx,wy,moved:false}
  }
  if (kind==='stop' || kind==='cancel') finish(kind==='cancel')
})
async function probe() {
  const assert = require('node:assert/strict')
  const wait = ms=>new Promise(resolve=>setTimeout(resolve,ms))
  assert.equal(Object.keys(labels).length,29)
  assert(menu().items.length>=15)
  assert.equal(typeof require('node:sqlite').DatabaseSync,'function')
  await send('setStatus','work')
  await wait(940)
  const status=await send('inspect')
  assert.equal(status.act,'read')
  assert(status.t>0)
  assert.equal(await send('hitTest',140,111),true)
  assert.equal(await send('hitTest',1,1),false)
  for (const name of ['inspect','notes','seal','clock','tea','glitch','reboot']) {
    await send('setMode',name)
    await wait(115)
    assert.equal((await send('inspect')).act,name)
  }
  await send('setPaused',true)
  assert.equal((await send('inspect')).paused,true)
  const frame=await win.webContents.capturePage()
  assert(!frame.isEmpty())
  console.log('PASS',process.platform,process.arch,process.versions.electron,JSON.stringify(status),frame.getSize())
  app.exit(0)
}
async function boot() {
  const icon=nativeImage.createFromPath(iconPath)
  if (icon.isEmpty()) throw new Error('Missing application icon')
  win=new BrowserWindow({
    ...fit(settings.x,settings.y), title,icon,transparent:true, frame:false, show:false,
    hasShadow:false, alwaysOnTop:true,skipTaskbar:true, resizable:false, maximizable:false,
    fullscreenable:false,focusable:false, backgroundColor:'#00000000',opacity:testing ? 0.01 : settings.alpha / 100,
    webPreferences:{ preload:path.join(__dirname,'preload.cjs'), sandbox:true, contextIsolation:true,
      nodeIntegration:false,webSecurity:true,devTools:false,backgroundThrottling:false,spellcheck:false }
  })
  win.setMenu(null)
  win.setIgnoreMouseEvents(true,{forward:true})
  win.webContents.setWindowOpenHandler(()=>({action:'deny'}))
  win.webContents.on('will-navigate',event=>event.preventDefault())
  const session=win.webContents.session
  session.setPermissionRequestHandler((_,_permission,grant)=>grant(false))
  session.setPermissionCheckHandler(()=>false)
  session.webRequest.onBeforeRequest({urls:['http://*/*','https://*/*','ws://*/*','wss://*/*']},(_details,respond)=>respond({cancel:true}))
  win.on('closed',()=>app.quit())
  win.webContents.on('render-process-gone',()=>{
    ready=false
    activeDrag=null
    clearTimeout(pendingTap)
    if (testing) return app.exit(1)
    if (!quitting) setTimeout(()=>{ if (!quitting && !win.isDestroyed()) win.loadFile(art) },1000)
  })
  if (!testing) {
    tray=new Tray(icon.resize({width:24,height:24}))
    tray.on('click',()=>popup(true))
    tray.on('right-click',()=>popup(true))
    if (settings.link) monitor.start()
    for (const event of ['display-removed','display-metrics-changed']) screen.on(event,()=>{
      if (!quitting && !win.isDestroyed()) win.setBounds(fit(...win.getPosition()))
    })
    clock=setInterval(track,33)
  }
  win.webContents.on('did-finish-load',async()=>{
    ready=true
    await send('setGlitch',settings.glitch)
    await send('setMode',mode)
    await send('setStatus',state)
    await send('setPaused',paused||hidden)
    if (!hidden) win.showInactive()
    tooltip()
    if (testing) probe().catch(fail)
  })
  await win.loadFile(art)
}
function fail(error) {
  console.error(error)
  if (!testing) dialog.showErrorBox(title,'桌宠启动失败。请完整解压发布包后再试。')
  app.exit(1)
}
app.on('before-quit',()=>{ quitting=true; clearInterval(clock); clearTimeout(pendingTap); monitor.stop(); remember() })
app.on('second-instance',()=>{ if (ready) visible(true) })
if (!testing && !app.requestSingleInstanceLock()) app.quit()
else {
  if (testing) setTimeout(()=>fail(new Error('Self-test timed out')),20000)
  app.whenReady().then(boot).catch(fail)
}
