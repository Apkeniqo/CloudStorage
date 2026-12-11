/* BA pointer effects. Source: FX_Touch particle prefab; Canvas is a 2D adaptation,
   not a reproduction of Unity's HDR shaders. No event cancellation or cursor replacement. */
(() => {
  'use strict';
  const assetRoot = new URL('.', document.currentScript.src);
  const instances = new WeakMap();
  const clamp = (v,min=0,max=1) => Math.max(min,Math.min(max,v));
  const lerp = (a,b,t) => a+(b-a)*t;
  function sample(keys,t) {
    if(t<=keys[0][0])return keys[0][1];
    for(let i=1;i<keys.length;i++)if(t<=keys[i][0]){
      const [a,x]=keys[i-1],[b,y]=keys[i];return lerp(x,y,(t-a)/(b-a));
    }
    return keys[keys.length-1][1];
  }
  const TAU=Math.PI*2;
  const DISK_DURATION=500, DURATION=1100;
  const TIME_SCALE=DURATION/250;
  const shimmer=[[0,1],[.288,1],[.365,0],[.471,1],[.574,0],[.668,1],[.756,0],[.853,1],[1,1]];
  function randomSource(seed){let s=seed>>>0;return()=>{s=(s+0x6D2B79F5)|0;let t=Math.imul(s^s>>>15,1|s);t^=t+Math.imul(t^t>>>7,61|t);return((t^t>>>14)>>>0)/4294967296;};}
  function createBurst(x,y,radius,seed){
    const rand=randomSource(seed),range=(a,b)=>lerp(a,b,rand());
    // Keep the prefab's batch count, but use the user's calibrated screen-space
    // timing and a broad annular area, not the serialized fixed spawn circumference.
    const particles=Array.from({length:4},()=>{
      const angle=rand()*TAU,heading=rand()*TAU,speed=range(.6,1.2)*radius/TIME_SCALE;
      const distance=radius*Math.sqrt(range(.22**2,1.16**2));
      return {x:Math.cos(angle)*distance,y:Math.sin(angle)*distance,
        vx:Math.cos(heading)*speed,vy:Math.sin(heading)*speed,
        size:range(.18,.40)*radius,life:range(DURATION*.88,DURATION),tile:Math.floor(rand()*2)};
    });
    const phase=rand()*TAU,direction=rand()<.5?-1:1,speed=range(4.8,6.4)*direction/TIME_SCALE;
    // Two neighbouring broken circumferences. Correlated phase keeps the paired
    // strokes readable as a close double ring instead of two unrelated crescents.
    const rings=[{phase,offset:0,speed},{phase:phase+range(.10,.23),offset:radius*.038,speed:speed*1.12}];
    return {x,y,radius,particles,rings};
  }
  // Pure sampler supports reproducible frame-by-frame review without recording
  // screenshots or rerolling random positions on every animation frame.
  function sampleBurst(seed,age,radius=64){
    const b=createBurst(0,0,radius,seed),visualAge=age/DURATION*240,t=clamp(age/DURATION);
    return {...b,age,diskRadius:radius*sample([[0,.326],[.214,.716],[1,1]],clamp(age/DISK_DURATION)),
      diskAlpha:sample([[0,.95],[.11,.95],[.48,.72],[1,0]],clamp(age/DISK_DURATION)),
      ringRadius:radius*1.15*sample([[0,.42],[.214,.716],[1,1]],t),
      // The original custom data is evidence, not a decoded shader. This short
      // independent envelopes follow the user's 500ms disk and 1100ms arc timing.
      ringAlpha:sample([[0,0],[.14,0],[.32,.98],[.58,.75],[1,0]],t),
      rings:b.rings.map(r=>({...r,phase:r.phase+r.speed*age/1000})),
      particles:b.particles.map(p=>{const life=age/p.life;return {...p,
        x:p.x+p.vx*age/1000,y:p.y+p.vy*age/1000,
        size:p.size*sample([[0,0],[.1545,1],[1,0]],clamp(life)),
        alpha:life<0||life>=1?0:sample(shimmer,life),blue:clamp((life-.182)/.10)};})};
  }
  function install(options={}) {
    const root=options.root||document;
    if(instances.has(root))return instances.get(root);
    const canvas=document.createElement('canvas');
    canvas.className='ba-fx-canvas';canvas.setAttribute('aria-hidden','true');
    canvas.setAttribute('popover','manual');
    Object.assign(canvas.style,{position:'fixed',inset:'0',width:'100vw',height:'100vh',margin:'0',padding:'0',border:'0',background:'transparent',pointerEvents:'none',zIndex:'2147483647',overflow:'hidden'});
    document.body.append(canvas);
    const ctx=canvas.getContext('2d');
    const reduced=matchMedia('(prefers-reduced-motion: reduce)');
    const triangle=new Image();
    let triangleSprite=null,triangleBlue=null;
    // Unity's additive shader treats black RGB as zero light, even when PNG alpha=1.
    // Convert that emission mask to alpha in memory, otherwise an opaque dark square
    // appears when compositing a transparent Canvas over the DOM.
    function emissionSprite(image){
      const bitmap=document.createElement('canvas');bitmap.width=image.naturalWidth;bitmap.height=image.naturalHeight;
      const paint=bitmap.getContext('2d',{willReadFrequently:true});paint.drawImage(image,0,0);
      let pixels;try{pixels=paint.getImageData(0,0,bitmap.width,bitmap.height);}catch{return null;} // file:// or cross-origin fallback retains procedural glow/rings.
      for(let i=0;i<pixels.data.length;i+=4){const light=Math.max(pixels.data[i],pixels.data[i+1],pixels.data[i+2])/255;pixels.data[i+3]=Math.round(pixels.data[i+3]*light);pixels.data[i]=pixels.data[i+1]=pixels.data[i+2]=255;}
      paint.putImageData(pixels,0,0);return bitmap;
    }
    triangle.onload=()=>{triangleSprite=emissionSprite(triangle);if(triangleSprite){triangleBlue=document.createElement('canvas');triangleBlue.width=256;triangleBlue.height=128;const p=triangleBlue.getContext('2d');p.drawImage(triangleSprite,0,0);p.globalCompositeOperation='source-in';p.fillStyle='#72d3ff';p.fillRect(0,0,256,128);}};
    triangle.src=new URL('fx/FX_TEX_Triangle_02_1.png',assetRoot);
    const bursts=[],trails=[];
    let frame=0,dead=false,width=0,height=0,ratio=1,activePointer=null,lastPoint=null;
    function resize(){width=innerWidth;height=innerHeight;ratio=Math.min(devicePixelRatio||1,2);canvas.width=Math.ceil(width*ratio);canvas.height=Math.ceil(height*ratio);}
    resize();
    function raise(){
      if(typeof canvas.showPopover==='function'){
        if(canvas.matches(':popover-open'))canvas.hidePopover();
        canvas.showPopover(); // Above native dialogs; no input or focus is intercepted.
      } else {canvas.removeAttribute('popover');canvas.style.display='block';}
    }
    function clear(){bursts.length=0;trails.length=0;if(frame)cancelAnimationFrame(frame);frame=0;ctx.clearRect(0,0,canvas.width,canvas.height);if(canvas.matches(':popover-open'))canvas.hidePopover();}
    function schedule(){if(!frame&&!dead)frame=requestAnimationFrame(render);}
    function emit(x,y,settings={}){
      if(dead||reduced.matches||!Number.isFinite(x)||!Number.isFinite(y))return;
      bursts.push({x,y,time:performance.now(),radius:clamp(settings.radius||options.radius||64,30,160),seed:settings.seed??Math.floor(Math.random()*4294967296)});
      if(bursts.length>24)bursts.shift();
      raise();schedule();
    }
    function aura(x,y,r,alpha){
      const g=ctx.createRadialGradient(x,y,0,x,y,r);
      g.addColorStop(0,`rgba(233,253,255,${alpha*.78})`);
      g.addColorStop(.30,`rgba(155,232,255,${alpha*.86})`);
      g.addColorStop(.70,`rgba(91,194,255,${alpha*.85})`);
      g.addColorStop(.90,`rgba(88,174,255,${alpha*.53})`);g.addColorStop(1,'rgba(91,174,255,0)');
      ctx.fillStyle=g;ctx.beginPath();ctx.arc(x,y,r,0,Math.PI*2);ctx.fill();
    }
    function ring(x,y,r,alpha,rotation,age){
      if(alpha<=0||r<=0)return;
      ctx.save();ctx.translate(x,y);ctx.rotate(rotation);ctx.strokeStyle='#fff';ctx.lineCap='butt';
      // Ring3's alpha rises towards the middle of U and fades at both ends.
      // Threshold that lobe into a tapered arc; never stroke a full circumference.
      const span=sample([[0,.3],[77,2.25],[240,.45]],age),steps=36;
      for(const arc of [{offset:0,length:span,strength:1},{offset:Math.PI+.30,length:span*.48,strength:.72}])for(let j=0;j<steps;j++){
        const u=(j+.5)/steps,edge=Math.pow(Math.sin(Math.PI*u),.7);
        ctx.globalAlpha=alpha*edge*arc.strength;ctx.lineWidth=Math.max(.5,r*.030*edge);
        ctx.beginPath();ctx.arc(0,0,r,arc.offset+(u-.5)*arc.length,arc.offset+(u-.5+1.15/steps)*arc.length);ctx.stroke();
      }ctx.restore();
    }
    function triangleParticle(p){
      if(p.alpha<.025||p.size<.4)return;
      ctx.save();ctx.translate(p.x,p.y);ctx.globalAlpha=p.alpha;
      if(triangleSprite){
        // One 128×128 frame, NOT the entire two-frame sheet as a single particle.
        const args=[p.tile*128,0,128,128,-p.size/2,-p.size/2,p.size,p.size];
        ctx.drawImage(triangleSprite,...args);
        if(p.blue>0){ctx.globalAlpha=p.alpha*p.blue;ctx.drawImage(triangleBlue,...args);}
      }else{
        ctx.scale(1,p.tile===0?-1:1);ctx.fillStyle=p.blue>.5?'#72d3ff':'#fff';
        ctx.beginPath();ctx.moveTo(0,-p.size*.5);ctx.lineTo(p.size*.5,p.size*.5);ctx.lineTo(-p.size*.5,p.size*.5);ctx.closePath();ctx.fill();
      }ctx.restore();
    }
    function drawBurst(b,age){
      const s=sampleBurst(b.seed,age,b.radius);
      if(age<DISK_DURATION)aura(b.x,b.y,s.diskRadius,s.diskAlpha);
      if(age<DURATION)for(const r of s.rings)ring(b.x,b.y,s.ringRadius+r.offset,s.ringAlpha,r.phase,age/DURATION*240);
      for(const p of s.particles)triangleParticle({...p,x:b.x+p.x,y:b.y+p.y});
    }
    function preview(x,y,{seed=1,age=360,radius=64}={}){
      if(dead)return;clear();if(reduced.matches)return;raise();ctx.setTransform(ratio,0,0,ratio,0,0);
      drawBurst({x,y,seed,radius:clamp(radius,30,160)},clamp(age,0,DURATION));
    }
    function render(now){
      frame=0;ctx.setTransform(ratio,0,0,ratio,0,0);ctx.clearRect(0,0,width,height);
      for(let i=bursts.length-1;i>=0;i--){
        const b=bursts[i],age=now-b.time;
        if(age>=DURATION){bursts.splice(i,1);continue;}
        drawBurst(b,age);
      }
      for(let i=trails.length-1;i>=0;i--){
        const p=trails[i],t=(now-p.time)/506;
        if(t>=1){trails.splice(i,1);continue;}
        triangleParticle({...p,x:p.x+p.vx*t,y:p.y+p.vy*t,size:p.size*Math.sin(Math.PI*t),alpha:(1-t)*.8,blue:t});
      }
      if(bursts.length||trails.length)schedule();else if(canvas.matches(':popover-open'))canvas.hidePopover();
    }
    function inScope(target){return target instanceof Element && target.closest('.ba-theme') && !target.closest('[data-ba-fx="off"]');}
    function down(event){
      if(event.button!==0||event.isPrimary===false||!inScope(event.target))return;
      activePointer=event.pointerId;lastPoint={x:event.clientX,y:event.clientY};emit(event.clientX,event.clientY);
    }
    function move(event){
      if(reduced.matches||event.pointerId!==activePointer||!event.buttons||!lastPoint)return;
      const distance=Math.hypot(event.clientX-lastPoint.x,event.clientY-lastPoint.y);
      if(distance<14)return;
      const angle=Math.random()*TAU;
      trails.push({x:event.clientX+Math.cos(angle)*12,y:event.clientY+Math.sin(angle)*12,time:performance.now(),vx:Math.cos(angle)*8,vy:Math.sin(angle)*8,size:8+Math.random()*8,tile:Math.floor(Math.random()*2)});
      if(trails.length>36)trails.shift();lastPoint={x:event.clientX,y:event.clientY};schedule();
    }
    function up(){activePointer=null;lastPoint=null;}
    function afterClick(){if(bursts.length)queueMicrotask(()=>{if(!dead&&bursts.length)raise();});}
    // A visible top-layer effect must not consume the first Escape intended for
    // a dialog/menu. Dismiss the decoration before the browser's default action.
    function escape(event){if(event.key==='Escape'&&canvas.matches(':popover-open'))clear();}
    function motionChange(){if(reduced.matches)clear();}
    root.addEventListener('pointerdown',down,{capture:true,passive:true});
    root.addEventListener('pointermove',move,{capture:true,passive:true});
    root.addEventListener('click',afterClick,true);
    root.addEventListener('keydown',escape,{capture:true,passive:true});
    window.addEventListener('pointerup',up);window.addEventListener('pointercancel',up);window.addEventListener('blur',up);
    window.addEventListener('resize',resize);reduced.addEventListener('change',motionChange);
    const api={emit,preview,clear,canvas,destroy(){dead=true;clear();root.removeEventListener('pointerdown',down,true);root.removeEventListener('pointermove',move,true);root.removeEventListener('click',afterClick,true);root.removeEventListener('keydown',escape,true);window.removeEventListener('pointerup',up);window.removeEventListener('pointercancel',up);window.removeEventListener('blur',up);window.removeEventListener('resize',resize);reduced.removeEventListener('change',motionChange);canvas.remove();instances.delete(root);}};
    instances.set(root,api);return api;
  }
  window.BAEffects={install,sampleBurst,duration:DURATION,durations:Object.freeze({disk:DISK_DURATION,rings:DURATION,triangles:DURATION})};
  function auto(){if(document.querySelector('[data-ba-effects]:not([data-ba-effects="3"])'))window.baEffects=install();}
  if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',auto,{once:true});else auto();
})();
