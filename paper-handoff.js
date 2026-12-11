(() => {
  'use strict';
  const root=document.documentElement;
  const reduced=matchMedia('(prefers-reduced-motion: reduce)');
  let flight=null;
  let incomingTimer=0;
  let warmTexture=null;

  // Set the receiving cover before the browser paints the first practice frame.
  if (root.classList.contains('study-paper') && location.hash==='#from-sheet') {
    root.classList.add('sheet-landing');
    try { history.replaceState(history.state,'',location.href.slice(0,-'#from-sheet'.length)); } catch { /* File URL policy varies by browser. */ }
    incomingTimer=window.setTimeout(arrive,6000);
  }

  function arrive() {
    clearTimeout(incomingTimer);
    if (!root.classList.contains('sheet-landing'))return;
    requestAnimationFrame(()=>requestAnimationFrame(()=>{
      if (!root.classList.contains('sheet-landing'))return;
      root.classList.add('sheet-revealing');
      incomingTimer=window.setTimeout(()=>{
        root.classList.remove('sheet-landing','sheet-revealing');
      },reduced.matches?0:560);
    }));
  }

  function prepare() {
    if (!warmTexture) {
      warmTexture=new Image();
      warmTexture.src='assets/exam-paper.png';
      warmTexture.decode?.().catch(()=>{});
    }
  }

  function cancel() {
    if (flight) flight.cancel();
  }

  // Project the rectangular print onto the four corners of the actual moving 3D sheet.
  function project(points,width,height) {
    const [a,b,c,d]=points;
    const dx1=b.x-c.x, dx2=d.x-c.x, dx3=a.x-b.x+c.x-d.x;
    const dy1=b.y-c.y, dy2=d.y-c.y, dy3=a.y-b.y+c.y-d.y;
    const det=dx1*dy2-dx2*dy1;
    const g=Math.abs(det)>1e-6?(dx3*dy2-dx2*dy3)/det:0;
    const h=Math.abs(det)>1e-6?(dx1*dy3-dx3*dy1)/det:0;
    return 'matrix3d('+[
      (b.x-a.x+g*b.x)/width,(b.y-a.y+g*b.y)/width,0,g/width,
      (d.x-a.x+h*d.x)/height,(d.y-a.y+h*d.y)/height,0,h/height,
      0,0,1,0,a.x,a.y,0,1
    ].join(',')+')';
  }
  const clamp=x=>Math.max(0,Math.min(1,x));
  function smooth(x) { const t=clamp(x);return t*t*t*(10+t*(-15+6*t)); }
  function rectCorners(rect) {
    const {left:x,top:y,width:w,height:h}=rect;
    return [{x,y},{x:x+w,y},{x:x+w,y:y+h},{x,y:y+h}];
  }

  function printFace(paper,geometry) {
    const image=geometry.faceImage;
    if(image?.width && image?.height) {
      const canvas=document.createElement('canvas');
      canvas.width=image.width;canvas.height=image.height;
      const ctx=canvas.getContext('2d');
      if(ctx) {
        try {ctx.drawImage(image,0,0);return canvas;}catch { /* CSS cover for browsers with a restricted texture source. */ }
      }
    }
    const print=document.createElement('div');
    print.className='paper-flight-fallback';
    const labels=window.CET_CATALOG.lettering(paper);
    const details=paper===window.CET_CATALOG.collection ? labels.sections : ['Part II　Listening Comprehension',labels.sections[0]];
    for (const [tag,text] of [['small',labels.sheetHeader],['strong',labels.sheetTitle],['b',labels.sheetLabel],...details.map(line=>['p',line])]) {
      const line=document.createElement(tag);line.textContent=text;print.append(line);
    }
    return print;
  }
  function start(paper,geometry,{signal,reducedMotion,targetRect}) {
    cancel();
    if(signal.aborted)return Promise.resolve();
    const dialog=document.getElementById('opening');
    if(!dialog?.open || !geometry?.rect)return false;
    const startQuad=geometry.quad?.length===4?geometry.quad:rectCorners(geometry.rect);
    if(!startQuad.every(p=>Number.isFinite(p.x)&&Number.isFinite(p.y)))return false;
    const layer=document.createElement('div');
    layer.className='paper-flight';layer.setAttribute('aria-hidden','true');
    const art=printFace(paper,geometry);art.classList.add('paper-flight-art');layer.append(art);
    const width=art.width||384, height=art.height||532;
    layer.style.width=width+'px';layer.style.height=height+'px';
    layer.style.transform=project(startQuad,width,height);
    layer.style.opacity='0';
    dialog.append(layer);
    if(targetRect)dialog.classList.add('collection-flight');
    // Fade printed ink as the physical sheet opens to the same cool-white stock as the reader.
    let raf=0;
    return new Promise(resolve=>{
      function clean() {
        cancelAnimationFrame(raf);
        signal.removeEventListener('abort',clean);
        layer.remove();flight=null;resolve();
      }
      signal.addEventListener('abort',clean,{once:true});
      flight={cancel:clean};
      if(reducedMotion) {
        if(targetRect) layer.style.transform=project(rectCorners(targetRect),width,height);
        else Object.assign(layer.style,{inset:'0',width:'100%',height:'100%',transform:'none'});
        layer.style.opacity='1';
        art.style.opacity='0';
        raf=requestAnimationFrame(resolve);
        return;
      }
      let began;
      function tick(now) {
        if(signal.aborted)return clean();
        began??=now;
        const t=clamp((now-began)/960);
        const mix=smooth((t-.035)/.965), landscape=window.CET_MOBILE_LANDSCAPE;
        const W=landscape?.rotated?landscape.width:innerWidth,H=landscape?.rotated?landscape.height:innerHeight;
        const scale=Math.max((W+4)/width,(H+4)/height);
        const dest=rectCorners(targetRect || {left:(W-width*scale)/2,top:(H-height*scale)/2,width:width*scale,height:height*scale});
        const points=startQuad.map((p,i)=>({x:p.x+(dest[i].x-p.x)*mix,y:p.y+(dest[i].y-p.y)*mix}));
        layer.style.transform=project(points,width,height);
        layer.style.opacity=String(smooth(t/.12));
        art.style.opacity=String(1-smooth((t-.34)/.61));
        if(t<1)raf=requestAnimationFrame(tick);
        else {
          // Match pixel size and texture phase exactly on both sides of the document swap.
          if(!targetRect)Object.assign(layer.style,{inset:'0',width:'100%',height:'100%',transform:'none'});
          raf=requestAnimationFrame(resolve);
        }
      }
      raf=requestAnimationFrame(tick);
    });
  }
  window.addEventListener('pageshow',event=>{
    if(event.persisted){ cancel();root.classList.remove('sheet-landing','sheet-revealing'); }
  });
  window.CET_PAPER_HANDOFF={start,prepare,cancel,arrive};
})();
