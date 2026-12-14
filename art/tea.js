// The visible props share the same wrist pivots as the gesture rig.
function teaAct(p,u,t,seed){
 const B=(a,b,c,d)=>bump(u,a,b,c,d),K=(...a)=>keys(u,...a)
 const hold=B(.014,.175,.843,.985), sip=B(.246,.411,.558,.745)
 const tip=B(.36,.457,.51,.609),side=B(.625,.69,.794,.9)
 const look=seed%2?1:-1
 p.tea=hold;p.sip=sip;p.teaTip=tip
 p.gx=look*K(0,0,.12,.05,.178,.13,.28,.12,.386,0,.598,0,.65,.15,.677,.93,.744,.96,.793,.91,.822,-.08,.927,-.03,1,0)
 p.gy=K(0,0,.132,.55,.222,.82,.392,.04,.57,.05,.628,.21,.723,-.1,.91,0,1,0)
 p.smile+=K(0,0,.16,-.15,.303,-.42,.484,-.46,.646,-.49,.733,-.31,.823,.31,.915,.23,1,0)
 p.purse=.95*B(.257,.361,.558,.65)
 p.open=.17*tip;p.lip+=.46*side
 p.browL+=.88*sip+.75*side;p.browR+=.52*sip+1.22*side
 p.left+=.4*side;p.right+=.09*side
 p.tilt+=-5.45*tip+1.94*hold+look*4.3*side
 p.dy+=1.62*hold-3.4*tip+1.01*B(.56,.61,.633,.704)
 p.dx-=1.8*hold;p.sheen+=7*sip
 p.cheek=.58*sip;p.toe[1]+=2.2*tip
 closeEyes(p,B(.331,.4,.535,.62),.62)
 // One glove supports the saucer, one curls around the cup handle.
 const motion=teaPosition(p)
 const left=h(-1,-64,56,-30+motion.px,10+motion.py,73,'drape',.91)
 const right=h(1,73-6*sip,41-8*sip,motion.cx+34*cos(motion.a*rad)-10*sin(motion.a*rad),
     motion.cy+34*sin(motion.a*rad)+10*cos(motion.a*rad),-71+motion.a*.82,'fist',.93)
 right.f=[.76,.84,.83-.79*B(.256,.37,.68,.838),.47,.59]
 gesture(p,-1,left,hold);gesture(p,1,right,hold)
}
function teaPosition(p){
 const h=p.tea||0,s=p.sip||0,t=p.teaTip||0
 const px=-1.5-6*s,py=56.5+6*(1-h)+.72*sin(p.t*3)-1.1*s
 return {px,py,cx:px+12.4*s,cy:py-18.9-(py-35.1)*s-1.75*t,a:-2*s-14.5*t}
}
function drawTea(p,front){
 if(!p.tea||p.tea<.22)return
 const {px,py,cx,cy,a}=teaPosition(p)
 const k=ease(.39,.93,p.tea)
 const china=()=>grad(-14,-2,11,16,'#fffcf0','#fff3d6','#e3c298','#dbab77')
 push();g.globalAlpha*=k
 if(!front){
  // Saucer back and foot.
  push(px,py,0,.59+.41*k,.6+.4*k)
  path('M-24 0 Q-18 8 -8 8 L8 8 Q18 8 24 0Z',china(),ink,1.7)
  oval(0,0,24,4.5,'#f7dfae',ink,1.75)
  oval(0,0,19,2.85,'#e2ba80','#947044',.92)
  oval(0,.6,12,1.86,'#b6724173')
  pop()
  push(cx,cy,a,.59+.41*k,.65+.35*k)
  // Two thin wisps over the tea, cancelling toward the lips.
  for(let i=0;i<3;i++){
   const q=(p.t*.66+.334*i)%1, v=sin(q*PI),x=-8+i*7-7*q+sin(q*PI*2+i)*1.7
   push(x,-4-17*q)
   g.globalAlpha*=v*(.65-.51*p.sip)
   path('M0 0 C-6 -5 5 -8 -.3 -14 C8 -7 -4 -5 0 0Z','#fff4d6',null)
   pop()
  }
  const handle='M12.5 4 C25 -4 27.6 11 13 12'
  line(handle,6.3,ink);line(handle,3.38,'#fceacc');line(handle,.95,'#be8636')
  path('M-7.6 14 L-8 17 Q-7 19 0 19 Q7 19 8 17 L7.6 14Z',china(),ink,1.6)
  path('M-15 .2 C-14 12 -9 16 0 16.2 Q14 16.4 15 0Z',china(),ink,1.78)
  line('M-14.2 4 Q0 9.35 14.2 4',2.75,'#20585d')
  line('M-14.2 4.5 Q0 9.9 14.2 4.5',.8,'#e7b264')
  line('M-10 12 Q0 17.5 10 12',1.1,'#b88a47')
  path('M0 7.8 L2.5 10.6 L0 13.4 L-2.5 10.6Z','#266064',null)
  dot(0,10.6,.6,'#fee7ab')
  oval(0,0,15.2,3.8,'#fff3cd',ink,1.6)
  oval(0,.28,12.5,2.25,'#9b4e25','#c98a42',.9)
  oval(-2,.2,8.5,1.37,'#7f321d')
  line('M-11 .32 Q-9 -.84 -6 -.73',.93,'#ffe6b1')
  line('M-11.6 6.3 L-10 9.4',1.55,'#fffbeb')
  pop()
 }else{
  // Front edge of the saucer rests on top of the supporting fingers.
  push(px,py,0,.59+.41*k,.6+.4*k)
  path('M-23.6 .4 Q0 9.4 23.6 .4 Q18 7.4 8 8 H-8 Q-18 7.5 -23.6 .4Z',china(),ink,1.32)
  line('M-21.2 2.6 Q0 10.3 21.2 2.6',1.35,'#236068')
  line('M-21.5 1.2 Q0 8 21.5 1.2',.85,'#f1b651')
  pop()
 }
 pop()
}
