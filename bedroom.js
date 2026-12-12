(() => {
  'use strict';
  async function inflate(value) {
    const bytes = Uint8Array.from(atob(value), c => c.charCodeAt(0));
    const stream = new Blob([bytes]).stream().pipeThrough(new DecompressionStream('deflate'));
    return new Response(stream).arrayBuffer();
  }

  async function install(scene, renderer, cabinet) {
    const T = window.THREE;
    const { groups, plan, environment, occlusion, layoutOcclusion } = window.CET_BEDROOM_DATA;
    const {cell,columns,rows,planes}=occlusion;
    const [homeAO,layoutAO]=await Promise.all([inflate(occlusion.data),inflate((layoutOcclusion ?? occlusion).data)]);
    const homeShading=new Uint8Array(homeAO),layoutShading=new Uint8Array(layoutAO);
    const ambientMap=new T.DataTexture(homeShading,cell*columns,cell*rows,T.RedFormat);
    ambientMap.minFilter=ambientMap.magFilter=T.LinearFilter;
    ambientMap.needsUpdate=true;
    function setFlexibleOcclusion(flexible){
      const shading=flexible?layoutShading:homeShading;
      if(ambientMap.image.data===shading)return;
      ambientMap.image.data=shading;
      ambientMap.needsUpdate=true;
    }
    const roomWidth=plan.room.width/1000,roomDepth=plan.room.depth/1000,roomHeight=plan.room.height/1000;
    function bindOcclusion(name,geometry,material){
      const planesByMaterial={'Moss linoleum':'floor','Warm ceiling':'ceiling','Woven rug':'rug','Limewash ivory':'wall'};
      const surface=planesByMaterial[name];
      if(!surface)return;
      const positions=geometry.attributes.position,normals=geometry.attributes.normal;
      const uv=new Float32Array(positions.count*2);
      const clamp=T.MathUtils.clamp;
      for(let i=0;i<positions.count;i++){
        const x=positions.getX(i)/roomWidth,y=positions.getY(i)/roomHeight,z=positions.getZ(i)/roomDepth;
        let plane=surface,u=x,v=z;
        if(surface==='wall'){
          const alongDepth=Math.abs(normals.getX(i))>Math.abs(normals.getZ(i));
          plane=alongDepth?(x<.5?'west':'east'):(z<.5?'north':'south');
          u=alongDepth?z:x;v=y;
        }
        const tile=planes.indexOf(plane);
        uv[i*2]=(tile%columns*cell+.5+clamp(u,0,1)*(cell-1))/(columns*cell);
        uv[i*2+1]=(Math.floor(tile/columns)*cell+.5+clamp(v,0,1)*(cell-1))/(rows*cell);
      }
      geometry.setAttribute('uv',new T.BufferAttribute(uv,2));
      material.aoMap=ambientMap;
      material.aoMapIntensity=surface==='floor'?.54:.92;
    }
    const surfaceTextures=new Map();
    const textureLoader=new T.TextureLoader();
    const textureAnisotropy=Math.min(8,renderer.capabilities.getMaxAnisotropy());
    await Promise.all(Object.entries(window.CET_ROOM_SURFACE_FINISHES).map(async ([key,urls])=>{
      if(key==='linoleum')return;
      const maps=await Promise.all(urls.map(async (url,index)=>{
        if(key==='plaster'&&index===0)return null;
        const texture=await textureLoader.loadAsync(url);
        texture.colorSpace=index===0?T.SRGBColorSpace:T.NoColorSpace;
        texture.wrapS=texture.wrapT=T.RepeatWrapping;
        texture.anisotropy=textureAnisotropy;
        texture.channel=1;
        return texture;
      }));
      surfaceTextures.set(key,maps);
    }));
    const bindFinish=window.CET_INTERIOR_FINISHES.create(T,textureAnisotropy);

    const [x, z, width, depth] = plan.items.bookcase;
    cabinet.position.set((x + width / 2) / 1000, 0, (z + depth / 2) / 1000);
    cabinet.rotation.y = Math.PI;
    scene.add(cabinet);

    const room = new T.Group();
    const artwork = new T.Group();
    const bed=window.CET_BAUHAUS_BED.create(plan,surfaceTextures.get('frameOak'));
    const chair=window.CET_BAUHAUS_CHAIR.create(plan,surfaceTextures.get('frameOak'));
    const door=window.CET_BAUHAUS_DOOR.create(plan,surfaceTextures.get('frameOak'));
    const reveals=new Map();
    room.add(artwork,bed,chair,door.root);
    const opaque = [...bed.children,...chair.children,...door.surfaces];
    const curtains=window.CET_BAUHAUS_CURTAINS?.create({room,plan,opaque});
    const slidingWindow=window.CET_BAUHAUS_WINDOW.create({room,plan,opaque});
    await Promise.all(groups.map(async group => {
      if(group.layoutItem==='bed'||group.layoutItem==='chair'||group.name.startsWith('Entry '))return;
      if(curtains && ['Brushed bronze','Curtain','Curtain.001'].includes(group.name))return;
      if(group.name==='Graphite'||group.name==='Clear glass')return;
      const [vertices,indices,textureCoordinates]=await Promise.all([
        inflate(group.v),inflate(group.i),group.uv?inflate(group.uv):null
      ]);
      const packed = new Int16Array(vertices);
      const positions = new Float32Array(packed.length / 2);
      const normals = new Float32Array(positions.length);
      const origin=group.origin ?? [0,0,0],positionScale=group.positionScale ?? 4000;
      for (let i = 0, j = 0; i < packed.length; i += 6, j += 3) {
        for (let k = 0; k < 3; k++) {
          positions[j+k]=packed[i+k]/positionScale+origin[k];
          normals[j + k] = packed[i + k + 3] / 16000;
        }
      }
      const geometry = new T.BufferGeometry();
      geometry.setAttribute('position', new T.BufferAttribute(positions, 3));
      geometry.setAttribute('normal', new T.BufferAttribute(normals, 3));
      geometry.setIndex(new T.BufferAttribute(group.wide ? new Uint32Array(indices) : new Uint16Array(indices), 1));
      geometry.computeBoundingBox();
      const glass = group.name === 'Clear glass';
      const material=new T.MeshStandardMaterial({
        color:new T.Color(...group.mat.rgb),roughness:group.mat.rough,metalness:group.mat.metal,
        side:T.DoubleSide,transparent:glass,depthWrite:!glass,opacity:glass ? .08 : 1
      });
      // Room solids render on both sides for navigation. Only their back faces write
      // the shadow depth, so the visible chair, walls and bedding cannot shadow themselves.
      if(!glass && material.side===T.DoubleSide)material.shadowSide=T.BackSide;
      if(group.name==='Limewash ivory'){
        material.bumpMap=surfaceTextures.get('plaster')[1];
        material.bumpScale=.00055;
      }
      if(['Limewash ivory','Moss linoleum','Woven rug'].includes(group.name))bindFinish(group.name,geometry,material);
      if(group.name==='Ivory joinery')material.color.set(0x314553);
      bindOcclusion(group.name,geometry,material);
      if(textureCoordinates){
        const uv=Float32Array.from(new Int16Array(textureCoordinates),value=>value/4096);
        geometry.setAttribute('uv1',new T.BufferAttribute(uv,2));
        const [color,detail]=surfaceTextures.get('frameOak');
        material.map=color;
        material.bumpMap=material.roughnessMap=detail;
        material.bumpScale=.00042;
      }
      const mesh = new T.Mesh(geometry, material);
      mesh.name = group.layoutReveal==='closet'?'West skirting behind wardrobe':
        group.layoutReveal==='bookcase'?'South skirting behind archive cabinet':group.name;
      mesh.castShadow = mesh.receiveShadow = !glass;
      if (!glass) opaque.push(mesh);
      if(group.name.startsWith('Wall art: ')){
        mesh.userData.wallArt=true;
        artwork.add(mesh);
      }else{
        room.add(mesh);
        if(group.layoutReveal){
          mesh.visible=false;
          if(!reveals.has(group.layoutReveal))reveals.set(group.layoutReveal,[]);
          reveals.get(group.layoutReveal).push(mesh);
        }
      }
    }));
    const [wardrobe,desk,{westBedside,eastBedside,vase},collection]=await Promise.all([
      window.CET_WARDROBE.install(room,opaque,renderer),
      window.CET_STUDY_DESK.install(room,renderer,plan),
      window.CET_BEDSIDE.install(room,renderer,plan),
      window.CET_BAUHAUS_COLLECTION.create(renderer)
    ]);
    const roomDrawers=window.CET_ROOM_DRAWERS.create(opaque);
    roomDrawers.register(desk,'书桌');
    roomDrawers.register(westBedside,'左床头柜','nightW-');
    roomDrawers.register(eastBedside,'右床头柜','nightE-');
    for(const {object,label,spaces} of collection){
      roomDrawers.register(object,label);
      // These drawer IDs already include the cabinet ID. Number side-by-side
      // drawers consistently with the placement menu, not just by height.
      for(const space of spaces){
        if(space.drawerId)roomDrawers.drawers.get(space.drawerId).label=label+' · '+space.label;
      }
    }
    scene.add(room);
    const [sky,view]=await Promise.all([textureLoader.loadAsync(environment),textureLoader.loadAsync(window.CET_WINDOW_VIEW)]);
    sky.mapping = T.EquirectangularReflectionMapping;
    sky.colorSpace = T.SRGBColorSpace;
    scene.background = scene.environment = sky;
    scene.environmentIntensity = .58;
    scene.backgroundIntensity = 1.0;
    renderer.toneMapping = T.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.02;
    const hemisphere=new T.HemisphereLight(0xf1f2ef, 0xd8ccb3, 1.52);
    scene.add(hemisphere);

    // Aim the key through the actual east window at mid-morning incidence.
    const opening=plan.window;
    const sillCenter=(opening.sill+opening.head)/2000;
    const windowCenter=new T.Vector3(roomWidth,sillCenter,(opening.y+opening.width/2)/1000);
    // Leave the lightweight reflection map alone. Map the dedicated exterior
    // onto a distant curved surface so walking and looking up change the view.
    view.colorSpace=T.SRGBColorSpace;
    view.anisotropy=Math.min(4,textureAnisotropy);
    const landscape=new T.PlaneGeometry(1,1,64,36);
    const {position:vertex,uv}=landscape.attributes;
    const spread=(a,k)=>.5+.5*Math.tanh(a*k)/Math.tanh(k*Math.PI/2);
    for(let i=0;i<vertex.count;i++){
      const yaw=(uv.getX(i)-.5)*Math.PI,pitch=(uv.getY(i)-.5)*Math.PI;
      const radius=12*Math.cos(pitch);
      vertex.setXYZ(i,radius*Math.cos(yaw),12*Math.sin(pitch),radius*Math.sin(yaw));
      uv.setXY(i,spread(yaw,1.14),spread(pitch,2.25));
    }
    const outside=new T.Mesh(landscape,new T.MeshBasicMaterial({map:view,toneMapped:false,depthWrite:false}));
    outside.name='窗外 · 湖畔校园';
    outside.position.copy(windowCenter);
    outside.renderOrder=10;
    scene.add(outside);
    const sun = new T.DirectionalLight(0xffe9c6, 2.55);
    const toSun=new T.Vector3(3.6,1.72,-1.75);
    sun.position.copy(windowCenter).add(toSun);
    sun.target.position.copy(windowCenter).addScaledVector(toSun,-.6);
    sun.castShadow = true;
    const shadowSize=matchMedia('(pointer: coarse)').matches?1024:2048;
    sun.shadow.mapSize.set(shadowSize,shadowSize);
    Object.assign(sun.shadow.camera, {left:-3.1, right:3.1, top:2.9, bottom:-2.9, near:.2, far:14});
    sun.shadow.bias = -.00008;
    sun.shadow.normalBias = .0016;
    sun.shadow.radius=3.6;
    scene.add(sun, sun.target);

    // Broad skylight enters from the opening.
    const daylight=new T.SpotLight(0xe5eef6,12,9,1.24,.92,2);
    daylight.position.copy(windowCenter);daylight.position.x+=.90;
    daylight.target.position.set(1.25,1.05,2.15);
    scene.add(daylight,daylight.target);
    const lamp=window.CET_ROOM_LAMP.create({scene,room,plan,opaque});
    const deskLamp=window.CET_ROOM_LAMP.createDeskLamp({nightstand:eastBedside,opaque});
    const layoutScene=window.CET_ROOM_LAYOUT_SCENE.create({room,plan,deskLamp,reveals,setFlexibleOcclusion,collection,
      roots:{bed,chair,desk,closet:wardrobe.root,nightW:westBedside,nightE:eastBedside,
        bookcase:cabinet,vase,artwork,deskLamp:deskLamp.model}});
    window.CET_BAUHAUS_BED.fitFeet(bed,layoutScene.layout,room.getObjectByName('Woven rug'));
    // The picker tests a flat mesh list. Keep stored cabinets out of both
    // room and drag hit tests without recreating that list on pointer moves.
    const roomSurfaces=[],custom=new Map(collection.map(({id,object})=>[id,object]));
    function syncSurfaces(){
      roomSurfaces.length=0;
      for(const mesh of opaque){
        const root=custom.get(mesh.userData.layoutItem);
        if(!root || root.parent.visible)roomSurfaces.push(mesh);
      }
    }
    layoutScene.layout.subscribe(syncSurfaces);
    syncSurfaces();
    scene.updateMatrixWorld(true);
    const weather=window.CET_ROOM_WEATHER.create({scene,sun,hemisphere,daylight,windowCenter,opening,outside});
    return {entryDoor:door,roomSurfaces,wardrobe,roomDrawers,weather,curtains,slidingWindow,artwork,vase,lamp,deskLamp,layoutScene};
  }

  function navigation(camera, invalidate, locked, clearSelection, centerLens, onStatus, layout, entryDoor) {
    const {plan} = window.CET_BEDROOM_DATA;
    const cabinet = plan.items.bookcase;
    const cx = cabinet[0] + cabinet[2] / 2;
    const entranceX=plan.door.x+plan.door.width/2;
    const eyeHeight=1550;
    const gaitScale=.20,crouchDepth=.46,crouchDuration=.24,jumpDuration=.58;
    // Plan coordinates are in millimeters. Furniture clicks select a standing position and where to look.
    const views = [
      plan.cameras[0],
      {at:[1250,2350],to:[4200,2190,1460]},
      plan.cameras[2],
      plan.cameras[3],
      {at:[cx,2110],to:[cx,3450,1160]},
      {at:[2800,2530],to:[310,1440,1280]},
      // Frame the entire doorway, including the sill, on wide landscape screens.
      {at:[entranceX+245,880],to:[entranceX,plan.room.depth,1120]},
      {at:[2070,3030],to:[3730,2250,730]},
      {at:[880,1860],to:[1165,315,820]},
      {at:[3500,1780],to:[3195,310,850]}
    ];
    let yaw=0,pitch=0,last=0,journey=null;
    let initialized=false;
    const keys = new Set();
    let stickX=0,stickForward=0;
    const stick=window.ROOM_WALK_STICK.connect({locked,move(x,forward){
      if(x===stickX && forward===stickForward)return;
      if((x||forward)&&!stickX&&!stickForward)beginManualControl();
      stickX=x;
      stickForward=forward;
      if(!x&&!forward&&!keys.size)walkSpeed=0;
      invalidate();
    }});
    const reduced=matchMedia('(prefers-reduced-motion: reduce)');
    let walkSpeed=0;
    let stride=0,gaitWeight=0,turnLean=0;
    let crouchHeld=false,crouchProgress=0,jumpTime=null;
    const {Vector2,MathUtils}=window.THREE;
    const {clamp,lerp}=MathUtils;
    function walkingSpace(){
      const floor=layout?.navigationPlan()??plan;
      if(!entryDoor?.isOpen)return window.CET_ROOM_WALK.create(floor);
      return window.CET_ROOM_WALK.create({...floor,items:{...floor.items,entryLeaf:entryDoor.openBounds}});
    }
    let walk=walkingSpace(),stepAside=null,pendingView=null;
    function toggleDoor(){
      if(locked()||journey)return;
      clearSelection(false);
      if(stepAside){stepAside=null;onStatus('已取消。');return;}
      // Step out of the swept arc before turning the handle. Preserve the viewing direction.
      const {x,z}=camera.position;
      if(entryDoor.inSwing(x,z)){
        const start=new Vector2(x,z);
        for(let radius=.16;radius<1.6&&!stepAside;radius+=.12){
          for(let i=0;i<24;i++){
            const a=i*Math.PI/12;
            const goal=new Vector2(x+radius*Math.cos(a),z-radius*Math.sin(a));
            if(entryDoor.inSwing(goal.x,goal.y)||walk.blocked(goal.x,goal.y))continue;
            const route=walk.route(start,goal);
            if(!route||route.length>radius+.04)continue;
            stepAside={route,start:performance.now(),duration:Math.max(200,route.length*650)};
            break;
          }
        }
        if(!stepAside){onStatus('请先离开门扇开启范围。');return;}
        stop();invalidate();return;
      }
      swingDoor();
    }
    function swingDoor(){
      const open=entryDoor.toggle(performance.now());
      walk=walkingSpace();
      onStatus(open?'正在开门，双击门扇或门洞可关闭。':'正在关门。');
      invalidate();
    }
    const viewItems={0:'bed',4:'bookcase',5:'closet',7:'desk',8:'nightW',9:'nightE'};
    for(const {viewIndex,id,home,height,depth} of layout?.list()??[]){
      if(viewIndex===undefined)continue;
      viewItems[viewIndex]=id;
      views[viewIndex]={at:[home.x,home.z+depth/2+1150],to:[home.x,home.z,Math.min(height,1100)]};
    }
    const point=new Vector2(),ahead=new Vector2(),behind=new Vector2();
    const ease=t=>t*t*(3-2*t);
    const angleDelta=(current,target)=>Math.atan2(Math.sin(target-current),Math.cos(target-current));
    const heading=(from,to)=>Math.atan2(from.x-to.x,from.y-to.y);
    const turnTime=delta=>clamp(Math.abs(delta)/3.2,.17,.95);
    function cancelJourney(){journey=null;}
    function resetGait(){
      stride=gaitWeight=turnLean=0;
    }
    function updateGait(distance,turn,dt){
      if(reduced.matches){resetGait();return;}
      if(dt<=0)return;
      // Phase is measured in meters, so waiting or pushing into a cabinet does not take a step.
      stride=(stride+distance*(2*Math.PI/1.12))%(2*Math.PI);
      const strength=clamp(distance/(dt*.95),0,1);
      gaitWeight=lerp(gaitWeight,strength,1-Math.exp(-dt*(strength>gaitWeight?11:13)));
      const lean=clamp(turn/dt*.009,-.014,.014)*strength;
      turnLean=lerp(turnLean,lean,1-Math.exp(-dt*8));
      if(!strength && gaitWeight<.009 && Math.abs(turnLean)<.0002)resetGait();
    }
    function updatePosture(dt){
      const target=Number(crouchHeld);
      if(reduced.matches)crouchProgress=target;
      else crouchProgress+=clamp(target-crouchProgress,-dt/crouchDuration,dt/crouchDuration);
      if(jumpTime!==null){
        jumpTime+=dt;
        if(jumpTime>=jumpDuration)jumpTime=null;
      }
    }
    function orient() {
      const step=2*stride, amount=gaitWeight*gaitScale*(1-.55*crouchProgress);
      const flight=(jumpTime ?? 0)/jumpDuration;
      const jumpHeight=4*(reduced.matches ? .17 : .32)*flight*(1-flight);
      const lift=.022*(Math.sin(step)-.17*Math.sin(step*2));
      const nod=.006*Math.sin(step-.61);
      const roll=.010*Math.sin(stride-.25)*amount+turnLean*gaitScale;
      camera.position.y=eyeHeight/1000-crouchDepth*ease(crouchProgress)+jumpHeight+lift*amount;
      camera.rotation.set(pitch+nod*amount,yaw,roll,'YXZ');
      camera.updateMatrixWorld();
    }
    function freeNear(x,z){
      if(!walk.blocked(x,z))return new Vector2(x,z);
      for(let r=.12;r<=2.4;r+=.12){
        for(let i=0;i<8;i++){
          const angle=i*Math.PI/4,px=x+Math.cos(angle)*r,pz=z+Math.sin(angle)*r;
          if(!walk.blocked(px,pz))return new Vector2(px,pz);
        }
      }
      return null;
    }
    function positionsForView(at,to,item){
      const poses=[];
      if(!item || (!item.initiallyStored && item.placement.x===item.home.x && item.placement.z===item.home.z && !item.placement.turn)){
        const near=freeNear(at[0]/1000,at[1]/1000);
        if(near)poses.push({goal:near,look:to});
        if(!item)return poses;
      }
      const {x,z,turn}=item.placement;
      const w=(turn%2?item.depth:item.width)/2000,d=(turn%2?item.width:item.depth)/2000;
      const heading=Math.atan2(at[1]-item.home.z,at[0]-item.home.x)+turn*Math.PI/2;
      const archive=item.id==='bookcase';
      const neighbors=archive?[0,1,-1]:[0,1,-1,2,-2,3,-3,4];
      const distances=item.initiallyStored?[Math.max(1.35,item.height/1000),1.12,.94,.78,.48]:
        archive?[1.12,.78,.48]:[.78,1.12,.48];
      for(const step of neighbors){
        const angle=heading+step*Math.PI/4,dx=Math.cos(angle),dz=Math.sin(angle);
        const edge=Math.min(w/Math.max(.001,Math.abs(dx)),d/Math.max(.001,Math.abs(dz)));
        for(const distance of distances){
          const goal=new Vector2(x/1000+dx*(edge+distance),z/1000+dz*(edge+distance));
          // A farther view of the custom shelves is useful only if the gap is clear.
          if(item.initiallyStored && walk.blocked(x/1000+dx*(edge+distance/2),z/1000+dz*(edge+distance/2)))continue;
          if(!walk.blocked(goal.x,goal.y))poses.push({goal,look:[x,z,archive?to[2]:900+(to[2]-900)*.7]});
        }
      }
      return poses;
    }
    function select(i) {
      if((initialized && locked()) || journey?.index===i)return;
      if(stepAside||entryDoor?.moving){pendingView=i;return;}
      const {at,to}=views[i];
      const item=layout?.list().find(entry=>entry.id===viewItems[i]);
      if(item && !item.placement && initialized){onStatus(item.label+'已放入仓库。');return;}
      const immediate=!initialized || reduced.matches;
      const start=new Vector2(camera.position.x,camera.position.z);
      const options=positionsForView(at,to,item?.placement?item:null);
      let route;
      const selected=immediate?options[0]:options.find(({goal})=>Boolean(route=walk.route(start,goal)));
      if(!selected){onStatus('当前无法走到该机位。');return;}
      const {goal,look}=selected;
      const dx=look[0]-goal.x*1000,dz=look[1]-goal.y*1000;
      const goalYaw=Math.atan2(-dx,-dz);
      const goalPitch=Math.atan2(look[2]-eyeHeight,Math.hypot(dx,dz));
      stop();
      clearSelection(false);
      if(immediate){
        initialized=true;
        cancelJourney();
        resetGait();
        crouchProgress=0;jumpTime=null;
        camera.position.set(goal.x,eyeHeight/1000,goal.y);
        yaw=goalYaw;pitch=goalPitch;
        orient();centerLens(1);invalidate();
        return;
      }
      const hasDistance=route.length>.005;
      const nextYaw=hasDistance?heading(start,route.pointAt(.4,ahead)):goalYaw;
      const startTurn=angleDelta(yaw,nextYaw);
      journey={index:i,route,goal,goalYaw,goalPitch,zoomTime:0,
        phase:hasDistance?'turn':'arrive',elapsed:0,fromYaw:yaw,fromPitch:pitch,
        turn:startTurn,turnDuration:turnTime(startTurn),walkDuration:route.length/1.24+.34};
      last=performance.now();
      invalidate();
    }

    function advanceJourney(dt){
      const trip=journey;
      trip.elapsed+=dt;
      trip.zoomTime+=dt;
      centerLens(trip.zoomTime>=.55?1:1-Math.exp(-dt*9));
      if(trip.phase==='walk'){
        const duration=trip.walkDuration, ramp=.28, t=Math.min(trip.elapsed,duration);
        let distance=t-ramp/2;
        if(t<ramp)distance=t*t/(2*ramp);
        else if(t>duration-ramp)distance=duration-ramp-(duration-t)**2/(2*ramp);
        const position=trip.route.length*distance/(duration-ramp);
        trip.route.pointAt(position,point);
        trip.route.pointAt(position+.46,ahead);
        trip.route.pointAt(position-.12,behind);
        const direction=heading(behind,ahead);
        yaw+=clamp(angleDelta(yaw,direction)*dt*8,-3.8*dt,3.8*dt);
        camera.position.set(point.x,eyeHeight/1000,point.y);
        if(t>=duration){
          trip.phase='arrive';trip.elapsed=0;
          trip.fromYaw=yaw;trip.fromPitch=pitch;
          trip.turn=angleDelta(yaw,trip.goalYaw);
          trip.turnDuration=turnTime(trip.turn);
        }
      }else{
        const t=Math.min(1,trip.elapsed/trip.turnDuration), amount=ease(t);
        yaw=trip.fromYaw+trip.turn*amount;
        pitch=lerp(trip.fromPitch,trip.phase==='turn'?0:trip.goalPitch,amount);
        if(t>=1 && trip.phase==='turn'){trip.phase='walk';trip.elapsed=0;}
        else if(t>=1){
          camera.position.set(trip.goal.x,eyeHeight/1000,trip.goal.y);
          centerLens(1);
          cancelJourney();
        }
      }
    }
    function look(dx,dy) {
      if (locked()) return;
      cancelJourney();
      const scale=(reduced.matches ? .574 : 1)/Math.max(1,camera.zoom);
      yaw-=Math.max(-.071,Math.min(.071,dx*.00184*scale));
      const tilt=Math.max(-.051,Math.min(.051,dy*.00144*scale));
      pitch=Math.max(-1.42,Math.min(1.42,pitch-tilt));
      orient(); invalidate();
    }
    function tick(time) {
      const elapsed=Math.max(0,(time-last)/1000); last=time;
      if(stepAside){
        const t=reduced.matches?1:clamp((time-stepAside.start)/stepAside.duration,0,1);
        const route=stepAside.route;
        route.pointAt(ease(t)*route.length,point);
        camera.position.set(point.x,eyeHeight/1000,point.y);
        orient();
        if(t===1){stepAside=null;swingDoor();}
        return true;
      }
      if(pendingView!==null&&!entryDoor?.moving){
        const index=pendingView;pendingView=null;select(index);
      }
      const settling=Boolean(gaitWeight || turnLean);
      const postureMoving=jumpTime!==null || crouchProgress!==Number(crouchHeld);
      if(locked()){
        stop();cancelJourney();
        if(settling || crouchProgress || jumpTime!==null){
          resetGait();
          crouchProgress=0;jumpTime=null;
          orient();
        }
        return false;
      }
      const p=camera.position,beforeX=p.x,beforeZ=p.z,beforeYaw=yaw;
      const walkingToView=Boolean(journey),dt=Math.min(walkingToView ? .12 : .05,elapsed);
      let manual=false;
      if(walkingToView)advanceJourney(dt);
      else{
        const forward=stickForward+Number(keys.has('w')||keys.has('arrowup'))-Number(keys.has('s')||keys.has('arrowdown'));
        const sideways=stickX+Number(keys.has('d')||keys.has('arrowright'))-Number(keys.has('a')||keys.has('arrowleft'));
        manual=Boolean(forward || sideways);
        if(manual){
          const limit=(reduced.matches ? .54 : 1.04)*(1-.47*crouchProgress);
          walkSpeed=Math.min(limit,walkSpeed+dt*(reduced.matches ? 3.1 : 3.55));
          const speed=dt*walkSpeed/Math.max(1,Math.hypot(forward,sideways));
          const x=p.x+(-Math.sin(yaw)*forward+Math.cos(yaw)*sideways)*speed;
          const z=p.z+(-Math.cos(yaw)*forward-Math.sin(yaw)*sideways)*speed;
          if(!walk.blocked(x,p.z)&&!(entryDoor?.moving&&entryDoor.inSwing(x,p.z)))p.x=x;
          if(!walk.blocked(p.x,z)&&!(entryDoor?.moving&&entryDoor.inSwing(p.x,z)))p.z=z;
          clearSelection(false);
        }else walkSpeed=0;
      }
      if(!walkingToView&&!manual&&!settling&&!postureMoving)return false;
      updatePosture(Math.min(.10,elapsed));
      if((walkingToView&&!journey) || jumpTime!==null)resetGait();
      else updateGait(Math.hypot(p.x-beforeX,p.z-beforeZ),angleDelta(beforeYaw,yaw),dt);
      orient();
      return true;
    }
    function stop(){keys.clear();stick.reset();walkSpeed=0;crouchHeld=false;}
    function beginManualControl(){
      if(!keys.size)last=performance.now();
      cancelJourney();
      invalidate();
    }
    const movement=['w','a','s','d','arrowup','arrowdown','arrowleft','arrowright'];
    const controls='button,a[href],input,select,textarea,summary,[contenteditable]:not([contenteditable="false"]),[role="button"]';
    window.addEventListener('keydown',e=>{
      if(locked() || e.defaultPrevented || e.altKey || e.metaKey || e.target.closest?.(controls))return;
      const key=e.key.toLowerCase();
      if(key==='control'){
        if(crouchHeld)return;
        beginManualControl();
        crouchHeld=true;
        return;
      }
      // The arrow keys still move the camera while crouching. Keep browser Ctrl shortcuts available.
      if(e.ctrlKey && !key.startsWith('arrow'))return;
      if(e.code==='Space' || key===' '){
        e.preventDefault();
        if(e.repeat || jumpTime!==null || crouchHeld || crouchProgress>.05)return;
        beginManualControl();
        jumpTime=0;
        resetGait();
      }else if(movement.includes(key)){
        e.preventDefault();
        beginManualControl();
        keys.add(key);
      }else if(/^[0-9]$/.test(key))select(key==='0'?9:Number(key)-1);
      else if(key==='home'){e.preventDefault();select(4);}
    });
    window.addEventListener('keyup',e=>{
      const key=e.key.toLowerCase();
      keys.delete(key);
      if(key==='control' && crouchHeld && !e.ctrlKey){
        crouchHeld=false;
        last=performance.now();
        invalidate();
      }
    });
    window.addEventListener('blur',()=>{stop();invalidate();});
    reduced.addEventListener('change',invalidate);
    layout?.subscribe(()=>{
      stop();cancelJourney();
      stepAside=null;pendingView=null;walk=walkingSpace();
      const {x,z}=camera.position;
      if(initialized && walk.blocked(x,z)){
        const near=freeNear(x,z);
        if(near){camera.position.x=near.x;camera.position.z=near.y;orient();}
      }
      invalidate();
    });
    function fov(aspect){
      const verticalForHorizontal=degrees=>2*Math.atan(Math.tan(degrees*Math.PI/360)/aspect)*180/Math.PI;
      // Keep wide windows below 88° horizontally and give portrait screens room at the sides.
      if(aspect>=1)return Math.min(58,verticalForHorizontal(88));
      return Math.min(74,Math.max(58,verticalForHorizontal(36)));
    }
    return {select,look,tick,toggleDoor,detach:cancelJourney,fov,
      get usingStick(){return stick.active;},get travelling(){return Boolean(journey);}};
  }
  window.CET_BEDROOM = {install,navigation};
})();
