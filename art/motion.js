// Actor cues are normalized to each gesture, never to a fixed sprite-frame clock.
const spans={poise:3.7,scan:3.85,wave:2.45,shush:3.6,laugh:2.65,curious:3.15,ribbon:4.32,secret:4.85,waiting:3.3,review:3.8,failed:4.65,glitch:4.65,sleep:7.4,reboot:5.4,
 read:3.95,inspect:4.9,notes:4.6,seal:4.1,hop:2.4,ponder:4.55,yawn:4.16,startle:2.3,count:3.23,tea:5.7,clock:7.6}
const wrapAngle=x=>((x+540)%360)-180
function gesture(p,s,b,f){
 let i=s<0?0:1
 let a=p.arms[i];b.a=a.a+wrapAngle(b.a-a.a)
 p.arms[i]=blendHand(a,b,clamp(f))
}
function wink(p,side,a){if(side<0)p.left=mix(p.left,1,a);else p.right=mix(p.right,1,a)}
function closeEyes(p,a,joy=0){wink(p,-1,a);wink(p,1,a);p.cheek=max(p.cheek,joy*a)}
function settled(t,seed){
 const p=restPose(),inhale=sin(2.43*t+seed*.13),sway=sin(t*1.24+seed*.28)
 Object.assign(p,{t,wall:t,sheen:6*sway,dx:1.52*sway,dy:-1.4*inhale,tilt:1.57*sway,
   sy:1+.004*inhale,sx:1-.003*inhale,
   left:.095+.037*inhale,right:.088+.035*inhale,smile:.45+.12*sway,lip:.064*sway,
   browL:-.36+.18*sway,browR:-.29-.18*sway,pupil:1+.034*inhale})
 p.arms[0].wy+=.98*inhale;p.arms[1].wy-=.92*inhale
 p.arms[0].a+=3*sway;p.arms[1].a+=3*inhale
 p.arms[1].ex+=1.1*sway
 return p
}
function act(mode,u,t,seed=3,held=false){
 u=clamp(u)
 const p=settled(t,seed),sign=seed%2?1:-1
 const k=(...keys0)=>keys(u,...keys0),B=(a,b,c,d)=>bump(u,a,b,c,d),b=B(0,.2,.8,1)
 const q=sin(PI*u)
 const lift=(s,ex,ey,wx,wy,a,type,f,scale=1)=>gesture(p,s,h(s,ex,ey,wx,wy,a,type,scale),f)
 p.hour=sign*119;p.minute=0
 switch(mode){
 case 'tea':{teaAct(p,u,t,seed);break}
 case 'clock':{
   const wind=held?ease(.025,.225,u):B(.025,.225,.801,.986)
   const show=held?ease(.116,.29,u):B(.116,.29,.747,.913)
   const surprise=B(.03,.069,.087,.167)
   p.spectral=wind;p.tell=show;p.sheen+=wind*41
   p.surprise+=.92*surprise;p.gy=-.52*surprise;p.browL+=.94*surprise;p.browR+=.94*surprise
   p.open=.54*surprise;p.purse=.55*surprise
   closeEyes(p,wind,.27);p.smile+=.28*wind;p.tilt=(1-wind)*(p.tilt-4.5*wind)
   p.cross=.45*wind;p.tuck=.27*wind;p.lift=3.2*wind
   for(let s of [-1,1])lift(s,75*s,31,68*s,20+1.5*sin(1.3*t+s),s*36,'half',wind,.92)
   p.orn=.87*B(.11,.2,.29,.42)+.67*B(.73,.78,.86,.96)
   break
 }
 case 'poise': {
   let f=B(.14,.36,.57,.76)
   p.gx=sign*k(0,0,.18,0,.22,.55,.47,.55,.51,.036,.73,.06,1,0)
   p.gy=-.18*b+.33*f
   p.browR+=1.1*f;p.tilt+=2.2*f;p.smile+=.15*b;p.lip+=f*.24
   p.foot[1]+=2*b;p.toe[1]=2.2*B(.51,.56,.575,.66)
   p.shine=ease(.2,.96,u)
   break
 }
 case 'scan':{
   p.gx=sign*k(0,0,.105,.12,.15,.91,.35,.94,.415,-.85,.585,-.7,.63,-.25,.75,.02,1,0)
   p.gy=k(0,0,.22,-.44,.31,-.41,.47,.28,.62,.33,.76,-.08,1,0)
   p.tilt+=sign*k(0,0,.09,0,.29,4.7,.42,4,.61,-5,.86,-2,1,0)
   p.browR+=1.24*B(.13,.25,.45,.66);p.browL+=.82*B(.45,.64,.77,.99)
   p.left+=.3*B(.32,.4,.46,.72);p.smile-=.53*B(.18,.32,.55,.82);p.purse=.34*B(.21,.31,.42,.53)
   p.lip+=.38*B(.65,.78,.86,.99);p.foot[0]-=b*3;break
 }
 case 'wave':{
   let a=B(0,.22,.69,.97),f=sin((u-.24)*TAU*2.8)*B(.2,.29,.75,.87)
   p.gx=.48*B(.09,.13,.22,.29);p.gy=-.4*B(.09,.12,.23,.33)
   lift(1,77,19,60+f*6,1-7*a,-7+f*16,'fan',a,1.045)
   p.arms[1].f[1]+=.33*B(.55,.66,.73,.84);p.arms[1].f[2]+=.63*B(.49,.62,.69,.88)
   p.tilt-=5*a;p.smile+=.43*b;p.teeth=.83*b;p.open=.22*b;p.foot[1]+=4*b
   wink(p,-1,B(.41,.46,.54,.62));p.cheek=.58*a;p.browR+=.69*a
   p.dy-=2.64*a;p.toe[1]=3*a;break
 }
 case 'shush':{
   let a=B(.07,.31,.77,.98),close=B(.22,.44,.74,.98)
   const x=k(0,-22,.26,-11,.4,-4.4,.7,-5,.86,-14,1,-30)
   lift(-1,-60,53,x,44+sin(12*u),-4+8*(1-close),'whisper',a,1.12)
   p.gx=sign*k(0,0,.04,-.21,.09,-.94,.21,-.91,.29,.04,.75,.05,.84,.49,1,0)
   p.gy=-.19*b;p.lip=.43*a;p.browR+=1.25*b;p.browL+=.15*b
   p.left+=.24*close;p.right+=.16*close;p.tilt-=5.5*b;p.cant=.12*b
   p.smile+=k(0,0,.17,-.22,.41,-.41,.58,.18,.81,.32,1,0)
   p.purse=.92*B(.27,.41,.48,.64);p.open=.24*close;p.teeth=.44*B(.49,.68,.77,.93)
   p.dx+=2.1*a;p.shine=ease(.24,.9,u);p.cross=.18*a;break
 }
 case 'laugh':{
   let a=B(.09,.28,.77,.95),j=sin(u*TAU*3.8)*B(.16,.32,.72,.84)
   lift(-1,-61,48,-17,37+j,32,'drape',a,1.1)
   p.smile+=.53*b;p.teeth=.66*b;p.open=(.68+.25*j)*b;p.lip=.33*a
   p.dy+=j*2.3;p.tilt-=7*b+j*2;p.cheek=.92*b;p.toe[0]=max(0,2*j);p.sx+=.012*j;p.sy-=.015*j
   p.gx=.29*B(.7,.78,.84,.97);p.browL+=.83*b;p.browR+=.7*b
   closeEyes(p,B(.23,.31,.66,.77),1);p.orn=.71*B(.31,.46,.58,.74);break
 }
 case 'curious':{
   let a=B(.02,.24,.71,.98)
   lift(-1,-63,47,-15,43,33,'fist',a,1.04)
   p.gx=sign*k(0,0,.125,.88,.35,.82,.42,.43,.53,-.07,.85,0,1,0)
   p.gy=-.43*b+.65*B(.39,.48,.6,.8);p.tilt+=sign*11*a;p.dx+=4.5*sign*a;p.fx+=1.24*a
   p.browL+=1.3*b;p.browR+=.42*b;p.left+=.17*a;p.surprise=.76*b
   p.smile-=.59*b;p.purse=.88*B(.18,.37,.51,.77);p.open=.46*a;p.lip=.49*B(.62,.8,.89,1)
   p.pupil-=.17*a;p.foot[1]+=4*b;p.toe[1]=3*B(.22,.45,.59,.82);break
 }
 case 'ribbon':{
   let a=B(.04,.23,.8,.97),move=ease(.15,.83,u)
   lift(1,77,17,64+3*sin(move*TAU),-4-4*sin(move*PI),6+19*sin(move*TAU),'point',a)
   lift(-1,-73,25,-61,16,-48,'fan',a,.94)
   p.ribbon=move;p.petal=B(.13,.24,.8,.94);p.orn=B(.24,.41,.68,.88)
   p.lift=8*a;p.cross=.76*a;p.tuck=.35*a;p.tilt+=6.5*sin(move*TAU)
   p.gx=cos(move*TAU*1.42)*b;p.gy=-.64*sin(move*TAU*1.42)*b
   p.browR+=b;p.surprise=.41*b;p.teeth=.64*b;p.open=.23*b
   wink(p,1,B(.71,.755,.79,.86));p.cheek=.49*a;break
 }
 case 'hop':{
   const a=B(.06,.32,.61,.91)
   let air=clamp((u-.18)/.55),z=4*air*(1-air)
   let squash=B(.04,.155,.17,.22)+.72*B(.64,.75,.76,.84)
   p.lift=19*z;p.sy+=-.084*squash+.029*z;p.sx+=.046*squash-.021*z;p.dy+=7*squash;p.knee=squash
   p.cross=.95*z;p.tuck=.94*z;p.tilt+=(-11+9*air)*z
   for(let s of [-1,1])lift(s,75*s,23-17*z,64*s,22-43*z,29*s,'fan',a,1.02)
   p.smile+=.38*b;p.open=.57*b;p.teeth=.66*b;p.cheek=.91*b;p.orn=.86*z;closeEyes(p,B(.23,.37,.58,.68),1)
   break
 }
 case 'startle':{
   const a=B(.018,.14,.49,.93),shake=B(.05,.15,.27,.43)*sin(u*TAU*3.7)
   lift(1,70,26,44,17,-19,'fan',a);lift(-1,-70,26,-44,17,19,'fan',a)
   p.tilt+=7*shake;p.surprise=1.3*a;p.pupil-=.38*a;p.gy=-.28*b;p.dx+=2*shake
   p.smile-=.54*a;p.open=.8*a;p.purse=.9*a;p.browL+=1.22*a;p.browR+=1.35*a
   p.lift=9*B(.01,.11,.16,.29);p.toe[0]=3.1*a;p.toe[1]=2.4*a;p.sx+=.022*shake;p.sy-=.02*shake;break
 }
 case 'count':case 'waiting':{
   const a=B(0,.19,.78,.99),nod=sin(5*PI*(u-.26))*B(.18,.3,.7,.81)
   lift(1,74,31,59+4*nod,4+1.55*nod,6+25*nod,'point',a,1.03)
   p.gx=k(0,0,.15,.02,.22,.84,.45,.74,.51,.02,.76,0,.85,-.25,1,0)
   p.browL+=.1*b;p.browR+=1.2*b;p.left+=.25*b;p.right+=.11*b
   p.tilt+=3.8*b+1.3*nod;p.lip=.37*b;p.smile-=.45*b;p.toe[0]=2.7*max(0,nod);p.squint=.27*b
   if(mode==='waiting'){
    p.hour=126;p.minute=roundClock(t*36);p.raw=1
    p.fault=.49*B(.44,.53,.66,.75);p.noise=.34*B(.42,.49,.5,.53);p.dir=-1
   }
   break
 }
 case 'ponder':{
   let a=B(0,.23,.79,1),brow=B(.45,.64,.74,.96)
   lift(-1,-68,29,-52,-1+1.32*sin(35*u),24+4*sin(37*u),'point',a)
   p.tilt-=6*a;p.gx=k(0,0,.15,.26,.33,.76,.53,.84,.61,-.11,1,0)
   p.gy=-.82*a+.53*brow;p.left+=.14*b;p.browL+=.94*a;p.browR+=brow
   p.smile-=.68*a-.99*brow;p.purse=.46*B(.21,.37,.45,.61);p.teeth=.32*brow
   p.orn=.36*brow;p.shine=ease(.54,.86,u);break
 }
 case 'review':{
   let nod=B(.27,.42,.45,.62)
   lift(-1,-63,47,-21,41,38,'drape',B(0,.15,.45,.64),1.03)
   lift(1,77,28,59,-1,10,'pinch',B(.46,.67,.8,.95),1.08)
   p.gx=k(0,0,.08,-.75,.2,.71,.4,.2,.48,0,.63,.16,1,0);p.gy=.52*B(0,.09,.25,.44)-.18*b
   p.dy+=4.73*nod;p.tilt+=3.4*b-7.3*B(.42,.61,.8,.97);closeEyes(p,nod,.73)
   p.smile+=k(0,0,.18,-.38,.41,.31,.72,.53,1,0);p.teeth=.64*B(.26,.45,.78,.95)
   p.browL+=.75*b;p.shine=ease(.43,.87,u);p.orn=B(.42,.61,.72,.96)
   wink(p,-1,B(.63,.68,.74,.8));break
 }
 case 'yawn':case 'sleep':{
   let d=mode==='sleep',a=d&&held?1:B(0,.25,.8,1),j=d?.085*sin(u*TAU*2):.5
   lift(-1,-63,40,-20,40,29,'fist',a,1.11)
   p.smile-=.38*a;p.purse=a*(d?.71:.95);p.open=a*(d?.17+j:.89);p.tilt-=a*(d?11:6)
   p.dy+=a*(d?5+sin(t*1.6)*1.44:-1.7);p.browL+=.3*a;p.browR+=.3*a
   closeEyes(p,a,.08);p.steam=d?a:0;p.blink=a
   p.cross=.28*a;p.dx-=2.8*a;break
 }
 case 'secret':{
   let a=B(.01,.32,.79,.99),wick=B(.24,.46,.61,.83),warp=B(.31,.53,.72,.92)
   p.spectral=a;p.smile+=.78*wick;p.lip=.32*a;p.open=.28*a;p.teeth=wick
   p.tilt+=9*a;p.squint=.32*a;p.left+=.36*a;p.right+=.36*a;p.pupil-=.23*wick
   p.cant=.61*wick;p.orbit=warp;p.sheen=60*u;p.lift=4.6*warp;p.cross=warp;p.tuck=.59*warp
   p.dx+=2*sin(u*TAU)*a;p.gx=0;p.gy=-.03
   for(let s of [-1,1])lift(s,77*s,16,67*s,10,49*s,'fan',warp,.93)
   closeEyes(p,B(.1,.19,.22,.32),0);break
 }
 case 'failed':{
   let a=B(.15,.28,.67,.92)
   p.smile+=k(0,-.29,.14,-.8,.22,-.75,.48,.49,.68,.75,.88,.4,1,0)
   p.pupil-=.26*a;p.teeth=.95*B(.39,.53,.71,.88)
   p.gx=-.7*B(.012,.085,.16,.24);p.tilt+=6*b;p.spectral=B(.3,.47,.73,.93)
   p.left+=.25*a;p.right+=.21*a;p.cant=.69*a
   p.fault=k(0,0,.13,0,.19,.48,.24,.49,.31,1,.405,1,.48,.4,.52,0)
   p.minute=-23;p.hour=124;p.noise=.65*B(.12,.18,.34,.52);p.raw=1;break
 }
 case 'glitch': {
   let d=sign
   const scene=seed%3
   const echo=scene===1?B(.32,.38,.49,.56):0
   p.dir=d;p.fault=k(0,0,.064,0,.11,.51,.228,.5,.292,1,.70,1,.78,.52,.88,.48,.947,0,1,0)
   p.dir=u>.652?-d:d
   p.noise=max(.24*B(.105,.22,.72,.91),.58*B(.067,.086,.109,.13),.54*B(.227,.247,.278,.338),.47*B(.76,.81,.84,.92))
   p.raw=u>.467&&u<.84?1:0
   if(scene===1){
     p.fault-=.46*echo;p.noise+=.31*B(.312,.342,.355,.384)
     p.left+=.36*echo;p.right+=.35*echo;p.browL+=.76*echo;p.gy=-.48*echo
   }else if(scene===2){
     p.purse=.92*B(.34,.413,.57,.66);p.raw=1-p.raw
     p.surprise=.71*b;p.browL+=b;p.foot[0]-=3.9*b
   }
   p.hour=sign*(117+roundClock(21*u));p.minute=sign*roundClock(29*(1.3*u-.71))
   p.minute+=scene===1?roundClock(echo*312):scene===2?-roundClock(128*B(.36,.57,.62,.75)):0
   p.gx=.6*sign*B(.04,.085,.2,.3);p.browR+=b;p.tilt-=1.8*b
   p.arms[0].wy+=1.65*b;p.sheen+=7*b
   p.blink=max(p.blink,B(.43,.45,.466,.49),B(.613,.623,.629,.654))
   break
 }
 case 'reboot':{
   const off=B(.195,.32,.58,.695)
   p.vanish=off;p.dir=sign
   p.fault=k(0,0,.085,.5,.137,.53,.174,1,.692,1,.718,0,.85,0)
   p.noise=k(0,0,.068,.65,.115,.26,.186,.88,.245,.63,.32,0,.591,0,.66,.55,.747,.19,.81,0)
   p.boot=k(0,0,.201,0,.259,.86,.34,0,.59,1,.72,1,.79,.55,.867,0)
   p.minute=k(0,3,.266,8,.32,29,.49,389,.55,406,.666,713,.72,720)
   p.hour=k(0,-123,.256,-114,.32,-72,.53,-23,.561,-20,.682,116)
   p.orbit=.72*B(.24,.38,.49,.636)
   p.orn=B(.7,.81,.86,.98);p.raw=1;p.tilt-=3.4*b
   p.browR+=.96*b;p.smile+=.39*b;p.teeth=.58*b
   wink(p,-1,B(.701,.752,.845,.91));break
 }
 case 'work':case 'read':case 'inspect':case 'notes':case 'seal':{
   p.variant=mode==='inspect'?1:mode==='notes'?2:mode==='seal'?3:0;p.phase=u
   const a=window.folioAct(u,p.variant)
   const mood=B(.745,.792,.85,.93)
   p.folio=1;p.tilt=a.tilt;p.dy=a.bob+.44*sin(t*2.8);p.dx=.52*sin(t*.87)
   p.gx=a.gx;p.gy=a.gy;p.smile=a.smile+.083;p.left=a.lid+.028;p.right=a.lid
   p.sheen=4*sin(t*.97)+9*B(.28,.54,.6,.78)
   p.browR+=1.32*mood;p.browL+=.56*B(.1,.2,.36,.57)
   p.teeth=.37*B(.8,.86,.93,.986);p.lip+=.46*B(.72,.85,.91,.99)
   if(p.variant===1){p.right*=1-.94*mood;p.left+=.54*mood;p.pupil+=.2*mood;p.surprise=.64*mood}
   if(p.variant===3){
     const hit=B(.48,.506,.526,.572),intent=B(.263,.393,.514,.691)
     closeEyes(p,hit,.18);p.sx+=.024*hit;p.sy-=.035*hit;p.browR+=.97*intent
     p.purse=.45*intent;p.browL+=.37*intent;p.orn=.75*B(.515,.594,.656,.746)
     p.spectral=.36*B(.32,.45,.489,.614);p.surprise=.53*mood
   }
   if(p.variant===2){p.purse=.45*B(.26,.37,.6,.73);p.smile+=.12*mood}
   break
 }
 }
 p.name=mode
 return p
}
function roundClock(v){return 6*Math.round(v/6)}
