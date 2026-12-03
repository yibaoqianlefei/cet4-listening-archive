(() => {
  'use strict';

  const names = {
    'upper-left':'左玻璃门','upper-right':'右玻璃门',
    'drawer-left':'左抽屉','drawer-right':'右抽屉',
    'lower-left':'左下柜门','lower-right':'右下柜门'
  };
  const radians = Math.PI / 180;
  const frontPolar = 83 * radians;
  const clamp = (n,a,b) => Math.min(b,Math.max(a,n));
  const ease = (n) => n*n*(3-2*n);
  // Zero starting velocity and acceleration, with a small residual velocity for the close-up handoff.
  function carry(t,endSpeed) {
    return t*t*t*(10-15*t+6*t*t+endSpeed*(-4+7*t-3*t*t));
  }

  function create({canvas,frameGuide,papers,autoRotateButton,onTake,onStatus,onPart,onAvailability,confirmTap,clearTaps}) {
    const T=window.THREE, spec=window.CET_CABINET_MODEL;
    if (!T || !spec) throw new Error('柜体模型未加载');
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
    camera.position.setFromSphericalCoords(4,frontPolar,0);
    const controls=new T.OrbitControls(camera,canvas);
    // Orbit only about the cabinet centre. Zoom and its cursor anchor live in the projection.
    controls.enableZoom=false;
    controls.touches.TWO=null;
    controls.mouseButtons.MIDDLE=null;
    controls.enablePan=false;
    // Keep the low view upright and let a downward drag reveal the cabinet top.
    controls.enableDamping=true;
    controls.dampingFactor=.18;
    controls.minPolarAngle=20*radians;
    controls.maxPolarAngle=88*radians;
    const model=new T.ObjectLoader().parse(spec.model);
    const height=spec.dimensions.height;
    scene.add(model);model.position.y-=height/2;
    const reduced=matchMedia('(prefers-reduced-motion: reduce)');
    let frame=0;
    let extraction=null;
    let stored=null;
    let homeRadius=4;
    let drag=null;
    let middleZoom=null;
    const touches=new Map();
    const framing=new T.Vector2();
    let enabled=true;
    let canvasWidth=0, viewLeft=0, viewWidth=0, viewHeight=0;
    let hoverPointer=null, hoverCheckedAt=0;
    const autoRotation=window.CET_AUTO_ROTATION?.create({kind:'cabinet',button:autoRotateButton,element:canvas,step(seconds){
      setOrbit(controls.getPolarAngle(),controls.getAzimuthalAngle()+seconds*2.5*radians);
      if(hoverPointer && performance.now()-hoverCheckedAt>=80)updatePointerHover(hoverPointer);
      requestDraw();
    }});

    scene.add(new T.HemisphereLight(0xfffaf2,0x9d9083,1.9));
    const key=new T.DirectionalLight(0xfff4e5,1.95);key.position.set(-3,5,4);scene.add(key);
    key.castShadow=true;
    key.shadow.mapSize.set(768,768);
    Object.assign(key.shadow.camera,{left:-2.5,right:2.5,top:2.3,bottom:-2.3,near:2,far:12});
    key.shadow.camera.updateProjectionMatrix();
    key.shadow.bias=-.00023;
    key.shadow.normalBias=.001;
    key.shadow.radius=6;
    key.shadow.intensity=.65;
    const fill=new T.DirectionalLight(0xf3f5fa,1.0);fill.position.set(4,2,2);scene.add(fill);
    const rim=new T.DirectionalLight(0xffffff,.85);rim.position.set(-1,3,-2);scene.add(rim);

    const framePlane=document.createElement('canvas');framePlane.width=framePlane.height=128;
    const gc=framePlane.getContext('2d'), blur=gc.createRadialGradient(64,64,1,64,64,63);
    blur.addColorStop(0,'rgba(32,28,23,.62)');blur.addColorStop(.46,'rgba(48,40,33,.3)');blur.addColorStop(1,'rgba(45,43,41,0)');
    gc.fillStyle=blur;gc.fillRect(0,0,128,128);
    const floorY=-height/2;
    const receiver=new T.Mesh(new T.PlaneGeometry(10,10),new T.ShadowMaterial({color:0x27382a,opacity:.55,depthWrite:false}));
    receiver.material.onBeforeCompile=shader=>{
      shader.vertexShader='varying vec2 vFloorPosition;\n'+shader.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n vFloorPosition=position.xy;');
      shader.fragmentShader='varying vec2 vFloorPosition;\n'+shader.fragmentShader.replace('#include <tonemapping_fragment>',
        'vec2 fromBase=max(abs(vFloorPosition)-vec2(.45,.20),vec2(0.));\n gl_FragColor.a*=1.-.60*smoothstep(.08,1.65,length(fromBase));\n #include <tonemapping_fragment>');
    };
    receiver.rotation.x=-Math.PI/2;receiver.position.y=floorY-.001;receiver.receiveShadow=true;receiver.renderOrder=-2;scene.add(receiver);
    const contact=new T.Mesh(new T.PlaneGeometry(1.38,.79),new T.MeshBasicMaterial({map:new T.CanvasTexture(framePlane),transparent:true,opacity:.76,depthWrite:false,toneMapped:false}));
    contact.rotation.x=-Math.PI/2;contact.position.set(.015,floorY-.0005,-.015);contact.renderOrder=-1;scene.add(contact);

    function requestDraw() { if (!frame && enabled) frame=requestAnimationFrame(draw); }
    controls.addEventListener('change',requestDraw);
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
      onPart(id,open);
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
      // Passive raycasts keep the lift under a stationary pointer during orbit.
      // Only real mouse movement can arm the short brush on the lifted carton.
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

    function setOrbit(polar,azimuth) {
      const phi=clamp(polar,controls.minPolarAngle,controls.maxPolarAngle);
      camera.position.setFromSphericalCoords(homeRadius,phi,azimuth);
      controls.update();
      camera.updateMatrixWorld();
    }
    function stopGlide() {
      // OrbitControls applies pending damping when update() runs. Flush it without moving the eye.
      const position=camera.position.clone();
      controls.enableDamping=false;
      controls.update();
      camera.position.copy(position);
      controls.update();
      controls.enableDamping=!reduced.matches;
    }
    function updateLens() {
      // Normalized offsets keep the same composition when the viewport changes size.
      camera.setViewOffset(viewWidth,viewHeight,-framing.x*viewWidth,-framing.y*viewHeight,viewWidth,viewHeight);
      requestDraw();
    }
    function viewRect() {
      const canvasRect=canvas.getBoundingClientRect();
      return {left:canvasRect.left+viewLeft,top:canvasRect.top,width:viewWidth,height:viewHeight};
    }
    function zoomAt(value,x,y,previousX=x,previousY=y) {
      if(!enabled || !controls.enabled || !viewWidth)return;
      const rect=viewRect();
      const zoom=clamp(value,.6,4);
      if(zoom===camera.zoom)return;
      const ratio=zoom/camera.zoom;
      const u=coord=>(coord===undefined?0:(coord-rect.left)/rect.width-.5);
      const v=coord=>(coord===undefined?0:(coord-rect.top)/rect.height-.5);
      framing.set(u(x)+(framing.x-u(previousX))*ratio,v(y)+(framing.y-v(previousY))*ratio);
      camera.zoom=zoom;
      updateLens();
    }
    function fitViewport() {
      const fullWidth=canvas.clientWidth, heightInPixels=canvas.clientHeight;
      const width=frameGuide.getBoundingClientRect().width;
      if(!fullWidth || !heightInPixels || !width)return;
      const left=Math.max(0,fullWidth-width);
      const canvasChanged=fullWidth!==canvasWidth || heightInPixels!==viewHeight;
      if(!canvasChanged && width===viewWidth)return;
      // The sidebar changes the visible viewport. Keep the drawing buffer at the window size.
      if(canvasChanged)renderer.setSize(fullWidth,heightInPixels,false);
      canvasWidth=fullWidth;viewLeft=left;viewWidth=width;viewHeight=heightInPixels;
      renderer.setViewport(viewLeft,0,viewWidth,viewHeight);
      const polar=controls.getPolarAngle(), azimuth=controls.getAzimuthalAngle();
      if(canvasChanged)stopGlide();
      camera.aspect=viewWidth/viewHeight;
      // Frame the visible viewport using the closed cabinet and clearance for open doors.
      // Azimuth, hinge positions and drawer travel never drive distance or field of view.
      const tanVertical=Math.tan(camera.fov*radians/2),tanHorizontal=tanVertical*camera.aspect;
      const halfHeight=height/2, halfWidth=spec.dimensions.width/2, halfDepth=spec.dimensions.depth/2;
      const verticalFit=(halfHeight*Math.sin(frontPolar)+halfDepth*Math.cos(frontPolar))/tanVertical;
      const sideClearance=Math.hypot(halfWidth,halfDepth+Math.max(...spec.doors.map(d=>d.width)));
      homeRadius=Math.max(verticalFit+(halfDepth+halfHeight*Math.cos(frontPolar)),sideClearance/tanHorizontal+halfDepth)*1.12;
      controls.minDistance=controls.maxDistance=homeRadius;
      setOrbit(polar,azimuth);
      updateLens();
    }
    new ResizeObserver(requestDraw).observe(frameGuide);
    function positionRect(item) {
      const {width,height,thickness}=window.CET_BOX_SIZE;
      const screen=viewRect();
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
      let more=updateHover(time);
      // Recompute the light's depth map only for object motion. Orbiting reuses the last shadow.
      if(more || extraction || [...byId.values()].some(part=>part.value!==part.target))renderer.shadowMap.needsUpdate=true;
      let frontsMoving=false;
      let drawerSpeed=0;
      for(const part of byId.values()) {
        if(advancePart(part,time))frontsMoving=true;
        if(part.isDrawer)drawerSpeed=Math.max(drawerSpeed,Math.abs(part.speed));
      }
      window.CET_SOUND?.drawerMotion(drawerSpeed);
      more=more||frontsMoving;
      if(extraction) {
        const job=extraction;
        const elapsed=time-job.start;
        if(job.revealFront) {
          const turn=reduced.matches?1:ease(clamp(elapsed/530,0,1));
          setOrbit(frontPolar+(job.polar-frontPolar)*(1-turn),job.azimuth*(1-turn));
        }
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
            // The index's camera move has settled by the time the case turns.
            job.upright=camera.quaternion.clone().multiply(qa.setFromAxisAngle(new T.Vector3(0,1,0),-Math.PI/2+30*radians));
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
      controls.update();renderer.render(scene,camera);
      if(more)requestDraw();
    }
    function reset() {
      if(extraction || stored)return;
      autoRotation?.pauseFor();
      stopGlide();
      framing.set(0,0);camera.zoom=1;
      setOrbit(frontPolar,0);
      updateLens();
    }
    function take(id,callback,{revealFront=false,prepare}={}) {
      if(extraction || stored) return;
      const item=id===collection.id?drawerBox:pockets.get(id);if(!item)return;
      autoRotation?.setPaused('detail',true);
      clearTaps();
      prepare?.();
      hoverPointer=null;
      setHover(null);
      movePart(item.door,true,false);
      stopGlide();
      controls.enabled=false;
      const azimuth=controls.getAzimuthalAngle();
      const facing=(revealFront?0:azimuth)-Math.PI/2+34*radians;
      extraction={item,callback,start:performance.now(),departed:null,revealFront,
        initialLift:item.lift,polar:controls.getPolarAngle(),azimuth,facing:Math.atan2(Math.sin(facing),Math.cos(facing))};
      onStatus('正在取出 '+item.paper.label+'。');requestDraw();
    }
    function putBack() {
      const item=stored||extraction?.item;
      if(!item)return;
      stored=null;extraction=null;controls.enabled=true;item.group.visible=true;item.group.position.copy(item.rest);
      if(item===drawerBox)item.group.quaternion.copy(item.flat);
      else {
        item.group.rotation.y=0;
        item.lift=0;item.liftSpeed=0;item.hitArea.position.y=window.CET_BOX_SIZE.height/2;item.hitArea.scale.y=1;
      }
      renderer.shadowMap.needsUpdate=true;
      clearTaps();
      autoRotation?.setPaused('detail',false);
      onStatus('档案盒已归位。双击盒脊可再次取卷。');requestDraw();
    }
    function toggle(id) { if(!extraction&&!stored&&byId.has(id))movePart(id,!byId.get(id).target); }
    function toggleAll() {
      if(extraction || stored || !enabled)return;
      const open=Array.from(byId.values()).some(part=>part.target===0);
      for(const id of byId.keys())movePart(id,open,false);
      onStatus(open?'正在打开全部柜门和抽屉。':'正在关闭全部柜门和抽屉。');
    }
    const ray=new T.Raycaster(),mouse=new T.Vector2();
    function target(event) {
      const r=viewRect();
      if(!r.width || event.clientX<r.left)return null;
      mouse.set((event.clientX-r.left)/r.width*2-1,1-(event.clientY-r.top)/r.height*2);
      camera.updateMatrixWorld();ray.setFromCamera(mouse,camera);
      const hit=ray.intersectObject(model,true).find(h=>{
        for(let obj=h.object;obj;obj=obj.parent){if(!obj.visible)return false;}return true;
      });
      for(let o=hit?.object;o;o=o.parent) {
        if(o===drawerBox.group)return byId.get(drawerBox.door).value>.35?collection.id:drawerBox.door;
        const part=o.userData.targetPart || o.userData.archiveMovingId;
        if(part && byId.has(part))return part;
        if(o.userData.paperId)return o.userData.paperId;
      }
      return null;
    }
    function releaseRotationGesture() {
      if(touches.size || drag || middleZoom)return;
      autoRotation?.setPaused('gesture',false);
    }
    function updatePointerHover(position,fromMouse=false) {
      hoverCheckedAt=performance.now();
      const hit=target(position);
      canvas.style.cursor=hit?'pointer':'grab';
      setHover(hit,fromMouse);
    }
    canvas.addEventListener('pointerdown',e=>{
      if(enabled&&!extraction&&!stored&&(e.pointerType==='touch'||e.button===0||e.button===1))autoRotation?.setPaused('gesture',true);
      if(e.pointerType==='touch'){
        touches.set(e.pointerId,{x:e.clientX,y:e.clientY});
        hoverPointer=null;
        setHover(null);
        if(touches.size===2)stopGlide();
      }
      if(e.button===1 && enabled && controls.enabled){
        middleZoom={id:e.pointerId,x:e.clientX,y:e.clientY,lastY:e.clientY};
        stopGlide();setHover(null);clearTaps();e.preventDefault();return;
      }
      if (!e.isPrimary) { clearTaps();if(drag)drag.moved=true;return; }
      if(e.button!==0||extraction||stored){clearTaps();return;}
      drag={id:e.pointerId,x:e.clientX,y:e.clientY,moved:false,target:target(e),
        time:performance.now(),tolerance:e.pointerType==='touch'?8:5};
    });
    canvas.addEventListener('pointermove',e=>{
      if(middleZoom?.id===e.pointerId) {
        zoomAt(camera.zoom*Math.exp((middleZoom.lastY-e.clientY)*.005),middleZoom.x,middleZoom.y);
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
      drag.moved=true;canvas.style.cursor='grabbing';
    });
    canvas.addEventListener('pointerup',e=>{
      touches.delete(e.pointerId);
      if(middleZoom?.id===e.pointerId)middleZoom=null;
      if(e.pointerId!==drag?.id){releaseRotationGesture();return;}
      const tap=drag; drag=null;
      releaseRotationGesture();
      canvas.style.cursor='grab';
      const hit=target(e);
      if(tap.moved || !hit || hit!==tap.target || performance.now()-tap.time>450 ||
         Math.hypot(e.clientX-tap.x,e.clientY-tap.y)>=tap.tolerance){clearTaps();return;}
      if(!confirmTap('scene/'+hit,e))return;
      if(byId.has(hit))toggle(hit);
      else if(hit===collection.id || pockets.has(hit))onTake(hit);
    });
    for(const event of ['lostpointercapture','pointercancel'])canvas.addEventListener(event,e=>{
      touches.delete(e.pointerId);
      if(middleZoom?.id===e.pointerId)middleZoom=null;
      if(drag?.id===e.pointerId){drag=null;clearTaps();}
      releaseRotationGesture();
    });
    canvas.addEventListener('pointerleave',()=>{
      hoverPointer=null;
      setHover(null);
    });
    canvas.addEventListener('wheel',e=>{
      if(!enabled || !controls.enabled || drag || middleZoom)return;
      e.preventDefault();
      autoRotation?.pauseFor();
      clearTaps();stopGlide();
      if(hovered && target(e)!==hovered)setHover(null);
      const unit=e.deltaMode===1?16:e.deltaMode===2?100:1;
      const delta=e.deltaY*unit*(e.ctrlKey?10:1);
      zoomAt(camera.zoom*Math.exp(-delta*.000513),e.clientX,e.clientY);
    },{passive:false});
    canvas.addEventListener('keydown',e=>{
      if(extraction || stored || e.ctrlKey || e.metaKey || e.altKey)return;
      if(['ArrowLeft','ArrowRight','ArrowUp','ArrowDown','+','=','-','Home'].includes(e.key))autoRotation?.pauseFor();
      clearTaps();
      setHover(null);
      let polar=controls.getPolarAngle(),azimuth=controls.getAzimuthalAngle();
      switch(e.key){
        case 'ArrowLeft':azimuth+=12*radians;break;
        case 'ArrowRight':azimuth-=12*radians;break;
        case 'ArrowUp':polar+=3*radians;break;
        case 'ArrowDown':polar-=3*radians;break;
        case '+':case '=':e.preventDefault();stopGlide();zoomAt(camera.zoom*1.18);return;
        case '-':e.preventDefault();stopGlide();zoomAt(camera.zoom/1.18);return;
        case 'Home':e.preventDefault();reset();return;
        default:return;
      }
      e.preventDefault();stopGlide();setOrbit(polar,azimuth);requestDraw();
    });
    canvas.addEventListener('webglcontextlost',e=>{
      e.preventDefault();enabled=false;
      setHover(null);
      window.CET_SOUND?.silence();
      autoRotation?.setActive(false);
      onAvailability(false);
      const job=extraction;putBack();
      if(job)job.callback(null);
      onStatus('立体视图暂时不可用，仍可从目录取卷。');
    });
    canvas.addEventListener('webglcontextrestored',()=>{enabled=true;frame=0;onAvailability(true);autoRotation?.setActive(true);requestDraw();});
    fitViewport();requestDraw();
    autoRotation?.setActive(true);
    return {reset,toggle,toggleAll,putBack,take:(id,fn,options)=>enabled?take(id,fn,options):fn(null)};
  }
  window.CET_CABINET_VIEW={create};
})();
