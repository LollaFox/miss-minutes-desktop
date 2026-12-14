const workKinds=['read','inspect','notes','seal']
const performanceOrder=['wave','shush','read','inspect','notes','seal','review','curious','glitch','laugh','hop','ponder','waiting','failed','startle','secret','reboot','ribbon','count','tea','clock','scan','yawn','sleep','poise']
const pick=a=>a[Math.floor(Math.random()*a.length)]
const rand=(lo,hi)=>lo+(hi-lo)*Math.random()
function interpolate(p,q,k){
 const v={...q}
 for(let a in q)if(typeof q[a]==='number'&&typeof p[a]==='number'&&!['t','wall','variant','phase','dir','ribbon','civil'].includes(a))v[a]=mix(p[a],q[a],k)
 if(q.folio===0&&p.folio>0){v.phase=p.phase;v.variant=p.variant}
 if(q.fault===0&&p.fault>0)v.dir=p.dir
 for(let a of ['foot','toe','shoeAngle'])v[a]=p[a].map((x,i)=>mix(x,q[a][i],k))
 v.arms=q.arms.map((a,i)=>blendHand(p.arms[i],{...a,a:p.arms[i].a+wrapAngle(a.a-p.arms[i].a)},k))
 return v
}
class Director {
 constructor(){
   this.t=0;this.pointerX=0;this.pointerY=0;this.lastPoint=-100;this.lastInput=0;this.status='idle';this.mode='auto'
   this.bag=[];this.iteration=0;this.workIndex=0;this.script=0;this.lucky=0
   this.eyeX=0;this.eyeY=0;this.follow=0;this.dragX=0;this.dragY=0;this.hold=false;this.dragAmt=0
   this.nextBlink=rand(1.1,2.2);this.blinkStart=-2;this.dbl=false;this.blinkSpan=.22
   this.life=0;this.act='poise';this.length=2.16;this.seed=13;this.lastTap=-100;this.lastSecret=-120;this.faultSign=1
   this.target='idle';this.nextHour=-1;this.clickCount=0;this.glitchRate=2;this.localTime=new Date()
 }
 next(choice,duration=null,force=false){
   const carrying=workKinds.includes(this.act)&&workKinds.includes(choice)
   this.before=this.pose
   this.life=0;this.length=duration||spans[choice];this.seed=Math.floor(rand(1,22000))
   if(choice==='glitch'||choice==='reboot'){this.faultSign*=-1;this.seed=(this.seed&~1)+(this.faultSign===1?1:0)}
   this.blend=carrying?0:workKinds.includes(choice)||workKinds.includes(this.act)?.5:force?.24:.115
   if(carrying)this.before=null
   this.act=choice
 }
 idle(first=false){
   if(first){this.next('poise',rand(2.3,3.5),true);return}
   const hour=this.localTime.getHours()
   if(this.nextHour!==hour&&this.localTime.getMinutes()===0&&this.t>1){
    this.nextHour=hour;this.next('clock');return
   }
   if((this.act==='sleep'&&this.t-this.lastInput>140)&&Math.random()<.45){this.next('sleep',7.5);return}
   const faulted=['glitch','reboot'].includes(this.act)
   if(!faulted&&this.act!=='secret'&&this.glitchRate>0&&(this.glitchRate!==1||Math.random()<.255)){
    let k=this.lucky++%8
    // Paired scenes keep the fraction of faulty screen time around one half.
    let special=k===4||(k!==0&&Math.random()<.115)
    this.next(special?'reboot':'glitch',this.glitchRate===3?clamp(this.length*rand(2.2,2.65),5.8,9.7):clamp(this.length*rand(1.36,1.88),3.65,7.75))
    return
   }

   const night=(hour>=23||hour<6)
   if(this.t-this.lastInput>=(night?58:135)&&this.act!=='sleep'&&Math.random()<(night?.47:.16)){this.next(pick(['yawn','sleep']));return}
   if(!this.bag.length){
    this.bag=['shush','wave','scan','poise','curious','laugh','count','ponder','hop','ribbon','tea','poise','scan','shush','curious','secret']
    if(night)this.bag.push('yawn','sleep')
    for(let n=this.bag.length-1;n>0;n--){let r=Math.floor(Math.random()*(n+1));[this.bag[n],this.bag[r]]=[this.bag[r],this.bag[n]]}
   }
   let next=this.bag.pop();if(next===this.prevIdle&&this.bag.length){this.bag.unshift(next);next=this.bag.pop()}
   this.prevIdle=next;this.next(next,spans[next]*rand(.91,1.2))
 }
 startGroup(){
   this.oneOff=false;this.workIndex=0;this.iteration=0;this.script=0
   this.target=this.mode==='auto'?this.status:this.mode
   if(this.target==='idle')this.idle(true)
   else if(this.target==='work'){this.next('read',spans.read,true)}
   else if(this.target==='demo'){this.next(performanceOrder[0],null,true)}
   else this.next(this.target,null,true)
 }
 setMode(name){
  if(!(name in spans)&&!['work','demo','auto','idle'].includes(name))return
  this.mode=name;this.startGroup()
 }
 setStatus(name){
  if(!['idle','work','waiting','review','failed'].includes(name)||name===this.status)return
  this.status=name;if(this.mode==='auto')this.startGroup()
 }
 advance(){
  this.iteration++
  if(this.oneOff){this.startGroup();return}
  if(this.target==='idle')this.idle()
  else if(this.target==='work'){
    // Start with a complete dossier. Later dossiers vary in length and order.
    if(this.workIndex===0)this.pages=['inspect','notes','seal']
    if(!this.pages.length)this.pages=pick([
      ['read','inspect','read','notes','seal'],['read','notes','inspect','seal'],
      ['read','inspect','notes'],['read','notes','read','seal']
    ])
    this.workIndex++
    const name=this.pages.shift()
    this.next(name,spans[name]*rand(.93,1.19))
  }else if(this.target==='demo'){
    this.script=(this.script+1)%performanceOrder.length;this.next(performanceOrder[this.script])
  }else if(this.target==='clock'){this.life=this.length*.46;this.before=null}
  else this.next(this.target)
 }
 pointer(x,y){
   this.pointerX=x;this.pointerY=y;this.lastPoint=this.t
   if(Math.hypot(x-140,y-108)<180)this.lastInput=this.t
 }
 tap(){
   const chain=(this.t-this.lastTap<2.35)
   this.clickCount=chain?this.clickCount+1:1
   this.lastInput=this.lastTap=this.t
   const bag=['wave','laugh','hop','curious','shush','ribbon','startle','ponder']
   let chosen=pick(bag.filter(x=>x!==this.lastClicked))
   if(this.clickCount===3)chosen='secret'
   if(this.clickCount>=4){chosen='reboot';this.clickCount=0}
   if(this.act==='sleep'&&this.clickCount===1)chosen='startle'
   this.lastClicked=chosen;this.oneOff=true;this.next(chosen,spans[chosen]*.92,true)
 }
 drag(x,y){
   this.hold=x!==0||y!==0;this.dragX=clamp(x*.125,-1,1);this.dragY=clamp(y*.125,-1,1);this.lastInput=this.t
 }
 step(dt,wall=new Date()){
   this.localTime=wall;this.t+=dt;this.life+=dt
   if(this.life>=this.length)this.advance()
   let t=this.t
   const hour=wall.getHours()
   const u=clamp(this.life/this.length)
   let p=act(this.act,u,t,this.seed,this.target==='sleep'||this.target==='clock')
   if(this.before&&this.life<this.blend)p=interpolate(this.before,p,ease(0,this.blend,this.life))
   else this.before=null
   this.pose=p
   if(t>=this.nextBlink){
    this.blinkStart=t;this.blinkSpan=rand(.135,.225)
    this.nextBlink=t+rand(2.2,5.75)
    if(!this.dbl&&Math.random()<.16){this.nextBlink=t+.28;this.dbl=true}else this.dbl=false
   }
   const blink=bump(t-this.blinkStart,0,this.blinkSpan*.36,this.blinkSpan*.48,this.blinkSpan)
   const dx=this.pointerX-140,dy=this.pointerY-111,dist=Math.hypot(dx,dy)
   let follow=clamp(1-ease(.45,2.74,t-this.lastPoint))*(1-ease(180,650,dist))*ease(9,25,dist)
   const gift=workKinds.includes(this.act)
   if(gift)follow*=.11+.76*bump(u,.8,.859,.90,.97)
   if(['sleep','yawn','secret','hop','laugh','reboot','tea','clock'].includes(this.act))follow*=.04
   if(['curious','scan'].includes(this.act))follow*=.64
   this.follow=mix(this.follow,follow,1-Math.exp(-dt*8))
   this.eyeX=mix(this.eyeX,dx/max(25,dist),1-Math.exp(-dt*19));this.eyeY=mix(this.eyeY,dy/max(25,dist),1-Math.exp(-dt*17))
   const xWeight=this.follow
   p.gx=mix(p.gx,this.eyeX,xWeight);p.gy=mix(p.gy,this.eyeY,xWeight)
   p.tilt+=2.8*this.eyeX*this.follow
   // Minute saccades, easing the cheeks and upper lids after eye rotation.
   p.gx+=.019*sin(t*4.77)+.034*sin(t*2.55);p.gy+=.021*sin(t*3.4)
   p.fx+=.46*sin(2.43*t);p.fy+=.18*sin(1.78*t)
   p.left=clamp(p.left+.105*p.gy);p.right=clamp(p.right+.095*p.gy)
   p.blink=max(blink,p.blink);closeEyes(p,blink)
   p.wall=wall.getSeconds()+wall.getMilliseconds()/1000
   p.civil=3600*(hour%12)+60*wall.getMinutes()+p.wall
   if(p.tell>.001)p.tilt*=1-p.tell
   if((hour>=23||hour<6)&&this.mode==='auto'){p.fade*=.947;p.spectral=max(p.spectral,.095)}
   this.dragAmt=mix(this.dragAmt,this.hold?1:0,1-Math.exp(-dt*(this.hold?16:9)))
   if(this.dragAmt>.002){
    const a=this.dragAmt
    p.folio*=1-a;p.tea*=1-a;p.tell*=1-a;p.orbit*=1-a;p.fault*=1-a;p.vanish*=1-a;p.boot*=1-a
    p.dx-=5*this.dragX*a;p.tilt+=this.dragX*14*a;p.lift+=a*9;p.tuck=.6*a;p.cross=.28*a
    p.surprise+=a;p.gx=mix(p.gx,-this.dragX,a);p.gy=mix(p.gy,this.dragY,a)
    p.open=mix(p.open,.56,a);p.purse=mix(p.purse,.87,a);p.smile=mix(p.smile,.12,a)
    for(let s of [-1,1])gesture(p,s,h(s,s*77,18,s*65,-8+this.dragY*4,s*25,'fan'),a)
   }
   return p
 }
}
window.clockDirector=Director
function install(){
 const canvas=document.getElementById('pet')
 const ctx=canvas.getContext('2d',{alpha:true})
 const actor=new Director()
 let pause=false,pausedForPage=false,raf=0,last=0,lastFrame=null,ratio=1
 function resize(){
  ratio=min(4,(window.devicePixelRatio||1)*window.innerWidth/280)
  canvas.width=Math.ceil(280*ratio);canvas.height=Math.ceil(270*ratio)
  ctx.setTransform(canvas.width/280,0,0,canvas.height/270,0,0)
  show(0)
 }
 function show(dt){
  const p=actor.step(dt);lastFrame=p
  ctx.clearRect(-1,-1,282,272);scene(ctx,p)
 }
 function frame(tm){
   raf=0
   if(pause||pausedForPage)return
   const elapsed=last?(tm-last)*.001:.016
   const rate=actor.act==='sleep'?18:actor.act==='poise'&&!actor.hold?30:60
   if(elapsed>=1/rate-.001||!last){last=tm;show(min(elapsed,.12))}
   raf=requestAnimationFrame(frame)
 }
 function play(){if(!pause&&!pausedForPage&&!raf){last=0;raf=requestAnimationFrame(frame)}}
 window.pet={
  setMode(m){actor.setMode(m);if(pause)show(.001)},
  setStatus(s){actor.setStatus(s)},
  setGlitch(n){
    actor.glitchRate=clamp(Math.round(n),0,3)
    if(!n&&actor.target==='idle'&&!actor.oneOff&&['reboot','glitch'].includes(actor.act))actor.idle(true)
  },
  pointer(x,y){actor.pointer(x,y)},tap(){actor.tap()},drag(x,y){actor.drag(x,y)},
  setPaused(v){pause=!!v;if(!pause)play()},
  hitTest(x,y){
   if(x<0||x>=280||y<0||y>=270)return false
   const p=lastFrame
   if(!p)return false
   const xx=(x-140)/1.21-p.dx,yy=(y-111)/1.21-p.dy+p.lift
   if(xx*xx+yy*yy<61*61&&p.vanish<.51)return true
   return ctx.getImageData(Math.floor(x*canvas.width/280),Math.floor(y*canvas.height/270),1,1).data[3]>32
  },
  inspect(){return {state:actor.status,mode:actor.mode,act:actor.act,phase:actor.life/actor.length,t:actor.t,paused:pause,glitch:actor.glitchRate}}
 }
 addEventListener('resize',resize)
 resize();play()
}
if(typeof document.getElementById==='function')install()
