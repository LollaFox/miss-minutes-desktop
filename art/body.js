function shoe(x,y,side,a=0){
 push(x,y,a,side,1)
 const d='M-6.9 1 Q-8 -6 -5.3 -12 Q-1.2 -15 4.2 -12.1 L6.2 -9.4 C12 -9.8 20 -7 19 -1.9 C18.6 2.1 13.5 2.1 8 2 L1 1.3 L-1 0.3 L-1.7 2 L-6 2Z'
 path(d,grad(2,-14,2,2,amber,'#d88c52','#ae542e'),ink,1.95)
 line('M-6 -.7 L-1 -1 Q13 1 18 -2',1.25,ink)
 line('M-4.4 -10.6 Q-.5 -12.8 4 -10.5',1.5,'#ffde9d')
 line('M6 -9.3 Q1.4 -9.2 -.2 -7.1',1.45,rim)
 path('M5 -7 Q12 -9 16 -5 Q10 -6.4 5 -5Z','#ffe0a4bc',null)
 pop()
}
function cuff(){
 path('M-5.8 -0.2 L-5.5 5.4 Q-1 7 5.7 5.1 L5.8 -0.7Z',amber,ink,1.45)
 line('M-5 2.2 Q0 3.9 5.6 2.3',1.14)
}
function stems(p){
 const lift=p.lift
 for(let c of [-1,1]){
  const j=c<0?0:1
  const x=c*(9.8-14*p.cross)+p.foot[j]*.86-p.dx*.62
  const y=96.3-p.dy+(1-p.tuck*.75)*lift-p.toe[j]-p.tuck*(17+j*8)
  const ang=c*(p.toe[j]*2.7+26*p.cross+4.5*p.tuck)+p.shoeAngle[j]
  const kx=c*(12+10*p.tuck)+p.foot[j]*.62-p.dx*.7
  const ky=y-18.3-p.knee*3
  let d='M'+c*10+' 52 Q'+kx+' '+ky+' '+x+' '+(y-9.8)
  line(d,4.45,ink);line(d,1.26,'#ffc48285')
  shoe(x,y,c,ang)
 }
}
// Four-digit gloves. A continuous three-joint finger curve controls each index,
// middle and little finger; ease into a curl without swapping silhouettes.
const fingers={
 relax:[.39,.47,.59,.53,.53],fist:[.96,.98,.96,.82,.5],
 point:[.014,.97,.91,.72,.07],fan:[.018,.007,.08,.045,.95],
 whisper:[.015,.89,.98,.88,.11],drape:[.14,.12,.23,.54,.17],
 pinch:[.55,.65,.81,.12,.34],beckon:[.91,.97,.91,.35,.55],
 half:[.46,.33,.44,.21,.78],salute:[0,.03,.22,.78,.11],
 snap:[.075,.94,.88,.26,.74]
}
function h(s,ex,ey,wx,wy,angle,t='relax',k=1){
 return {s,ex,ey,wx,wy,a:angle,k,f:[...fingers[t]]}
}
function rest(s){
 return s<0?h(-1,-77,31,-50,35,51,'fist',1):h(1,78,32,55,39,207,'drape',.91)
}
function blendHand(x,y,f){
 let r={s:x.s};for(let k of ['ex','ey','wx','wy','a','k'])r[k]=mix(x[k],y[k],f)
 r.f=x.f.map((v,i)=>mix(v,y.f[i],f));return r
}
function glove(A){
 const {s,wx,wy,a,k,f}=A
 push(wx,wy,a,s*k,k)
 const ivory=grad(-6,-24,8,1,'#fffdf3','#fff2d5','#e6c4a0')
 const finger=[]
 for(let i=0;i<3;i++){
  const q=f[i],x=(i-1)*5.03,y=-8
  let length=[16.5,18.4,14.3][i]+(i===0&&f[1]>.82?3.2:0)
  let direction=(i-1)*(.62+f[4]*4.2)-1.15+q*2.0
  let xx=x+direction*(1-.46*q),yy=y-length*(1-.73*q)
  let d='M'+x+' '+y+' C'+(x+.21*direction)+' '+(y-5.4)+' '+(xx+q*3.1)+' '+(yy-4.8*q)+' '+(xx-q*.5)+' '+yy
  finger.push([d,i===2?4.95:5.4,q,xx,yy])
 }
 const thumb='M-4 -4 Q'+(-11.5+f[3]*3)+' '+(-5.2-f[3]*7)+' '+(-12.8+f[3]*11.5)+' '+(-12.9+f[3]*5.2)
 const base='M-5 1 C-8 -3 -9 -7 -7 -11 C-4 -15 4 -15 7.5 -10 Q9 -5 5 .4 Q.4 2.8 -5 1Z'
 cuff()
 path(base,ivory,ink,1.8)
 for(let [d,width] of finger)line(d,width+3.5)
 for(let [d,width,q,xx,yy] of finger)line(d,width,ivory)
 path(base,ivory,null)
 for(let i=1;i<3;i++){
  let l=finger[i-1],r=finger[i],q=max(l[2],r[2]),x=(r[3]+l[3])*.5
  let top=max(l[4],r[4])
  g.beginPath();g.moveTo(x,top+.03);g.quadraticCurveTo(x+1.2*q,top+1.38,x-1.18*q,top+3.6+2.85*q);paint(null,ink,1.05)
 }
 path('M-5.1 -2 Q-.1 -.5 6 -4 L4.75 .1 Q-.4 2.6 -5.1 .1Z','#dbb08d74',null)
 line(thumb,8.35);line(thumb,5.05,ivory)
 dot(-4,-4,2.99,ivory)
 g.beginPath();g.moveTo(-5.8,-7+f[3]);g.quadraticCurveTo(-3.6,-8,-.7,-5);paint(null,rim,1.04)
 pop()
}
function limb(A,part){
 const {s,ex,ey,wx,wy,a}=A
 let x=wx-3*sin(a*rad),y=wy+3*cos(a*rad)
 let ax=ex+(s*54-ex)*.15,ay=ey+(9-ey)*.15,bx=ex+(x-ex)*.14,by=ey+(y-ey)*.14
 function curve(){
  g.beginPath()
  if(!part){g.moveTo(53*s,7);g.quadraticCurveTo(ex*.915,ey*.45+5,ax,ay);g.quadraticCurveTo(ex,ey,bx,by)}
  else g.moveTo(bx,by)
  g.quadraticCurveTo(.5*(bx+x),.5*(by+y)+clamp(abs(x-ex)*.16,1.8,9),x,y)
 }
 curve();paint(null,ink,8.68)
 curve();paint(null,grad(s*62,0,wx,wy,'#c0744c','#edab69','#c87946'),5.28)
 if(part){dot(bx,by,2.47,'#e4a061');glove(A)}
}
function restPose(){
 return {t:0,wall:0,dx:0,dy:0,tilt:0,roll:0,ma:0,lift:0,cross:0,tuck:0,knee:0,sy:1,sx:1,
  foot:[0,0],toe:[0,0],shoeAngle:[0,0],arms:[rest(-1),rest(1)],
  spectral:0,shine:0,sheen:0,faceWidth:1,fx:0,fy:0,left:.08,right:.08,
  gx:0,gy:0,smile:.31,lip:.1,open:0,teeth:0,purse:0,browL:-.32,browR:-.32,
  squint:0,surprise:0,cant:0,cheek:0,pupil:1,
  folio:0,phase:0,variant:0,fade:1,fault:0,dir:1,noise:0,vanish:0,boot:0,orn:0,orbit:0,
  hour:0,minute:0,raw:0,petal:0,ink:0,ribbon:0,trail:0,steam:0,blink:0,tea:0,sip:0,teaTip:0,tell:0,civil:36575}
}
