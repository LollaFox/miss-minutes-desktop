function pixStroke(pts,color='#efece0',w=2){
 g.beginPath();g.moveTo(...pts[0]);for(let i=1;i<pts.length;i++)g.lineTo(...pts[i])
 paint(null,color,w)
}
function pixHand(angle,len,step,w,c){
 const a=angle*rad,x=sin(a),y=-cos(a)
 g.fillStyle=c
 for(let i=0;i<=len;i++)g.fillRect(step*Math.round(i*x/step)-w/2,step*Math.round(i*y/step)-w/2,w,w)
}
function cathode(p){
 const t=p.t,seed=Math.floor(t*10),a=p.noise
 let glass=g.createRadialGradient(-23,-29,1,0,0,68)
 glass.addColorStop(0,'#43494bf5');glass.addColorStop(.67,'#25292eea');glass.addColorStop(1,'#10151be9')
 dot(0,0,63.2,glass,'#1b1c24',2.6)
 ring(0,0,61.66,'#d8d8ce',1.26);ring(0,0,59.65,'#808789',.79)
 push();g.beginPath();g.arc(0,0,59.6,0,TAU);g.clip()
 const scroll=t*13%4
 for(let y=-64+scroll;y<64;y+=3.4)rect(-64,y,128,.71,'#e5f2ff14')
 const band=(t*46)%156-78
 rect(-64,band-6,128,11,grad(0,band-6,0,band+5,'#eff9f900','#e7fcff15','#ffffff00'))
 for(let n=0;n<18+15*a;n++){
  let k=seed*(n%3===1?.14:1)+n*143
  let y=-56+Math.floor(noise(k)*55)*2
  let amt=noise(k+3.24)
  let x=(n%2?1:-1)*((.1+a*.9)*15+33+8*amt)
  let w=3+25*noise(k-3.4)
  rect(x-w*.62,y,w,1.2+1.1*(n%2),'#fbf6ed1a')
  rect(x+3-w*.41,y,2+(n%3)*2,2,'#d7e0e24e')
  if(amt<a*.48)rect(x-w*.37,y-2,w*.5,3.4,'#fffcf19a')
 }
 for(let i=0;i<12;i++){
  push(0,0,i*30);let m=i%3===0
  rect(m?-2:-1.1,-55,m?4:2.2,m?7.1:4.1,m?'#f3f1e6':'#a6aeae')
  if(m)rect(-1.6,-46.3,3.2,1.8,'#a3a9aa')
  pop()
 }
 // The dead display has no pupils, no filled whites or lip color.
 let squint=clamp(p.raw,0,1),blink=ease(.21,.98,p.blink)
 g.lineJoin='miter';g.lineCap='square'
 for(let s of [-1,1]){
   push(s*21.8+Math.round(p.gx*2),-5.5+Math.round(p.gy*2))
   let h=10-4*Math.round(squint),v=h*(1-blink)
   if(v<2)pixStroke([[-8,0],[8,0]])
   else{
    let u=Math.min(4,v*.43)
    pixStroke([[-8,-v+u],[-6,-v+u],[-6,-v+u*.5],[-4,-v+u*.5],[-4,-v],[4,-v],[4,-v+u*.5],[6,-v+u*.5],[6,-v+u],[8,-v+u],[8,v-u],[6,v-u],[6,v-u*.5],[4,v-u*.5],[4,v],[-4,v],[-4,v-u*.5],[-6,v-u*.5],[-6,v-u],[-8,v-u],[-8,-v+u]],'#f2f1e6',2.12)
   }
   let by=-h-6-(s*p.dir===1&&p.fault<.95?2:0)
   pixStroke([[-7.5,by],[7.5,by]],'#eeefe6',2.2)
   pop()
 }
 let y=16
 if(p.purse>.3)pixStroke([[-4,y-2],[4,y-2],[4,y+6],[-4,y+6],[-4,y-2]])
 else if(squint>.5)pixStroke([[-11,y], [11,y],[11,y+4],[-11,y+4],[-11,y]])
 else pixStroke([[-12,y],[-8,y],[-8,y-1],[8,y-1],[8,y],[12,y],[12,y+4],[-12,y+4],[-12,y]])
 pixHand(p.minute,40,2.45,3.38,'#f5f2e7')
 pixHand(p.hour,30,2.48,3.9,'#afb5b9')
 rect(-4,-4,8,8,'#202629')
 pixStroke([[-3.6,-3.6],[3.6,-3.6],[3.6,3.6],[-3.6,3.6],[-3.6,-3.6]],'#eeeae2',1.86)
 pop()
 arc(0,0,58,205,253,'#f4faff50',1.23)
 arc(0,0,58,18,26,'#ecf1f667',.9)
}
// A discrete scan boundary moving with a stepped profile, stable between updates.
function tear(p,side){
 let q=p.dir, cut=(.5-p.fault)*202*q, tick=Math.floor(p.t*12)
 g.beginPath();let end=side*q*145;g.moveTo(end,-150)
 for(let y=-150;y<150;y+=3){
   let k=(noise(y+tick*31.55)-.5)*(6+p.noise*25)
   let x=cut+Math.round(k)+(side*q<0?.37:-.37)
   g.lineTo(x,y);g.lineTo(x,y+3)
 }
 g.lineTo(end,150);g.closePath();g.clip()
}
function dialOnly(p){
 regular(p)
}
function basicSignal(p){
 if(p.fault<=.002)return regular(p)
 if(p.fault<.998){
  push();tear(p,-1);regular(p);pop()
 }
 push()
 if(p.fault<.998)tear(p,1)
 const mono={...p,gray:true}
 // Metallic arms, kept on the same joints, so the cut can traverse the glove.
 push()
 const m=new Path2D('M-160 -140 H160 V172 H-160Z');m.ellipse(0,0,62.9*p.sx,62.9*p.sy,p.tilt*rad,0,TAU)
 g.clip(m,'evenodd');useSilver=true;stems(mono)
 push(0,0,p.tilt);p.arms.forEach(a=>limb(a,0));pop();pop()
 push(0,0,p.tilt);push(0,0,0,p.sx,p.sy);cathode(p);pop()
 p.arms.forEach(a=>limb(a,1));pop();useSilver=false
 pop()
 if(p.fault>.05&&p.fault<.95){
  const x=(.5-p.fault)*202*p.dir
  for(let i=0;i<14;i++){
   let y=Math.round(noise(i*1.4+Math.floor(p.t*8))*106-55)
   if(x*x+y*y>3100)continue
   let q=noise(i*43+Math.floor(p.t*9))
   rect(x-q*9,y,2+q*14,1+q*1.35,i%3===0?'#252329a3':'#f7f3ddab')
  }
 }
}
function bare(p){
 const t=p.t
 push(0,0,p.tilt)
 for(let [a,l] of [[p.hour,40],[p.minute,55]]){
   push(0,0,a)
   const metal=grad(-5,-12,5,-12,'#ba7c46','#ffedc0','#efb873','#a95836')
   path('M-2.2 10 L-3 -13 L-4.1 -'+(l-13)+' L0 -'+l+' L4.1 -'+(l-13)+' L3 -13 L2.2 10Z',metal,ink,1.9)
   path('M0 -3 L-1.68 -'+(l-13)+' L0 -'+(l-6)+' L1.68 -'+(l-13)+'Z',ink,null)
   pop()
 }
 dot(0,0,8.1,grad(-6,-5,8,5,'#fff0bc','#db8c47'),ink,2.1)
 dot(0,0,5,ink);dot(0,0,2.4,'#ffd38f')
 pop()
}
let raster=null
function buffer(n){
 const b=document.createElement('canvas');b.width=n;b.height=n;return b
}
function signal(p){
 let z=p.vanish, k=p.boot
 if(z>.999)return bare(p)
 if(k>.01||p.noise>.26||z>.01){
  const ctx=g,dim=k>.02?Math.round(57-29*k):424
  if(!raster||raster.width!==dim)raster=buffer(dim)
  g=raster.getContext('2d')
  g.setTransform(1,0,0,1,0,0);g.clearRect(0,0,dim,dim)
  g.lineCap='round';g.lineJoin='round';g.scale(dim/212,dim/212);g.translate(106,96)
  basicSignal(p)
  g=ctx
  if(z>.02)bare(p)
  push()
  g.imageSmoothingEnabled=k<.025
  if(z>.01){
   let s=1-ease(.28,1,z)
   // A 12-sector iris and CRT collapse, followed by a burst of suspended phosphor.
   g.scale(.15+.85*s,max(.007,1-ease(0,.79,z)))
   g.globalAlpha*=1-ease(.62,.99,z)
  }
  if(p.noise>.26){
   const sl=max(1,Math.round(dim/46))
   for(let y=0;y<dim;y+=sl){
    let m=noise(y+Math.floor(p.t*15)*1.21),d=min(sl,dim-y)
    let off=m<.28?(m-.16)*125*p.noise:0
    g.drawImage(raster,0,y,dim,d,-106+off,y/dim*212-96,212,d/dim*212+.16)
   }
  }else g.drawImage(raster,-106,-96,212,212)
  pop()
 }else basicSignal(p)
}
function decoration(p,above){
 if(p.petal>.001)streamer(p,above)
 const t=p.t
 if(p.orbit>.001){
  push();g.globalAlpha*=p.orbit
  if(!above){
   push(0,0,t*20,.96,.96)
   for(let i=0;i<4;i++){
    arc(0,0,77,i*90+3,i*90+59,'#fcd9a19e',.77)
    arc(0,0,81,i*90+30,i*90+80,'#dc9d61b0',1)
    push(0,0,i*90+18)
    path('M0 -72 L2.4 -78 L0 -84 L-2.4 -78Z','#fcdb9c','#8d5038',.7)
    pop()
   }
   pop()
  }
  for(let j=0;j<17;j++){
   let a=t*1.44+TAU*j/17
   if((sin(a)>0)!==above)continue
   let x=cos(a)*(78+10*sin(a*3+t)),y=sin(a)*21+x*(-.29+.065*sin(t))
   if(j%5===0)spark(x,y,3.1,.94,a/rad)
   else{dot(x,y,.7+.83*noise(j+.1),'#ffebba','#bc8454',.46)}
  }
  pop()
 }
 if(above&&p.orn>.003){
   let a=p.orn
   for(let j=0;j<6;j++){
     let u=t*.62+j*2.2,alpha=clamp(.56+.52*cos(u*5.66))
     let x=(j%2===0?-1:1)*(52+16*sin(u)+21*(1-a))
     let y=-50+13*cos(u*2.1)+12*j-14*(1-a)
     if(x*x+y*y>4200)spark(x,y,2.8+(j%3),alpha*a,12*cos(u))
   }
 }
 if(above&&p.steam>.01){
   for(let j=0;j<3;j++){
    const q=(t*.52+.29*j)%1,k=sin(q*PI)*p.steam
    push(67+q*16+sin(q*5)*3,-25-q*52,14*q,1.15-q*.38,1.15-q*.38)
    g.globalAlpha*=k
    line('M-4 -5 H4 L-4 4 H4',4,ink);line('M-4 -5 H4 L-4 4 H4',1.75,paper)
    pop()
   }
 }
}
// A spool of gold film follows the gloved index. Its width turns on a sine as it
// winds around the clock, with two perforated edges and a different front/back tint.
function streamer(p,above){
 const progress=p.ribbon
 function at(s){
   const a=-1.06+s*(TAU*1.38),r=69+16*sin(a*1.41+1.7*progress)
   const x=cos(a)*r,y=sin(a)*21+13+.36*x-22*cos(a*.6)-20*sin(progress*PI)
   const z=sin(a+.07)
   const q=cos(2.43*a-progress*5.6)*min(1,(s+.03)*9,(1.06-s)*9)
   return {x,y,z,q}
 }
 const lo=clamp(progress*1.72-.72),hi=clamp(progress*1.6)
 if(hi<=lo)return
 push();g.globalAlpha*=p.petal
 for(let j=0;j<96;j++){
  let m=j/96,n=(j+1)/96
  if(m>hi||n<lo)continue
  const l=at(max(m,lo)),r=at(min(n,hi))
  if((l.z+r.z>0)!==above)continue
  if(l.z>0){l.y+=14*l.z;r.y+=14*r.z}
  let c=l.q>0?'#90502dde':'#65373be8'
  function segment(w,color){
    g.beginPath();g.moveTo(l.x,l.y-l.q*w);g.lineTo(r.x,r.y-r.q*w);g.lineTo(r.x,r.y+r.q*w);g.lineTo(l.x,l.y+l.q*w);g.closePath();paint(color,color,.48)
  }
  segment(5.65,c);segment(4.96,l.q>0?'#efb969f7':'#bd7248f5')
  if(j%2===0){dot(l.x,l.y+l.q*3.65,.69,'#fff0b2');dot(l.x,l.y-l.q*3.65,.69,'#fff0b2')}
  if(j%3===0){g.beginPath();g.moveTo(l.x,l.y+l.q*2.35);g.lineTo(l.x,l.y-l.q*2.35);paint(null,c,.82)}
 }
 const r=at(hi)
 if((r.z>0)===above)spark(r.x,r.y+14*max(r.z,0),6,.9,p.t*45)
 pop()
}
// A miniature enamel clock under the face. The brass hands are driven by civil
// time; deployment changes their length, never their final angle.
function timepiece(p){
 const a=p.tell, t=p.t, s=p.civil
 push()
 g.globalAlpha*=a
 const copper=grad(-31,-36,37,40,'#fff4bd','#cf8551','#f5c384','#9e5c3b','#ffebae')
 const bevel=grad(-12,-28,28,41,'#fffadc','#f7c885','#ffedbe')
 const ocean=g.createRadialGradient(-12,-21,0,0,0,41)
 ocean.addColorStop(0,'#495567');ocean.addColorStop(.53,'#263449');ocean.addColorStop(1,'#121d30')
 dot(0,0,41.4,ocean,copper,1.18)
 ring(0,0,39.6,'#ffc8866b',.62)
 for(let j=0;j<60;j++){
   push(0,0,6*j)
   if(j%5===0){path('M-1.6 -38 L0 -33.3 L1.6 -38 L0 -39.6Z','#f3c884',null)}
   else{rect(-.36,-38.6,.72,1.65,'#ffde9eb2')}
   pop()
 }
 // The midnight sky turns once per minute behind the moon.
 push(0,0,s*6)
 for(let j=0;j<30;j++){
   let q=j*2.401,r=7+24*noise(j*2.4),x=r*sin(q),y=r*cos(q)
   if(j%7===0)spark(x,y,1.64,.45+.33*cos(t*2+j))
   else dot(x,y,.32+.35*noise(j*.55),'#ffe5b897')
 }
 pop()
 push(0,-19)
 arc(0,0,11,197,342,'#cca15fb0',.58)
 path('M3 -7 A7.72 7.72 0 1 0 7.35 2.1 A6.18 6.18 0 0 1 3 -7Z',bevel,null)
 spark(4,-3.5,2.1,.92)
 pop()
 for(let j=0;j<3;j++){
  let s=j-1
  spark(s*7,19.3-abs(s)*.8,j===1?2.8:1.52,.82)
 }
 line('M-15 20 Q0 30 15 20',.56,'#efbe78b0')
 for(let [ang,l,w] of [[s/120,26,2.56],[s/10,37,1.89]]){
   push(0,0,ang,1,.06+.94*ease(.13,.98,a))
   const shape='M-1.4 6 L-'+w+' -'+(l-8)+' L0 -'+l+' L'+w+' -'+(l-8)+' L1.4 6 Z'
   path(shape,bevel,'#1c1722',1.13)
   line('M0 -4 L0 -'+(l-7),.85,'#bd7141')
   pop()
 }
 push(0,0,s*6,1,.05+.95*ease(.32,1,a))
 line('M0 10 L0 -49',1.02,'#ed8154')
 dot(0,9.6,2.08,'#881f29','#f6aa73',.87)
 pop()
 dot(0,0,4,copper,ink,1.2)
 dot(0,0,1.76,'#792d2b');dot(-.53,-.48,.65,'#fff4e3')
 pop()
}
