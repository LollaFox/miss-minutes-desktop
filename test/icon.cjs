const {w,createCanvas,fs}=require('./load.cjs'),a=w.clockArt
fs.mkdirSync('MissMinutes.iconset',{recursive:true})
for(let r of [1,2])for(let d of [16,32,128,256,512]){
 const n=r*d
 let c=createCanvas(n,n),ctx=c.getContext('2d')
 ctx.scale(n/1024,n/1024)
 let b=ctx.createLinearGradient(90,0,960,1050)
 b.addColorStop(0,'#507775');b.addColorStop(.32,'#254742');b.addColorStop(.71,'#152e32');b.addColorStop(1,'#0a1b23')
 ctx.beginPath();ctx.roundRect(90,90,844,844,192)
 ctx.save();ctx.shadowBlur=n*.024;ctx.shadowOffsetY=n*.025;ctx.shadowColor='#1f0d0762';ctx.fillStyle=b;ctx.fill();ctx.restore()
 ctx.lineWidth=4;ctx.strokeStyle='#ead4a765';ctx.stroke()
 ctx.save();ctx.clip()
 ctx.strokeStyle='#f9d6a47c';ctx.lineWidth=4
 ctx.beginPath();ctx.roundRect(108,108,808,808,176);ctx.stroke()
 for(let j=0;j<12;j++){
  if(j%3===0)continue
  ctx.beginPath();ctx.arc(512,453,382,j*Math.PI/6-.17,j*Math.PI/6+.17);ctx.stroke()
 }
 let p=a.restPose()
 Object.assign(p,{tilt:-5,smile:.74,teeth:.72,open:.19,left:.035,right:.017,gx:.027,gy:.01,browL:-.45,browR:.51,wall:4,sheen:8,lip:.17})
 ctx.translate(512,427);ctx.scale(4.06,4.06);ctx.translate(-140,-111)
 a.scene(ctx,p);ctx.restore()
 let img=c.toBuffer('image/png')
 fs.writeFileSync('MissMinutes.iconset/icon_'+d+'x'+d+(r===2?'@2x':'')+'.png',img)
}
