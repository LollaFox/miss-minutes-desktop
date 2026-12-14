const fs=require('node:fs')
const {all}=require('./scripts/source.cjs')
fs.mkdirSync('web',{recursive:true})
fs.writeFileSync('web/index.html',`<!DOCTYPE html><html lang="zh-Hans"><head><meta charset="UTF-8"><meta http-equiv="Content-Security-Policy" content="default-src 'none'; style-src 'unsafe-inline'; script-src 'unsafe-inline'; base-uri 'none'; form-action 'none'"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Miss Minutes</title><style>html,body,#pet{background:transparent;margin:0;width:100%;height:100%;overflow:hidden;user-select:none;-webkit-user-select:none;display:block}</style></head><body><canvas id="pet" width="280" height="270" aria-label="Miss Minutes"></canvas><script>${all}</script></body></html>`)
