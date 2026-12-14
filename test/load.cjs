const fs=require('fs'),vm=require('vm')
const {createCanvas,Path2D}=require('@napi-rs/canvas')
const w={Path2D,Math,Date,console,performance,Uint8ClampedArray,document:{createElement:()=>createCanvas(2,2)}}
w.window=w;w.globalThis=w
const {all}=require('../scripts/source.cjs')
vm.runInNewContext(all,w)
function board(list,n,sc=1,bg='#223537'){
 let c=createCanvas(280*n*sc,Math.ceil(list.length/n)*270*sc),x=c.getContext('2d')
 x.fillStyle=bg;x.fillRect(0,0,c.width,c.height)
 list.forEach((o,i)=>{x.save();x.translate(280*sc*(i%n),Math.floor(i/n)*270*sc);x.scale(sc,sc)
 if(i%2){x.fillStyle='#e9d9b9';x.fillRect(0,0,280,270)}
 w.clockArt.scene(x,Object.assign(w.clockArt.restPose(),o));x.restore()})
 return c
}
module.exports={w,board,createCanvas,fs,all}
