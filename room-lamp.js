(() => {
  'use strict';
  function create({scene,room,plan,opaque}){
    const T=window.THREE;
    const button=document.querySelector('#room-light-toggle');
    const reduced=matchMedia('(prefers-reduced-motion: reduce)');
    const storageKey='cet-bedroom-ceiling-light';
    const ceiling=plan.room.height/1000;
    const x=plan.room.width/2000,z=plan.room.depth/2000;
    const fixture=new T.Group();
    fixture.name='Flush ceiling light';
    fixture.userData.lightControl='room-light';
    fixture.position.set(x,ceiling-.060,z);
    const coating=new T.MeshStandardMaterial({color:0x202222,metalness:.34,roughness:.52});
    const switchTrim=new T.MeshStandardMaterial({color:0x585043,metalness:.42,roughness:.52});
    const diffuser=new T.MeshPhysicalMaterial({color:0xf0efeb,roughness:.53,
      emissive:0xffddae,emissiveIntensity:0});
    function add(group,geometry,material,x,y,z,castShadow=true){
      const mesh=new T.Mesh(geometry,material);
      mesh.position.set(x,y,z);
      mesh.castShadow=castShadow;
      mesh.receiveShadow=castShadow;
      mesh.userData.roomLight=group.userData.lightControl;
      group.add(mesh);
      opaque.push(mesh);
      return mesh;
    }
    // Keep the rim narrow around the uninterrupted, flat diffuser.
    const body=[[.218,.004],[.221,.004],[.223,.0048],[.225,.0065],[.226,.009],
      [.226,.054],[.2254,.057],[.2233,.059],[.220,.060],[.214,.060],[.214,.010],[.218,.004]];
    const lens=[[0,.003],[.211,.003],[.215,.0034],[.2173,.0044],[.2183,.0064],[.2183,.009],[0,.009]];
    for(const [profile,material,name] of [[body,coating,'Matte housing'],[lens,diffuser,'Flat opal diffuser']]){
      const geometry=new T.LatheGeometry(profile.map(([radius,height])=>new T.Vector2(radius,height)),128);
      add(fixture,geometry,material,0,0,0,material===coating).name=name;
    }
    room.add(fixture);

    // The switch has its own mounting plate and a pivoting rocker.
    const switchGroup=new T.Group();
    switchGroup.name='Wall light switch';
    switchGroup.userData.lightControl='room-switch';
    const opening=plan.door;
    switchGroup.position.set((opening.x+opening.width+138)/1000,1.13,plan.room.depth/1000-.006);
    const ceramic=new T.MeshStandardMaterial({color:0xe3dbca,roughness:.54});
    const rockerMaterial=new T.MeshStandardMaterial({color:0xeee7d5,roughness:.49});
    function roundedPlate(width,height,depth,radius,bevel){
      const x=width/2-bevel,y=height/2-bevel,r=radius-bevel;
      const shape=new T.Shape();
      shape.moveTo(-x+r,-y);shape.lineTo(x-r,-y);shape.quadraticCurveTo(x,-y,x,-y+r);
      shape.lineTo(x,y-r);shape.quadraticCurveTo(x,y,x-r,y);
      shape.lineTo(-x+r,y);shape.quadraticCurveTo(-x,y,-x,y-r);
      shape.lineTo(-x,-y+r);shape.quadraticCurveTo(-x,-y,-x+r,-y);
      const core=depth-2*bevel;
      return new T.ExtrudeGeometry(shape,{depth:core,bevelEnabled:true,bevelSize:bevel,
        bevelThickness:bevel,bevelSegments:3,curveSegments:5}).translate(0,0,-core/2);
    }
    add(switchGroup,roundedPlate(.080,.080,.010,.005,.0011),ceramic,0,0,0).name='Switch faceplate';
    add(switchGroup,roundedPlate(.055,.057,.003,.003,.00055),switchTrim,0,0,-.005).name='Rocker recess';
    const rocker=add(switchGroup,roundedPlate(.051,.053,.006,.003,.0008),rockerMaterial,0,0,-.009);
    rocker.name='Switch rocker';
    room.add(switchGroup);

    // A broad downward beam starts just below the diffuser, with distance falloff and shadows.
    const key=new T.SpotLight(0xffdfb6,0,7,1.25,.69,2);
    key.name='Ceiling direct light';
    key.position.set(x,fixture.position.y-.012,z);
    key.target.position.set(x,0,z);
    key.castShadow=true;
    const shadowSize=matchMedia('(pointer: coarse)').matches?1024:2048;
    key.shadow.mapSize.set(shadowSize,shadowSize);
    // The broad cone covers the whole room. Keep the PCF footprint small on grazing surfaces.
    key.shadow.camera.near=.4;
    key.shadow.camera.far=6;
    key.shadow.bias=-.00055;
    key.shadow.normalBias=.0075;
    key.shadow.radius=1.35;
    key.shadow.intensity=.88;
    // Approximate light reflected from the ceiling and floor, especially in shadowed corners.
    const bounce=new T.HemisphereLight(0xffe9d1,0xdcdac2,0);
    bounce.name='Ceiling reflected light';
    scene.add(key,key.target,bounce);
    const bounds=[new T.Box3().setFromObject(fixture),new T.Box3().setFromObject(switchGroup)];
    let on=false,level=0,from=0,fromAngle=0,started=null,invalidate;
    const switchAngle=()=>on ? .13 : -.13;

    function apply(){
      key.visible=bounce.visible=level>.001;
      key.intensity=32*level;
      bounce.intensity=.36*level;
      diffuser.emissiveIntensity=1.97*level;
    }
    function syncSwitch(){
      button.setAttribute('aria-pressed',String(on));
      button.title=on?'双击关闭吸顶灯':'双击开启吸顶灯';
    }
    function toggle(){
      on=!on;
      from=level;
      fromAngle=rocker.rotation.x;
      started=performance.now();
      syncSwitch();
      window.CET_SOUND?.play(on?'lightSwitchOn':'lightSwitchOff');
      try{localStorage.setItem(storageKey,on?'on':'off');}catch{}
      invalidate();
    }
    function connect(requestDraw,confirmTap){
      invalidate=requestDraw;
      try{on=localStorage.getItem(storageKey)==='on';}catch{}
      level=Number(on);
      rocker.rotation.x=switchAngle();
      apply();
      syncSwitch();
      button.addEventListener('click',event=>{
        if(event.detail===0 || confirmTap('ceiling-light-button',event))toggle();
      });
    }
    function tick(time){
      if(started===null)return false;
      const elapsed=time-started;
      const amount=reduced.matches?1:T.MathUtils.clamp(elapsed/173,0,1);
      const travel=reduced.matches?1:T.MathUtils.clamp(elapsed/84,0,1);
      rocker.rotation.x=T.MathUtils.lerp(fromAngle,switchAngle(),travel*(2-travel));
      level=T.MathUtils.lerp(from,Number(on),amount*(2-amount));
      if(amount===1)started=null;
      apply();
      return true;
    }
    return {bounds,connect,toggle,tick};
  }
  function createDeskLamp({nightstand,opaque}){
    const T=window.THREE;
    const storageKey='cet-study-desk-lamp-v1';
    const button=document.querySelector('#desk-lamp-toggle');
    const {scene:model,bulbMaterial,reflectorMaterial,lightOrigin,lightTarget,switchRocker}=
      window.CET_DESK_LAMP_MODEL.create();
    nightstand.updateWorldMatrix(true,false);
    const top=new T.Box3().setFromObject(nightstand.getObjectByName('top'));
    const mount=top.getCenter(new T.Vector3());
    // The round foot rests inside the raised edges of the bedside cabinet.
    mount.set(mount.x+.05,top.max.y,mount.z-.024);
    model.position.copy(nightstand.worldToLocal(mount));
    model.rotation.y=.12;
    nightstand.add(model);
    model.traverse(mesh=>{
      if(!mesh.isMesh)return;
      mesh.userData.roomLight='desk-lamp';
      opaque.push(mesh);
    });
    const bounds=new T.Box3().setFromObject(model);

    // A fully feathered cone puts the brightest part on the usable surface of the nightstand.
    const spot=new T.SpotLight(0xffddba,2.55,1.16,.68,1,2);
    spot.name='Bedside task light';
    spot.position.set(0,0,0);
    spot.visible=false;
    spot.target=lightTarget;
    spot.castShadow=true;
    spot.shadow.mapSize.set(512,512);
    spot.shadow.camera.near=.027;
    spot.shadow.normalBias=.0015;
    spot.shadow.bias=-.0002;
    spot.shadow.radius=2.2;
    lightOrigin.add(spot);

    // A weak, short-range fill approximates the light reflected by the top and bedding.
    const bounced=new T.PointLight(0xffcb9e,.085,.71,2);
    bounced.name='Bedside reflected light';
    bounced.visible=false;
    bounced.position.lerpVectors(lightOrigin.position,lightTarget.position,.55);
    bounced.position.z+=.035;
    lightOrigin.parent.add(bounced);

    let on=false,available=true,invalidate,announce;
    const actionLabel=()=>!available?'台灯已放入仓库':on?'双击关闭台灯':'双击开启台灯';
    function sync(){
      const lit=on && available;
      spot.visible=bounced.visible=lit;
      bulbMaterial.emissiveIntensity=lit?2.2:0;
      reflectorMaterial.emissiveIntensity=lit?.46:0;
      switchRocker.rotation.z=on?.115:-.115;
      button.disabled=!available;
      button.setAttribute('aria-pressed',String(lit));
      button.title=actionLabel();
    }
    function setAvailable(value){
      available=value;
      sync();
    }
    function toggle(){
      if(!available)return;
      on=!on;
      sync();
      announce(on?'台灯已开启。':'台灯已关闭。');
      window.CET_SOUND?.play(on?'lightSwitchOn':'lightSwitchOff');
      try{localStorage.setItem(storageKey,on?'on':'off');}catch{}
      invalidate();
    }
    function connect(requestDraw,onStatus,confirmTap){
      invalidate=requestDraw;
      announce=onStatus;
      try{on=localStorage.getItem(storageKey)==='on';}catch{}
      sync();
      button.addEventListener('click',event=>{
        if(event.detail===0){
          confirmTap(null,event);
          toggle();
        }else if(confirmTap('desk-lamp-button',event))toggle();
      });
    }
    return {model,bounds,connect,toggle,actionLabel,setAvailable};
  }
  window.CET_ROOM_LAMP={create,createDeskLamp};
})();
