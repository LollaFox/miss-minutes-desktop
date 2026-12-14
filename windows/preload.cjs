'use strict'
// The renderer has no Node access. Forward a fixed set of real pointer gestures.
const { ipcRenderer } = require('electron')
function send(event, kind) {
  if (event.isTrusted) ipcRenderer.send('pet:gesture', kind)
}
window.addEventListener('pointerdown', event => {
  if (event.button !== 0) return
  event.target.setPointerCapture(event.pointerId)
  send(event, 'start')
})
window.addEventListener('pointerup', event => {
  if (event.button === 0) send(event, 'stop')
})
window.addEventListener('lostpointercapture', event => send(event, 'cancel'))
window.addEventListener('pointercancel', event => send(event, 'cancel'))
window.addEventListener('contextmenu', event => {
  event.preventDefault()
  send(event, 'menu')
})
