(() => {
  'use strict';

  const names = {
    'upper-left':'左玻璃门','upper-right':'右玻璃门',
    'drawer-left':'左抽屉','drawer-right':'右抽屉',
    'lower-left':'左下柜门','lower-right':'右下柜门'
  };
  const clamp = (n,a,b) => Math.min(b,Math.max(a,n));

  function createCurtainControl({curtains,weather,reduced,clearTaps,confirmTap,requestDraw,onStatus}){
    const button=document.querySelector('#curtain-toggle');
    const storageKey='cet-bedroom-curtains';
    let open=true;
    try{open=localStorage.getItem(storageKey)!=='closed';}catch{}
    let level=Number(open),from=level,started=null,duration=0;
    function apply(value){
      level=value;
      curtains.setOpening(value);
      weather.setCurtainOpening(value);
    }
    function syncButton(){
      button.setAttribute('aria-pressed',String(open));
      button.title=open?'双击合上窗帘':'双击拉开窗帘';
    }
    function toggle(){
      clearTaps();
      open=!open;
      // A reversal starts at the last displayed fold position and travels
      // only the remaining distance, even during a weather transition.
      from=level;
      duration=Math.max(180,1200*Math.abs(Number(open)-level));
      started=performance.now();
      syncButton();
      try{localStorage.setItem(storageKey,open?'open':'closed');}catch{}
      onStatus('窗帘'+(reduced.matches?'已':'正在')+(open?'拉开。':'合上。'));
      requestDraw();
    }
    function tick(time){
      if(started===null)return false;
      const t=reduced.matches?1:clamp((time-started)/duration,0,1);
      const weight=t*t*(3-2*t);
      apply(t===1?Number(open):from+(Number(open)-from)*weight);
      if(t===1)started=null;
      return true;
    }
    apply(level);
    syncButton();
    button.hidden=false;
    button.addEventListener('click',event=>{
      if(event.detail===0 || confirmTap('curtain-button',event))toggle();
    });
    const bounds=new window.THREE.Box3().setFromObject(curtains.group).expandByScalar(.08);
    return {bounds,tick,toggle,actionLabel:()=>button.title,
      get moving(){return started!==null;},get opening(){return level;}};
  }

  async function create({canvas,onStatus,onAvailability,confirmTap,clearTaps}) {
    const T=window.THREE, spec=window.CET_CABINET_MODEL;
    if (!T || !spec) throw new Error('柜体模型未加载');
    const mobile=window.CET_MOBILE_LANDSCAPE;
    const screenRect=()=>mobile?.rect(canvas) ?? canvas.getBoundingClientRect();
    const screenPoint=(x,y)=>mobile?.point(x,y) ?? {x,y};
    const cabinetReady=window.CET_ROOM_ASSETS.model(spec.model);
    const woodReady=new T.TextureLoader().loadAsync(window.CABINET_WOOD_TEXTURE_URL);
    const renderer=new T.WebGLRenderer({canvas,antialias:true,alpha:true,powerPreference:'low-power'});
    const coarse=matchMedia('(any-pointer:coarse)');
    renderer.outputColorSpace=T.SRGBColorSpace;
    renderer.setClearColor(0xffffff,0);
    renderer.shadowMap.enabled=true;
    renderer.shadowMap.type=T.PCFShadowMap;
    renderer.shadowMap.autoUpdate=false;
    renderer.shadowMap.needsUpdate=true;
    const scene=new T.Scene();
    const camera=new T.PerspectiveCamera(36,1,.01,100);
    const [model,wood,bedroom]=await Promise.all([
      cabinetReady,woodReady,window.CET_BEDROOM.install(scene,renderer,cabinetReady)
    ]);
    const {entryDoor,roomSurfaces,wardrobe,roomDrawers,weather,curtains,slidingWindow,artwork,vase,lamp,deskLamp,layoutScene}=bedroom;
    const roomPlan=window.CET_BEDROOM_DATA.plan,{layout}=layoutScene;
    const reduced=matchMedia('(prefers-reduced-motion: reduce)');
    const updateMap=window.CET_ROOM_MAP.create(roomPlan,camera,(i,clicked)=>{
      if(clicked && !blocked())canvas.focus({preventScroll:true});
      nav.select(i);
    },layout,entryDoor);
    let frame=0,weatherTimer=0;
    let drag=null;
    let middleZoom=null;
    const touches=new Map();
    const framing=new T.Vector2();
    let enabled=true;
    let viewWidth=0, viewHeight=0;
    const blocked=()=>!enabled || Boolean(document.querySelector('dialog[open]'));
    const nav=window.CET_BEDROOM.navigation(camera,requestDraw,blocked,resetSelection,centerLens,onStatus,layout,entryDoor);
    function resetSelection() {
      clearTaps();
    }
    function centerLens(amount) {
      if(camera.zoom===1 && !framing.lengthSq())return;
      const remain=1-amount;
      framing.multiplyScalar(remain);
      camera.zoom=1+(camera.zoom-1)*remain;
      if(viewWidth)updateLens();
    }

    function requestDraw(){
      if(weatherTimer){clearTimeout(weatherTimer);weatherTimer=0;}
      if(!frame && enabled)frame=requestAnimationFrame(draw);
    }
    const inspection={roomCamera:camera,roomCanvas:canvas,roomScene:scene,invalidate(){
      renderer.shadowMap.needsUpdate=true;
      requestDraw();
    }};
    const artworkView=window.CET_ARTWORK_VIEW.create({artwork,...inspection});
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
      button:document.querySelector('#vase-return'),freeOrbit:true,restPitch:.32,
      makePreview(){
        const detailed=window.CET_VASE_MODEL.create();
        bouquet=detailed.flowers;
        return detailed.scene;
      },
      releasePreview(root){
        bouquet=null;
        const resources=new Set();
        root.traverse(mesh=>{
          if(!mesh.isMesh)return;
          resources.add(mesh.geometry);
          resources.add(mesh.material);
          if(mesh.material.normalMap)resources.add(mesh.material.normalMap);
        });
        for(const resource of resources)resource.dispose();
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
    const previewTop=layoutScene.object('desk').getObjectByName('frame-top').material.clone();
    previewTop.aoMap=null;
    let previewRug;
    const furnitureView=window.CET_OBJECT_INSPECTOR.create({
      ...inspection,dialog:furnitureDialog,canvas:document.querySelector('#furniture-canvas'),
      button:document.querySelector('#furniture-return'),freeOrbit:true,
      viewPose(object){
        const id=object.userData.layoutItem;
        if(id==='rug')return {pitch:1.12,yaw:-.18};
        if(id==='chair')return {pitch:.36,yaw:-1.02};
        if(id==='bed')return {pitch:.54,yaw:-.58};
        if(furnitureDialog.classList.contains('editing-pose'))return {pitch:.38,yaw:-.45};
        const p=object.userData.previewPose;
        if(p)return p;
        // Some room assets were authored facing the wall. Read the model's
        // forward vector instead of Euler.y, which is ambiguous at 180°.
        const front=new T.Vector3(0,0,1).applyQuaternion(object.quaternion);
        const yaw=-.59-Math.atan2(front.x,front.z);
        const flat=['mouse','keyboard','cup','pens'].includes(id);
        return {pitch:flat?.79:id==='deskLamp'?.26:.40,yaw:id==='deskLamp'?-.31:yaw};
      },
      makePreview(object){
        const copy=object.clone();
        if(object===layoutScene.object('rug')){
          copy.material=previewRug??=object.material.clone();
          copy.material.aoMap=null;
        }
        object.userData.upgradePreview?.(copy);
        // Desk accessories live on independent pivots and are absent from this preview.
        if(object===layoutScene.object('desk')){
          const top=copy.getObjectByName('frame-top');
          top.material=previewTop;
        }
        const lights=[];
        copy.traverse(child=>{if(child.isLight)lights.push(child);});
        for(const light of lights)light.removeFromParent();
        return copy;
      }
    });
    // Never retain a preview clone after its source is eligible for eviction.
    furnitureDialog.addEventListener('close',()=>{
      if(!furnitureDialog.open)furnitureView.setObject(null);
    });
    const views=new Map([
      ['vase',{view:vaseView,action:document.querySelector('#vase-store')}],
      ['artwork',{view:artworkView,action:document.querySelector('#artwork-store')}]
    ]);
    const furnitureAction=document.querySelector('#furniture-store');
    let inspectedFurniture;
    // Observation still uses the inspector orbit. Only the controls edit the saved pose.
    const editor=document.createElement('section');
    editor.className='pose-editor';
    editor.innerHTML=`
      <h3></h3><label>放置位置<select aria-label="放置位置"></select></label>
      <div class="pose-presets" role="group" aria-label="摆放方式"></div>
      <details><summary>精细调整</summary><div class="pose-axes"></div></details>
      <p class="pose-size"></p><p class="pose-status" role="status"></p>
      <div class="pose-footer"><button type="button" data-cancel>取消</button><button type="button" data-apply>确认放置</button></div>
      <p class="orbit-note">拖动模型只改变观察视角</p>`;
    furnitureDialog.append(editor);
    const destination=editor.querySelector('select'),presets=editor.querySelector('.pose-presets');
    const poseStatus=editor.querySelector('.pose-status'),applyPose=editor.querySelector('[data-apply]');
    let pendingFrame=0,currentTrial=null,anchor=null;
    for(const [key,label] of [['tilt','前后倾转'],['roll','左右侧转']]){
      const row=document.createElement('div');
      row.innerHTML=`<label>${label}<span><input type="number" min="-180" max="180" aria-label="${label}度数">°</span></label>
        <div class="pose-range"><button type="button" aria-label="${label}减少一度">−</button>
        <input aria-label="${label}" type="range" name="${key}" min="-180" max="180" step="1">
        <button type="button" aria-label="${label}增加一度">＋</button></div>`;
      editor.querySelector('.pose-axes').append(row);
      const slider=row.querySelector('input[type=range]'),number=row.querySelector('input[type=number]');
      slider.oninput=queuePose;
      number.oninput=()=>{slider.value=number.value;queuePose();};
      number.onchange=()=>{number.value=slider.value;};
      row.querySelectorAll('button').forEach((b,i)=>b.onclick=()=>{
        slider.value=Number(slider.value)+(i?1:-1);queuePose();
      });
    }
    const tilt=editor.querySelector('[name=tilt]'),roll=editor.querySelector('[name=roll]');
    function queuePose(){
      applyPose.disabled=true;
      if(!pendingFrame)pendingFrame=requestAnimationFrame(()=>refreshPose());
    }
    function refreshPose(chosen){
      cancelAnimationFrame(pendingFrame);pendingFrame=0;
      if(!furnitureDialog.open||!furnitureDialog.classList.contains('editing-pose'))return;
      if(chosen){tilt.value=chosen.tilt;roll.value=chosen.roll;}
      const x=+tilt.value,z=+roll.value;
      for(const slider of [tilt,roll]){
        const number=slider.closest('.pose-range').parentNode.querySelector('input[type=number]');
        if(document.activeElement!==number)number.value=slider.value;
      }
      for(const b of presets.children)b.setAttribute('aria-pressed',String(b.dataset.set===x+','+z));
      const trial=currentTrial=chosen||layout.preview(inspectedFurniture,{tilt:x,roll:z},destination.value,anchor);
      furnitureView.orientPreview(x,z);
      const {width:w,height:h,depth:d}=trial.item;
      const area=layout.spaces().find(a=>a.key===destination.value);
      const stock=destination.value==='stock';
      editor.querySelector('.pose-size').textContent='宽 × 深 × 高　'+[w,d,h??layoutScene.measure(inspectedFurniture,x,z).height].join(' × ')+' mm';
      applyPose.textContent=stock?'保存角度':trial.message&&trial.ok?'确认调整':'确认放置';
      applyPose.disabled=!trial.ok;
      poseStatus.dataset.error=String(!trial.ok);
      poseStatus.textContent=stock?'只保存角度，物品保留在仓库。':!trial.ok?trial.message+' · 请换个位置或摆法':
        [trial.message,area?.height?'余高 '+trial.remaining+' mm':'可放置','确认后可在图上微调'].filter(Boolean).join(' · ');
    }
    function loadPresets(initial){
      const options=layout.choices(inspectedFurniture,destination.value,anchor);
      presets.replaceChildren();
      for(const c of options){
        const b=document.createElement('button');
        b.type='button';b.dataset.set=c.tilt+','+c.roll;b.textContent=c.label;
        b.dataset.invalid=String(!c.ok);
        const hint=document.createElement('small');
        hint.textContent=!c.ok?(c.message.includes('对角线')?'长度超限':c.message):c.recommended?'推荐':'可选';
        b.title=c.message||c.label;
        b.append(hint);b.onclick=()=>refreshPose(c);
        presets.append(b);
      }
      const choice=initial&&options.find(c=>c.tilt===initial.tilt&&c.roll===initial.roll);
      if(initial&&!choice){tilt.value=initial.tilt;roll.value=initial.roll;refreshPose();}
      else refreshPose(choice||options.find(c=>c.recommended)||options[0]);
    }
    destination.onchange=()=>loadPresets();
    function openPose(id,spaceKey,draft){
      const item=layout.list().find(i=>i.id===id);
      if(!item?.turnable)return;
      inspectedFurniture=id;
      anchor=draft?.pose||item.placement;
      destination.replaceChildren();
      if(!item.placement)destination.add(new Option('仓库 · 仅保存角度','stock'));
      if(item.nativeKind==='floor')destination.add(new Option('地面','floor'));
      destination.add(new Option('空白墙面','wall'));
      const groups=new Map();
      for(const a of layout.spaces()){
        const [host]=a.label.split(' · ');
        if(!groups.has(a.support)){
          const group=document.createElement('optgroup');group.label=host;
          groups.set(a.support,group);destination.append(group);
        }
        groups.get(a.support).append(new Option(a.label+(a.height?' · '+a.height+' mm':''),a.key));
      }
      const target=anchor?.support?anchor.support+'/'+(anchor.layer||'top'):anchor?item.kind:'stock';
      destination.value=spaceKey||target;
      furnitureName.textContent=item.label;
      editor.querySelector('h3').textContent=item.label+' · 摆放方式';
      editor.querySelector('details').open=false;
      furnitureDialog.classList.add('editing-pose');
      furnitureView.setObject(layoutScene.object(id));
      if(furnitureView.open({fromRoom:false}))loadPresets(draft?.trial||
        (destination.value===target?item.angles:null));
    }
    editor.querySelector('[data-cancel]').onclick=()=>furnitureView.abort();
    applyPose.onclick=()=>{
      if(!currentTrial?.ok||pendingFrame)return;
      const id=inspectedFurniture;
      const result=layout.orient(id,currentTrial,destination.value,currentTrial.placement);
      if(!result.ok){poseStatus.dataset.error='true';poseStatus.textContent=result.message;return;}
      furnitureView.abort();
      layoutView.showOriented(id);
    };
    function inspectLayoutItem(id,fromRoom=false){
      furnitureDialog.classList.remove('editing-pose');
      const item=layout.list().find(model=>model.id===id);
      if(!item)return false;
      const {view,action}=views.get(id) ?? {view:furnitureView,action:furnitureAction};
      if(view===furnitureView){
        inspectedFurniture=id;
        furnitureName.textContent=item.label;
        furnitureView.setObject(layoutScene.object(id));
        const arrange=document.querySelector('#furniture-arrange');
        arrange.hidden=!item.placement;
        arrange.textContent=item.spaces?'细部布置':'移动布置';
      }
      if(id==='vase')document.querySelector('#vase-arrange').hidden=!item.placement;
      action.textContent=item.placement?'放入仓库':'取出布置';
      return view.open({fromRoom:fromRoom && Boolean(item.placement)});
    }
    const layoutView=window.CET_ROOM_LAYOUT_VIEW.create({plan:roomPlan,layout,onInspect:inspectLayoutItem,onOrient:openPose,onClose:requestDraw});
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
    function arrange(id,view){
      view.abort();
      nav.detach();
      layoutView.arrange(id);
    }
    document.querySelector('#vase-arrange').addEventListener('click',()=>arrange('vase',vaseView));
    document.querySelector('#furniture-arrange').addEventListener('click',()=>arrange(inspectedFurniture,furnitureView));
    document.querySelector('#room-layout-open').addEventListener('click',()=>{
      if(blocked())return;
      resetSelection();nav.detach();layoutView.open();requestDraw();
    });
    layout.subscribe(()=>{
      resetSelection();
      // Batch background shadow passes while the user edits the floor plan.
      renderer.shadowMap.needsUpdate=true;
      if(!layoutView.isOpen)requestDraw();
    });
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

    // A faint reflection disambiguates the two transparent door panels.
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
    for (const item of spec.drawers) {
      const node=objects.get(item.uuid);node.userData.targetPart=item.id;
      byId.set(item.id,{target:0,value:0,speed:0,acceleration:0,responseRate:5.4,
        isDrawer:true,shutCue:'drawerShut',unlatched:false,apply(v){
        node.position.z=item.closedPosition[2]+v*item.travel;
        for(const rail of item.rails) objects.get(rail.uuid).position.z=rail.closedZ+rail.travelRatio*item.travel*v;
      }});
    }
    function toggle(id){
      const part=byId.get(id);
      part.updated=performance.now();
      part.target=1-part.target;
      onStatus(names[id]+(part.target?'正在打开。':'正在合上。'));
      requestDraw();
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
      if(!enabled || !viewWidth)return;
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
      zoomChanged=true;
      nav.detach();
      updateLens();
    }
    let sharpRatio=1,drawRatio=1,activeRatio=1,motionScale=1,zoomChanged=false;
    let slowFrames=0,quickFrames=0,lastMotion=0,restoreTimer=0,restorePending=false;
    function settleView(){
      if(drawRatio===sharpRatio)return;
      clearTimeout(restoreTimer);
      restoreTimer=0;restorePending=true;
      requestDraw();
    }
    function motionResolution(time,moving,continuous){
      // Measure consecutive active frames only. Gaps spent reading a page or
      // waiting for a pointer event aren't evidence of GPU load.
      const gap=time-lastMotion;
      if(moving){
        clearTimeout(restoreTimer);restoreTimer=0;restorePending=false;
        const sample=lastMotion>0 && gap>0 && gap<1500;
        slowFrames=sample && gap>32?slowFrames+1:0;
        quickFrames=sample && gap<21?quickFrames+1:0;
        if(slowFrames>=2 && gap>65)motionScale=.8;
        else if(slowFrames>=3)motionScale=Math.min(motionScale,.9);
        else if(quickFrames>=60){
          motionScale=1;
          quickFrames=0;
        }
        lastMotion=time;
      }else lastMotion=0;
      // Never magnify a low-resolution buffer to fill the viewport. Prioritize
      // native sampling while moving, then supersample the settled view.
      const ratio=moving?Math.max(1,activeRatio*motionScale):restorePending?sharpRatio:drawRatio;
      if(drawRatio!==ratio){
        drawRatio=ratio;
        renderer.setDrawingBufferSize(viewWidth,viewHeight,drawRatio);
      }
      // Pointer-driven draws may have no follow-up frame. Restore inside the
      // next render so resizing the buffer never blanks a still canvas.
      if(!continuous && drawRatio<sharpRatio && !restoreTimer){
        restoreTimer=setTimeout(settleView,140);
      }
    }
    function fitViewport() {
      const width=canvas.clientWidth,heightInPixels=canvas.clientHeight;
      if(!width || !heightInPixels || (width===viewWidth && heightInPixels===viewHeight))return;
      viewWidth=width;viewHeight=heightInPixels;
      const area=viewWidth*viewHeight,dpr=devicePixelRatio||1;
      const budget=coarse.matches?2400000:4000000;
      sharpRatio=Math.max(1,Math.min(Math.max(1.5,dpr),2.25,Math.sqrt(budget/area)));
      activeRatio=Math.max(1,Math.min(dpr,sharpRatio,Math.sqrt(budget*.68/area)));
      if(activeRatio>sharpRatio*.95)activeRatio=sharpRatio;
      clearTimeout(restoreTimer);restoreTimer=0;restorePending=false;
      motionScale=1;drawRatio=activeRatio;lastMotion=slowFrames=quickFrames=0;
      renderer.setDrawingBufferSize(viewWidth,viewHeight,drawRatio);
      camera.aspect=viewWidth/viewHeight;
      updateLens();
    }
    new ResizeObserver(requestDraw).observe(canvas);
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
    // An inactive lamp retains its dirty flag until lit. Camera movement
    // and changes in brightness do not alter the geometry of a shadow.
    const shadowLights=[];
    scene.traverse(light=>{
      if(!light.isLight || !light.castShadow || !light.shadow)return;
      light.shadow.autoUpdate=false;
      shadowLights.push({light,dirty:true});
    });
    let lastShadow=-Infinity,shadowFrames=0;
    function refreshShadows(time,changed,moving){
      const force=renderer.shadowMap.needsUpdate;
      const slow=motionScale<1;
      const due=force || !moving || (++shadowFrames>=(slow?3:2) && time-lastShadow>=(slow?92:42));
      for(const entry of shadowLights){
        const {light}=entry;
        if(changed||force)entry.dirty=true;
        // Even at night, visible zero-intensity lights bind a depth sampler.
        // Allocate its first map before allowing this light to skip updates.
        if(!light.visible || (light.shadow.map && (!entry.dirty || !light.intensity || !due)))continue;
        light.shadow.needsUpdate=true;
        renderer.shadowMap.needsUpdate=true;
        entry.dirty=false;
      }
      if(renderer.shadowMap.needsUpdate){lastShadow=time;shadowFrames=0;}
    }
    // During a camera-only frame the room is rigid. Reuse world transforms
    // and reject flat meshes whose bounding sphere reaches the lens but
    // whose actual world box lies entirely outside it. Never cull casters
    // on a frame that updates shadow maps.
    const frustum=new T.Frustum(),viewProjection=new T.Matrix4();
    const worldBoxes=new WeakMap(),candidates=[],outside=[];
    let rebuildBoxes=true;
    function collectBounds(mesh){
      if(!mesh.isMesh||mesh.children.length||!mesh.frustumCulled||mesh.isInstancedMesh||mesh.isSkinnedMesh||
        mesh.material.isShaderMaterial||mesh.material.displacementMap)return;
      const g=mesh.geometry;
      if(!g.boundingBox)g.computeBoundingBox();
      let box=worldBoxes.get(mesh);
      if(!box){box=new T.Box3();worldBoxes.set(mesh,box);}
      box.copy(g.boundingBox).applyMatrix4(mesh.matrixWorld).expandByScalar(.001);
      candidates.push(mesh);
    }
    function renderRoom(changed){
      if(changed||renderer.shadowMap.needsUpdate){
        rebuildBoxes=true;
        // Release references to objects just returned to storage even when
        // the camera then stays still and there is no follow-up frame.
        candidates.length=0;
        renderer.render(scene,camera);
        return;
      }
      if(rebuildBoxes){
        scene.traverseVisible(collectBounds);
        rebuildBoxes=false;
      }
      frustum.setFromProjectionMatrix(viewProjection.multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse));
      for(const mesh of candidates){
        if(mesh.visible&&!frustum.intersectsBox(worldBoxes.get(mesh))){
          mesh.visible=false;
          outside.push(mesh);
        }
      }
      scene.matrixWorldAutoUpdate=false;
      try{renderer.render(scene,camera);}
      finally{
        scene.matrixWorldAutoUpdate=true;
        for(const mesh of outside)mesh.visible=true;
        outside.length=0;
      }
    }
    function draw(time) {
      frame=0;
      fitViewport();
      const walking=nav.tick(time);
      const doorChanged=entryDoor.tick(time,reduced.matches);
      const clothChanged=curtainControl?.tick(time);
      const windowChanged=windowControl?.tick(time);
      const changingWeather=weather.tick(time,camera,!blocked() && !document.hidden && curtainControl?.opening!==0);
      updateMap();
      const lampChanged=lamp.tick(time);
      let frontsMoving=false,frontsChanged=false;
      let drawerSpeed=0;
      for(const part of byId.values()) {
        if(part.value===part.target && !part.speed && !part.acceleration)continue;
        frontsChanged=true;
        if(advancePart(part,time))frontsMoving=true;
        if(part.isDrawer)drawerSpeed=Math.max(drawerSpeed,Math.abs(part.speed));
      }
      const sliding=wardrobe.tick(time,reduced.matches);
      const drawerMotion=roomDrawers.tick(time,reduced.matches);
      if(frontsChanged||drawerMotion.changed)layoutScene.updateDrawers();
      const geometryChanged=doorChanged || frontsChanged || sliding.changed || drawerMotion.changed || clothChanged || windowChanged;
      const geometryMoving=entryDoor.moving || frontsMoving || !!sliding.speed || !!drawerMotion.speed || curtainControl?.moving || windowControl?.moving;
      window.CET_SOUND?.drawerMotion(Math.max(drawerSpeed,sliding.speed,drawerMotion.speed));
      if(drawerMotion.shut)window.CET_SOUND?.play('drawerShut');
      const animate=walking || geometryMoving || doorChanged || lampChanged || sliding.changed || drawerMotion.changed;
      motionResolution(time,walking||geometryMoving||drag?.moved||zoomChanged,animate);
      zoomChanged=false;
      refreshShadows(time,geometryChanged,geometryMoving);
      renderRoom(geometryChanged||lampChanged);
      if(animate)requestDraw();
      else if(changingWeather&&!frame)weatherTimer=setTimeout(requestDraw,32);
    }
    const ray=new T.Raycaster(),mouse=new T.Vector2();
    function visibleHit({object}){
      for(let node=object;node;node=node.parent)if(!node.visible)return false;
      return true;
    }
    function pointRay(event){
      const r=screenRect(),p=screenPoint(event.clientX,event.clientY);
      if(!r.width || !r.height)return false;
      if(p.x<r.left || p.x>r.left+r.width || p.y<r.top || p.y>r.top+r.height)return false;
      mouse.set((p.x-r.left)/r.width*2-1,1-(p.y-r.top)/r.height*2);
      camera.updateMatrixWorld();ray.setFromCamera(mouse,camera);
      return true;
    }
    function target(event) {
      if(nav.travelling || !pointRay(event))return null;
      const hit=model.parent.visible&&ray.intersectObject(model,true).find(visibleHit);
      if(!hit && !ray.ray.intersectsBox(entryDoor.bounds) && !layoutScene.intersects(ray.ray) && !lamp.bounds.some(bounds=>ray.ray.intersectsBox(bounds)) &&
         !(curtainControl && ray.ray.intersectsBox(curtainControl.bounds)) &&
         !(windowControl && ray.ray.intersectsBox(windowControl.bounds)))return null;
      // A pull seen through an overlapping clear pane still belongs to the
      // rear sash. Cloth and all other solid surfaces stop the pointer.
      ray.far=hit?Math.max(0,hit.distance-.001):Infinity;
      const contacts=ray.intersectObjects(roomSurfaces,false);
      ray.far=Infinity;
      let surface=contacts.find(visibleHit);
      if(surface?.object.userData.windowGlass){
        const solid=contacts.find(point=>!point.object.userData.windowGlass && visibleHit(point));
        if(solid?.object.userData.windowSash)surface=solid;
        else {
          // Clicking overlapping panes should close the open sash, even on the rear track.
          const openPane=contacts.find(({object})=>object.userData.windowGlass &&
            slidingWindow.opening[object.userData.windowSash]>0);
          if(openPane)surface=openPane;
        }
      }
      if(surface){
        if(surface.object.userData.entryDoor)return 'entry-door';
        if(surface.object.userData.curtain)return 'curtains';
        let side=surface.object.userData.windowSash;
        if(surface.object.userData.windowGap){
          const gapSide=surface.uv.x<.5?'left':'right';
          if(slidingWindow.opening[gapSide]>0)side=gapSide;
        }
        if(side && windowControl)return curtainControl?.opening===0?'curtains':'sash/'+side;
        const {wallArt,roomVase,roomLight,wardrobeId,roomDrawer,layoutItem}=surface.object.userData;
        if(roomLight)return roomLight;
        if(wallArt)return 'wall-art';
        if(roomVase)return 'room-vase';
        return wardrobeId || roomDrawer || (layoutItem?'layout/'+layoutItem:null);
      }
      if(!hit)return null;
      for(let o=hit.object;o;o=o.parent) {
        const part=o.userData.targetPart || o.userData.archiveMovingId;
        if(part && byId.has(part))return part;
      }
      return 'layout/bookcase';
    }
    function updatePointerHover(position) {
      const hit=target(position);
      canvas.style.cursor=hit?'pointer':'grab';
      canvas.title=hit==='desk-lamp'?deskLamp.actionLabel():'';
      if(hit==='entry-door')canvas.title=entryDoor.actionLabel();
      if(hit==='curtains')canvas.title=curtainControl.actionLabel();
      if(hit?.startsWith('sash/'))canvas.title=windowControl.actionLabel(hit.slice(5));
      if(hit?.startsWith('layout/'))canvas.title='双击查看模型';
      if(hit==='layout/deskLamp')canvas.title='双击灯杆或底座查看台灯';
    }
    canvas.addEventListener('pointerdown',e=>{
      if(e.pointerType==='touch'){
        touches.set(e.pointerId,{x:e.clientX,y:e.clientY});
      }
      if(e.button===1 && enabled){
        middleZoom={id:e.pointerId,x:e.clientX,y:e.clientY,lastY:e.clientY};
        clearTaps();e.preventDefault();return;
      }
      // A left thumb captured by the movement pad is not part of a canvas pinch.
      if(!e.isPrimary && !(e.pointerType==='touch' && touches.size===1 && nav.usingStick)){
        clearTaps();drag=null;return;
      }
      if(e.button!==0){clearTaps();return;}
      canvas.setPointerCapture(e.pointerId);
      // Most first touches start a look or pinch. Only pick a model if the
      // gesture ends as a tap, still testing both ends of a nonzero motion.
      drag={id:e.pointerId,x:e.clientX,y:e.clientY,moved:false,target:e.pointerType==='touch'?undefined:target(e),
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
        if(e.pointerType==='mouse')updatePointerHover(e);
        return;
      }
      if(e.pointerId!==drag.id)return;
      const dx=e.clientX-drag.x,dy=e.clientY-drag.y;
      if(!drag.moved && Math.hypot(dx,dy)<drag.tolerance) {
        e.stopPropagation();
        return;
      }
      clearTaps();
      drag.moved=true;
      if(mobile?.rotated)nav.look(dy,-dx);
      else nav.look(dx,dy);
      drag.x=e.clientX;drag.y=e.clientY;
      canvas.style.cursor='grabbing';
    });
    canvas.addEventListener('pointerup',e=>{
      touches.delete(e.pointerId);
      settleView();
      if(middleZoom?.id===e.pointerId)middleZoom=null;
      if(e.pointerId!==drag?.id)return;
      const tap=drag; drag=null;
      canvas.style.cursor='grab';
      if(tap.moved || tap.target===null || e.timeStamp-tap.time>450 ||
         Math.hypot(e.clientX-tap.x,e.clientY-tap.y)>=tap.tolerance){clearTaps();return;}
      const hit=target(e);
      if(tap.target===undefined)tap.target=tap.x===e.clientX&&tap.y===e.clientY?hit:target({clientX:tap.x,clientY:tap.y});
      if(!hit||hit!==tap.target){clearTaps();return;}
      if(e.pointerType==='mouse')canvas.style.cursor='pointer';
      if(!confirmTap('scene/'+hit,e))return;
      if(hit.startsWith('sash/')){
        const side=hit.slice(5);
        windowControl.toggle(side);
        if(e.pointerType==='mouse')canvas.title=windowControl.actionLabel(side);
        return;
      }
      if(hit==='entry-door'){
        nav.toggleDoor();
        if(e.pointerType==='mouse'){canvas.style.cursor='pointer';canvas.title=entryDoor.actionLabel();}
        return;
      }
      if(hit==='curtains'){
        curtainControl.toggle();
        if(e.pointerType==='mouse')canvas.title=curtainControl.actionLabel();
        return;
      }
      if(hit==='desk-lamp'){
        deskLamp.toggle();
        if(e.pointerType==='mouse')canvas.title=deskLamp.actionLabel();
        return;
      }
      if(hit==='room-light'||hit==='room-switch')lamp.toggle();
      else if(hit==='wall-art' || hit==='room-vase' || hit.startsWith('layout/')){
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
    });
    for(const event of ['lostpointercapture','pointercancel'])canvas.addEventListener(event,e=>{
      touches.delete(e.pointerId);
      settleView();
      if(middleZoom?.id===e.pointerId)middleZoom=null;
      if(drag?.id===e.pointerId){
        drag=null;clearTaps();canvas.style.cursor='grab';
      }
    });
    canvas.addEventListener('wheel',e=>{
      if(!enabled || drag || middleZoom)return;
      e.preventDefault();
      clearTaps();
      const unit=e.deltaMode===1?16:e.deltaMode===2?100:1;
      const delta=e.deltaY*unit*(e.ctrlKey?10:1);
      zoomAt(camera.zoom*Math.exp(-clamp(delta*.00031,-.14,.14)),e.clientX,e.clientY);
    },{passive:false});
    canvas.addEventListener('keydown',e=>{
      if(e.ctrlKey || e.metaKey || e.altKey)return;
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
      if(!vase.visible)vaseView.abort();
      window.CET_SOUND?.silence();
      onAvailability(false);
      onStatus('三维房间暂时不可用。');
    });
    canvas.addEventListener('webglcontextrestored',()=>{
      enabled=true;frame=0;renderer.shadowMap.needsUpdate=true;
      onAvailability(true);requestDraw();
    });
    weather.connect(requestDraw);
    const curtainControl=curtains && createCurtainControl({curtains,weather,reduced,clearTaps,confirmTap,requestDraw,onStatus});
    const windowControl=slidingWindow && window.CET_WINDOW_CONTROL.create({slidingWindow,requestDraw,reduced,onStatus});
    lamp.connect(requestDraw,confirmTap);
    deskLamp.connect(requestDraw,onStatus,confirmTap);
    nav.select(location.hash==='#desk'?7:location.hash==='#wardrobe'?5:0);fitViewport();requestDraw();
  }
  window.CET_CABINET_VIEW={create};
})();
