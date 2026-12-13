(() => {
  'use strict';

  const storageKey='cet-bedroom-layout-v1';
  const fixedLabels={bookcase:'书柜',bed:'床',chair:'椅子',closet:'衣柜'};
  const highCabinets=new Set(['bookcase','closet','bhShelf']);
  const epsilon=.0001;
  const normalizeTurn=value=>{
    const turn=((value%4)+4)%4,step=Math.round(turn*6);
    return Math.abs(turn*6-step)<1e-7?(step%24)/6:turn;
  };
  const success=(placement,message='')=>({ok:true,placement,message});
  const failure=message=>({ok:false,message});

  // On the plan north is up. Positive turns are clockwise as seen from above.
  function rotated(x,z,turn){
    if(turn===1)return {x:-z,z:x};
    if(turn===2)return {x:-x,z:-z};
    if(turn===3)return {x:z,z:-x};
    if(!turn)return {x,z};
    const rad=turn*Math.PI/2,c=Math.cos(rad),s=Math.sin(rad);
    return {x:x*c-z*s,z:x*s+z*c};
  }
  function outline({x,z,turn=0},width,depth){
    const angle=turn*Math.PI/2,c=Math.abs(Math.cos(angle)),s=Math.abs(Math.sin(angle));
    const w=(c*width+s*depth)/2,d=(s*width+c*depth)/2;
    return {left:x-w,right:x+w,top:z-d,bottom:z+d,x,z,turn,width,depth};
  }
  // Test both objects' local axes after a cheap bounding-box rejection.
  function intersects(a,b,gap=0){
    if(!overlaps(a,b,gap))return false;
    if(a.radius&&b.radius)return Math.hypot(a.x-b.x,a.z-b.z)<a.radius+b.radius+gap-epsilon;
    if(a.radius||b.radius){
      const [c,r]=a.radius?[a,b]:[b,a];
      const p=rotated(c.x-r.x,c.z-r.z,-r.turn);
      return Math.hypot(Math.max(0,Math.abs(p.x)-r.width/2),Math.max(0,Math.abs(p.z)-r.depth/2))<c.radius+gap-epsilon;
    }
    if(Number.isInteger(a.turn)&&Number.isInteger(b.turn))return true;
    for(const [rect,other] of [[a,b],[b,a]]){
      const p=rotated(other.x-rect.x,other.z-rect.z,-rect.turn);
      const o=outline({...p,turn:other.turn-rect.turn},other.width,other.depth);
      if(!overlaps(outline({x:0,z:0},rect.width,rect.depth),o,gap))return false;
    }
    return true;
  }
  function parts(item,pose){
    return (item.parts||[item]).map(part=>{
      const offset=rotated(part.dx||0,part.dz||0,pose.turn);
      const radius=part.radius;
      return {...outline({x:pose.x+offset.x,z:pose.z+offset.z,turn:radius?0:pose.turn},
        radius?radius*2:part.width,radius?radius*2:part.depth),radius,low:part.low||0,high:part.high||item.height,
        canOverhang:part.canOverhang};
    });
  }
  function openingArea(item,pose){
    if(item.drawerClearance){
      const {x,width,depth}=item.drawerClearance;
      const offset=rotated(x,(item.depth+depth)/2,pose.turn);
      return outline({x:pose.x+offset.x,z:pose.z+offset.z,turn:pose.turn},width,depth);
    }
    if(!item.frontClearance)return null;
    const front=item.frontClearance;
    const offset=rotated(0,-(item.depth+front)/2,pose.turn);
    // The cabinet's hinges also sweep slightly beyond either side board.
    return outline({x:pose.x+offset.x,z:pose.z+offset.z,turn:pose.turn},item.width+34,front);
  }
  function includes(outer,inner){
    return inner.left>=outer.left-epsilon && inner.right<=outer.right+epsilon &&
      inner.top>=outer.top-epsilon && inner.bottom<=outer.bottom+epsilon;
  }
  function overlaps(a,b,gap=0){
    return a.left<b.right+gap-epsilon && a.right>b.left-gap+epsilon &&
      a.top<b.bottom+gap-epsilon && a.bottom>b.top-gap+epsilon;
  }
  function same(a,b){
    if(!a || !b)return a===b;
    return a.x===b.x && a.z===b.z && a.turn===b.turn && a.support===b.support && a.layer===b.layer;
  }

  function create({plan,items,measure}){
    const catalog=new Map(items.map(item=>[item.id,item]));
    const listeners=new Set(), homes=new Map(), entries=new Map();
    // Store angles alongside the placement so undo, grouped storage and reload
    // all use the same extents. Never mutate the authored measurements.
    const authored=new Map();
    for(const item of items){
      if(item.kind==='rug'||item.kind==='floor'&&!item.prop)continue;
      item.turnable=true;
      item.nativeKind=item.kind;
      authored.set(item.id,{kind:item.kind,width:item.width,depth:item.depth,height:item.height,
        parts:item.parts,radius:item.radius,offset:null,angles:null});
    }
    function setShape(item,angles){
      const base=authored.get(item.id);
      if(!base)return;
      Object.assign(item,base);
      if(!angles||!Number.isFinite(angles.tilt)||!Number.isFinite(angles.roll))return;
      const {tilt,roll,kind}=angles;
      if(kind!=='wall'&&kind!=='surface'&&!(kind==='floor'&&base.kind==='floor'))return;
      if(!tilt&&!roll&&kind===base.kind)return;
      Object.assign(item,{parts:null,radius:null},measure(item.id,tilt,roll),{kind,angles:{tilt,roll,kind}});
    }
    const boundary={left:0,right:plan.room.width,top:0,bottom:plan.room.depth};
    const fixed=Object.entries(plan.items).filter(([id])=>!catalog.has(id))
      .map(([id,[x,z,width,depth]])=>({id,label:fixedLabels[id]??'固定家具',atHome:true,
        area:outline({x:x+width/2,z:z+depth/2},width,depth)}));
    const supports=items.filter(item=>item.kind==='floor' && item.acceptsSurface);
    const hostsById=new Map(supports.map(host=>[host.id,[host]]));
    const occupiedParts=new WeakMap();
    const zone=window.CET_BAUHAUS_CURTAINS?.clearance?.(plan);
    const curtain=zone&&outline({x:(zone.left+zone.right)/2,z:(zone.top+zone.bottom)/2},
      zone.right-zone.left,zone.bottom-zone.top);
    if(curtain)fixed.push({id:'curtain',label:'窗帘预留区',area:curtain});

    // Check the entire run, even with the fabric parked at either end.
    // The desk and bedside units also have measured drawer travel envelopes.
    function footprints(item,pose){
      const boxes=[outline(pose,item.width,item.depth),openingArea(item,pose)];
      for(const local of item.drawerSweeps??[]){
        const offset=rotated(local.x,local.z,pose.turn);
        boxes.push(outline({x:pose.x+offset.x,z:pose.z+offset.z,turn:pose.turn},local.width,local.depth));
      }
      return boxes;
    }
    function clearCurtain(item,pose){
      if(!curtain || !pose || pose.x>boundary.right)return pose;
      let dx=0;
      for(const box of footprints(item,pose)){
        if(box && box.top<curtain.bottom-epsilon && box.bottom>curtain.top+epsilon)
          dx=Math.max(dx,box.right-curtain.left);
      }
      return dx>epsilon?{...pose,x:pose.x-dx}:pose;
    }

    function relative(pose,supportId,support){
      return {...rotated(pose.x-support.x,pose.z-support.z,normalizeTurn(-support.turn)),
        turn:normalizeTurn(pose.turn-support.turn),support:supportId,...(pose.layer?{layer:pose.layer}:{})};
    }
    function world(item,pose){
      if(!pose)return null;
      if(item.kind!=='surface')return {...pose};
      const support=entries.get(pose.support)?.position;
      if(!support)return null;
      const offset=rotated(pose.x,pose.z,support.turn);
      return {x:support.x+offset.x,z:support.z+offset.z,turn:normalizeTurn(pose.turn+support.turn),
        support:pose.support,...(pose.layer?{layer:pose.layer}:{})};
    }
    function surfaces(host){
      if(host.spaces)return host.spaces;
      const bounds=host.surfaceBounds??{x:0,z:0,width:host.width-36,depth:host.depth-36};
      return Array.isArray(bounds)?bounds:[bounds];
    }
    function fits(item,local,space,footprint=parts(item,local)){
      if(space.layer!==local.layer || (space.height && item.height>space.height))return false;
      const bounds=outline(space,space.width,space.depth);
      return footprint.every((box,index)=>{
        if(!includes(bounds,box)&&!(box.canOverhang&&!space.layer)){
          // Empty corners of a rotated component box can protrude past
          // the surface even when the whole curved component is inside.
          const profile=item.parts?.[index].outline;
          if(!profile||!profile.every(p=>{
            const {x,z}=rotated(p.x,p.z,local.turn);
            return local.x+x>=bounds.left-epsilon&&local.x+x<=bounds.right+epsilon&&
              local.z+z>=bounds.top-epsilon&&local.z+z<=bounds.bottom+epsilon;
          }))return false;
        }
        return !space.blocked?.some(b=>intersects(box,outline(b,b.width,b.depth)));
      });
    }
    // One world-space index per saved layout. A suggestion can try hundreds
    // of poses while the cabinet and its drawer clearances stay unchanged.
    let spaceIndex;
    function spaceByKey(key){
      spaceIndex??=new Map(spaces().map(area=>[area.key,area]));
      return spaceIndex.get(key);
    }
    function spaces(){
      const result=[];
      for(const host of supports){
        const support=current(host);
        if(!support)continue;
        const transform=area=>{
          const p=rotated(area.x,area.z,support.turn);
          return {x:p.x+support.x,z:p.z+support.z,
            width:support.turn%2?area.depth:area.width,depth:support.turn%2?area.width:area.depth};
        };
        // Every level shares the cabinet front, even for a square or narrow bay.
        const areas=surfaces(host),defaultPull=areas.find(a=>a.travel)?.travel;
        for(const area of areas){
          const pull=area.travel||defaultPull;
          const frontTurn=normalizeTurn(support.turn+(pull?Math.round(Math.atan2(-pull.x,pull.z)*2/Math.PI):0));
          const drawerTurn=area.travel?frontTurn:undefined;
          result.push({...transform(area),key:host.id+'/'+(area.layer||'top'),support:host.id,layer:area.layer,
            label:host.label+' · '+(area.label||'台面'),height:area.height,elevation:area.elevation,drawerTurn,frontTurn,
            blocked:(area.blocked||[]).map(b=>({...transform(b),label:b.label}))});
        }
      }
      return result;
    }
    function wallPose({x,z},id,item=catalog.get(id)){
      const inset=item?.angles||id==='guitar'?item.depth/2+1:catalog.get('artwork')?.home.z||29;
      const w=boundary.right,d=boundary.bottom;
      const near=[z,w-x,d-z,x];
      const turn=near.indexOf(Math.min(...near));
      return {x:[x,w-inset,x,inset][turn],z:[inset,z,d-inset,z][turn],turn};
    }
    function wallError(item,pose,obstacles){
      const vertical=pose.turn%2,at=vertical?pose.z:pose.x;
      const lo=at-item.width/2,hi=at+item.width/2;
      if(lo<0||hi>(vertical?boundary.bottom:boundary.right))return '物件超出墙面。';
      const win=plan.window;
      if(pose.turn===1&&win&&lo<win.y+win.width&&hi>win.y)return '这里是窗户，请移到窗边空墙。';
      const doorEnd=plan.door.x+plan.door.width;
      if(pose.turn===2&&lo<doorEnd+190&&hi>plan.door.x)return '请避开房门和开关。';
      const frame=outline(pose,item.width,item.depth);
      if(!includes(boundary,frame)||item.depth>450)return '墙面物件过厚，请调平或改放台面。';
      for(const other of items){
        if(other.kind!=='wall'||other.id===item.id)continue;
        const p=current(other);
        if(p&&intersects(frame,outline(p,other.width,other.depth)))return '这里已有「'+other.label+'」。';
      }
      if(curtain&&intersects(frame,curtain))return '这里要给窗帘留出空间。';
      if((obstacles??floorAreas()).some(o=>highCabinets.has(o.id)&&intersects(frame,o.area)))return '这里被高柜遮挡。';
      return '';
    }
    function allowed(item,turn){
      return Number.isFinite(turn)&&(item.id==='chair'||item.kind==='rug'||item.kind==='surface'||Number.isInteger(turn));
    }
    function readPosition(item,position){
      if(!position || !Number.isFinite(position.x) || !Number.isFinite(position.z) ||
        !allowed(item,position.turn) || position.turn<0 || position.turn>=4)return null;
      const {x,z,turn}=position;
      if(item.kind==='surface'){
        const support=catalog.get(position.support);
        if(support?.kind!=='floor' || !support.acceptsSurface)return null;
        const local={x,z,turn,support:support.id,...(position.layer?{layer:position.layer}:{})};
        return same(homes.get(item.id),local) || surfaces(support).some(area=>fits(item,local,area))?
          local:null;
      }
      if(item.kind==='wall'){
        const pose=wallPose(position,item.id);
        return pose.turn===turn?pose:null;
      }
      return includes(boundary,outline(position,item.width,item.depth))?{x,z,turn}:null;
    }
    // Run after local coordinates have been recovered. Shelf and tabletop
    // contents stay in their owner's axes, including items stored as a group.
    function adaptWindowLayout(){
      const desk=catalog.get('desk'),chair=catalog.get('chair');
      const move=(id,position)=>{
        const entry=entries.get(id);
        entries.set(id,{...entry,position,last:position});
      };
      if(desk && chair && same(current(desk),desk.home) && same(current(chair),chair.home)){
        const delta=clearCurtain(desk,desk.home).x-desk.home.x;
        const seat={...chair.home,x:chair.home.x+delta};
        if(delta && !floorError(chair,seat,floorAreas()))move(chair.id,seat);
      }
      // Propagate only actual contact. A blocked chain is rolled back before
      // searching for a free spot so unrelated saved positions never drift.
      function nudge(item,pose,seen){
        if(seen.has(item.id))return false;
        seen.add(item.id);
        const a=outline(pose,item.width,item.depth),open=openingArea(item,pose);
        if(!includes(boundary,a)||blocksDoor(a))return false;
        move(item.id,pose);
        for(const other of floorAreas()){
          if(other.id===item.id)continue;
          let shift=0;
          for(const [left,right] of [[other.area,a],[other.area,open],[other.opening,a]]){
            if(left&&right&&intersects(left,right))shift=Math.max(shift,left.right-right.left);
          }
          if(shift<=epsilon)continue;
          const neighbor=catalog.get(other.id);
          if(!neighbor || shift>curtain.width+epsilon)return false;
          const p=current(neighbor);
          if(!nudge(neighbor,{...p,x:p.x-shift},seen))return false;
        }
        return !floorError(item,pose,floorAreas());
      }
      for(const item of items){
        const entry=entries.get(item.id);
        if(item.kind==='wall' && entry.position?.turn===1 && intersects(outline(entry.position,item.width,item.depth),curtain)){
          const p=entry.position;
          const candidates=[curtain.top-item.width/2,curtain.bottom+item.width/2]
            .map(z=>({...p,z})).sort((a,b)=>Math.abs(a.z-p.z)-Math.abs(b.z-p.z));
          const free=candidates.find(q=>!wallError(item,q))??suggest(item.id,null,p);
          if(free)move(item.id,free);
        }
        if(item.kind!=='floor')continue;
        if(!entry.position){entry.last=clearCurtain(item,entry.last);continue;}
        const p=entry.position,adjusted=clearCurtain(item,p);
        if(adjusted===p)continue;
        // An end of the curtain may clip just a few millimetres of a saved
        // piece. Try the shorter slide along the wall before pushing a row.
        const over=footprints(item,p).filter(box=>box && box.right>curtain.left);
        const dz=[curtain.top-Math.max(...over.map(b=>b.bottom)),
          curtain.bottom-Math.min(...over.map(b=>b.top))].sort((a,b)=>Math.abs(a)-Math.abs(b));
        const along=dz.filter(v=>Math.abs(v)<p.x-adjusted.x)
          .map(v=>({...p,z:p.z+v})).find(q=>!floorError(item,q,floorAreas()));
        if(along){move(item.id,along);continue;}
        const before=new Map(entries);
        if(nudge(item,adjusted,new Set()))continue;
        for(const [id,value] of before)entries.set(id,value);
        const free=suggest(item.id,null,adjusted);
        if(free)move(item.id,free);
      }
    }
    let legacy=null;
    function load(){
      let saved;
      try{
        legacy=window.localStorage.getItem(storageKey);
        saved=JSON.parse(legacy);
        if(saved?.angleUnit==='quarter-turn')legacy=null;
      }catch{}
      for(const item of items){
        const pose={...item.home,turn:item.home.turn??0};
        if(item.initiallyStored)homes.set(item.id,null);
        else if(item.kind==='surface'){
          const owner=catalog.get(pose.support);
          homes.set(item.id,relative(pose,owner.id,{...owner.home,turn:owner.home.turn??0}));
        }else homes.set(item.id,pose);
      }
      for(const item of items){
        const home=homes.get(item.id);
        const value=saved?.version===1 && Object.hasOwn(saved.entries??{},item.id)?saved.entries[item.id]:null;
        setShape(item,value?.angles);
        const position=value?.position===null?null:(readPosition(item,value?.position)??(item.angles?null:home));
        const last=readPosition(item,value?.last)??position??home;
        const group=!position&&value?.group&&value.group===last?.support?value.group:undefined;
        entries.set(item.id,{position,last,group,angles:item.angles});
      }
      for(const item of items){
        const entry=entries.get(item.id);
        if(item.kind==='surface' && entry.position && !world(item,entry.position)){
          entry.last=entry.position;
          entry.position=null;
        }
      }
      if(curtain)adaptWindowLayout();
    }
    load();

    function current(item){
      return world(item,entries.get(item.id).position);
    }
    function rugHeight(x,z){
      const rug=catalog.get('rug'),p=entries.get('rug')?.position;
      if(!rug||!p)return 0;
      const local=rotated(x-p.x,z-p.z,-p.turn);
      return Math.abs(local.x)<=rug.width/2&&Math.abs(local.z)<=rug.depth/2?rug.height:0;
    }
    function list(){
      const counts=new Map();
      for(const {group} of entries.values())if(group)counts.set(group,(counts.get(group)||0)+1);
      return items.map(item=>({...item,home:{...item.home},placement:current(item),groupCount:counts.get(item.id)||0}));
    }
    function floorAreas(){
      const placed=[];
      for(const item of items){
        const pose=entries.get(item.id).position;
        if(item.kind==='floor' && pose){
          placed.push({id:item.id,label:item.label,clearance:item.clearance,atHome:same(pose,homes.get(item.id)),
            area:outline(pose,item.width,item.depth),opening:openingArea(item,pose)});
        }
      }
      return [...fixed,...placed];
    }
    function blocksDoor(rect){
      const {x,width}=plan.door;
      if(rect.right<=x)return false;
      // The entry door rotates inward through the quarter circle shown in the plan.
      return Math.hypot(Math.max(0,rect.left-x),plan.room.depth-rect.bottom)<width-epsilon;
    }
    function floorError(item,pose,obstacles){
      const area=outline(pose,item.width,item.depth);
      if(!includes(boundary,area))return '家具必须完整放在房间内。';
      if(blocksDoor(area))return '这里会占用房门的开启范围。';
      // Retain authored contacts such as the bed linen slightly overlapping the original cabinet outline.
      const atHome=same(pose,homes.get(item.id));
      const collision=obstacles.find(other=>other.id!==item.id && !(atHome && other.atHome) &&
        intersects(area,other.area,Math.max(item.clearance??0,other.clearance??0)));
      if(collision)return `这里与「${collision.label}」重叠。`;
      if(highCabinets.has(item.id)&&items.some(w=>{
        const p=w.kind==='wall'&&current(w);
        return p&&intersects(area,outline(p,w.width,w.depth));
      }))return '高柜会挡住墙上的物件。';
      const opening=openingArea(item,pose);
      if(opening && (!includes(boundary,opening) || blocksDoor(opening) ||
         obstacles.some(other=>other.id!==item.id && overlaps(opening,other.area)))){
        return item.drawerClearance?'柜前需要留出拉开抽屉的空间。':'书柜前需要留出开门和拉开抽屉的空间。';
      }
      const blocked=obstacles.find(other=>other.id!==item.id && other.opening && intersects(area,other.opening));
      if(blocked)return blocked.id==='bookcase'?'这里会挡住书柜门和抽屉。':`这里会挡住「${blocked.label}」的抽屉。`;
      return '';
    }

    function validate(id,candidate,obstacles,trial){
      const item=trial||catalog.get(id);
      if(!item)return failure('未找到这个模型。');
      if(!candidate || !Number.isFinite(candidate.x) || !Number.isFinite(candidate.z) ||
        !allowed(item,candidate.turn))return failure('请先在平面图选择放置位置。');
      const {x,z}=candidate;
      const pose={x,z,turn:normalizeTurn(candidate.turn)};
      const existing=trial?null:current(item);
      if(item.kind==='rug'){
        return includes(boundary,outline(pose,item.width,item.depth))?success(pose):failure('地毯边缘超出房间。');
      }
      if(item.kind==='floor'){
        const adjusted=clearCurtain(item,pose);
        const error=same(existing,adjusted)?'':floorError(item,adjusted,obstacles??floorAreas());
        return error?failure(error):success(adjusted,adjusted!==pose?'已避开窗帘预留区。':'');
      }
      if(item.kind==='wall'){
        const point=wallPose(pose,id,item),error=wallError(item,point,obstacles);
        return error?failure(error):success(point);
      }
      const preferred=existing?.support;
      let ordered=supports;
      if(candidate.support||candidate.layer||trial)ordered=hostsById.get(candidate.support)??[];
      else if(preferred)ordered=[...hostsById.get(preferred),...supports.filter(host=>host.id!==preferred)];
      let surfaceInUse=false;
      for(const host of ordered){
        const hostPose=current(host);
        if(!hostPose)continue;
        const placement={...pose,support:host.id,...(candidate.layer?{layer:candidate.layer}:{})};
        if(same(existing,placement))return success(placement);
        const local=relative(placement,host.id,hostPose);
        const footprint=parts(item,local);
        const areas=surfaces(host).filter(area=>area.layer===placement.layer);
        if(areas.length&&areas.every(area=>area.height && item.height>area.height)){
          return failure('物件超过此处净高，请选择更高的空间。');
        }
        const area=areas.find(area=>fits(item,local,area,footprint));
        if(!area)continue;
        if(item.height&&area.elevation+item.height>plan.room.height-5)return failure('物件顶部超过天花板。');
        if(area.travel){
          const shift=rotated(area.travel.x,area.travel.z,hostPose.turn);
          const others=obstacles??floorAreas();
          const obstructed=parts(item,placement).some(part=>{
            const path=outline({x:part.x+shift.x/2,z:part.z+shift.z/2},Math.abs(shift.x)+part.right-part.left,
              Math.abs(shift.z)+part.bottom-part.top);
            return !includes(boundary,path)||others.some(o=>o.id!==host.id&&o.id!==id&&intersects(path,o.area));
          });
          if(obstructed)
            return failure('拉出抽屉时会碰到家具或墙面。');
        }
        const collision=items.some(other=>{
          const position=entries.get(other.id).position;
          if(other.id===id || other.kind!=='surface' || position?.support!==host.id || position.layer!==local.layer)return false;
          // Saved local poses are immutable, including across undo/redo.
          let occupied=occupiedParts.get(position);
          if(!occupied){
            occupied=parts(other,position);
            occupiedParts.set(position,occupied);
          }
          return footprint.some(a=>occupied.some(b=>a.low<b.high && b.low<a.high && intersects(a,b)));
        });
        if(!collision)return success(placement);
        surfaceInUse=true;
      }
      return failure(surfaceInUse?'这里已有其他物件。':candidate.layer?'物件超出置物空间边沿。':'请将物件完整放在可用台面内。');
    }

    // Entries are replaced, never mutated after load. A snapshot shares unchanged entries.
    const past=[],future=[];
    let dirty=false;
    function history(){
      return {undo:past.length,redo:future.length,dirty};
    }
    function save(){
      spaceIndex=null;
      try{
        const storage=window.localStorage;
        if(legacy && !storage.getItem(storageKey+'-backup'))storage.setItem(storageKey+'-backup',legacy);
        storage.setItem(storageKey,JSON.stringify({version:1,angleUnit:'quarter-turn',entries:Object.fromEntries(entries)}));
        legacy=null;
        dirty=false;
      }catch{dirty=true;}
      listeners.forEach(listener=>listener());
      return !dirty;
    }
    function record(before,pose,message){
      past.push(before);
      if(past.length>30)past.shift();
      future.length=0;
      const saved=save();
      return {...success(pose,saved?message:'仅在本页生效，尚未保存。'),saved};
    }
    function restore(from,to,message){
      if(!from.length)return failure('没有可用的历史记录。');
      to.push(new Map(entries));
      for(const [id,entry] of from.pop()){
        if(entries.get(id)?.angles!==entry.angles)setShape(catalog.get(id),entry.angles);
        entries.set(id,entry);
      }
      const saved=save();
      return {...success(null,saved?message:'仅在本页生效，尚未保存。'),saved};
    }
    function members(id){
      return items.filter(i=>entries.get(i.id).group===id);
    }
    function last(id){
      const item=catalog.get(id);
      return item?world(item,entries.get(id).last):null;
    }
    function place(id,candidate,{group=true,partial=false}={}){
      const result=validate(id,candidate);
      if(!result.ok)return result;
      const item=catalog.get(id),pose=result.placement;
      if(same(current(item),pose))return result;
      const before=new Map(entries);
      const stored=item.kind==='surface'?relative(pose,pose.support,current(catalog.get(pose.support))):{...pose};
      entries.set(id,{position:stored,last:stored,angles:item.angles});
      const conflicts=[];
      let count=0;
      for(const child of members(id)){
        const local=before.get(child.id).last;
        if(group){
          const valid=validate(child.id,world(child,local));
          if(valid.ok&&valid.placement.support===id){
            entries.set(child.id,{position:local,last:local,angles:child.angles});
            count++;continue;
          }
          conflicts.push(child.label);
        }
        entries.set(child.id,{position:null,last:local,angles:child.angles});
      }
      if(conflicts.length&&!partial){
        for(const [key,value] of before)entries.set(key,value);
        return {...failure(conflicts.join('、')+'无法还原，可换位置或保留在仓库。'),conflicts};
      }
      const besideCurtain=item.kind==='floor' && curtain && clearCurtain(item,{...pose,x:pose.x+1}).x<=pose.x+epsilon;
      const message=count?'已恢复'+item.label+'和 '+count+' 件物品。':'已布置'+item.label+'。';
      return record(before,pose,besideCurtain?message+'已留出窗帘空间。':message);
    }
    // Preview with an isolated copy. Neither the live catalogue nor the user's
    // placement is changed until the exact preview is confirmed.
    function preview(id,{tilt,roll},destination,near){
      const source=catalog.get(id);
      if(!source?.turnable||!Number.isFinite(tilt)||!Number.isFinite(roll))return failure('此物品无法倾转。');
      const prior=current(source),stock=destination==='stock';
      const kind=stock?source.kind:['wall','floor'].includes(destination)?destination:'surface';
      if(stock&&prior||kind==='floor'&&source.nativeKind!=='floor')return failure('请先选择有效的放置区域。');
      const item={...source};
      setShape(item,{tilt,roll,kind});
      const result={item,tilt,roll,destination,placement:null,ok:true,message:''};
      const reject=message=>({...result,ok:false,message});
      if(stock)return result;
      const key=kind==='surface'?destination:null;
      const area=key&&spaceByKey(key);
      const sameTarget=p=>p&&(key?p.support+'/'+(p.layer||'top')===key:source.kind===kind);
      if(key&&!area)return reject('所选区域已不可用。');
      if(area){
        const limit=area.height??plan.room.height-area.elevation-5;
        result.remaining=limit-item.height;
        if(item.height>limit)return reject('超高 '+Math.ceil(item.height-limit)+' mm');
        const long=Math.max(area.width,area.depth),short=Math.min(area.width,area.depth);
        const min=Math.min(item.width,item.depth),max=Math.max(item.width,item.depth);
        if(!item.parts){
          if(min>short)return reject('短边超出 '+Math.ceil(min-short)+' mm');
          if(max>Math.hypot(long,short))return reject('长边 '+max+' mm，超过区域对角线');
        }
      }
      if(kind==='wall'&&item.depth>450)return reject('距墙太远，请调整至竖直。');
      const anchor=sameTarget(near)?near:sameTarget(prior)?prior:null;
      const p=suggest(id,key,anchor,item);
      if(!p){
        if(area){
          const center=validate(id,{...area,turn:anchor?.turn??0},null,item);
          if(center.message?.includes('拉出抽屉'))return reject(center.message);
          if(!item.parts&&(item.width*item.depth>area.width*area.depth))return reject('底面面积超过可用区域');
          if(!item.parts&&Math.max(item.width,item.depth)>Math.max(area.width,area.depth))
            return reject('长边超出，未找到可用角度');
        }
        return reject(kind==='wall'?'没有合适的空白墙段。':'未找到空位，请移开物品或换个区域。');
      }
      result.placement=p;
      if(anchor){
        const changes=[];
        const distance=Math.round(Math.hypot(p.x-anchor.x,p.z-anchor.z));
        if(distance)changes.push('移位 '+distance+' mm');
        if(Math.abs(p.turn-anchor.turn)>epsilon)changes.push('朝向改为 '+Math.round(normalizeTurn(p.turn+(item.localTurn||0)-(area?.frontTurn||0))*90)%360+'°');
        result.message=changes.join('，');
      }
      return result;
    }
    function choices(id,destination,near){
      const item=catalog.get(id);
      if(!item?.turnable)return [];
      const flat=['folio','keyboard','mouse','pen','journal','keys','glasses','earbuds','phone','tablet'].includes(id);
      let poses=flat?[['平放',0,0],['长边立放',90,0],['短边立放',0,90]]:
        [['直立',0,0],['侧放',0,90],['平放',-90,0]];
      if(id==='folio')poses=[['封面朝上',0,0],['书脊朝上',0,-90],['竖放',90,0]];
      if(id==='guitar')poses=destination==='wall'?[['正面挂放',0,0],['横向挂放',0,90]]:
        [['琴弦朝上',-90,0],['侧放',0,90],['直立',0,0]];
      if(id==='volumes')poses=[['立放',0,0],['侧放',0,90],['书脊朝上',-90,0]];
      if(id==='shuttle')poses=[['羽裙朝下',0,0],['横放',0,90],['球头朝下',180,0]];
      if(id==='pen')poses=[['平放',0,0],['笔夹朝侧',90,0],['笔夹朝下',180,0]];
      if(id==='deskLamp')poses=[['底座朝下',0,0],['侧放',-90,0]];
      if(id==='phone'||id==='tablet')poses=[['屏幕朝上',0,0],['屏幕朝下',180,0],['竖放',90,0]];
      if(id==='desktop'||id==='laptop')poses=[['正常摆放',0,0]];
      if(item.angles){
        const {tilt,roll}=item.angles;
        if(!poses.some(([,x,z])=>x===tilt&&z===roll))poses.push(['当前',tilt,roll]);
      }
      const list=poses.map(([label,tilt,roll])=>({label,...preview(id,{tilt,roll},destination,near)}));
      const samePose=list.find(c=>c.ok&&c.tilt===(item.angles?.tilt??0)&&c.roll===(item.angles?.roll??0));
      const preserve=item.angles||current(item)&&item.kind!=='wall'&&item.kind!=='floor';
      const preferred=preserve&&samePose||list.find(c=>c.ok&&!c.message)||list.find(c=>c.ok);
      if(preferred)preferred.recommended=true;
      return list;
    }
    function checkPreview(trial,pose){
      const result=validate(trial.item.id,pose,null,trial.item);
      if(!result.ok)return result;
      const p=result.placement;
      if(trial.item.kind==='surface'&&p.support+'/'+(p.layer||'top')!==trial.destination)
        return failure('请在所选区域内放置。');
      return result;
    }
    function orient(id,angles,destination,exact){
      const trial=preview(id,angles,destination,exact);
      if(!trial.ok)return trial;
      const item=catalog.get(id),before=new Map(entries);
      let p=trial.placement;
      if(exact){
        const result=checkPreview(trial,exact);
        if(!result.ok)return result;
        p=result.placement;
      }
      setShape(item,trial.item.angles);
      if(destination==='stock'){
        entries.set(id,{position:null,last:null,angles:item.angles});
        return record(before,null,'已保存物件角度。');
      }
      const local=item.kind==='surface'?relative(p,p.support,current(catalog.get(p.support))):p;
      entries.set(id,{position:local,last:local,angles:item.angles});
      return record(before,p,'已放置'+item.label+'。');
    }
    function store(id){
      const item=catalog.get(id),entry=entries.get(id);
      if(!entry)return failure('未找到这个模型。');
      if(!entry.position)return success(null,item.label+'已在仓库中。');
      const before=new Map(entries);
      entries.set(id,{position:null,last:entry.position,angles:entry.angles});
      let count=0;
      for(const other of items){
        const {position}=entries.get(other.id);
        if(position?.support===id){
          entries.set(other.id,{position:null,last:position,group:id,angles:other.angles});
          count++;
        }
      }
      return record(before,null,'已将'+item.label+(count?'和 '+count+' 件物品':'')+'放入仓库。');
    }

    function samples(min,max,step,extra=[]){
      if(min>max+epsilon)return [];
      const values=new Set([min,max]);
      for(let at=Math.ceil(min/step)*step;at<max;at+=step)values.add(at);
      extra.filter(value=>value>=min && value<=max).forEach(value=>values.add(value));
      return values;
    }
    function suggest(id,spaceKey,near,trial){
      const item=trial||catalog.get(id);
      if(!item)return null;
      const previous=trial&&trial.kind!==catalog.get(id).kind?null:world(item,entries.get(id).last);
      const space=spaceKey?spaceByKey(spaceKey):null;
      if(spaceKey && (!space || item.kind!=='surface'))return null;
      const initialTurn=normalizeTurn((space?.frontTurn??0)-(item.localTurn??0));
      const desired=near?{...near,support:space?.support,layer:space?.layer}:space?{...space,turn:previous?.turn??initialTurn}:previous??item.home;
      const obstacles=item.kind==='surface'&&!space?.layer?undefined:floorAreas();
      for(const pose of near?[desired]:space?[previous,desired]:[desired,item.home]){
        if(!pose || (space && (pose.support!==space.support || pose.layer!==space.layer)))continue;
        const result=validate(id,pose,obstacles,trial);
        if(result.ok)return result.placement;
      }
      let best=null,distance=Infinity;
      function turnCost(turn){
        const rotation=Math.abs(desired.turn-turn);
        return Math.min(rotation,4-rotation)*(trial&&near?5000:60);
      }
      function tryCandidate(pose){
        const score=Math.hypot(pose.x-desired.x,pose.z-desired.z)+turnCost(pose.turn);
        if(score>=distance)return;
        const result=validate(id,pose,obstacles,trial);
        if(result.ok){best=result.placement;distance=score;}
      }
      if(item.kind==='wall'){
        for(const turn of [0,1,2,3]){
          const length=turn%2?boundary.bottom:boundary.right;
          for(const at of samples(item.width/2,length-item.width/2,50,[turn%2?desired.z:desired.x])){
            tryCandidate({x:[at,boundary.right,at,0][turn],z:[0,at,boundary.bottom,at][turn],turn});
          }
        }
      }else if(item.kind==='surface'){
        for(const host of supports){
          const support=current(host);
          if(!support)continue;
          if(space && host.id!==space.support)continue;
          for(const surface of surfaces(host)){
            if(surface.layer!==space?.layer || (surface.height && item.height>surface.height))continue;
            const area=outline(surface,surface.width,surface.depth);
            // Include contact edges so a narrow, off-grid gap remains discoverable.
            const occupied=(surface.blocked||[]).map(b=>outline(b,b.width,b.depth));
            for(const other of items){
              const p=entries.get(other.id).position;
              if(other.id!==id && p?.support===host.id && p.layer===surface.layer){
                occupied.push(outline(p,other.width,other.depth));
              }
            }
            const local=relative(desired,host.id,support);
            for(const turn of new Set([local.turn,0,1,2,3])){
              const worldTurn=normalizeTurn(turn+support.turn);
              const cost=turnCost(worldTurn);
              if(cost>=distance)continue;
              const box=outline({x:0,z:0,turn},item.width,item.depth);
              // Preserve the other coordinate if only one edge overhangs after a tilt.
              const cx=Math.max(area.left-box.left,Math.min(area.right-box.right,local.x));
              const cz=Math.max(area.top-box.top,Math.min(area.bottom-box.bottom,local.z));
              const xs=samples(area.left-box.left,area.right-box.right,40,
                [cx,surface.x,...occupied.flatMap(b=>[b.left-box.right,b.right-box.left])]);
              const zs=samples(area.top-box.top,area.bottom-box.bottom,40,
                [cz,surface.z,...occupied.flatMap(b=>[b.top-box.bottom,b.bottom-box.top])]);
              for(const x of xs){
                if(Math.abs(x-local.x)+cost>distance+epsilon)continue;
                for(const z of zs){
                  const offset=rotated(x,z,support.turn);
                  tryCandidate({x:support.x+offset.x,z:support.z+offset.z,turn:worldTurn,support:host.id,layer:surface.layer});
                }
              }
            }
          }
        }
      }else{
        for(const turn of new Set([desired.turn,0,1,2,3])){
          const box=outline({x:0,z:0,turn},item.width,item.depth);
          const edges=obstacles.filter(({id})=>id!==item.id).map(({area})=>area);
          const xValues=samples(-box.left,plan.room.width-box.right,125,
            [desired.x,...edges.flatMap(area=>[area.left-box.right,area.right-box.left])]);
          const zValues=samples(-box.top,plan.room.depth-box.bottom,125,
            [desired.z,...edges.flatMap(area=>[area.top-box.bottom,area.bottom-box.top])]);
          for(const x of xValues)for(const z of zValues)tryCandidate({x,z,turn});
        }
      }
      return best;
    }
    function navigationPlan(){
      const geometry={};
      for(const {id,area} of floorAreas()){
        geometry[id]=[area.left,area.top,area.right-area.left,area.bottom-area.top];
      }
      return {...plan,items:geometry};
    }
    function subscribe(listener){
      listeners.add(listener);
      return ()=>listeners.delete(listener);
    }
    return {list,spaces,wallPose,rugHeight,check:validate,place,store,orient,preview,choices,checkPreview,suggest,subscribe,navigationPlan,history,last,retry:save,
      undo:()=>restore(past,future,'已撤销。'),redo:()=>restore(future,past,'已重做。')};
  }

  window.CET_ROOM_LAYOUT={create};
})();
