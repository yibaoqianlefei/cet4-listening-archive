(() => {
  'use strict';

  function create({object,dialog,canvas,button,roomCamera,roomCanvas,roomScene,invalidate,
    makePreview=source=>source.clone(),preparePreview=()=>{},freeOrbit=false,restPitch=0,displayTilt=null,onActivate,viewPose}){
    const T=window.THREE;
    const landscape=window.CET_MOBILE_LANDSCAPE;
    const rect=node=>landscape?.rect(node) ?? node.getBoundingClientRect();
    const point=event=>landscape?.point(event.clientX,event.clientY) ?? {x:event.clientX,y:event.clientY};
    const reduced=matchMedia('(prefers-reduced-motion: reduce)');
    const bounds=new T.Box3();
    const center=new T.Vector3(),size=new T.Vector3(),fitSize=new T.Vector3(),previewHome=new T.Vector3();
    const pose=new T.Euler(0,0,0,'YXZ');
    const minPitch=freeOrbit?-1.16:-.47,maxPitch=freeOrbit?.95:.47;
    let zoom=1,homePitch=restPitch,homeYaw=0,homeZoom=1;
    const mode='cubic-bezier(.24,.72,.29,1)';
    let renderer, inspectCamera, inspectScene, pivot, preview, drag=null, flight=null, frame=0, origin=null;
    let hidSource=false,returnFocus=null;

    function install(){
      if(renderer)return !renderer.getContext().isContextLost();
      try{
        renderer=new T.WebGLRenderer({canvas,alpha:true,antialias:true});
      }catch{return false;}
      renderer.toneMapping=T.ACESFilmicToneMapping;
      inspectScene=new T.Scene();
      inspectScene.environment=roomScene.environment;
      inspectScene.environmentIntensity=.38;
      inspectCamera=new T.PerspectiveCamera(37,1,.02,10);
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
      bounds.getSize(size);
      fitSize.copy(size);
      pivot.rotation.set(0,0,0);
      object.updateWorldMatrix(true,false);
      object.matrixWorld.decompose(preview.position,preview.quaternion,preview.scale);
      previewHome.copy(preview.position.sub(center));
      if(displayTilt!==null){
        preview.rotation.set(displayTilt,0,0);
        preview.position.set(0,0,0);
        pivot.updateMatrixWorld(true);
        const displayed=new T.Box3().setFromObject(preview);
        displayed.getSize(fitSize);
        displayed.getCenter(preview.position).negate();
        previewHome.copy(preview.position);
      }
    }
    function setObject(next){
      if(dialog.open || object===next)return;
      object=next;
      if(preview)pivot.remove(preview);
      preview=null;
    }

    function draw(){
      if(!dialog.open || !renderer || renderer.getContext().isContextLost())return;
      pivot.rotation.copy(pose);
      // Tilt a free-orbit view around the screen's horizontal axis after turning it.
      if(viewPose?.(object))pivot.rotation.order='XYZ';
      renderer.render(inspectScene,inspectCamera);
    }
    function resize(){
      if(!dialog.open || !renderer || renderer.getContext().isContextLost())return;
      const w=canvas.clientWidth,h=canvas.clientHeight;
      if(!w || !h)return;
      const ratio=Math.max(1,Math.min(Math.max(1.5,window.devicePixelRatio||1),2.25,Math.sqrt(4000000/(w*h))));
      renderer.setDrawingBufferSize(w,h,ratio);
      inspectCamera.aspect=w/h;
      const half=Math.tan(inspectCamera.fov*Math.PI/360);
      const width=freeOrbit?Math.hypot(fitSize.x,fitSize.z):fitSize.x;
      const depth=freeOrbit?width:fitSize.z;
      inspectCamera.position.z=Math.max(fitSize.y/2,width/(2*inspectCamera.aspect))/(half*.86)+depth/2;
      if(viewPose?.(object)){
        const halfHeight=(fitSize.y*Math.cos(homePitch)+depth*Math.abs(Math.sin(homePitch)))/2;
        inspectCamera.position.z=Math.max(inspectCamera.position.z,halfHeight*homeZoom/(half*.92)+depth/2);
      }
      inspectCamera.zoom=zoom;
      inspectCamera.updateProjectionMatrix();
      draw();
    }
    function framePart(part,tilt){
      preview.position.copy(previewHome);
      fitSize.copy(size);
      if(part){
        pivot.rotation.set(0,0,0);
        pivot.updateMatrixWorld(true);
        const partBounds=new T.Box3().setFromObject(part);
        preview.position.sub(partBounds.getCenter(new T.Vector3()));
        partBounds.getSize(fitSize);
      }
      if(tilt!==undefined)pose.x=tilt;
      zoom=1;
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
      let sourceHeight=Math.abs(top.y-bottom.y)*r.height/2;
      if(displayTilt!==null){
        // A book lies flat. Its projected footprint is larger than its thickness.
        let low=Infinity,high=-Infinity;
        const corner=new T.Vector3();
        for(const x of [bounds.min.x,bounds.max.x])for(const y of [bounds.min.y,bounds.max.y])for(const z of [bounds.min.z,bounds.max.z]){
          const projected=corner.set(x,y,z).project(roomCamera).y;
          low=Math.min(low,projected);high=Math.max(high,projected);
        }
        sourceHeight=(high-low)*r.height/2;
      }
      return {x:r.left+(p.x+1)*r.width/2,y:r.top+(1-p.y)*r.height/2,
        height:sourceHeight,
        yaw:-Math.atan2(eye.x,eye.z),pitch:(freeOrbit?1:-1)*Math.atan2(eye.y,Math.hypot(eye.x,eye.z))};
    }
    function sourceTransform(){
      if(!origin)return {transform:'scale(.94)',opacity:0};
      const r=rect(canvas);
      const modelHeight=(displayTilt===null?size.y:fitSize.y)*r.height*inspectCamera.zoom/(2*Math.tan(inspectCamera.fov*Math.PI/360)*inspectCamera.position.z);
      const scale=T.MathUtils.clamp(origin.height/modelHeight,.04,1.35);
      return {transform:`translate(${origin.x-r.left-r.width/2}px,${origin.y-r.top-r.height/2}px) scale(${scale})`,opacity:.9};
    }
    function cancelFlight(){
      flight?.cancel();flight=null;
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
      if(reduced.matches){pose.set(toPitch,toYaw,0,'YXZ');draw();done?.();return;}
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
        pose.set(toPitch,toYaw,0,'YXZ');
        draw();done?.();
      };
    }

    function open({fromRoom=true}={}){
      if(dialog.open || !object || bounds.setFromObject(object).isEmpty() || !install())return false;
      updatePreview();
      preparePreview(preview);
      const view=viewPose?.(object);
      homePitch=view?.pitch??restPitch;
      homeYaw=view?.yaw??0;
      zoom=homeZoom=view?.zoom??1;
      origin=fromRoom?sourcePose():null;
      pose.set(origin?.pitch ?? homePitch,origin?.yaw ?? homeYaw,0,'YXZ');
      returnFocus=document.activeElement;
      dialog.showModal();
      hidSource=fromRoom && object.visible;
      if(hidSource)object.visible=false;
      resize();
      invalidate();
      animate(false);
      return true;
    }
    function restore(){
      cancelFlight();
      if(hidSource){
        object.visible=true;
        invalidate();
      }
      hidSource=false;
      drag=null;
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

    new ResizeObserver(resize).observe(canvas);
    dialog.addEventListener('cancel',event=>{event.preventDefault();close();});
    dialog.addEventListener('close',()=>{if(!dialog.open)restore();});
    dialog.addEventListener('click',event=>{if(event.target===dialog)close();});
    button.addEventListener('click',close);
    canvas.addEventListener('webglcontextlost',event=>{event.preventDefault();abort();});
    canvas.addEventListener('pointerdown',event=>{
      if(flight || drag || !event.isPrimary || event.button!==0)return;
      canvas.setPointerCapture(event.pointerId);
      const {x,y}=point(event);
      drag={id:event.pointerId,x,y,downX:x,downY:y,tap:true};
    });
    canvas.addEventListener('pointermove',event=>{
      if(drag?.id!==event.pointerId || flight)return;
      const {x,y}=point(event);
      if(Math.hypot(x-drag.downX,y-drag.downY)>6)drag.tap=false;
      pose.y+=(x-drag.x)*.008;
      pose.x=T.MathUtils.clamp(pose.x+(y-drag.y)*.006,minPitch,maxPitch);
      drag.x=x;drag.y=y;
      draw();
    });
    if(onActivate)canvas.addEventListener('pointerup',event=>{
      const {x,y}=point(event);
      if(flight || drag?.id!==event.pointerId || !drag.tap || Math.hypot(x-drag.downX,y-drag.downY)>6)return;
      const surface=rect(canvas),ray=new T.Raycaster();
      ray.setFromCamera(new T.Vector2((x-surface.left)/surface.width*2-1,1-(y-surface.top)/surface.height*2),inspectCamera);
      const [hit]=ray.intersectObject(preview,true);
      if(hit){abort();onActivate(hit);}
    });
    for(const type of ['pointerup','pointercancel','lostpointercapture']){
      canvas.addEventListener(type,event=>{if(drag?.id===event.pointerId)drag=null;});
    }
    const keyboardTarget=freeOrbit?dialog:canvas;
    keyboardTarget.addEventListener('keydown',event=>{
      if(flight)return;
      switch(event.key){
        case 'Enter':case ' ':
          if(!onActivate || event.repeat)return;
          event.preventDefault();abort();onActivate();return;
        case 'ArrowLeft':pose.y-=.14;break;
        case 'ArrowRight':pose.y+=.14;break;
        case 'ArrowUp':pose.x=Math.max(minPitch,pose.x-.10);break;
        case 'ArrowDown':pose.x=Math.min(maxPitch,pose.x+.10);break;
        case 'Home':pose.set(homePitch,homeYaw,0,'YXZ');zoom=homeZoom;resize();break;
        default:return;
      }
      event.preventDefault();
      draw();
    });
    if(freeOrbit)canvas.addEventListener('wheel',event=>{
      event.preventDefault();
      if(flight)return;
      zoom=T.MathUtils.clamp(zoom*Math.exp(-event.deltaY*.0012),.75,2.25);
      resize();
    },{passive:false});
    return {open,abort,setObject,bounds,draw,framePart,get preview(){return preview;}};
  }
  window.CET_OBJECT_INSPECTOR={create};
})();
