(() => {
  'use strict';

  const names = {
    'upper-left':'左玻璃门','upper-right':'右玻璃门',
    'drawer-left':'左抽屉','drawer-right':'右抽屉',
    'lower-left':'左下柜门','lower-right':'右下柜门'
  };
  const radians = Math.PI / 180;
  const clamp = (n,a,b) => Math.min(b,Math.max(a,n));
  const ease = (n) => n*n*(3-2*n);
  // Zero starting velocity and acceleration, with a small residual velocity for the close-up handoff.
  function carry(t,endSpeed) {
    return t*t*t*(10-15*t+6*t*t+endSpeed*(-4+7*t-3*t*t));
  }

  async function create({canvas,papers,onTake,onRead,onStatus,onAvailability,confirmTap,clearTaps}) {
    const T=window.THREE, spec=window.CET_CABINET_MODEL;
    if (!T || !spec) throw new Error('柜体模型未加载');
    const mobile=window.CET_MOBILE_LANDSCAPE;
    const screenRect=()=>mobile?.rect(canvas) ?? canvas.getBoundingClientRect();
    const screenPoint=(x,y)=>mobile?.point(x,y) ?? {x,y};
    const renderer=new T.WebGLRenderer({canvas,antialias:true,alpha:true,powerPreference:'low-power'});
    renderer.setPixelRatio(Math.min(devicePixelRatio || 1,2));
    renderer.outputColorSpace=T.SRGBColorSpace;
    renderer.setClearColor(0xffffff,0);
    renderer.shadowMap.enabled=true;
    renderer.shadowMap.type=T.PCFShadowMap;
    renderer.shadowMap.autoUpdate=false;
    renderer.shadowMap.needsUpdate=true;
    const scene=new T.Scene();
    const camera=new T.PerspectiveCamera(36,1,.01,100);
    const model=new T.ObjectLoader().parse(spec.model);
    const {roomSurfaces,wardrobe,roomDrawers,weather,artwork,vase,lamp,deskLamp,layoutScene}=
      await window.CET_BEDROOM.install(scene,renderer,model);
    const roomPlan=window.CET_BEDROOM_DATA.plan,{layout}=layoutScene;
    const reduced=matchMedia('(prefers-reduced-motion: reduce)');
    const updateMap=window.CET_ROOM_MAP.create(roomPlan,camera,(i,clicked)=>{
      if(clicked && !blocked())canvas.focus({preventScroll:true});
      nav.select(i);
    },layout);
    let frame=0;
    let extraction=null;
    let stored=null;
    let drag=null;
    let middleZoom=null;
    const touches=new Map();
    const framing=new T.Vector2();
    let enabled=true;
    let viewWidth=0, viewHeight=0;
    let hoverPointer=null;
    const blocked=()=>!enabled || Boolean(extraction || stored || document.querySelector('dialog[open]'));
    const nav=window.CET_BEDROOM.navigation(camera,requestDraw,blocked,resetSelection,centerLens,onStatus,layout);
    function resetSelection() {
      clearTaps(); hoverPointer=null; setHover(null);
    }
    function centerLens(amount) {
      if(camera.zoom===1 && !framing.lengthSq())return;
      const remain=1-amount;
      framing.multiplyScalar(remain);
      camera.zoom=1+(camera.zoom-1)*remain;
      if(viewWidth)updateLens();
    }

    function requestDraw() { if (!frame && enabled) frame=requestAnimationFrame(draw); }
    const inspection={roomCamera:camera,roomCanvas:canvas,roomScene:scene,invalidate(){
      renderer.shadowMap.needsUpdate=true;
      requestDraw();
    }};
    const artworkView=window.CET_ARTWORK_VIEW.create({artwork,...inspection});
    const book=roomSurfaces.find(mesh=>mesh.userData.translationBook).parent;
    const bookView=window.CET_OBJECT_INSPECTOR.create({
      ...inspection,object:book,dialog:document.querySelector('#book-inspector'),
      canvas:document.querySelector('#book-canvas'),button:document.querySelector('#book-return'),
      displayTilt:1.18,
      onActivate(hit){
        const row=hit?.object.userData.writingRow;
        const uv=hit?.uv;
        const writing=row && uv && uv.x>=row[0] && uv.x<=row[2] && uv.y>=row[1] && uv.y<=row[3];
        onRead(writing?'writing':'translation');
      }
    });
    document.querySelector('#book-writing-link').addEventListener('click',event=>{
      if(!event.ctrlKey && !event.metaKey && !event.shiftKey && !event.altKey)bookView.abort();
    });
    const vaseDialog=document.querySelector('#vase-inspector');
    const bouquetButton=document.querySelector('#vase-bouquet');
    let bouquet;
    function showBouquet(visible){
      bouquet.visible=visible;
      bouquetButton.setAttribute('aria-pressed',String(!visible));
      bouquetButton.textContent=visible?'查看空瓶':'放回花束';
    }
    const vaseView=window.CET_OBJECT_INSPECTOR.create({
      ...inspection,object:vase,dialog:vaseDialog,canvas:document.querySelector('#vase-canvas'),
      button:document.querySelector('#vase-return'),freeOrbit:true,restPitch:.17,
      makePreview(){
        const detailed=window.CET_VASE_MODEL.create();
        bouquet=detailed.flowers;
        return detailed.scene;
      },
      preparePreview(){
        showBouquet(true);
        vaseView.framePart(null);
      }
    });
    bouquetButton.addEventListener('click',()=>{
      const show=!bouquet.visible;
      showBouquet(show);
      const bottle=vaseView.preview.getObjectByName('高款白瓷瓶');
      vaseView.framePart(show?null:bottle.getObjectByName('连体瓷壳、釉口与内腔'),show?.17:.58);
    });
    const furnitureDialog=document.querySelector('#furniture-inspector');
    const furnitureName=document.querySelector('#furniture-name');
    const furnitureView=window.CET_OBJECT_INSPECTOR.create({
      ...inspection,dialog:furnitureDialog,canvas:document.querySelector('#furniture-canvas'),
      button:document.querySelector('#furniture-return'),freeOrbit:true,restPitch:.18,
      makePreview(object){
        const copy=object.clone();
        const lights=[];
        copy.traverse(child=>{if(child.isLight)lights.push(child);});
        for(const light of lights)light.removeFromParent();
        return copy;
      }
    });
    const views=new Map([
      ['vase',{view:vaseView,action:document.querySelector('#vase-store')}],
      ['artwork',{view:artworkView,action:document.querySelector('#artwork-store')}]
    ]);
    const furnitureAction=document.querySelector('#furniture-store');
    let inspectedFurniture;
    function inspectLayoutItem(id,fromRoom=false){
      const item=layout.list().find(model=>model.id===id);
      if(!item)return false;
      const {view,action}=views.get(id) ?? {view:furnitureView,action:furnitureAction};
      if(view===furnitureView){
        inspectedFurniture=id;
        furnitureName.textContent=item.label;
        furnitureView.setObject(layoutScene.object(id));
      }
      action.textContent=item.placement?'放入仓库':'取出布置';
      return view.open({fromRoom:fromRoom && Boolean(item.placement)});
    }
    const layoutView=window.CET_ROOM_LAYOUT_VIEW.create({plan:roomPlan,layout,onInspect:inspectLayoutItem});
    function inspectorAction(id,view){
      const item=layout.list().find(model=>model.id===id);
      if(!item)return;
      if(!item.placement){
        view.abort();
        layoutView.take(id);
        return;
      }
      const result=layout.store(id);
      if(!result.ok){onStatus(result.message);return;}
      view.abort();
      layoutView.open(id);
      onStatus(result.message);
    }
    for(const [id,{view,action}] of views)action.addEventListener('click',()=>inspectorAction(id,view));
    furnitureAction.addEventListener('click',()=>inspectorAction(inspectedFurniture,furnitureView));
    document.querySelector('#room-layout-open').addEventListener('click',()=>{
      if(blocked())return;
      resetSelection();nav.detach();layoutView.open();requestDraw();
    });
    layout.subscribe(()=>{
      resetSelection();
      inspection.invalidate();
    });
    const wood=new T.TextureLoader().load(window.CABINET_WOOD_TEXTURE_URL,requestDraw);
    wood.colorSpace=T.SRGBColorSpace;wood.wrapS=wood.wrapT=T.RepeatWrapping;
    wood.anisotropy=Math.min(8,renderer.capabilities.getMaxAnisotropy());
    const woodRoles=new Set(['case','shelf','door-frame','lower-door','drawer-front','drawer-box','plinth']);
    const woodMats=new Map();
    // The cabinet engine bakes board-specific grain directions into each panel's UVs.
    const black=new T.MeshStandardMaterial({color:0x242326,metalness:.32,roughness:.34});
    const glazing=new T.MeshStandardMaterial({color:0x96a7a9,transparent:true,opacity:.14,depthWrite:false,side:T.DoubleSide,roughness:.19,metalness:.05});
    const glassNodes=[];
    model.traverse((obj)=>{
      if (!obj.isMesh) return;
      const role=obj.userData.materialRole;
      obj.castShadow=woodRoles.has(role) || role==='pull';
      obj.receiveShadow=woodRoles.has(role);
      if (role==='glass') {obj.material=glazing;obj.renderOrder=2;glassNodes.push(obj);return;}
      if (role==='pull') {obj.material=black;return;}
      if (woodRoles.has(role) || /door-upper-\d-frame/.test(obj.name)) {
        const key=role==='drawer-box'?'inside':'wood';
        if (!woodMats.has(key)) woodMats.set(key,new T.MeshStandardMaterial({color:key==='inside'?0xf4d4a8:0xffebdf,map:wood,roughness:.65}));
        obj.material=woodMats.get(key);
      }
    });

    // Thin specular streaks make the transparent pane visible without obscuring the paper labels.
    const reflectCanvas=document.createElement('canvas');reflectCanvas.width=reflectCanvas.height=256;
    const rc=reflectCanvas.getContext('2d'), sheen=rc.createLinearGradient(0,0,256,180);
    [[0,0],[.18,.06],[.3,.19],[.31,.045],[.45,0],[.65,0],[.70,.10],[.72,.04],[1,0]].forEach(([p,a])=>sheen.addColorStop(p,'rgba(255,255,255,'+a+')'));
    rc.fillStyle=sheen;rc.fillRect(0,0,256,256);
    const reflection=new T.MeshBasicMaterial({map:new T.CanvasTexture(reflectCanvas),transparent:true,depthWrite:false,toneMapped:false});
    for(const mesh of glassNodes) {
      mesh.geometry.computeBoundingBox();
      const box=mesh.geometry.boundingBox,size=box.getSize(new T.Vector3()),center=box.getCenter(new T.Vector3());
      const gleam=new T.Mesh(new T.PlaneGeometry(size.x,size.y),reflection);
      gleam.position.copy(center);gleam.position.z+=size.z/2+.0003;gleam.renderOrder=3;
      gleam.raycast=()=>{};mesh.add(gleam);
    }

    const objects=new Map();
    model.traverse(obj=>objects.set(obj.uuid,obj));
    const byId=new Map();
    const qa=new T.Quaternion(), qb=new T.Quaternion();
    const va=new T.Vector3(), vb=new T.Vector3();
    function interpolateDoor(tracks, progress) {
      for (const tr of tracks) {
        const node=objects.get(tr.uuid);
        if (!node) continue;
        const time=progress*(tr.samples.length-1), i=Math.floor(time), frac=time-i;
        const a=tr.samples[i], b=tr.samples[Math.min(i+1,tr.samples.length-1)];
        node.position.lerpVectors(va.fromArray(a.position),vb.fromArray(b.position),frac);
        node.scale.lerpVectors(va.fromArray(a.scale),vb.fromArray(b.scale),frac);
        node.quaternion.slerpQuaternions(qa.fromArray(a.quaternion),qb.fromArray(b.quaternion),frac);
      }
    }
    for (const item of spec.doors) {
      const node=objects.get(item.pivotUuid);
      node.userData.targetPart=item.id;
      byId.set(item.id,{target:0,value:0,speed:0,acceleration:0,responseRate:6,
        shutCue:item.id.startsWith('upper')?'frameShut':'woodShut',unlatched:false,apply:(v)=>interpolateDoor(item.motionTracks,v)});
    }
    const collection=window.CET_CATALOG.collection;
    let drawerBox;
    for (const item of spec.drawers) {
      const node=objects.get(item.uuid);node.userData.targetPart=item.id;
      if(item.id==='drawer-left') {
        const size=window.CET_BOX_SIZE, bay=item.interior;
        const {group}=window.CET_BOX_MODEL.create(T,renderer,collection,size);
        group.name='collection-box';
        group.rotation.z=Math.PI/2;
        const center=new T.Vector3(bay.x,bay.bottom+.0005+size.thickness/2,(bay.backZ+bay.frontZ)/2);
        group.position.copy(center);group.position.x+=size.height/2;
        group.traverse(child=>{if(child.isMesh)child.castShadow=child.receiveShadow=true;});
        node.add(group);
        drawerBox={group,paper:collection,door:item.id,rest:group.position.clone(),flat:group.quaternion.clone(),
          center,centerOffset:new T.Vector3(0,size.height/2,0),lift:0};
      }
      byId.set(item.id,{target:0,value:0,speed:0,acceleration:0,responseRate:5.4,
        isDrawer:true,shutCue:'drawerShut',unlatched:false,apply(v){
        node.position.z=item.closedPosition[2]+v*item.travel;
        for(const rail of item.rails) objects.get(rail.uuid).position.z=rail.closedZ+rail.travelRatio*item.travel*v;
      }});
    }
    function movePart(id,open,announce=true) {
      const part=byId.get(id); if (!part) return;
      const next=Number(open); if(next===part.target)return;
      if(!open && id.startsWith('upper'))setHover(null);
      part.updated=performance.now();
      part.target=next;
      if(announce)onStatus(names[id]+(open?'已打开。':'已合上。')+(open&&id.startsWith('upper')?'双击盒脊即可取卷。':''));
      requestDraw();
    }
    const pockets=new Map();
    const thickness=window.CET_BOX_SIZE.thickness;
    const spacing=thickness+.007;
    // Clear the closed glass door's wooden frame and keep a gap at its centre seam.
    const leftInset=.059;
    const pickSurface=new T.MeshBasicMaterial({colorWrite:false,depthWrite:false,side:T.DoubleSide});
    papers.forEach(paper=>{
      const bay=spec.clearances.upper.at(-1-paper.shelf);
      const x=bay.left+leftInset+thickness/2+paper.slot*spacing;
      const {group}=window.CET_BOX_MODEL.create(T,renderer,paper,window.CET_BOX_SIZE);
      group.traverse(node=>{if(node.isMesh)node.castShadow=node.receiveShadow=true;});
      group.name='packet-'+paper.id;group.userData.paperId=paper.id;
      const {width,height}=window.CET_BOX_SIZE;
      // Give the narrow spine a forgiving touch target between adjacent cases.
      const hitArea=new T.Mesh(new T.PlaneGeometry(spacing-.001,height),pickSurface);
      hitArea.position.set(0,height/2,width/2+.0004);
      group.add(hitArea);
      group.position.set(x,bay.bottom+.0015,bay.frontZ-width/2-.019);
      model.add(group);
      pockets.set(paper.id,{group,paper,hitArea,door:x<0?'upper-left':'upper-right',rest:group.position.clone(),lift:0,liftSpeed:0});
    });

    let hovered=null;
    let hoverTime=0;
    let hoverSoundTimer=0;
    let hoverSounded=false;
    function setHover(id,fromMouse=false) {
      const next=pockets.has(id)?id:null;
      if(hovered!==next) {
        clearTimeout(hoverSoundTimer);
        hoverSoundTimer=0;hoverSounded=false;
        hovered=next;
        renderer.shadowMap.needsUpdate=true;
        hoverTime=performance.now();
        requestDraw();
      }
      // Only mouse movement can arm the short brush on the lifted carton.
      if(fromMouse && next && !hoverSoundTimer && !hoverSounded) {
        hoverSoundTimer=setTimeout(()=>{
          hoverSoundTimer=0;
          if(!enabled || drag || middleZoom || extraction || stored || !hoverPointer || document.hidden)return;
          const door=byId.get(pockets.get(next).door);
          if(door.target && door.value>.85 && target(hoverPointer)===next) {
            window.CET_SOUND?.play('boxHover');
            hoverSounded=true;
          }
        },85);
      }
    }
    function updateHover(time) {
      const dt=Math.max(0,(time-hoverTime)/1000);
      hoverTime=time;
      let moving=false;
      for(const [id,item] of pockets) {
        if(item===extraction?.item || item===stored)continue;
        const goal=id===hovered ? .05 : 0;
        if(goal===item.lift && item.liftSpeed===0)continue;
        const k=16, gap=item.lift-goal, decay=Math.exp(-k*dt);
        const step=item.liftSpeed+k*gap;
        item.lift=goal+(gap+step*dt)*decay;
        item.liftSpeed=(item.liftSpeed-k*step*dt)*decay;
        if(reduced.matches || (Math.abs(item.lift-goal)<.00008 && Math.abs(item.liftSpeed)<.001)) {
          item.lift=goal;item.liftSpeed=0;
        } else moving=true;
        item.group.position.y=item.rest.y+item.lift;
        // Keep the original bottom edge clickable while the visible case rises.
        item.hitArea.position.y=(window.CET_BOX_SIZE.height-item.lift)/2;
        item.hitArea.scale.y=1+item.lift/window.CET_BOX_SIZE.height;
      }
      return moving;
    }

    function updateLens() {
      // Normalized offsets keep the same composition when the viewport changes size.
      camera.fov=nav.fov(viewWidth/viewHeight);
      if(framing.x || framing.y){
        camera.setViewOffset(viewWidth,viewHeight,-framing.x*viewWidth,-framing.y*viewHeight,viewWidth,viewHeight);
      }else{
        camera.clearViewOffset();
      }
      requestDraw();
    }
    function zoomAt(value,x,y,previousX=x,previousY=y) {
      if(!enabled || extraction || stored || !viewWidth)return;
      const rect=screenRect();
      const zoom=clamp(value,.6,4);
      if(zoom===camera.zoom)return;
      const ratio=zoom/camera.zoom;
      const offset=(px,py)=>{
        if(px===undefined)return {x:0,y:0};
        const p=screenPoint(px,py);
        return {x:(p.x-rect.left)/rect.width-.5,y:(p.y-rect.top)/rect.height-.5};
      };
      const point=offset(x,y),previous=offset(previousX,previousY);
      framing.set(point.x+(framing.x-previous.x)*ratio,point.y+(framing.y-previous.y)*ratio);
      camera.zoom=zoom;
      nav.detach();
      updateLens();
    }
    function fitViewport() {
      const width=canvas.clientWidth,heightInPixels=canvas.clientHeight;
      if(!width || !heightInPixels || (width===viewWidth && heightInPixels===viewHeight))return;
      viewWidth=width;viewHeight=heightInPixels;
      renderer.setSize(viewWidth,viewHeight,false);
      camera.aspect=viewWidth/viewHeight;
      updateLens();
    }
    new ResizeObserver(requestDraw).observe(canvas);
    function positionRect(item) {
      const {width,height,thickness}=window.CET_BOX_SIZE;
      const screen=screenRect();
      const points=[];
      for(const x of [-thickness/2,thickness/2])for(const y of [0,height])for(const z of [-width/2,width/2]){
        const p=item.group.localToWorld(new T.Vector3(x,y,z)).project(camera);
        points.push([screen.left+(p.x+1)*.5*screen.width,screen.top+(1-p.y)*.5*screen.height]);
      }
      const xs=points.map(p=>p[0]), ys=points.map(p=>p[1]);
      const eye=camera.position.clone().sub(item.group.localToWorld(new T.Vector3(0,height/2,0)));
      eye.applyQuaternion(item.group.getWorldQuaternion(qa).invert());
      return {left:Math.min(...xs),top:Math.min(...ys),width:Math.max(...xs)-Math.min(...xs),height:Math.max(...ys)-Math.min(...ys),
        yaw:Math.atan2(eye.z,eye.x)/radians,pitch:-Math.atan2(eye.y,Math.hypot(eye.x,eye.z))/radians};
    }
    function advancePart(part,time) {
      if(part.value===part.target && part.speed===0 && part.acceleration===0)return false;
      const dt=Math.max(0,(time-part.updated)/1000);
      part.updated=time;
      // A three-stage damped response starts from rest without an acceleration jump.
      // Preserve both derivatives when a moving front is asked to change direction.
      const k=part.responseRate, offset=part.value-part.target, decay=Math.exp(-k*dt);
      const linear=part.speed+k*offset;
      const quadratic=(part.acceleration+2*k*part.speed+k*k*offset)/2;
      const displacement=offset+(linear+quadratic*dt)*dt;
      const slope=linear+2*quadratic*dt;
      part.value=clamp(part.target+displacement*decay,0,1);
      part.speed=(slope-k*displacement)*decay;
      part.acceleration=(2*quadratic-2*k*slope+k*k*displacement)*decay;
      if(reduced.matches || (Math.abs(part.value-part.target)<.00065 && Math.abs(part.speed)<.005)) {
        part.value=part.target;
        part.speed=0;
        part.acceleration=0;
      }
      part.apply(part.value);
      // Separate the release and contact positions so a small reversal near
      // the jamb cannot rattle the catch repeatedly.
      if(!part.unlatched && part.value>.022) {
        part.unlatched=true;
        window.CET_SOUND?.play(part.isDrawer?'drawerRelease':'doorRelease');
      } else if(part.unlatched && part.value<=.012) {
        part.unlatched=false;
        window.CET_SOUND?.play(part.shutCue);
      }
      return part.value!==part.target || part.speed!==0 || part.acceleration!==0;
    }
    function draw(time) {
      frame=0;
      fitViewport();
      const walking=nav.tick(time);
      const changingWeather=weather.tick(time,camera,!blocked() && !document.hidden);
      updateMap();
      let more=updateHover(time);
      if(lamp.tick(time)){
        renderer.shadowMap.needsUpdate=true;
        more=true;
      }
      // Recompute the light's depth map only for object motion. Orbiting reuses the last shadow.
      if(more || extraction || [...byId.values()].some(part=>part.value!==part.target))renderer.shadowMap.needsUpdate=true;
      let frontsMoving=false;
      let drawerSpeed=0;
      for(const part of byId.values()) {
        if(advancePart(part,time))frontsMoving=true;
        if(part.isDrawer)drawerSpeed=Math.max(drawerSpeed,Math.abs(part.speed));
      }
      const sliding=wardrobe.tick(time,reduced.matches);
      const drawerMotion=roomDrawers.tick(time,reduced.matches);
      if(sliding.changed || drawerMotion.changed){renderer.shadowMap.needsUpdate=true;more=true;}
      window.CET_SOUND?.drawerMotion(Math.max(drawerSpeed,sliding.speed,drawerMotion.speed));
      if(drawerMotion.shut)window.CET_SOUND?.play('drawerShut');
      more=more||frontsMoving;
      if(extraction) {
        const job=extraction;
        const fromDrawer=job.item===drawerBox;
        if(job.departed===null && byId.get(job.item.door).value>=(fromDrawer ? .995 : .96)) {
          job.departed=time;
          window.CET_SOUND?.play('carton');
        }
        const travel=job.departed===null?0:Math.max(0,time-job.departed);
        const t=reduced.matches?1:clamp(travel/(fromDrawer?1850:1440),0,1);
        // Slide straight until the rear of the case clears the front rail, then turn its cover to the reader.
        const slide=carry(t,.32);
        const turn=carry(clamp((t-.53)/.47,0,1),.32);
        const item=job.item;
        if(fromDrawer) {
          // First clear the cabinet overhang within the tray's spare depth.
          // Lift the flat case above the drawer front before carrying it forward and upright.
          const progress=(a,b)=>ease(clamp((t-a)/(b-a),0,1));
          if(t>.55 && !job.upright) {
            job.upright=item.group.parent.getWorldQuaternion(new T.Quaternion()).invert().multiply(camera.quaternion).multiply(qa.setFromAxisAngle(new T.Vector3(0,1,0),-Math.PI/2+30*radians));
          }
          if(job.upright)item.group.quaternion.slerpQuaternions(item.flat,job.upright,progress(.55,1));
          const center=item.center;
          item.group.position.set(center.x*(1-.16*progress(.62,1)),center.y+.163*progress(.16,.45)+.18*progress(.44,1),
            center.z+.022*progress(0,.16)+.24*progress(.45,.91));
          item.group.position.sub(va.copy(item.centerOffset).applyQuaternion(item.group.quaternion));
        } else {
          const finalLift=Math.max(.048,job.initialLift+.012);
          item.group.position.set(item.rest.x*(1-.16*turn),item.rest.y+job.initialLift+(finalLift-job.initialLift)*turn,item.rest.z+.48*slide);
          item.group.rotation.y=job.facing*turn;
        }
        if(t>.76){
          scene.updateMatrixWorld(true);camera.updateMatrixWorld();
          const rect=positionRect(job.item);
          const previous=job.lastRect, delta=previous?time-previous.time:0;
          if(t>=1){
            if(delta>0) {
              rect.vx=((rect.left+rect.width/2)-(previous.left+previous.width/2))/delta;
              rect.vy=((rect.top+rect.height/2)-(previous.top+previous.height/2))/delta;
              rect.vw=(rect.width-previous.width)/delta;rect.vh=(rect.height-previous.height)/delta;
              rect.yawVelocity=(rect.yaw-previous.yaw)/delta;rect.pitchVelocity=(rect.pitch-previous.pitch)/delta;
            }
            stored=item;extraction=null;
            // Render the precise outgoing pose that the detail overlay will start from.
            renderer.render(scene,camera);
            job.callback(rect);
            item.group.visible=false;renderer.shadowMap.needsUpdate=true;requestDraw();
            return;
          }
          job.lastRect={...rect,time};
        }
        more=true;
      }
      renderer.render(scene,camera);
      if(more || walking || changingWeather)requestDraw();
    }
    function take(id,callback,prepare) {
      if(extraction || stored || !model.visible || !model.parent?.visible) return;
      const item=id===collection.id?drawerBox:pockets.get(id);if(!item)return;
      clearTaps();
      prepare?.();
      hoverPointer=null;
      setHover(null);
      movePart(item.door,true,false);
      const localEye=model.worldToLocal(camera.position.clone());
      const facing=Math.atan2(localEye.x-item.group.position.x,localEye.z-item.group.position.z)-Math.PI/2+34*radians;
      extraction={item,callback,departed:null,initialLift:item.lift,facing:Math.atan2(Math.sin(facing),Math.cos(facing))};
      onStatus('正在取出 '+item.paper.label+'。');requestDraw();
    }
    function putBack() {
      const item=stored||extraction?.item;
      if(!item)return;
      stored=null;extraction=null;item.group.visible=true;item.group.position.copy(item.rest);
      if(item===drawerBox)item.group.quaternion.copy(item.flat);
      else {
        item.group.rotation.y=0;
        item.lift=0;item.liftSpeed=0;item.hitArea.position.y=window.CET_BOX_SIZE.height/2;item.hitArea.scale.y=1;
      }
      renderer.shadowMap.needsUpdate=true;
      clearTaps();
      onStatus('档案盒已归位。双击盒脊可再次取卷。');requestDraw();
    }
    function toggle(id) { if(!extraction&&!stored&&byId.has(id))movePart(id,!byId.get(id).target); }
    const ray=new T.Raycaster(),mouse=new T.Vector2();
    function visibleHit({object}){
      for(let node=object;node;node=node.parent)if(!node.visible)return false;
      return true;
    }
    function target(event) {
      if(nav.travelling)return null;
      const r=screenRect(),p=screenPoint(event.clientX,event.clientY);
      if(!r.width || !r.height || p.x<r.left || p.x>r.left+r.width || p.y<r.top || p.y>r.top+r.height)return null;
      mouse.set((p.x-r.left)/r.width*2-1,1-(p.y-r.top)/r.height*2);
      camera.updateMatrixWorld();ray.setFromCamera(mouse,camera);
      const hit=ray.intersectObject(model,true).find(visibleHit);
      if(!hit && !layoutScene.intersects(ray.ray) && !lamp.bounds.some(bounds=>ray.ray.intersectsBox(bounds)))return null;
      // Only the first visible room surface can receive input.
      ray.far=hit?Math.max(0,hit.distance-.001):Infinity;
      const surface=ray.intersectObjects(roomSurfaces,false).find(visibleHit);
      ray.far=Infinity;
      if(surface){
        if(surface.object.userData.translationBook)return 'translation-book';
        const {wallArt,roomVase,roomLight,wardrobeId,roomDrawer,layoutItem}=surface.object.userData;
        if(roomLight)return roomLight;
        if(wallArt)return 'wall-art';
        if(roomVase)return 'room-vase';
        return wardrobeId || roomDrawer || (layoutItem?'layout/'+layoutItem:null);
      }
      if(!hit)return null;
      for(let o=hit.object;o;o=o.parent) {
        if(o===drawerBox.group)return byId.get(drawerBox.door).value>.35?collection.id:drawerBox.door;
        const part=o.userData.targetPart || o.userData.archiveMovingId;
        if(part && byId.has(part))return part;
        if(o.userData.paperId)return o.userData.paperId;
      }
      return 'layout/bookcase';
    }
    function updatePointerHover(position,fromMouse=false) {
      const hit=target(position);
      canvas.style.cursor=hit?'pointer':'grab';
      canvas.title=hit==='desk-lamp'?deskLamp.actionLabel():hit==='translation-book'?'双击近看四级复习讲义':'';
      if(hit?.startsWith('layout/'))canvas.title='双击查看模型';
      setHover(hit,fromMouse);
    }
    canvas.addEventListener('pointerdown',e=>{
      if(e.pointerType==='touch'){
        touches.set(e.pointerId,{x:e.clientX,y:e.clientY});
        hoverPointer=null;
        setHover(null);
      }
      if(e.button===1 && enabled && !extraction && !stored){
        middleZoom={id:e.pointerId,x:e.clientX,y:e.clientY,lastY:e.clientY};
        setHover(null);clearTaps();e.preventDefault();return;
      }
      if (!e.isPrimary) { clearTaps();drag=null;return; }
      if(e.button!==0||extraction||stored){clearTaps();return;}
      canvas.setPointerCapture(e.pointerId);
      drag={id:e.pointerId,x:e.clientX,y:e.clientY,moved:false,target:target(e),
        time:e.timeStamp,tolerance:e.pointerType==='touch'?8:5};
    });
    canvas.addEventListener('pointermove',e=>{
      if(middleZoom?.id===e.pointerId) {
        zoomAt(camera.zoom*Math.exp((middleZoom.lastY-e.clientY)*.0028),middleZoom.x,middleZoom.y);
        middleZoom.lastY=e.clientY;
        return;
      }
      if(touches.has(e.pointerId)){
        const previous=touches.get(e.pointerId);
        touches.set(e.pointerId,{x:e.clientX,y:e.clientY});
        if(touches.size===2){
          const other=Array.from(touches.entries()).find(([id])=>id!==e.pointerId)[1];
          const oldDistance=Math.hypot(previous.x-other.x,previous.y-other.y);
          const newDistance=Math.hypot(e.clientX-other.x,e.clientY-other.y);
          if(oldDistance>2 && newDistance>2) {
            zoomAt(camera.zoom*newDistance/oldDistance,(e.clientX+other.x)/2,(e.clientY+other.y)/2,
              (previous.x+other.x)/2,(previous.y+other.y)/2);
          }
          return;
        }
      }
      if(!drag) {
        if(e.pointerType!=='mouse'||extraction||stored)return;
        hoverPointer={clientX:e.clientX,clientY:e.clientY};
        updatePointerHover(hoverPointer,true);
        return;
      }
      if(e.pointerId!==drag.id)return;
      const dx=e.clientX-drag.x,dy=e.clientY-drag.y;
      if(!drag.moved && Math.hypot(dx,dy)<drag.tolerance) {
        e.stopPropagation();
        return;
      }
      clearTaps();
      hoverPointer=null;
      setHover(null);
      drag.moved=true;
      if(mobile?.rotated)nav.look(dy,-dx);
      else nav.look(dx,dy);
      drag.x=e.clientX;drag.y=e.clientY;
      canvas.style.cursor='grabbing';
    });
    canvas.addEventListener('pointerup',e=>{
      touches.delete(e.pointerId);
      if(middleZoom?.id===e.pointerId)middleZoom=null;
      if(e.pointerId!==drag?.id)return;
      const tap=drag; drag=null;
      canvas.style.cursor='grab';
      const hit=target(e);
      if(tap.moved || !hit || hit!==tap.target || e.timeStamp-tap.time>450 ||
         Math.hypot(e.clientX-tap.x,e.clientY-tap.y)>=tap.tolerance){clearTaps();return;}
      if(hit==='desk-lamp' && e.pointerType==='mouse')canvas.style.cursor='pointer';
      if(!confirmTap('scene/'+hit,e))return;
      if(hit==='desk-lamp'){
        deskLamp.toggle();
        if(e.pointerType==='mouse')canvas.title=deskLamp.actionLabel();
        return;
      }
      if(hit==='translation-book'){
        resetSelection();
        if(!bookView.open())onStatus('当前无法打开书本近景，可用首页的翻译或写作入口继续复习。');
        return;
      }
      if(hit==='room-light'||hit==='room-switch')lamp.toggle();
      else if(hit==='wall-art' || hit==='room-vase' || hit.startsWith('layout/')){
        setHover(null);hoverPointer=null;
        const id=hit==='room-vase'?'vase':hit==='wall-art'?'artwork':hit.slice('layout/'.length);
        if(!inspectLayoutItem(id,true))onStatus('当前无法打开模型近景。');
      }else if(roomDrawers.drawers.has(hit)){
        const opened=roomDrawers.toggle(hit,performance.now());
        onStatus(roomDrawers.drawers.get(hit).label+(opened?'正在拉开。':'正在合上。'));
        requestDraw();
      }else if(wardrobe.doors.has(hit)){
        const open=wardrobe.toggle(hit,performance.now());
        onStatus('衣柜'+({'wardrobe-1':'左门','wardrobe-2':'中门','wardrobe-3':'右门'}[hit])+(open?'正在滑开。':'正在合上。'));
        requestDraw();
      }else if(byId.has(hit))toggle(hit);
      else if(hit===collection.id || pockets.has(hit))onTake(hit);
    });
    for(const event of ['lostpointercapture','pointercancel'])canvas.addEventListener(event,e=>{
      touches.delete(e.pointerId);
      if(middleZoom?.id===e.pointerId)middleZoom=null;
      if(drag?.id===e.pointerId){drag=null;clearTaps();canvas.style.cursor='grab';}
    });
    canvas.addEventListener('pointerleave',()=>{
      hoverPointer=null;
      setHover(null);
    });
    canvas.addEventListener('wheel',e=>{
      if(!enabled || extraction || stored || drag || middleZoom)return;
      e.preventDefault();
      clearTaps();
      if(hovered && target(e)!==hovered)setHover(null);
      const unit=e.deltaMode===1?16:e.deltaMode===2?100:1;
      const delta=e.deltaY*unit*(e.ctrlKey?10:1);
      zoomAt(camera.zoom*Math.exp(-clamp(delta*.00031,-.14,.14)),e.clientX,e.clientY);
    },{passive:false});
    canvas.addEventListener('keydown',e=>{
      if(extraction || stored || e.ctrlKey || e.metaKey || e.altKey)return;
      switch(e.key) {
        case '+': case '=': zoomAt(camera.zoom*1.18);break;
        case '-': zoomAt(camera.zoom/1.18);break;
        default:return;
      }
      e.preventDefault();
    });
    canvas.addEventListener('webglcontextlost',e=>{
      e.preventDefault();enabled=false;
      if(!artwork.visible)artworkView.abort();
      if(!book.visible)bookView.abort();
      if(!vase.visible)vaseView.abort();
      setHover(null);
      window.CET_SOUND?.silence();
      onAvailability(false);
      const job=extraction;putBack();
      if(job)job.callback(null);
      onStatus('立体视图暂时不可用，可选择试卷继续学习。');
    });
    canvas.addEventListener('webglcontextrestored',()=>{enabled=true;frame=0;onAvailability(true);requestDraw();});
    weather.connect(requestDraw);
    lamp.connect(requestDraw,confirmTap);
    deskLamp.connect(inspection.invalidate,onStatus,confirmTap);
    nav.select(location.hash==='#desk'?7:location.hash==='#wardrobe'?5:0);fitViewport();requestDraw();
    return {putBack,take};
  }
  window.CET_CABINET_VIEW={create};
})();
