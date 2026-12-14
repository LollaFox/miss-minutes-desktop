const {w,fs}=require('./load.cjs'),assert=require('node:assert/strict')
let results={}
let fixed=new Date(2026,10,4,16,18,2)
let seed=2941983
Math.random=()=>{seed=(seed*1664525+1013904223)>>>0;return seed/4294967296}
for(let rate of [0,1,2,3]){
 const a=new w.clockDirector()
 a.setMode('idle');a.glitchRate=rate
 let total=24000,visible=0
 for(let i=0;i<total;i++){
   if(!(i%150))a.pointer(44,60)
   let p=a.step(.05,fixed);visible+=p.fault>.1
 }
 results[rate]=visible/total
 if(!rate)assert.equal(visible,0)
 if(rate===2)assert(Math.abs(visible/total-.5)<.1)
 if(rate>0)assert(results[rate]>results[rate-1])
}
let a=new w.clockDirector()
a.setMode('clock')
for(let i=0;i<1500;i++){
 let p=a.step(.05,fixed)
 if(i>55){assert(p.tell>0.999);assert.equal(p.civil,15482)}
}
a.setMode('idle');a.glitchRate=0
let atHour=new Date(2026,10,4,17,0,0)
for(let i=0;i<90;i++)a.step(.05,atHour)
assert.equal(a.act,'clock')
a.setMode('auto')
a.setStatus('work')
for(let i=0;i<80;i++)a.step(.03,fixed)
assert.equal(a.act,'read')
for(let j=0;j<4;j++){
 a.tap();for(let i=0;i<33;i++)a.step(.03,fixed)
 if(j===2)assert.equal(a.act,'secret')
 if(j===3)assert.equal(a.act,'reboot')
}
for(let i=0;i<210;i++)a.step(.03,fixed)
assert.equal(a.act,'read')
let acts=new Set()
for(let i=0;i<3000;i++){
 let p=a.step(.03,fixed)
 assert(p.folio>.99)
 acts.add(a.act)
}
assert.equal(acts.size,4)
console.log('Passed. Idle faults, 20 min per setting',results,'timepiece, hourly cue, secret, reboot, return to work',acts)
