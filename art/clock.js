// A small transparent theatre, in points. All painting happens at the current screen scale.
(()=>{
'use strict';
const PI=Math.PI,TAU=2*PI,rad=PI/180, sin=Math.sin,cos=Math.cos,abs=Math.abs,min=Math.min,max=Math.max;
const clamp=(v,a=0,b=1)=>max(a,min(b,v)), mix=(a,b,p)=>a+(b-a)*p;
function ease(a,b,x){let q=clamp((x-a)/(b-a));return q*q*(3-2*q)}
const bump=(x,a,b,c,d)=>ease(a,b,x)*(1-ease(c,d,x))
function keys(t,...a){if(t<a[0])return a[1];for(let i=2;i<a.length;i+=2)if(t<=a[i])return mix(a[i-1],a[i+1],ease(a[i-2],a[i],t));return a[a.length-1]}
function noise(seed){let x=Math.sin(seed*234.7743+8.43)*45372.523;return x-Math.floor(x)}
const ink='#34202a',rim='#60352b',paper='#ffeaca',milk='#fff6e4',shade='#ddb590',orange='#e1985e',orange2='#a84d32',amber='#f0b472',honey='#ffe1a0'
let g,useSilver=false;
const monoMap=new Map()
function silver(c){
 if(!useSilver||!c||typeof c!=='string'||c[0]!=='#')return c
 let u=monoMap.get(c)
 if(!u){
   let v=parseInt(c.slice(1,7),16)
   let l=Math.round(.3*(v>>16)+.59*(v>>8&255)+.11*(v&255))
   u='#'+l.toString(16).padStart(2,'0').repeat(3)+c.slice(7)
   monoMap.set(c,u)
 }
 return u
}
const cache=new Map()
function path2(d){let p=cache.get(d);if(!p){p=new Path2D(d);if(cache.size<155)cache.set(d,p)}return p}
function push(x=0,y=0,a=0,sx=1,sy=1){g.save();g.translate(x,y);if(a)g.rotate(a*rad);if(sx!==1||sy!==1)g.scale(sx,sy)}
function pop(){g.restore()}
function paint(f,s,w=1.6){if(f){g.fillStyle=silver(f);g.fill()}if(s&&w>0){g.lineWidth=w;g.strokeStyle=silver(s);g.stroke()}}
function path(d,f,s=ink,w=1.7){let p=path2(d);if(f){g.fillStyle=silver(f);g.fill(p)}if(s&&w>0){g.lineWidth=w;g.strokeStyle=silver(s);g.stroke(p)}}
function line(d,w=1.7,s=ink){path(d,null,s,w)}
function oval(x,y,rx,ry,f,s=null,w=1.6){g.beginPath();g.ellipse(x,y,max(.01,rx),max(.01,ry),0,0,TAU);paint(f,s,w)}
function dot(x,y,r,f,s=null,w=1.5){oval(x,y,r,r,f,s,w)}
function arc(x,y,r,start,end,color,w){g.beginPath();g.arc(x,y,r,start*rad,end*rad);paint(null,color,w)}
function ring(x,y,r,c,w){dot(x,y,r,null,c,w)}
function grad(x1,y1,x2,y2,...colors){
 const z=g.createLinearGradient(x1,y1,x2,y2)
 colors.forEach((c,i)=>z.addColorStop(i/(colors.length-1),silver(c)));return z
}
function rect(x,y,w,h,c){g.fillStyle=c;g.fillRect(x,y,w,h)}
function ripple(x,y,r,a){
 if(a<.005)return
 push(x,y);g.globalAlpha*=a
 ring(0,0,r,'#ffdfac98',.7)
 arc(0,0,r+2,181,278,'#d19f5c',1);arc(0,0,r+2,3,62,'#ffde9f',.8)
 pop()
}
function spark(x,y,size,a,rot=0){
 if(size<.15||a<.01)return
 push(x,y,rot,size,size);g.globalAlpha*=a
 path('M0 -1.4 Q.065 -.14 1.05 0 Q.065 .14 0 1.4 Q-.085 .17 -1.05 0 Q-.085 -.14 0 -1.4Z','#ffedb9','#bf7941',.11)
 pop()
}
function dial(p){
 const t=p.t,night=p.spectral
 const glow=g.createRadialGradient(-20,-34,4,-7,-6,76)
 const gold=['#ffcb92ea','#efa96cde','#e09159d9','#b66242e7','#763f36ed']
 const inky=['#8b5447f0','#593442ee','#3d293dee','#241b31eb','#161620fa']
 function shadeAt(f,b){let x=parseInt(f.slice(1),16),y=parseInt(b.slice(1),16)
 return 'rgba('+[24,16,8].map(i=>Math.round(mix(x>>>i&255,y>>>i&255,night))).join(',')+','+mix(x&255,y&255,night)/255+')'}
 for(let i=0;i<5;i++)glow.addColorStop([0,.42,.68,.86,1][i],night>.001?shadeAt(gold[i],inky[i]):gold[i])
 dot(0,0,63.3,glow,ink,2.6)
 ring(0,0,63.9,'#ffdea177',.62)
 ring(0,0,61.6,grad(-35,-56,33,54,'#fff4d2','#d58954','#83462e','#f9c883'),1.62)
 ring(0,0,60.1,'#652e274d',.85)
 let color=night>.01?shadeAt('#562d29fa','#e8b689dc'):'#562d29f5'
 for(let i=0;i<60;i++){
  const a=i*TAU/60,s=sin(a),c=-cos(a),major=i%15===0,minor=i%5===0
  if(minor){
    g.beginPath();g.moveTo(s*55.6,c*55.6);g.lineTo(s*(major?43.6:49.5),c*(major?43.6:49.5));paint(null,color,major?3.22:1.76)
  }else dot(56.7*s,56.7*c,.48,night>.45?'#f8e7c783':'#5d292462')
 }
 // A tiny progressing bead. Its sweep is independent of the expression.
 const sec=p.wall*TAU/60
 push(0,0,sec/rad)
 path('M0 -60.9 L1.75 -58.1 L0 -55.4 L-1.75 -58.1Z','#fff4c7','#97502b',.55)
 pop()
}
function lens(p){
 let z=p.sheen+2.5*sin(.53*p.t)
 push(0,0,z)
 path('M-58 -1 A58 58 0 0 1 18 -55 Q-23 -46 -58 -1Z','#fff9d624',null)
 path('M-56 -15 A58.1 58.1 0 0 1 -24 -52.5 Q-44 -42 -56 -15Z','#fffde489',null)
 arc(0,0,58.2,248,267,'#fff5ddd1',1.27)
 arc(0,0,58.4,20,45,'#ffeabd7a',1.15)
 arc(0,0,59,50,80,'#ffe4bf47',.86)
 pop()
 if(p.shine>0){
  const a=p.shine;g.save();g.beginPath();g.arc(0,0,60,0,TAU);g.clip()
  push(-116+a*232,0,23);rect(-4,-120,17,240,'#fff8d81b');rect(16,-120,4,240,'#fff7e91e');pop();g.restore()
 }
}
// The eyelash line is the actual top of the eye. Lid arcs close against the lower
// arc, preserving contact during a wink; the brows, pupils and mouth can lead or lag.
function eye(side,p){
 const u=side<0?p.left:p.right
 const closure=clamp(u), opened=1-closure
 const brow=side<0?p.browL:p.browR, gleam=p.spectral
 const tilt=(p.cant||0)
 const w=11.9+.66*p.surprise-.9*p.squint
 const cx=side*(20.2-.45*p.squint)
 push(cx,-8.7+.35*side*p.lip,-1.5*side,side,1)
 const joy=p.cheek
 const top= -14.6-2*p.surprise+6*p.squint
 const high= 13.6-4*joy-2*p.squint
 const shim=p.gy*1.3
 const crease=7.4-7.6*joy+shim
 const outer= mix(top+9.4-2.55*tilt+shim,crease-1.1,closure)
 const inner= mix(top+10.3+3.85*tilt+shim,crease+.32,closure)
 const apex=mix(top+shim+11*closure,crease+3.3-10.1*joy,Math.pow(closure,2.25))
 const floor=mix(high,crease,closure)
 const foot=mix(high+1.1,crease+3.3-10.1*joy,closure)
 // Upper arc, shared by mask, retrace and lashes.
 function upper(){g.moveTo(-w,inner);g.bezierCurveTo(-w*.89,apex-4.1*opened,w*.61,apex-5.65*opened,w,outer)}
 // Keep a curved base and a full rubber-hose dome until the last part of the blink.
 function opening(){
  g.beginPath();upper()
  let j=1-ease(.71,1,closure),floor2=max(max(inner,outer)+1.4*opened,floor)
  g.bezierCurveTo(w*1.12,outer+4*j,w*1.08,floor2-1.4*j,w*.80,floor2)
  g.bezierCurveTo(w*.43,floor2+1.58*j-joy*2,-w*.51,floor2+1.25*j-joy*2,-w*.78,floor2)
  g.bezierCurveTo(-w*1.08,floor2-1.24*j,-w*1.07,inner+5*j,-w,inner);g.closePath()
 }
 if(closure<.957){
  g.save();g.globalAlpha*=1-ease(.79,.957,closure)
  opening();g.clip()
  let iv=grad(0,-16,2,16,'#d6a87c','#fff0d4','#fff8e8','#f7dba6')
  rect(-17,-23,34,43,iv)
  let pu=clamp(p.pupil,.45,1.42)
  push(side*(p.gx*5.65-.27*side),p.gy*6.55+.5,0,side*pu,1+.08*p.surprise-.06*abs(p.gy))
  // One cutout instead of two white catchlights, honoring the old clock's pie eyes.
  let iris=grad(0,-12,0,12,'#231522','#33212a','#48242c')
  path('M1.8 -11.6 C-4 -13.4 -7.1 -6.4 -7.2 .7 C-7.3 8.3 -3.7 12.5 .1 12.5 C5 12.5 7.1 6.6 7 -.1 C7 -4.1 6.3 -6.8 5.1 -8.6 L.4 -4.25Z',iris,null)
  path('M-4.8 4.8 Q-1 11.2 4.5 6.2 Q2.2 11.3 -.5 11 Q-3.4 10.6 -4.8 4.8Z','#e190603d',null)
  dot(-2.5,-3.25,.88+gleam*.5,'#fff5dbc9')
  if(gleam>.03){g.globalAlpha*=gleam;dot(.1,.4,2.1,'#ffb261');dot(.1,.4,1.07,'#ffedd1')}
  pop()
  g.beginPath();upper();paint(null,'#60293329',4.8)
  g.restore()
  g.save();g.globalAlpha*=1-ease(.69,.95,closure);opening();paint(null,ink,1.65);g.restore()
 }
 if(closure>.29&&closure<.95){
  g.save();g.globalAlpha*=min(.74,closure*.93)*(1-ease(.72,.95,closure))
  g.beginPath();g.moveTo(-w*.86,inner-5.5)
  g.bezierCurveTo(-w*.48,apex-5,w*.45,apex-10,w*.88,outer-5.5)
  paint(null,'#824436',1.05);g.restore()
 }
 g.beginPath();upper();paint(null,ink,1.75+.6*closure)
 g.beginPath();upper()
 g.quadraticCurveTo(w+2.9,outer-.4,w+5.25,outer-4.2)
 g.quadraticCurveTo(w+3.55,outer+1.2,w-.45,outer+1.47)
 g.bezierCurveTo(w*.61,apex-5.65*opened+1.34,-w*.85,apex-4.1*opened+.61,-w,inner)
 paint(ink,null)
 // Lash roots are sampled from the same Bézier to prevent hovering lashes.
 for(let i=0;i<3;i++){
  let f=.722+.109*i,h=1-f
  let x=w*(-h*h*h-3*.89*h*h*f+3*.61*h*f*f+f*f*f)
  let y=inner*h*h*h+(apex-4.1*opened)*3*h*h*f+(apex-5.65*opened)*3*h*f*f+outer*f*f*f
  push(x,y,2+10*i+65*closure)
  let len=(5.15-i*.38)*(1-.28*closure)
  g.beginPath();g.moveTo(-.88,.48);g.quadraticCurveTo(.22,-2.3,.85,-len);g.quadraticCurveTo(2.36,-1.67,.9,.6);g.closePath();paint(ink,null);pop()
 }
 if(brow>-.8){
  let level=-23.7-3.6*brow+1.5*p.gy+3.1*closure
  push(0,level,-6*brow)
  g.globalAlpha*=clamp(.4+.72*brow+.33*p.surprise-.31*joy)
  g.beginPath();g.moveTo(-8,1.3+tilt);g.quadraticCurveTo(-2,-4.35-3*brow,9.2,-2.3-tilt);g.quadraticCurveTo(-.86,-1.84-2*brow,-7.7,3.1+tilt);g.closePath();paint(ink,null);pop()
 }
 pop()
}
function lips(p){
 const s=p.smile,open=p.open,grin=clamp(p.teeth),o=p.purse
 let w=mix(10.1+6.7*s+1.85*grin,3.6+2.6*open,o)
 const skew=p.lip*2.06
 const left=-4.4*s+skew+2.65, right=-4.4*s-skew+2.65
 const mid=1.41+2.9*s-3.55*open-1.45*o
 const base=mid+max(.05,10.4*open+5.3*grin+o*4)
 push(-.58*p.gx-.62*skew,17.6-.6*p.cheek,p.ma)
 function shape(){
  g.beginPath();g.moveTo(-w,left)
  g.bezierCurveTo(-w*.45-w*.5*o,mid-3.8*o,w*.48+w*.5*o,mid-3.8*o,w,right)
  g.bezierCurveTo(w*(.57+o*.5),base+.35,-w*(.46+.6*o),base+.35,-w,left)
  g.closePath()
 }
 if(grin+open+o>.09){
  g.save();shape();g.clip()
  rect(-25,-13,50,40,'#4a1e29')
  if(open>.16)oval(-.25*w,base-1.25,w*.91,open*4.9,'#e48570')
  if(grin>.025){
    g.beginPath();g.moveTo(-w-2,-12);g.lineTo(w+2,-12);g.lineTo(w+2,right+1.7)
    const low=mid+grin*4.6+1.32
    g.bezierCurveTo(w*.33,low,-w*.38,low,-w-2,left+.38);g.closePath()
    paint(grad(0,-3,1,8,milk,'#ffe0b6'),null)
  }
  g.restore();shape();paint(null,ink,1.63)
 }else{
  g.beginPath();g.moveTo(-w,left);g.bezierCurveTo(-w*.44,mid,w*.42,mid,w,right);paint(null,ink,1.83)
 }
 if(s>.34&&o<.1){
   g.save();g.globalAlpha*=ease(.34,.81,s);push(w-.27,right,-1)
   line('M-1.55 -1.25 Q.95 -1.19 2 1.21',1.36);pop();g.restore()
 }
 pop()
}
function face(p){
 const x=p.gx,y=p.gy
 push(x*4.4+p.fx,y*4.08+p.fy,p.roll,p.faceWidth,1)
 eye(-1,p);eye(1,p)
 dot(0,.3,2.78,p.spectral>.54?'#efad68':ink)
 dot(-.65,-.54,.72,'#ffe4ae75')
 lips(p)
 pop()
}
