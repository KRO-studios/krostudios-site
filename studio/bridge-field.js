/* Liquid Silk: the selected metallic cloth field behind the genuine 3D phone and app links. */
(() => {
  'use strict';
  const mounted=new WeakMap();
  const EFFECT_DURATION=1.35;
  const APPROACH_MS=300;
  const TAU=Math.PI*2;
  const clamp=(value,min=0,max=1)=>Math.max(min,Math.min(max,value));
  const mix=(a,b,t)=>a+(b-a)*t;
  // Each palette lights the fabric, its two sets of threads and the reflection.
  // The studio setting reproduces the original shader, including its warm glint.
  const lights={
    studio:    ['ea9b48','dd6d9d','f0c373','e88ebc','ffebd2','ffd89e','ffbadf','8d4729','7c3762'],
    kino:      ['e99345','b85646','ffc265','f0a471','ffebc0','ffeaba','ffae6b','9b4926','713e44'],
    echo:      ['9853fc','ec6ac3','a693ff','ff8cce','eadbff','b3baff','ffc0f2','5a3da4','9b368d'],
    tanakh:    ['26b491','eead4e','58ecc4','ffd375','e3ffdc','a0ffde','ffe2a3','126c62','ad6a36'],
    'half-life':['ff7228','cd4435','ffae49','ff6946','ffe5bf','ffce86','ff9165','b14411','a43220'],
    dune:      ['d69b53','b95836','ffd086','e39671','ffeacc','ffe1ac','ffb285','9c5d24','90411d'],
    rap:       ['319fee','6362fa','71d4ff','8889ff','d6efff','aeeeff','a7aaff','2145aa','4734ad'],
    beer:      ['f7b933','dc752c','ffdd68','ffb044','fff2b4','ffed94','ffb35f','b57817','a14b1b'],
    feed:      ['fa8b82','b869de','ffbf94','f996e5','ffe3ef','ffd2ad','ffa9df','ad4a58','773984']
  };
  for(const key of Object.keys(lights)){
    lights[key]=lights[key].map(hex=>hex.match(/../g).map(value=>parseInt(value,16)));
  }
  // Each row is one continuous warp thread. Projecting the same cross-section
  // for the fabric and the threads lets the sheen roll over a real fold.
  function createResponsiveSilk(){
    const columns=108;
    const layers=[
      {rows:12,phase:1.7,width:.25,opacity:.38},
      {rows:30,phase:2.65,width:.76,opacity:.76},
      {rows:44,phase:0,width:1,opacity:.95}
    ].map(layer=>({
      ...layer,
      x:Array.from({length:layer.rows+1},()=>new Float32Array(columns+1)),
      y:Array.from({length:layer.rows+1},()=>new Float32Array(columns+1)),
      fold:new Float32Array(columns+1),
      flash:new Float32Array(columns+1)
    }));
    const current=lights.studio.map(rgb=>rgb.slice());
    const [warm,rose,threadA,threadB,glint,edgeA,edgeB,washA,washB]=current;
    let start=current, destination=lights.studio, changedAt=null;
    function setPalette(key,instant){
      const next=Object.hasOwn(lights,key)?lights[key]:lights.studio;
      if(destination===next&&!instant)return;
      // A rapid second choice should continue from the currently rendered color.
      start=current.map(color=>color.slice());
      destination=next;
      changedAt=performance.now();
      if(instant)updateLight(false);
    }
    function updateLight(moving){
      if(changedAt===null)return;
      const progress=moving?clamp((performance.now()-changedAt)/720):1;
      const weight=progress*progress*(3-2*progress);
      for(let i=0;i<current.length;i++){
        for(let c=0;c<3;c++)current[i][c]=mix(start[i][c],destination[i][c],weight);
      }
      if(progress>=1)changedAt=null;
    }
    const tinted=(a,b,t,alpha,energy=1)=>{
      const channels=a.map((v,i)=>Math.round(clamp(mix(v,b[i],t)*energy,0,255)));
      return 'rgba('+channels.join(',')+','+clamp(alpha)+')';
    };
    const bell=x=>Math.exp(-x*x);
    let tiltX=0,tiltY=0,tension=0;
    function trace(ctx,layer,row,reverse){
      const xs=layer.x[row],ys=layer.y[row];
      if(reverse){
        for(let i=columns;i>=0;i--)ctx.lineTo(xs[i],ys[i]);
      }else{
        ctx.moveTo(xs[0],ys[0]);
        for(let i=1;i<=columns;i++)ctx.lineTo(xs[i],ys[i]);
      }
    }
    function wash(ctx,x,y,rx,ry,color){
      ctx.save();ctx.translate(x,y);ctx.scale(rx,ry);
      const gradient=ctx.createRadialGradient(0,0,0,0,0,1);
      gradient.addColorStop(0,color);gradient.addColorStop(1,'rgba(0,0,0,0)');
      ctx.fillStyle=gradient;ctx.fillRect(-1,-1,2,2);ctx.restore();
    }
    function draw(ctx,scene){
      const {w,h,phone,time,pose,mouse}=scene;
      if(w<2||h<2)return;
      const moving=scene.motion&&!scene.reduced;
      updateLight(moving);
      const dt=clamp(scene.dt,0,.08);
      if(moving){
        const follow=1-Math.exp(-dt*12);
        tiltX=mix(tiltX,pose.x,follow);tiltY=mix(tiltY,pose.y,follow);
        tension=mix(tension,pose.dragging?1:0,1-Math.exp(-dt*(pose.dragging?12:3.6)));
      }else if(scene.reduced){
        tiltX=0;tiltY=0;tension=0;
      }
      const age=scene.pulseAge/EFFECT_DURATION;
      const pulse=moving&&age>=0&&age<1;
      const crest=pulse?.68*(1-Math.pow(1-age,1.8)):0;
      const envelope=pulse?Math.sin(Math.min(1,age*5)*Math.PI*.5)*Math.pow(1-age,.72):0;
      const lift=(.76+.24*tension)*(tiltX+.35*tiltY);
      const amp=Math.min(h*.216,phone.height*.29,w<620?w*.202:172);
      const breadth=Math.min(w*.185,phone.height*.175,h*.162,122);
      const center=phone.y+phone.height*.055;
      const origin=clamp(phone.x/w);
      const pointerX=scene.reduced?0:mouse.x,pointerY=scene.reduced?0:mouse.y;
      const drift=Math.sin(time*.155)*.145;
      ctx.save();
      wash(ctx,phone.x-w*.15,center+amp*.55,w*.47,amp*1.40,tinted(washA,washA,0,.16));
      wash(ctx,phone.x+w*.22,center-amp*.36,w*.40,amp*1.24,tinted(washB,washB,0,.15));
      for(let index=0;index<layers.length;index++){
        const layer=layers[index],rear=index!==2;
        for(let i=0;i<=columns;i++){
          const v=i/columns*1.24-.12,angle=v*TAU;
          const local=bell((v-origin)*2.5);
          const arm=(v-origin)*2;
          const flash=envelope*bell((Math.abs(v-origin)-crest)/.055);
          layer.flash[i]=flash;
          const side=rear?-1:1;
          const flow=drift+side*.115*Math.sin(time*.25+layer.phase);
          const body=rear
            ? .62*Math.sin(angle*1.01+2.64+flow)+.19*Math.sin(angle*1.8+.65-flow)
            : .87*Math.sin(angle*1.06+.34+flow)-.24*Math.sin(angle*1.86-.5-flow);
          const loft=index===0?-.41:index===1?.17:0;
          const cy=center+amp*(body+loft+local*(tiltY*.32+lift*arm*.78))
            +amp*(pointerY*.063+Math.sin(time*.29-v*3+layer.phase)*.057)
            +side*amp*.055*flash;
          const cx=v*w+amp*(.11*Math.sin(angle*1.8+layer.phase)+lift*.24*local+pointerX*.035);
          // Pinches read as a single edge-on thread at the turn. The bowed
          // cross-section catches the light on the inside of each wide fold.
          const twist=angle*(rear?1.51:1.40)+layer.phase-.84+.47*Math.sin(angle*1.27-.5+flow)
            +.33*Math.sin(time*.21+v*3)+lift*.96*local;
          const sn=Math.sin(twist),cs=Math.cos(twist);
          layer.fold[i]=sn;
          const spread=breadth*layer.width*(.85+.17*Math.cos(angle*1.6+layer.phase-flow));
          for(let row=0;row<=layer.rows;row++){
            const u=row/layer.rows*2-1,bow=1-u*u;
            const flute=Math.sin(u*8.8+v*6+layer.phase+flow)*bow*.045;
            layer.x[row][i]=cx+spread*(u*(cs*.34-sn*.19)+bow*sn*.13);
            layer.y[row][i]=cy+spread*(u*sn+cs*bow*.34+flute);
          }
        }
        // A long painted swatch per strip avoids the seams of tiled polygons.
        // Across a strip the broad satin reflection splits into two narrower
        // metallic highlights, like a grazing light on a woven textile.
        for(let row=0;row<layer.rows;row++){
          const u=(row+.5)/layer.rows*2-1;
          const paint=ctx.createLinearGradient(-w*.12,0,w*1.12,0);
          for(let stop=0;stop<=12;stop++){
            const t=stop/12,v=t*1.24-.12,i=Math.round(t*columns);
            const fold=layer.fold[i];
            const root=clamp(.08+v*.93+(rear?.27:-.07));
            const hue=rear?1-root:root;
            const ridgeline=fold*.64+.17*Math.sin(v*9+layer.phase+time*.21);
            const broad=bell((u-ridgeline)*2.1);
            const spec=bell((u-ridgeline)*9.6);
            const rim=bell((Math.abs(u)-.99)*13)*(.32+.30*Math.abs(fold));
            const reflection=layer.flash[i]*(.40+.60*broad);
            const luminous=clamp(.055+.32*broad+.56*spec+rim*.22+reflection*.88);
            const altitude=.52+.29*Math.abs(fold)+.08*Math.cos(u*6.4+v*7);
            const color=warm.map((value,c)=>{
              const base=mix(value,rose[c],hue)*altitude;
              return Math.round(mix(base,glint[c]+(c===2?hue*18:0),luminous));
            });
            const alpha=clamp((.50+.25*broad+.23*spec+rim*.1+reflection*.14)*layer.opacity);
            paint.addColorStop(t,`rgba(${color[0]},${color[1]},${color[2]},${alpha})`);
          }
          ctx.fillStyle=paint;ctx.beginPath();
          trace(ctx,layer,row,false);trace(ctx,layer,row+1,true);ctx.closePath();ctx.fill();
        }
        ctx.save();ctx.globalCompositeOperation='lighter';
        // The fine, continuous striations carry the outgoing pressure pulse.
        // Modulate their light along the drape so that the outer edge fades.
        const fibre=ctx.createLinearGradient(-w*.12,0,w*1.12,0);
        for(let stop=0;stop<=28;stop++){
          const t=stop/28,i=Math.round(t*columns),v=t*1.24-.12;
          const hue=rear?clamp(.92-v*.7):clamp(v*.94+.06);
          const shine=.10+.16*Math.pow(Math.abs(layer.fold[i]),2)+.48*layer.flash[i];
          fibre.addColorStop(t,tinted(threadA,threadB,hue,shine*layer.opacity,1.15));
        }
        ctx.strokeStyle=fibre;
        for(let row=0;row<=layer.rows;row++){
          ctx.lineWidth=row===0||row===layer.rows?1.05:row%4===0?.72:.48;
          ctx.beginPath();trace(ctx,layer,row,false);ctx.stroke();
        }
        if(index===2){
          const reflection=ctx.createLinearGradient(0,0,w,0);
          for(let j=0;j<=20;j++){
            const v=j/20;
            const energy=.025+.65*bell((v-.22-Math.sin(time*.28)*.036)/.10)
              +.68*bell((v-.77-Math.cos(time*.24)*.044)/.09);
            reflection.addColorStop(v,tinted(edgeA,edgeB,v,energy));
          }
          ctx.strokeStyle=reflection;ctx.beginPath();
          for(let i=0;i<=columns;i++){
            const v=i/columns*1.24-.12;
            const ridge=layer.fold[i]*.64+.17*Math.sin(v*9+time*.21);
            const row=(ridge+1)*.5*layer.rows,lo=Math.floor(row),weight=row-lo;
            const x=mix(layer.x[lo][i],layer.x[lo+1][i],weight);
            const y=mix(layer.y[lo][i],layer.y[lo+1][i],weight);
            if(i===0)ctx.moveTo(x,y);else ctx.lineTo(x,y);
          }
          ctx.lineWidth=1.8;ctx.shadowColor=destination===lights.studio?'#ffbaa1':tinted(edgeA,edgeB,.5,1);ctx.shadowBlur=10;ctx.stroke();
          ctx.shadowBlur=0;ctx.lineWidth=.7;ctx.stroke();
        }
        if(pulse&&index===2){
          // A tap lights several existing fibres in both directions from
          // the display edge; the phone silhouette always occludes the cloth.
          const gleam=ctx.createLinearGradient(0,0,w,0);
          for(let j=0;j<=44;j++){
            const v=j/44,strength=envelope*bell((Math.abs(v-origin)-crest)/.045);
            gleam.addColorStop(v,tinted(edgeA,edgeB,v,strength*.86));
          }
          ctx.strokeStyle=gleam;ctx.lineWidth=1.15;
          for(let row=7;row<layer.rows;row+=6){ctx.beginPath();trace(ctx,layer,row,false);ctx.stroke();}
        }
        ctx.restore();
      }
      ctx.restore();
    }
    return {draw,setPalette};
  }

  function mount(canvas,stage,host,nodes,reduced){
    if(!canvas||!stage||!host||!nodes)return null;
    if(mounted.has(canvas))return mounted.get(canvas);
    const ctx=canvas.getContext('2d');if(!ctx)return null;
    const silk=createResponsiveSilk();
    const pose={x:0,y:0,dragging:false};
    canvas.style.zIndex='1';canvas.dataset.renderer='canvas2d';
    canvas.dataset.quality='liquid-silk';canvas.dataset.layers='3';
    let width=1,height=1,dpr=1,frame=0,renderCount=0,previous=0,time=0,delta=.033,targetWorld=null;
    let stopped=false,visible=true,pageActive=true,destroyed=false;
    let anchor={x:0,y:0,width:300,height:630},links=[];
    let pointer={x:0,y:0},eased={x:0,y:0},rotation={x:0,y:0};
    let effectAge=EFFECT_DURATION,effectAnimated=false,pulseCount=0,selectionPulseCount=0,effectKey='',effectSource='';
    let incoming=null;
    const comet=stage.querySelector('.orbit-comet');
    const guide=stage.querySelector('.orbit-flight-path');
    const supportsFlight=comet?.animate&&guide?.animate&&CSS.supports('offset-path','path("M 0 0 L 1 1")');
    const canAnimate=()=>!destroyed&&!stopped&&!reduced.matches&&visible&&pageActive&&!document.hidden;

    function cancelApproach(){
      if(!incoming)return;
      incoming.flight.onfinish=null;
      incoming.flight.cancel();
      incoming.trail.cancel();
      incoming=null;
    }
    function finishApproach(){
      if(!incoming)return;
      const {onArrive}=incoming;
      cancelApproach();
      onArrive();
    }
    function approach(origin,onArrive){
      cancelApproach();
      if(typeof onArrive!=='function'||destroyed)return;
      if(!supportsFlight||!canAnimate()||!Number.isFinite(origin?.clientX)||!Number.isFinite(origin?.clientY)){
        onArrive();return;
      }
      const bounds=stage.getBoundingClientRect();
      const from={x:origin.clientX-bounds.left,y:origin.clientY-bounds.top};
      // The app can approach any edge as it revolves around the phone.
      const vx=from.x-anchor.x,vy=from.y-anchor.y;
      const edge=Math.min(1,anchor.width*.44/Math.max(1,Math.abs(vx)),anchor.height*.47/Math.max(1,Math.abs(vy)));
      const to={x:anchor.x+vx*edge,y:anchor.y+vy*edge};
      const dx=to.x-from.x,dy=to.y-from.y,distance=Math.max(1,Math.hypot(dx,dy));
      const bend=clamp(distance*.2,6,76)*(dx<0?-1:1);
      const cx=(from.x+to.x)/2+dy/distance*bend,cy=(from.y+to.y)/2-dx/distance*bend;
      const path=`M ${from.x} ${from.y} Q ${cx} ${cy} ${to.x} ${to.y}`;
      guide.querySelector('path').setAttribute('d',path);
      comet.style.offsetPath=`path("${path}")`;
      comet.style.setProperty('--tail-length',clamp(distance*.15,9,38)+'px');
      const flight=comet.animate([
        {offsetDistance:'0%',opacity:0},
        {offsetDistance:'17%',opacity:1,offset:.22},
        {offsetDistance:'89%',opacity:1,offset:.78},
        {offsetDistance:'100%',opacity:0}
      ],{duration:APPROACH_MS,easing:'ease-in-out'});
      const trail=guide.animate([{opacity:0},{opacity:.52,offset:.28},{opacity:0}],{duration:APPROACH_MS});
      incoming={flight,trail,onArrive};
      flight.onfinish=finishApproach;
    }

    function layout(){
      if(destroyed)return;
      const s=stage.getBoundingClientRect(),p=host.getBoundingClientRect();
      if(!s.width||!s.height)return;
      width=s.width;height=s.height;dpr=Math.min(window.devicePixelRatio||1,width<600?1.5:1.8);
      canvas.width=Math.round(width*dpr);canvas.height=Math.round(height*dpr);ctx.setTransform(dpr,0,0,dpr,0,0);
      anchor={x:p.left-s.left+p.width/2,y:p.top-s.top+p.height/2,width:p.width,height:p.height};
      links=Array.from(nodes.querySelectorAll('.app-node'));
      draw();
    }
    function selectedKey(){
      return links[targetWorld]?.dataset.world||links.find(node=>node.getAttribute('aria-pressed')==='true')?.dataset.world||stage.dataset.app||'';
    }
    function draw(){
      if(destroyed||!visible||!pageActive||document.hidden)return;
      ctx.clearRect(0,0,width,height);
      silk.draw(ctx,{
        w:width,h:height,time,dt:delta,
        pose,
        mouse:{x:eased.x+rotation.x*.25,y:eased.y+rotation.y*.15},
        phone:anchor,pulseAge:effectSource==='selection'?EFFECT_DURATION:effectAge,reduced:reduced.matches,motion:canAnimate()
      });
      canvas.dataset.world=String(targetWorld??0);canvas.dataset.frame=String(++renderCount);
    }
    function tick(timestamp){
      frame=0;if(!canAnimate())return;
      const elapsed=previous?timestamp-previous:34;
      if(previous&&elapsed<1000/30){frame=requestAnimationFrame(tick);return;}
      delta=Math.min(elapsed/1000,.08);previous=timestamp;time+=delta;
      if(effectAnimated){effectAge=Math.min(EFFECT_DURATION,effectAge+delta);if(effectAge>=EFFECT_DURATION)effectAnimated=false;}
      eased.x+=(pointer.x-eased.x)*.08;eased.y+=(pointer.y-eased.y)*.08;
      draw();frame=requestAnimationFrame(tick);
    }
    function sync(){
      if(destroyed)return;
      cancelAnimationFrame(frame);frame=0;previous=0;
      if(!canAnimate())finishApproach();
      // Pausing or leaving the page cancels the burst; resuming never replays it.
      if(effectAnimated&&!canAnimate()){effectAnimated=false;effectAge=EFFECT_DURATION;}
      else if(!effectAnimated&&canAnimate())effectAge=EFFECT_DURATION;
      draw();if(canAnimate())frame=requestAnimationFrame(tick);
    }
    function onPointer(event){
      const r=stage.getBoundingClientRect();
      pointer={x:clamp((event.clientX-r.left)/width*2-1,-1,1),y:clamp((event.clientY-r.top)/height*2-1,-1,1)};
    }
    const onLeave=()=>{pointer={x:0,y:0};};
    const onPageHide=event=>{if(event.persisted){pageActive=false;sync();}else api.destroy();};
    const onPageShow=event=>{if(event.persisted){pageActive=true;layout();sync();}};
    const observer=new ResizeObserver(layout);observer.observe(stage);observer.observe(host);observer.observe(nodes);
    const intersection=new IntersectionObserver(entries=>{visible=entries.some(entry=>entry.isIntersecting);sync();});intersection.observe(stage);
    stage.addEventListener('pointermove',onPointer);stage.addEventListener('pointerleave',onLeave);
    document.addEventListener('visibilitychange',sync);reduced.addEventListener('change',sync);
    const api={
      setPalette(key,instant=false){
        if(destroyed)return;
        silk.setPalette(key,instant||!canAnimate());
        if(instant||!canAnimate())draw();
      },
      setWorld(value){
        if(destroyed||!Number.isInteger(value)||value<0||value>=links.length)return;
        const changed=targetWorld!==null&&targetWorld!==value;
        targetWorld=value;
        if(changed){selectionPulseCount++;api.pulse({key:selectedKey(),source:'selection'});}
        else if(!canAnimate())draw();
      },
      setRotation(value){
        if(destroyed)return;
        rotation={x:Number(value?.x)||0,y:Number(value?.y)||0};
        // Older handset builds provide only normalized absolute Euler angles.
        // The newer handset includes degree deltas from its published pose.
        api.setPhonePose(value?.yaw??rotation.x*38+24,value?.pitch??rotation.y*20+5,value?.dragging);
      },
      setPhonePose(yaw,pitch,dragging=false){
        if(destroyed||!Number.isFinite(yaw)||!Number.isFinite(pitch))return;
        pose.x=clamp(yaw/(yaw<0?19:50),-1,1);
        pose.y=clamp(pitch/22,-1,1);
        pose.dragging=Boolean(dragging);
      },
      setPaused(value){if(destroyed)return;stopped=Boolean(value);sync();},refresh:layout,approach,cancelApproach,
      pulse(options={}){
        if(destroyed)return;
        pulseCount++;effectKey=options?.key||selectedKey();effectSource=options?.source||'screen';
        effectAnimated=canAnimate();effectAge=effectAnimated?0:.32;
        draw();if(effectAnimated&&!frame){previous=0;frame=requestAnimationFrame(tick);}
      },
      getState(){
        return{renderer:'canvas2d',quality:'liquid-silk',responsiveSilk:true,frame:canvas.dataset.frame,layers:3,paused:stopped,reducedMotion:reduced.matches,
          pulseCount,selectionPulseCount,effectAge,effectDuration:EFFECT_DURATION,effectActive:effectAnimated&&effectAge<EFFECT_DURATION,effectAnimated,
          // Feedback uses two lightfronts and a travelling bead, not an expanding particle pool.
          particleBudget:0,effectParticles:0,activeParticles:0,effectWaves:2,activeWaves:effectSource==='screen'&&effectAge<EFFECT_DURATION?2:0,approaching:incoming!==null,
          effectSource,effectKey,selectedKey:selectedKey(),visible:visible&&pageActive&&!document.hidden,destroyed};
      },
      destroy(){
        if(destroyed)return;
        cancelApproach();destroyed=true;cancelAnimationFrame(frame);frame=0;
        observer.disconnect();intersection.disconnect();
        stage.removeEventListener('pointermove',onPointer);stage.removeEventListener('pointerleave',onLeave);
        document.removeEventListener('visibilitychange',sync);reduced.removeEventListener('change',sync);
        window.removeEventListener('pagehide',onPageHide);window.removeEventListener('pageshow',onPageShow);mounted.delete(canvas);
      }
    };
    canvas.dataset.silkMode='responsive';
    mounted.set(canvas,api);window.addEventListener('pagehide',onPageHide);window.addEventListener('pageshow',onPageShow);
    layout();sync();document.fonts.ready.then(()=>{if(!destroyed)layout();});
    return api;
  }
  window.KROBridgeField={mount};
})();
