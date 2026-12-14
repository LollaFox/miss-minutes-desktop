const {w,fs,createCanvas,board}=require('./load.cjs'),assert=require('node:assert/strict')
const a=w.clockArt, modes=Object.keys(a.spans),c=createCanvas(280,270),g=c.getContext('2d')
let bad=[],n=0, all=0,badFields=[],perMode={},stats={}
function clip(p,m,t) {
 g.setTransform(1,0,0,1,0,0);g.clearRect(0,0,280,270);a.scene(g,p)
 const pix=g.getImageData(0,0,280,270).data
 let left=280,right=0,top=270,bottom=0,ar=0
 for(let j=3;j<pix.length;j+=4)if(pix[j]>8){
  let i=(j-3)/4,x=i%280,y=(i-x)/280;left=Math.min(x,left);right=Math.max(x,right);top=Math.min(y,top);bottom=Math.max(y,bottom);ar++
 }
 let margin=Math.min(left,279-right,top,269-bottom)
 if(margin<1||ar<350)bad.push([m,t.toFixed(2),margin,left,right,top,bottom,ar])
 let stats=perMode[m]??{margin:999,minArea:99999,maxArea:0}
 stats.margin=Math.min(stats.margin,margin);stats.minArea=Math.min(stats.minArea,ar);stats.maxArea=Math.max(stats.maxArea,ar);perMode[m]=stats
 n++
}
for(let mode of modes){
 for(let j=0;j<=60;j++)clip(a.act(mode,j/60,j/60*a.spans[mode],5,true),mode,j/60)
}
let actor=new w.clockDirector()
const hour=new Date('2026-01-05T12:12:12+08:00')
for(let mode of ['demo','idle','work','auto']){
 actor.setMode(mode);let names=new Set(),fault=0,partial=0,full=0
 let N=mode==='idle'?36000:6600
 for(let i=0;i<N;i++){
  if(i%180===0)actor.pointer(140+Math.cos(i*.1)*110,111+Math.sin(i*.1)*81)
  if(mode==='auto'){
    if(i%1320===0)actor.setStatus('work')
    if(i%1320===776)actor.setStatus('waiting')
    if(i%1320===940)actor.setStatus((i%2640===940)?'review':'failed')
    if(i%1320===1180)actor.setStatus('idle')
    if(i%1320===530)actor.tap()
    if(i%1320===912)actor.drag(-19,4)
    if(i%1320===925)actor.drag(0,0)
  }
  let p=actor.step(1/60,hour);all++
  if(i%73===0){
    for(let [k,v] of Object.entries(p))if(typeof v==='number'&&!Number.isFinite(v))badFields.push([i,k,v])
    clip(p,mode,i/60)
  }
  if(mode==='work')assert.ok(p.folio>.999||i<33)
  names.add(p.name)
  if(p.fault>=.89)full++;else if(p.fault>.1)partial++
  fault+=p.fault
 }
 stats[mode]=[...names]
 if(mode==='demo')assert(modes.every(x=>names.has(x)))
 if(mode==='idle')stats['glitch']={partial:partial/N,full:full/N,faultVisible:(partial+full)/N,coverage:fault/N}
}
console.log({testedFrames:all,painted:n,issueCount:bad.length,badFields:badFields.slice(0,5),clipping:bad.slice(0,12),perMode,stats})
fs.writeFileSync('test/engine-check.json',JSON.stringify({testedFrames:all,painted:n,issues:bad,badFields,perMode,stats},null,2))
process.exitCode=badFields.length||bad.length?1:0
