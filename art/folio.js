// A pocket dossier, hand drawn in the same 126-point character space as the dial.
(function (world) {
  'use strict';
  const pi=Math.PI,rad=pi/180;
  const ink='#37232a',edge='#673b30',copper='#b37845',gold='#efbe76';
  const knot=(x,a,b)=>Math.min(1,Math.max(0,(x-a)/(b-a)));
  const mix=(a,b,t)=>a+(b-a)*t;
  function ease(t,a,b){const u=knot(t,a,b);return u*u*(3-2*u);}
  function arc(t,a,b){return Math.sin(pi*knot(t,a,b));}
  function lift(t,a,b,c,d){return ease(t,a,b)*(1-ease(t,c,d));}
  const neutral=[-.23,.65,.26,.18,0,0];
  // Keys give the tiny saccades their own timing, independent of hands and pages.
  const looks=[
    [[0,...neutral],[.09,-.69,.62,.25,.1,-1.9,.35],[.15,-.57,.78,.31,.11,-1.7,.6],
     [.208,.16,.75,.3,.12,-.8,.45],[.246,.14,.83,.36,.065,-.1,.3],
     [.31,.79,.7,.24,.075,1.9,.16],[.41,.78,.55,.21,.11,2.4,-.75],
     [.51,.23,.46,.16,.14,1.2,-1.2],[.612,-.53,.72,.25,.14,-1.2,-.15],
     [.702,-.56,.81,.34,.14,-1.7,.88],[.77,-.5,.65,.29,.18,-1.5,.42],
     [.827,.07,-.12,.12,.24,-1.3,-.64],[.913,.15,-.14,.215,.54,-.76,-1.05],[1,...neutral]],
    [[0,...neutral],[.089,.53,.7,.35,.14,1.7,.33],[.17,.77,.36,.16,.06,2.8,-.2],
     [.254,.53,.53,.19,.09,1.9,-.12],[.377,-.61,.67,.2,.045,-2.8,.88],
     [.44,-.56,.73,.32,.03,-3.6,1.33],[.508,-.72,.62,.14,.05,-3.6,1.38],
     [.594,.5,.68,.26,.09,1.6,.54],[.688,.42,.86,.34,.02,2.15,1.66],
     [.755,.13,.15,.12,.17,1.67,.14],[.833,-.16,-.18,.22,.47,-1.7,-.97],
     [.921,.1,.16,.27,.41,-1.15,-.69],[1,...neutral]],
    [[0,...neutral],[.097,.56,.55,.24,.08,.51,.3],[.22,.66,.72,.3,.065,2,.76],
     [.294,.04,.56,.25,.065,-1.55,.81],[.431,.47,.59,.35,.125,.32,1.42],
     [.5,.07,.66,.3,.11,-1.42,.95],[.62,.4,.71,.29,.07,.64,1.29],
     [.69,.36,.59,.24,.08,1,-.01],[.718,.47,.73,.46,.1,.73,.69],
     [.765,.83,.59,.22,.4,2.3,-.41],[.836,.78,.6,.16,.44,1.3,-.52],
     [.881,.23,-.02,.19,.33,-.67,-.63],[.94,-.22,.04,.31,.29,-1.67,-.37],[1,...neutral]]
  ];
  looks.push([
    [0,...neutral],[.12,-.55,.83,.28,.12,-1,1],[.19,.59,.69,.16,.06,1.8,-.12],
    [.308,.7,.27,.18,.1,2,-1.45],[.4,.52,-.32,.17,.12,1.2,-2.22],
    [.48,.57,.68,.3,.09,-1.1,-2.15],[.512,.54,.82,.87,.065,.2,3.02],
    [.567,.5,.77,.4,.04,1.37,.85],[.666,.57,.64,.23,.12,2.35,.95],
    [.745,.54,.57,.27,.15,2.53,.56],[.809,.01,.035,.11,.38,-1.6,-.72],
    [.92,.015,-.02,.13,.75,-2.4,-.33],[1,...neutral]
  ]);
  function linearKeys(keys,t) {
    let i=1;while(i<keys.length-1 && keys[i][0]<t)i++;
    const a=keys[i-1],b=keys[i],q=ease(t,a[0],b[0]);
    return a.slice(1).map((v,k)=>mix(v,b[k+1],q));
  }
  world.folioAct=function(phase,variant) {
    const [gx,gy,lid,smile,tilt,bob]=linearKeys(looks[variant]||looks[0],phase);
    return {gx,gy,lid,smile,tilt,bob};
  };

  // Project the turning leaf as a bent surface around the bound vertical edge.
  // The loose corner leads the sewn edge. Front and back print follow its curvature.
  function leafPoint(u,v,r){
    const delay=.046*(v-.5);
    const k=Math.max(0,Math.min(1,r-delay*4*r*(1-r)));
    const a=pi*k,l=Math.sin(a),w=(47-3*v)*u;
    return [w*Math.cos(a)+Math.sin(pi*u)*l*(6.4-2*v),
       1+34*v-7.6*(u*1.93-.93*u*u)-l*(22.5-6*v)*Math.pow(u,.92)-5*l*Math.sin(u*pi)];
  }

  world.drawFolio=function(ctx,phase,variant,enter,time) {
    if(!(enter>0))return;
    const p=Math.max(0,Math.min(1,phase)),v=variant|0,open=ease(enter,0,1);
    const g=ctx;
    function push(x=0,y=0,a=0,sx=1,sy=1){g.save();g.translate(x,y);if(a)g.rotate(a*rad);if(sx!==1||sy!==1)g.scale(sx,sy);}
    function pop(){g.restore();}
    function path(d,f,s=ink,w=1.7) {
      const q=new Path2D(d);
      if(f){g.fillStyle=f;g.fill(q);}
      if(s&&w){g.lineWidth=w;g.strokeStyle=s;g.stroke(q);}
    }
    const line=(d,w=1,c=ink)=>path(d,null,c,w);
    function stroke(points,width,color){
      g.beginPath();g.moveTo(...points[0]);
      for(let k=1;k<points.length;k++)g.lineTo(...points[k]);
      g.lineWidth=width;g.strokeStyle=color;g.stroke();
    }
    function dot(x,y,r,f,s=null,w=1){
      g.beginPath();g.arc(x,y,r,0,2*pi);
      if(f){g.fillStyle=f;g.fill();}
      if(s){g.strokeStyle=s;g.lineWidth=w;g.stroke();}
    }
    function band(x,y,u,w,...colors){
      const grad=g.createLinearGradient(x,y,u,w);
      colors.forEach((c,k)=>grad.addColorStop(k/(colors.length-1),c));
      return grad;
    }
    const brass=()=>band(-4,-7,5,6,'#af6038','#ffe39c','#ab6a36','#f1b661');
    const silk=()=>band(-7,-8,5,10,'#fff9e7','#f7eace','#d9ae85');
    const flow=Math.sin(2*pi*p),suspend=arc(p,0,1);
    const turn=v===0?ease(p,.355,.682):0;
    const loft=Math.sin(turn*pi),settle=arc(p,.67,.775);
    const inspect=v===1?lift(p,.102,.193,.851,.963):0;
    const writing=v===2?lift(p,.096,.199,.798,.921):0;
    const sealing=v===3?lift(p,.128,.243,.796,.937):0;
    const thump=v===3?lift(p,.486,.509,.518,.565):0;
    const below=(1-open);
    const ax=flow*.67+below*7+.7*loft,
          ay=39+1.66*thump+below*31-2.8*suspend-1.22*loft+(v===0?.85*settle:0),
          angle=-flow*1.15-.75*loft+below*6;
    const sx=.57+.43*open,sy=.78+.22*open;
    function toLocal(x,y){
      const a=-angle*rad,dx=x-ax,dy=y-ay;
      return [(dx*Math.cos(a)-dy*Math.sin(a))/sx,(dx*Math.sin(a)+dy*Math.cos(a))/sy];
    }

    // The gilt clasp and page stack sit outside the paper surface.
    function binding(side) {
      push(0,0,0,side,1);
      const teal=band(0,0,0,40,'#41736c','#295152','#163942');
      path('M-1 3 Q22 -8 52 -8 L48 35.5 Q23 34 4.5 41 Q1 42 -1 40 Z',teal,ink,2.1);
      line('M5 38 Q23 32 45.8 32.7 L49.6 -5',.75,'#d69e5f');
      path('M39 33 L46 33 L47 25 Q45 29 39 33Z',brass(),edge,.8);
      dot(44.7,31.6,.7,'#76412b');
      if(side===1){
        path('M28 -5.4 L29 -11 Q35 -13.5 41 -12.2 L42 -5Z','#b35036',edge,1.36);
        line('M31 -9.1 L38 -9.75',1.28,'#f7d99e');
        path('M40 3 L53 1 L52 10 L40 12Z',gold,edge,1.2);
      } else {
        path('M36 4 L52 4 L52 13 L39 12Z','#cb8848',edge,1.3);
      }
      path('M0 1 Q18 -8 47.9 -6 L44.8 30.9 Q23 30 1 38 Z','#bf8e55',edge,1.4);
      line('M2 36 Q22 28 44 29.5',1.25,'#ffe6ae');
      line('M3 34.6 Q23 26.8 44 28.1',.9,'#8f542c');
      pop();
    }
    function portrait(){
      push(-29.8,6.5,-6);
      path('M-9 -7.5 H9 V8 H-9 Z','#fce8ba','#a8724b',.9);
      path('M-7.4 -6.2 H7.6 V6.6 H-7.4 Z',band(0,-7,0,7,'#3d4c4b','#7e7259'),null);
      path('M-5.8 6.2 Q-5 3 0 2.6 Q5 3 5.9 6.2Z','#e2bf87',null);
      dot(0,-1.4,3.55,'#e5c58c');
      line('M-8 -8 L-10 -5.1 M9 5 L7 8',1.3,edge);
      pop();
    }
    function stamp(x,y,r){
      push(x,y,8);
      dot(0,0,r,'#ae4f3111','#aa4b32',1.46);
      dot(0,0,r-2,null,'#b2603f',.7);
      path('M0 -3 L1.1 -1.2 L3 0 L1.1 1.05 L0 3 L-1.1 1.05 L-3 0 L-1.1 -1.2Z','#ae4f31',null);
      pop();
    }
    function paper(side){
      push(0,0,0,side,1);
      const cream=band(0,16,46,8,'#c89560','#f7d7a0','#ffeabc','#fff0cf','#f4d5a2');
      path('M0 1 Q17 -6.8 47 -6.6 L44 27.4 Q16 27 0 35Z',cream,'#6b4231',1.4);
      line('M4 4 L4.3 29',.88,'#c28c56');
      if(side===-1){
        line('M9 4 L17 2.2',2.18,'#9f4c36');
        line('M9 9.3 L17 7.5 M9 13 L17 11.2 M9 16.7 L16 15.2',1.09,'#90705a');
        line('M9 21 Q24 16 39 16 M9 25 Q19 22.3 31 21.4 M9 28.5 L16.8 26.5',1.2,'#896248');
      } else {
        line('M10 2.7 Q20 0 32 -.5',2.35,'#984e37');
        line('M10 8 Q18 5 37 4 M10 12 Q19 9 33 8 M10 16 L20 14',1.26,'#93644a');
        line('M10 20.4 L10 28.2 L25 25.3',.78,'#b58956');
        path('M11.4 25.2 L15.3 22 L18.5 23.1 L23.5 18.9 L23.5 24.4 L11.4 26.6Z','#4779714c',null);
        line('M11.4 25.2 L15.3 22 L18.5 23.1 L23.5 18.9',1.04,'#32605c');
        dot(23.5,18.9,1.18,'#8f4735');
      }
      pop();
      if(side===-1)portrait();else{
        const press=v===3?lift(p,.078,.192,.895,.973):0;
        push();g.globalAlpha*=1-press;stamp(34,17.5,6.6);pop();
        if(press>0 && p>.503){
          push(32,17.6,-12,1,1);g.globalAlpha*=press;
          path('M-9 2 L-11 11 -6 9 -3 13 -2 5 M7 4 L9 12 5 10 1 12 1 4Z','#a74534',edge,.96);
          for(let j=0;j<13;j++)dot(6.45*Math.sin(j*2*pi/13),6.45*Math.cos(j*2*pi/13),2.56,'#95332c');
          dot(0,0,7.55,'#bd5138','#76262d',1.08);dot(0,0,6.22,'#a33730','#fba96e',.92);
          path('M0 -4.55 L1.5 -1.35 4.2 0 1.5 1.44 0 4.37 -1.5 1.51 -4.25 0 -1.5 -1.32Z','#ffd389',null);
          line('M-5.27 -4.44 Q-4 -6 -1.7 -6.6',1.06,'#ffe7a2');pop();
        }
      }
    }
    function spread(){
      binding(-1);binding(1);
      path('M-4 36 Q0 33 4 36 L4.8 40 Q0 43 -4.8 40Z',brass(),ink,1.26);
      const swing=1.6*flow+3.2*loft+2.2*below;
      push(-22,28,swing);
      path('M-3.3 0 L3.5 0 L3.5 18 L0 14.4 L-3.3 18Z','#9a422e','#612a28',1.12);
      line('M-1 0 L-1 13',.98,'#d5734d');
      pop();
      paper(-1);paper(1);
      line('M0 1 V34.8',1.5,'#663728');
      line('M1.3 2 L1.3 33.8',.7,'#f5d8a4');
      for(let y of [5,15,25])path('M-2.6 '+y+' q2.6 -3 5.2 0',null,'#744127',1.2);
      for(let y of [4.65,14.65,24.65])line('M-2.2 '+y+' q2.2 -1.9 4.4 0',.64,'#ffdf9a');
    }

    function curl(){
      if(turn<=.0001||turn>=.9999)return;
      const r=turn;
      const point=(u,y)=>leafPoint(u,y,r);
      // Convex shadow follows the leading edge across the spread, stopping at the hinge.
      push();
      g.globalAlpha*=Math.min(1,loft*2.4);
      const cw=45*Math.cos(pi*r);
      const sh=band(0,1,cw||1,0,'#5b2e2970','#863f2907');
      path('M0 1 Q'+cw*.52+' -6 '+cw+' -4 L'+cw*.88+' 26 Q'+cw*.5+' 28 0 35Z',sh,null);
      pop();
      const outline=[];
      for(let i=0;i<=12;i++)outline.push(point(i/12,0));
      for(let i=1;i<=12;i++)outline.push(point(1,i/12));
      for(let i=11;i>=0;i--)outline.push(point(i/12,1));
      const end=point(1,0);
      const tint=band(0,25,end[0],end[1],'#d0a275','#f9d79e','#fff0d4','#fff7e1');
      g.beginPath();g.moveTo(0,1);
      for(const t of outline)g.lineTo(...t);
      g.closePath();g.save();
      g.globalAlpha*=Math.min(1,loft*8);
      g.fillStyle=tint;g.fill();
      g.lineWidth=1.54;g.strokeStyle='#6e402a';g.stroke();
      g.clip();
      for(let i=0;i<5;i++){
        const u=(i===4?.64:i===1?.71:.84),a=[];
        for(let k=0;k<12;k++)a.push(point(mix(.17,u,k/11),.18+i*.144));
        stroke(a,i===0?1.84:1.06,i===0?'#b57349':'#a87b56');
      }
      const shine=[];
      for(let i=0;i<=10;i++)shine.push(point(.945,i/10));
      stroke(shine,1.6,'#fff8df');
      g.restore();
    }

    // Screen-left hand grips the folio. The right hand's cuff is tied to the
    // elbow spline and cannot detach during a page turn or a tool change.
    function glove(x,y,side,a,curling) {
      push(x,y,a,side,1);
      path('M6 -4 L12 -3 Q13 3 10.8 7 L5.5 6Z',gold,ink,1.44);
      line('M9.6 -3.6 Q10.3 2 8.4 6.4',1.08,edge);
      const sf=silk();
      path('M8 -3 C5 -9 -5 -10 -10 -7.4 Q-14 -5 -10 -2.2 Q-13 -1 -11.6 1.2 Q-11 3.1 -8.7 3.5 Q-10 7 -5 8.4 Q2.1 10 6.8 5.5 Q9 2 8 -3Z',sf,ink,1.8);
      line('M-10 -2.2 Q-4 -3.7 .7 -.6 M-8.7 3.5 Q-4 2 0 4.4',1.3);
      push(0,-.6*curling,-8*curling);
      path('M6.7 -4 Q4.7 -9 -1.5 -10.6 C-6.4 -12 -7 -8 -4.6 -6.5 Q-3.1 -5.7 -1.7 -5.7 L1 -2.6',sf,ink,1.61);
      line('M-3.5 -8.6 Q-1 -9 1 -7.9',1.06,'#fffbea');
      pop();pop();
    }
    function sleeve(s,x,y,a){
      const pt=toLocal(s*60.9,15.7),rise=18*(1-open);
      const end=[x+s*8.3*Math.cos(a*rad)-1.6*Math.sin(a*rad),y+s*8.3*Math.sin(a*rad)+1.6*Math.cos(a*rad)];
      const reach=knot(49-x,0,59)*(s===1?1:0);
      const raised=s===1?ease(y,7,-17):0;
      const ex=s*(77-7*reach-3*raised),ey=9+14*reach-rise-6*raised;
      const d='M'+pt.join(' ')+' Q'+(s*(76+raised*17))+' '+(-5-rise)+' '+ex+' '+ey+
        ' C'+(s*(77-4*reach-11*raised))+' '+(ey+5)+' '+(end[0]+s*(14-15*raised))+' '+(end[1]+2+reach*6+7*raised)+' '+end.join(' ');
      line(d,9.3,ink);
      line(d,5.6,band(pt[0],pt[1],end[0],end[1],'#bd6946','#eaa568','#eaa368','#c67547'));
      line(d,1.05,'#fbd69662');
    }
    function lens(x,y,scale,rot,glint){
      if(scale<.001)return;
      push(x,y,rot,scale,scale);
      // Handle and bezel rotate about the pivot in the palm.
      path('M-1.7 0 L-15.8 -14.6 Q-17 -18 -14 -19 Q-12 -20 -10.2 -18 L3.2 -3Z',
        band(-1,-5,-4,-2,'#28232e','#653426','#2d2026'),ink,1.4);
      line('M-16 -11 L-11 -16',2.8,gold);
      line('M-10.7 -11 L-4 -4.5',.95,'#edb270');
      pop();
      const u=x+scale*(-24*Math.cos(rot*rad)+24*Math.sin(rot*rad));
      const h=y+scale*(-24*Math.sin(rot*rad)-24*Math.cos(rot*rad));
      push();
      g.beginPath();g.arc(u,h,13.2*scale,0,2*pi);g.clip();
      if(scale>.6){
        // Redraw paper directly, clipped by the circular lens. No snapshots.
        g.save();g.globalAlpha*=ease(scale,.6,.98);g.translate(u,h);g.scale(1.54,1.54);g.translate(-u,-h);
        const pageClip=new Path2D('M-47 -6.5 Q-15 -6 0 1 Q18 -7 47 -6.6 L44 27.4 Q20 27 0 35 Q-16 27 -44 27.4Z');
        g.clip(pageClip);paper(-1);paper(1);g.restore();
      }
      pop();
      push(u,h,0,scale,scale);
      dot(0,0,14.45,band(-7,-14,10,12,'#e1f6e874','#90c3be43','#77bbb863'),ink,5.2);
      dot(0,0,14.45,null,band(-10,-14,8,16,'#fff6c5','#c68843','#75412b','#f0b861'),2.65);
      line('M-10.8 -2.4 Q-9.9 -9 -2.8 -11.1',1.8,'#fffbe5d9');
      line('M.4 -11.1 L2.6 -10.85',1.05,'#fffbe5');
      line('M5.5 9.6 Q9 7.8 10.3 4.6',1,'#fff7cfbc');
      g.save();g.beginPath();g.arc(0,0,12.5,0,2*pi);g.clip();
      g.translate(38*glint-19,0);
      path('M-6 -14 L-3 -14 L6 14 L3 14Z','#fffde96e',null);
      g.restore();pop();
    }
    function inkPen(x,y,k,a) {
      if(k<=.001)return;
      push(x,y,a,k,k);
      // Nib and holder are one rigid tool, pivoting from a fixed point in the glove.
      path('M-13 10 L-15 16 L-9 13.7 L-4 7.6 L-7.4 4.6Z','#e2ab5c',ink,1.1);
      line('M-15 16 L-10.4 10.9',.85);
      path('M-8 6 L12 -17 Q15.5 -19.2 17.8 -15 L-3.6 10Z',band(8,-9,12,-5,'#183436','#276364','#1a373a'),ink,1.42);
      line('M11 -15 L15.1 -11.4',2.2,gold);
      line('M12 -11 L5.3 -3.3',1,'#f5c965');
      line('M-6.6 5.2 L-2.6 8.6',2,gold);
      dot(15.4,-15.7,1.65,'#e8a14f');
      pop();
    }

    function sealPress(x,y,rot){
      if(sealing<.001)return;
      push(x,y,rot,sealing,sealing*(1-.09*thump));
      // A turned rosewood knob and a heavy brass foot.
      path('M-5 8 Q-4 -3 -7 -10 C-13 -19 -5 -24 0 -24 C6 -24 12 -18 7 -10 Q4 -3 5 8Z',
        band(-8,-13,8,-13,'#533039','#a1503d','#633137','#331e2a'),ink,1.55);
      line('M-5.7 -15.9 Q-5.7 -20 -1.3 -20.6',1.27,'#ffca80');
      line('M-6 -9.4 Q0 -7 6 -9.4',1.93,gold);
      path('M-6 5 L6 5 L7 10 L12 11 L12 16 Q0 20 -12 16 L-12 11 L-7 10Z',
             band(-11,8,12,9,'#845033','#f9bf66','#ffdd8e','#aa6335','#e3a654'),ink,1.6);
      line('M-11 12 Q0 15 11 12',.95,edge);line('M-10 15 Q0 18 10 15',1.46,'#884132');
      pop();
      if(p>.52 && p<.711){
        const q=knot(p,.52,.711), u=13+q*11;
        push(32,17.6);
        g.globalAlpha*=Math.sin(pi*q);
        for(let k=0;k<8;k++){
          push(0,0,k*45+22.5);
          stroke([[0,u-5+3*q],[0,u]],2.2,edge);
          stroke([[0,u-5+3*q],[0,u]],1.19,'#ffe8a7');pop();
        }
        pop();
      }
    }
    // A comfortable carry pose is shared by all three loops for clean cuts.
    let hx=47,hy=17,ha=9;
    let markPath=null,markAlpha=0,penAngle=0,lensAngle=0;
    if(v===0){
      const pick=lift(p,.252,.415,.586,.758);
      const edge=leafPoint(.92,.50,turn);
      const targetX=mix(edge[0]+5,-12,ease(turn,.45,.88));
      const u=ease(p,.585,.769);
      hx=mix(47,targetX,pick);
      hy=17-13*pick+Math.max(-11,edge[1]-9)*pick*.61+u*(1-u)*68;
      ha=9+pick*21-21*lift(p,.501,.605,.69,.775);
    }else if(v===1){
      const q=linearKeys([
        [0,47,17,9,0],[.10,47,14,6,0],[.203,62,15,23,8],[.26,51,19,16,3],
        [.38,-4,30,-5,-3],[.458,-1,30,-3,1],[.505,-7,32,-2,1],
        [.592,45,34,19,-3],[.667,56,39,15,1],[.697,58,40,13,1],
        [.781,43,-20,-8,1.8],[.828,45,-20,-8,-2],[.891,59,7,10,-3],
        [.961,47,17,9,0],[1,47,17,9,0]],p);
      [hx,hy,ha,lensAngle]=q;
    }else if(v===3){
      [hx,hy,ha,penAngle]=linearKeys([
       [0,47,17,9,9],[.092,47,17,9,9],[.18,58,11,14,14],[.264,55,-5,22,18],
       [.337,39,-14,10,6],[.412,31,-23,8,-5],[.463,32,-22,5,0],[.507,32,1.1,0,0],
       [.552,32,.1,0,0],[.613,34,-12,8,3],[.714,52,-12,14,14],
       [.777,61,-7,23,20],[.861,59,10,14,17],[.944,47,17,9,9],[1,47,17,9,9]],p);
    }else{
      const a=ease(p,.285,.44),b=ease(p,.493,.621),check=ease(p,.672,.777);
      const pen=linearKeys([
        [0,47,17,9,0],[.096,47,14,9,7],[.195,53,2,14,9],
        [.285,24,-2,-4,0],[.44,40,-5,2,0],[.458,38,-8,5,0],
        [.493,24,2,-3,0],[.621,39,-1,3,0],[.64,41,-3,3,0],[.67,40,7,5,0],
        [.715,43,10,7,0],[.777,51,1,8,0],[.838,55,-5,10,-11],
        [.94,47,17,9,0],[1,47,17,9,0]],p);
      [hx,hy,ha,penAngle]=pen;
      if(p>.285&&p<.44)hy+=.62*Math.sin(37*a);
      if(p>.493&&p<.621)hy+=.49*Math.sin(24*b);
      markAlpha=1-ease(p,.835,.975);
      markPath=()=>{
        if(markAlpha<.001)return;
        push();g.globalAlpha*=markAlpha;
        function penTrace(x,y,length,progress,waves,amount){
          if(progress<=0)return;
          const points=[];
          for(let k=0;k<=38;k++){
            const z=k*progress/38;
            points.push([x+length*z,y-3*z+Math.sin(waves*z)*amount]);
          }
          stroke(points,1.1,'#884326');
        }
        penTrace(9,14,16,a,37,.62);
        penTrace(9,18,15,b,24,.49);
        if(check>0){
          const left=ease(p,.67,.715),right=ease(p,.715,.777);
          const pts=[[25,23],[25+3*left,23+3*left]];
          if(right>0)pts.push([28+8*right,26-9*right]);
          stroke(pts,1.8,'#9d3720');
        }
        pop();
      };
    }
    push(ax,ay,angle,sx,sy);
    g.globalAlpha*=ease(enter,0,.55);
    g.lineJoin='round';g.lineCap='round';
    const leftY=17+1.55*loft-1.2*inspect+.84*writing;
    sleeve(-1,-47,leftY,-11);
    spread();
    if(v===0)curl();
    if(markPath)markPath();
    glove(-47,leftY,-1,-11,.45+loft*.5);
    sleeve(1,hx,hy,ha);
    if(v===1)lens(hx,hy,inspect,lensAngle,(p*3.1)%1);
    if(v===2)inkPen(hx,hy,writing,penAngle);
    if(v===3)sealPress(hx,hy,penAngle);
    glove(hx,hy,1,ha,Math.max(inspect,writing,loft,sealing));
    pop();
  };
})(window);
