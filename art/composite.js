function regular(p){
 const intro=ease(0,.73,p.folio)
 push()
 const clip=new Path2D('M-160 -140 H160 V172 H-160Z')
 clip.ellipse(0,0,62.9*p.sx,62.9*p.sy,p.tilt*rad,0,TAU)
 g.clip(clip,'evenodd');stems(p)
 push(0,0,p.tilt)
 if(intro<1){g.globalAlpha*=1-intro;p.arms.forEach(a=>limb(a,0))}
 pop();pop()
 push(0,0,p.tilt)
 push(0,0,0,p.sx,p.sy);dial(p)
 if(p.tell<.999){push();g.globalAlpha*=1-p.tell;face(p);pop()}
 if(p.tell>.001)timepiece(p)
 lens(p);pop()
 if(p.tea>.001)drawTea(p,false)
 if(intro<1){push();g.globalAlpha*=1-intro;p.arms.forEach(a=>limb(a,1));pop()}
 if(p.tea>.001)drawTea(p,true)
 if(p.folio>.001&&window.drawFolio){window.drawFolio(g,p.phase,p.variant,p.folio,p.t)}
 pop()
}
function scene(ctx,p){
 g=ctx;g.save();g.lineJoin='round';g.lineCap='round'
 g.translate(140,111);g.scale(1.21,1.21)
 g.translate(p.dx,p.dy-p.lift)
 g.globalAlpha*=clamp(p.fade)
 if(p.orn||p.orbit||p.steam||p.petal)decoration(p,false)
 if(p.fault>0||p.vanish>0||p.boot>0)signal(p)
 else regular(p)
 if(p.orn||p.orbit||p.steam||p.petal)decoration(p,true)
 g.restore()
}
window.clockArt={scene,restPose,act,spans}
