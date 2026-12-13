(() => {
  'use strict';

  // Inspector dialogs are mutually exclusive. Share one GL context, shader
  // cache and environment map, leaving the room's drawing buffer untouched.
  const canvas=document.createElement('canvas');
  let renderer,owner,idleTimer;
  function trimBuffer(){
    if(!owner&&renderer&&!renderer.getContext().isContextLost())
      renderer.setDrawingBufferSize(1,1,1);
  }
  document.addEventListener('visibilitychange',()=>{if(document.hidden)trimBuffer();});
  function create({object,dialog,canvas:slot,button,roomCamera,roomCanvas,roomScene,invalidate,
    makePreview=source=>source.clone(),preparePreview=()=>{},releasePreview,freeOrbit=false,restPitch=0,viewPose}){
    const T=window.THREE;
    const landscape=window.CET_MOBILE_LANDSCAPE;
    const rect=node=>landscape?.rect(node) ?? node.getBoundingClientRect();
    const point=event=>landscape?.point(event.clientX,event.clientY) ?? {x:event.clientX,y:event.clientY};
    const reduced=matchMedia('(prefers-reduced-motion: reduce)');
    const bounds=new T.Box3();
    const center=new T.Vector3(),previewHome=new T.Vector3();
    const pose=new T.Euler(0,0,0,'XYZ');
    const minPitch=freeOrbit?-1.45:-.47,maxPitch=freeOrbit?1.45:.47;
    const projected=new T.Vector3(),pointers=new Map();
    let pinch=null;
    let zoom=1,homePitch=restPitch,homeYaw=0,homeZoom=1;
    const mode='cubic-bezier(.24,.72,.29,1)';
    let inspectCamera, inspectScene, pivot, preview, drag=null, flight=null, frame=0, origin=null;
    let hidSource=false,returnFocus=null,releaseTimer;

    function install(){
      if(owner)return false;
      if(!renderer){
        try{
          renderer=new T.WebGLRenderer({canvas,alpha:true,antialias:true});
        }catch{return false;}
        renderer.toneMapping=T.ACESFilmicToneMapping;
      }
      if(renderer.getContext().isContextLost())return false;
      clearTimeout(idleTimer);
      clearTimeout(releaseTimer);
      owner=dialog;
      for(const attr of slot.attributes)canvas.setAttribute(attr.name,attr.value);
      slot.replaceWith(canvas);
      if(inspectScene)return true;
      inspectScene=new T.Scene();
      inspectScene.environment=roomScene.environment;
      inspectScene.environmentIntensity=.38;
      inspectCamera=new T.OrthographicCamera(-1,1,1,-1,.01,24);
      pivot=new T.Group();
      inspectScene.add(pivot,new T.HemisphereLight(0xfffaf0,0xd6d5cd,1.88));
      const key=new T.DirectionalLight(0xffefd9,1.45);
      key.position.set(-2,3,5);
      inspectScene.add(key);
      return true;
    }
    function updatePreview(){
      if(!preview){
        preview=makePreview(object);
        preview.visible=true;
        pivot.add(preview);
      }
      bounds.getCenter(center);
      object.getWorldScale(preview.scale);
      // Inspect in the authored axes even when the furniture has been turned in the room.
      preview.quaternion.copy(object.quaternion);
      centerPreview();
      previewHome.copy(preview.position);
    }
    function centerPreview(){
      pivot.rotation.set(0,0,0);
      preview.position.set(0,0,0);
      preview.updateWorldMatrix(true,true);
      new T.Box3().setFromObject(preview,true).getCenter(preview.position).negate();
    }
    function setObject(next){
      if(dialog.open || object===next)return;
      object=next;
      if(preview)pivot.remove(preview);
      preview=null;
    }

    // Accumulate all pointer deltas, but submit at most one interactive render per frame.
    let inputFrame=0;
    function queueDraw(){
      if(!inputFrame)inputFrame=requestAnimationFrame(draw);
    }
    function draw(){
      if(inputFrame){cancelAnimationFrame(inputFrame);inputFrame=0;}
      if(!dialog.open || !renderer || renderer.getContext().isContextLost())return;
      pivot.rotation.copy(pose);
      renderer.render(inspectScene,inspectCamera);
    }
    function fitAxonometric(part=preview){
      pivot.rotation.set(homePitch,homeYaw,0,'XYZ');
      pivot.updateMatrixWorld(true);
      const box=new T.Box3().setFromObject(part,true);
      // Keep both outer edges visible even on asymmetric silhouettes.
      projected.copy(box.min).multiplyScalar(-1).max(box.max).multiplyScalar(2);
    }
    function resize(){
      if(!dialog.open || !renderer || renderer.getContext().isContextLost())return;
      const w=canvas.clientWidth,h=canvas.clientHeight;
      if(!w || !h)return;
      const ratio=Math.max(1,Math.min(Math.max(1.5,window.devicePixelRatio||1),2.25,Math.sqrt(4000000/(w*h))));
      if(canvas.width!==Math.floor(w*ratio)||canvas.height!==Math.floor(h*ratio))
        renderer.setDrawingBufferSize(w,h,ratio);
      const aspect=w/h;
      const y=Math.max(projected.y,projected.x/aspect,.002)/1.76;
      const x=y*aspect;
      Object.assign(inspectCamera,{left:-x,right:x,top:y,bottom:-y,zoom});
      inspectCamera.position.z=8;
      inspectCamera.updateProjectionMatrix();
      draw();
    }
    function framePart(part,tilt){
      preview.position.copy(previewHome);
      if(part){
        pivot.rotation.set(0,0,0);
        pivot.updateMatrixWorld(true);
        const partBounds=new T.Box3().setFromObject(part);
        preview.position.sub(partBounds.getCenter(new T.Vector3()));
      }
      if(tilt!==undefined)pose.x=tilt;
      fitAxonometric(part||preview);
      zoom=1;
      resize();
    }
    function orientPreview(tilt,roll){
      if(!preview||!dialog.open)return;
      cancelFlight();
      const rotation=new T.Quaternion().setFromEuler(new T.Euler(tilt*Math.PI/180,0,roll*Math.PI/180,'YXZ'));
      preview.quaternion.copy(rotation).multiply(object.quaternion);
      centerPreview();
      fitAxonometric();
      resize();
    }
    function sourcePose(){
      roomCamera.updateMatrixWorld();
      const r=rect(roomCanvas),p=center.clone().project(roomCamera);
      if(p.z<-1 || p.z>1 || Math.abs(p.x)>1.15 || Math.abs(p.y)>1.15)return null;
      const top=center.clone(),bottom=center.clone();
      top.y=bounds.max.y;bottom.y=bounds.min.y;
      top.project(roomCamera);bottom.project(roomCamera);
      const eye=roomCamera.position.clone().sub(center);
      return {x:r.left+(p.x+1)*r.width/2,y:r.top+(1-p.y)*r.height/2,
        height:Math.abs(top.y-bottom.y)*r.height/2,
        yaw:-Math.atan2(eye.x,eye.z)+object.parent.rotation.y,pitch:(freeOrbit?1:-1)*Math.atan2(eye.y,Math.hypot(eye.x,eye.z))};
    }
    function sourceTransform(){
      if(!origin)return {transform:'scale(.94)',opacity:0};
      const r=rect(canvas);
      const modelHeight=projected.y*r.height*inspectCamera.zoom/(2*inspectCamera.top);
      const scale=T.MathUtils.clamp(origin.height/modelHeight,.04,1.35);
      return {transform:`translate(${origin.x-r.left-r.width/2}px,${origin.y-r.top-r.height/2}px) scale(${scale})`,opacity:.9};
    }
    function cancelFlight(){
      flight?.cancel();flight=null;
      cancelAnimationFrame(inputFrame);inputFrame=0;
      cancelAnimationFrame(frame);frame=0;
    }
    function animate(leaving,done){
      const activeStyle=leaving && flight ? getComputedStyle(canvas) : null;
      const from=activeStyle ? {transform:activeStyle.transform,opacity:activeStyle.opacity} : null;
      cancelFlight();
      const source=sourceTransform(),centered={transform:'none',opacity:1};
      const toPitch=leaving?(origin?.pitch ?? homePitch):homePitch,toYaw=leaving?(origin?.yaw ?? homeYaw):homeYaw;
      const fromPitch=pose.x,fromYaw=pose.y;
      const arc=Math.atan2(Math.sin(toYaw-fromYaw),Math.cos(toYaw-fromYaw));
      const duration=leaving?360:540;
      if(reduced.matches){pose.set(toPitch,toYaw,0,'XYZ');draw();done?.();return;}
      const transition=canvas.animate(leaving?[from ?? centered,source]:[source,centered],{duration,easing:mode,fill:'both'});
      flight=transition;
      function tick(){
        const t=T.MathUtils.clamp((transition.currentTime ?? 0)/duration,0,1);
        const blend=t*t*(3-2*t);
        pose.x=T.MathUtils.lerp(fromPitch,toPitch,blend);
        pose.y=fromYaw+arc*blend;
        draw();
        if(t<1)frame=requestAnimationFrame(tick);
      }
      frame=requestAnimationFrame(tick);
      transition.onfinish=()=>{
        if(flight!==transition)return;
        cancelFlight();
        pose.set(toPitch,toYaw,0,'XYZ');
        draw();done?.();
      };
    }

    function open({fromRoom=true}={}){
      if(dialog.open || !object || bounds.setFromObject(object).isEmpty() || !install())return false;
      updatePreview();
      const view=viewPose?.(object);
      homePitch=view?.pitch??restPitch;
      homeYaw=view?.yaw??0;
      zoom=homeZoom=view?.zoom??1;
      fitAxonometric();
      preparePreview(preview);
      origin=fromRoom?sourcePose():null;
      pose.set(origin?.pitch ?? homePitch,origin?.yaw ?? homeYaw,0,'XYZ');
      returnFocus=document.activeElement;
      dialog.showModal();
      hidSource=fromRoom && object.visible;
      if(hidSource)object.visible=false;
      resize();
      if(hidSource)invalidate();
      animate(false);
      return true;
    }
    function restore(){
      cancelFlight();
      if(owner===dialog){
        canvas.replaceWith(slot);
        owner=null;
        renderer.renderLists.dispose();
        idleTimer=setTimeout(trimBuffer,10000);
        // Only independently generated detail meshes are owned by the viewer.
        // Standard furniture clones borrow the room's geometry and materials.
        if(releasePreview)releaseTimer=setTimeout(()=>{
          if(dialog.open||!preview)return;
          pivot.remove(preview);
          releasePreview(preview);
          preview=null;
        },10000);
      }
      if(hidSource){
        object.visible=true;
        invalidate();
      }
      hidSource=false;
      drag=null;
      pointers.clear();pinch=null;
      origin=null;
      dialog.removeAttribute('data-returning');
    }
    function close(){
      if(!dialog.open || dialog.hasAttribute('data-returning'))return;
      preparePreview(preview);
      draw();
      dialog.setAttribute('data-returning','');
      animate(true,abort);
    }
    function abort(){
      restore();
      if(dialog.open)dialog.close();
      const previousDialog=returnFocus?.closest('dialog');
      const target=previousDialog?.open && returnFocus.isConnected?returnFocus:roomCanvas;
      target.focus({preventScroll:true});
      returnFocus=null;
    }

    function resetView(){
      cancelFlight();
      pose.set(homePitch,homeYaw,0,'XYZ');
      zoom=homeZoom;
      resize();
    }
    function zoomTo(value){
      zoom=T.MathUtils.clamp(value,.55,3);
      inspectCamera.zoom=zoom;
      inspectCamera.updateProjectionMatrix();
      queueDraw();
    }
    dialog.querySelector('[data-reset-view]')?.addEventListener('click',resetView);
    new ResizeObserver(resize).observe(canvas);
    dialog.addEventListener('cancel',event=>{event.preventDefault();close();});
    dialog.addEventListener('close',()=>{if(!dialog.open)restore();});
    dialog.addEventListener('click',event=>{if(event.target===dialog)close();});
    button.addEventListener('click',close);
    canvas.addEventListener('webglcontextlost',event=>{
      if(owner===dialog){event.preventDefault();abort();}
    });
    dialog.addEventListener('pointerdown',event=>{
      if(event.target!==canvas||flight||event.button!==0)return;
      if(freeOrbit&&event.pointerType==='touch'){
        if(pointers.size>=2)return;
        canvas.setPointerCapture(event.pointerId);
        pointers.set(event.pointerId,point(event));
        if(pointers.size===2){
          const [a,b]=pointers.values();
          pinch={distance:Math.max(1,Math.hypot(a.x-b.x,a.y-b.y)),zoom};
          drag=null;return;
        }
      }
      if(drag||!event.isPrimary)return;
      canvas.setPointerCapture(event.pointerId);
      const {x,y}=point(event);
      drag={id:event.pointerId,x,y};
    });
    dialog.addEventListener('pointermove',event=>{
      if(pointers.has(event.pointerId)){
        pointers.set(event.pointerId,point(event));
        if(pinch&&pointers.size===2){
          const [a,b]=pointers.values();
          zoomTo(pinch.zoom*Math.hypot(a.x-b.x,a.y-b.y)/pinch.distance);
          return;
        }
      }
      if(drag?.id!==event.pointerId || flight)return;
      const {x,y}=point(event);
      pose.y+=(x-drag.x)*.008;
      pose.x=T.MathUtils.clamp(pose.x+(y-drag.y)*.006,minPitch,maxPitch);
      drag.x=x;drag.y=y;
      queueDraw();
    });
    for(const type of ['pointerup','pointercancel','lostpointercapture']){
      dialog.addEventListener(type,event=>{
        if(pointers.delete(event.pointerId))pinch=null;
        if(drag?.id===event.pointerId)drag=null;
      });
    }
    dialog.addEventListener('keydown',event=>{
      if(!freeOrbit&&event.target!==canvas)return;
      if(event.target.closest('.pose-editor'))return;
      if(flight)return;
      switch(event.key){
        case 'ArrowLeft':pose.y-=.14;break;
        case 'ArrowRight':pose.y+=.14;break;
        case 'ArrowUp':pose.x=Math.max(minPitch,pose.x-.10);break;
        case 'ArrowDown':pose.x=Math.min(maxPitch,pose.x+.10);break;
        case 'Home':event.preventDefault();resetView();return;
        default:return;
      }
      event.preventDefault();
      draw();
    });
    if(freeOrbit)dialog.addEventListener('wheel',event=>{
      if(event.target!==canvas)return;
      event.preventDefault();
      if(flight)return;
      zoomTo(zoom*Math.exp(-event.deltaY*.0012));
    },{passive:false});
    return {open,abort,setObject,draw,framePart,orientPreview,get preview(){return preview;}};
  }
  window.CET_OBJECT_INSPECTOR={create};
})();
