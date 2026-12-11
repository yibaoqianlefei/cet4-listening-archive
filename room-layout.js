(() => {
  'use strict';

  const storageKey='cet-bedroom-layout-v1';
  const fixedLabels={bookcase:'档案书柜',bed:'床',chair:'椅子',closet:'衣柜'};
  const epsilon=.0001;
  const normalizeTurn=value=>((value%4)+4)%4;
  const success=(placement,message='')=>({ok:true,placement,message});
  const failure=message=>({ok:false,message});

  // On the plan north is up. Positive turns are clockwise as seen from above.
  function rotated(x,z,turn){
    if(turn===1)return {x:-z,z:x};
    if(turn===2)return {x:-x,z:-z};
    if(turn===3)return {x:z,z:-x};
    return {x,z};
  }
  function outline({x,z,turn=0},width,depth){
    const w=(turn%2===0?width:depth)/2,d=(turn%2===0?depth:width)/2;
    return {left:x-w,right:x+w,top:z-d,bottom:z+d};
  }
  function openingArea(item,pose){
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
    return a?.x===b.x && a?.z===b.z && a?.turn===b.turn && a?.support===b.support;
  }

  function create({plan,items}){
    const catalog=new Map(items.map(item=>[item.id,item]));
    const listeners=new Set(), homes=new Map(), entries=new Map();
    const boundary={left:0,right:plan.room.width,top:0,bottom:plan.room.depth};
    const fixed=Object.entries(plan.items).filter(([id])=>!catalog.has(id))
      .map(([id,[x,z,width,depth]])=>({id,label:fixedLabels[id]??'固定家具',atHome:true,
        area:{left:x,right:x+width,top:z,bottom:z+depth}}));
    const supports=items.filter(item=>item.kind==='floor' && item.acceptsSurface);

    function relative(pose,supportId,support){
      return {...rotated(pose.x-support.x,pose.z-support.z,normalizeTurn(-support.turn)),
        turn:normalizeTurn(pose.turn-support.turn),support:supportId};
    }
    function world(item,pose){
      if(!pose)return null;
      if(item.kind!=='surface')return {...pose};
      const support=entries.get(pose.support)?.position;
      if(!support)return null;
      const offset=rotated(pose.x,pose.z,support.turn);
      return {x:support.x+offset.x,z:support.z+offset.z,turn:normalizeTurn(pose.turn+support.turn),
        support:pose.support};
    }
    function tabletopAreas(item){
      const bounds=item.surfaceBounds ?? {x:0,z:0,width:item.width-36,depth:item.depth-36};
      return (Array.isArray(bounds)?bounds:[bounds]).map(area=>outline(area,area.width,area.depth));
    }
    function readPosition(item,position){
      if(!position || !Number.isFinite(position.x) || !Number.isFinite(position.z) ||
        !Number.isInteger(position.turn) || position.turn<0 || position.turn>3)return null;
      const {x,z,turn}=position;
      if(item.kind==='surface'){
        const support=catalog.get(position.support);
        if(support?.kind!=='floor' || !support.acceptsSurface)return null;
        const local={x,z,turn,support:support.id};
        const footprint=outline(local,item.width,item.depth);
        return same(homes.get(item.id),local) || tabletopAreas(support).some(area=>includes(area,footprint))?
          local:null;
      }
      if(item.kind==='wall'){
        return x>=item.width/2 && x<=plan.room.width-item.width/2?
          {x,z:item.home.z,turn:0}:null;
      }
      return includes(boundary,outline(position,item.width,item.depth))?{x,z,turn}:null;
    }
    function load(){
      let saved;
      try{saved=JSON.parse(window.localStorage.getItem(storageKey));}catch{}
      for(const item of items){
        const pose={...item.home,turn:item.home.turn??0};
        if(item.kind==='surface'){
          const owner=catalog.get(pose.support);
          homes.set(item.id,relative(pose,owner.id,{...owner.home,turn:owner.home.turn??0}));
        }else homes.set(item.id,pose);
      }
      for(const item of items){
        const home=homes.get(item.id);
        const value=saved?.version===1 && Object.hasOwn(saved.entries??{},item.id)?saved.entries[item.id]:null;
        const position=value?.position===null?null:(readPosition(item,value?.position)??home);
        entries.set(item.id,{position,last:readPosition(item,value?.last)??position??home});
      }
      for(const item of items){
        const entry=entries.get(item.id);
        if(item.kind==='surface' && entry.position && !world(item,entry.position)){
          entry.last=entry.position;
          entry.position=null;
        }
      }
    }
    load();

    function current(item){
      return world(item,entries.get(item.id).position);
    }
    function list(){
      return items.map(item=>({...item,home:{...item.home},placement:current(item)}));
    }
    function floorAreas(){
      const placed=[];
      for(const item of items){
        const pose=entries.get(item.id).position;
        if(item.kind==='floor' && pose){
          placed.push({id:item.id,label:item.label,clearance:item.clearance,atHome:same(pose,item.home),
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
      const atHome=same(pose,item.home);
      const collision=obstacles.find(other=>other.id!==item.id && !(atHome && other.atHome) &&
        overlaps(area,other.area,Math.max(item.clearance??0,other.clearance??0)));
      if(collision)return `这里与「${collision.label}」重叠。`;
      const opening=openingArea(item,pose);
      if(opening && (!includes(boundary,opening) || blocksDoor(opening) ||
         obstacles.some(other=>other.id!==item.id && overlaps(opening,other.area)))){
        return '档案书柜前需要留出开门和取卷的空间。';
      }
      if(obstacles.some(other=>other.id!==item.id && other.opening && overlaps(area,other.opening))){
        return '这里会挡住档案书柜开门和取卷。';
      }
      return '';
    }

    function validate(id,candidate,obstacles){
      const item=catalog.get(id);
      if(!item)return failure('未找到这个模型。');
      if(!candidate || !Number.isFinite(candidate.x) || !Number.isFinite(candidate.z) ||
        !Number.isInteger(candidate.turn))return failure('请先在平面图选择放置位置。');
      const {x,z}=candidate;
      const pose={x,z,turn:normalizeTurn(candidate.turn)};
      const existing=current(item);
      if(item.kind==='floor'){
        const error=same(existing,pose)?'':floorError(item,pose,obstacles??floorAreas());
        return error?failure(error):success(pose);
      }
      if(item.kind==='wall'){
        pose.z=item.home.z;
        pose.turn=0;
        if(x-item.width/2<boundary.left || x+item.width/2>boundary.right){
          return failure('请沿北墙选择能放下画框的位置。');
        }
        const overlap=items.some(other=>other.id!==id && other.kind==='wall' && other.home.z===pose.z &&
          current(other) && Math.abs(current(other).x-x)<(item.width+other.width)/2);
        return overlap?failure('这里已有其他墙面物件。'):success(pose);
      }
      const preferred=candidate.support??existing?.support;
      const ordered=preferred?[...supports.filter(({id})=>id===preferred),...supports.filter(({id})=>id!==preferred)]:supports;
      let surfaceInUse=false;
      for(const host of ordered){
        const hostPose=current(host);
        if(!hostPose)continue;
        const placement={...pose,support:host.id};
        if(same(existing,placement))return success(placement);
        const local=relative(pose,host.id,hostPose);
        const footprint=outline(local,item.width,item.depth);
        if(!tabletopAreas(host).some(area=>includes(area,footprint)))continue;
        const collision=items.find(other=>{
          const position=entries.get(other.id).position;
          return other.id!==id && other.kind==='surface' && position?.support===host.id &&
            overlaps(footprint,outline(position,other.width,other.depth));
        });
        if(!collision)return success(placement);
        surfaceInUse=true;
      }
      return failure(surfaceInUse?'这里已有其他桌面物件。':'请选择能完整放下这个物件的桌面或柜面。');
    }

    function save(){
      try{window.localStorage.setItem(storageKey,JSON.stringify({version:1,entries:Object.fromEntries(entries)}));}catch{}
      listeners.forEach(listener=>listener());
    }
    function place(id,candidate){
      const result=validate(id,candidate);
      if(!result.ok)return result;
      const item=catalog.get(id),pose=result.placement;
      if(same(current(item),pose))return result;
      const stored=item.kind==='surface'?relative(pose,pose.support,current(catalog.get(pose.support))):{...pose};
      entries.set(id,{position:stored,last:stored});
      save();
      return success(pose,`已布置${item.label}。`);
    }
    function store(id){
      const item=catalog.get(id),entry=entries.get(id);
      if(!entry)return failure('未找到这个模型。');
      if(!entry.position)return success(null,`${item.label}已在仓库中。`);
      entries.set(id,{position:null,last:entry.position});
      const stored=[];
      for(const other of items){
        const {position}=entries.get(other.id);
        if(position?.support===id){
          entries.set(other.id,{position:null,last:position});
          stored.push(other.label);
        }
      }
      save();
      const message=stored.length?`已将${item.label}和台面上的${stored.join('、')}放入仓库。`:
        `已将${item.label}放入仓库。`;
      return success(null,message);
    }

    function samples(min,max,step,extra=[]){
      if(min>max+epsilon)return [];
      const values=new Set([min,max]);
      for(let at=Math.ceil(min/step)*step;at<max;at+=step)values.add(at);
      extra.filter(value=>value>=min && value<=max).forEach(value=>values.add(value));
      return values;
    }
    function suggest(id){
      const item=catalog.get(id);
      if(!item)return null;
      const previous=world(item,entries.get(id).last);
      const desired=previous??item.home;
      const obstacles=item.kind==='floor'?floorAreas():null;
      for(const pose of [desired,item.home]){
        const result=validate(id,pose,obstacles);
        if(result.ok)return result.placement;
      }
      let best=null,distance=Infinity;
      function tryCandidate(pose){
        const rotation=Math.abs(desired.turn-pose.turn);
        const score=Math.hypot(pose.x-desired.x,pose.z-desired.z)+Math.min(rotation,4-rotation)*60;
        if(score>=distance)return;
        const result=validate(id,pose,obstacles);
        if(result.ok){best=result.placement;distance=score;}
      }
      if(item.kind==='wall'){
        for(const x of samples(item.width/2,plan.room.width-item.width/2,50,[desired.x])){
          tryCandidate({x,z:item.home.z,turn:0});
        }
      }else if(item.kind==='surface'){
        for(const host of supports){
          const support=current(host);
          if(!support)continue;
          for(const area of tabletopAreas(host)){
            for(let turn=0;turn<4;turn++){
              const worldTurn=normalizeTurn(turn+support.turn);
              const box=outline({x:0,z:0,turn},item.width,item.depth);
              for(const x of samples(area.left-box.left,area.right-box.right,40)){
                for(const z of samples(area.top-box.top,area.bottom-box.bottom,40)){
                  const offset=rotated(x,z,support.turn);
                  tryCandidate({x:support.x+offset.x,z:support.z+offset.z,turn:worldTurn,support:host.id});
                }
              }
            }
          }
        }
      }else{
        for(let turn=0;turn<4;turn++){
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
    return {list,check:validate,place,store,suggest,subscribe,navigationPlan};
  }

  window.CET_ROOM_LAYOUT={create};
})();
