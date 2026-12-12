(() => {
  'use strict';

  function create({room,plan,roots,deskLamp,reveals,setFlexibleOcclusion,collection=[]}){
    const T=window.THREE;
    const labels={
      bed:'包豪斯双人床',closet:'衣柜',desk:'书桌',chair:'包豪斯悬臂椅',nightW:'左床头柜',nightE:'右床头柜',bookcase:'书柜',
      cup:'咖啡杯碟',pens:'铅笔筒',monitor:'显示器',folders:'资料夹组',
      mouse:'鼠标',keyboard:'键盘',speaker:'桌面音箱',
      vase:'白瓷玫瑰花瓶',deskLamp:'双节弹簧台灯',artwork:'床头艺术画'
    };
    const drawers=new Map(),contents=[];
    const registry=new Map(),items=[],surfaceHeights=new Map();
    const toMillimeters=metres=>Math.round(metres*1000);
    const box=new T.Box3(),point=new T.Vector3();

    function register(id,kind,geometry,home,supportHeight=0){
      const object=roots[id];
      if(!object || (!object.isMesh&&!object.children.length))return;
      const pivot=new T.Group();
      pivot.name='Layout: '+id;
      pivot.position.set(home.x/1000,supportHeight,home.z/1000);
      room.add(pivot);
      // Authored furniture uses different origins. Attach it to a centre pivot without moving it.
      if(geometry.initiallyStored)pivot.add(object);
      else pivot.attach(object);
      object.traverse(mesh=>{if(mesh.isMesh)mesh.userData.layoutItem=id;});
      const item={id,label:labels[id],kind,...geometry,home:{...home,turn:0}};
      registry.set(id,{object,pivot,bounds:new T.Box3(),supportHeight,home:item.home});
      items.push(item);
    }

    // Measure the clear floor of each drawer in its closed position. Motion is applied separately.
    function localBounds(bounds,center,inset=0){
      const c=bounds.getCenter(new T.Vector3());
      return {x:toMillimeters(c.x)-center.x,z:toMillimeters(c.z)-center.z,
        width:toMillimeters(bounds.max.x-bounds.min.x)-2*inset,
        depth:toMillimeters(bounds.max.z-bounds.min.z)-2*inset};
    }
    function measureSpaces(id,center){
      const root=roots[id],spaces=[];
      root.updateWorldMatrix(true,true);
      function addDrawer(group,layer,label,floor,ceiling){
        const key=id+'/'+layer;
        drawers.set(key,{group,rest:group.position.z});
        surfaceHeights.set(key,floor.max.y);
        const axis=new T.Vector3(0,0,group.userData.drawerTravel||.27)
          .applyQuaternion(group.parent.getWorldQuaternion(new T.Quaternion()));
        const travel={x:toMillimeters(axis.x),z:toMillimeters(axis.z)};
        spaces.push({...localBounds(floor,center,4),layer,label,travel,height:Math.floor((ceiling-floor.max.y)*1000)-3});
      }
      if(id==='bookcase'){
        const cabinet=window.CET_CABINET_MODEL;
        for(const spec of cabinet.drawers){
          const group=root.getObjectByProperty('uuid',spec.uuid),bay=spec.interior;
          const floor=new T.Box3(new T.Vector3(bay.left,bay.bottom,bay.backZ),
            new T.Vector3(bay.right,bay.bottom,bay.frontZ)).applyMatrix4(group.matrixWorld);
          const side=spec.id.slice('drawer-'.length);
          addDrawer(group,side,side==='left'?'左抽屉':'右抽屉',floor,floor.max.y+bay.height);
        }
        // Keep existing lower shelf keys stable. Leave space for hinges and doors.
        for(const level of ['upper','lower']){
          for(const [index,bay] of cabinet.clearances[level].entries()){
            const layer=(level==='upper'?'upper-':'shelf-')+index;
            const label=(level==='upper'?'上柜':'下柜')+'第 '+(index+1)+' 层';
            const board=new T.Box3(new T.Vector3(bay.left+.046,bay.bottom,bay.backZ+.008),
              new T.Vector3(bay.right-.046,bay.bottom,bay.frontZ-.034)).applyMatrix4(root.matrixWorld);
            surfaceHeights.set(id+'/'+layer,board.max.y);
            spaces.push({...localBounds(board,center,4),layer,label,height:Math.floor(bay.height*1000)-6});
          }
        }
        return spaces;
      }
      const desk=id==='desk';
      const table=root.getObjectByName(desk?'frame-top':'top');
      const bounds=new T.Box3().setFromObject(table);
      surfaceHeights.set(id,bounds.max.y);
      const top={...localBounds(bounds,center,11),label:desk?'桌面':'柜面'};
      spaces.push(top);
      for(const group of root.children){
        const key=group.userData.drawerId;
        if(!key)continue;
        const bottom=group.getObjectByName('drawer-'+key+'-bottom');
        const side=group.getObjectByName('drawer-'+key+'-side-1');
        addDrawer(group,key,'第'+key.split('-').pop()+'层抽屉',
          new T.Box3().setFromObject(bottom),new T.Box3().setFromObject(side).max.y);
      }
      return spaces;
    }

    for(const [id,[x,z,width,depth]] of Object.entries(plan.items)){
      if(!roots[id]?.children.length)continue;
      const center={x:x+width/2,z:z+depth/2};
      const footprint={width,depth};
      if(id==='bed' || id==='chair' || id==='bookcase'){
        box.setFromObject(roots[id],true);
        box.getCenter(point);
        center.x=toMillimeters(point.x);center.z=toMillimeters(point.z);
        footprint.width=toMillimeters(box.max.x-box.min.x);
        footprint.depth=toMillimeters(box.max.z-box.min.z);
      }
      if(id==='bookcase')footprint.frontClearance=500;
      if(['desk','nightW','nightE','bookcase'].includes(id)){
        footprint.acceptsSurface=true;
        footprint.spaces=measureSpaces(id,center);
        if(id!=='bookcase'){
          footprint.drawerSweeps=footprint.spaces.filter(area=>area.travel).map(({layer,travel})=>{
            const {group}=drawers.get(id+'/'+layer);
            const swept=new T.Box3().setFromObject(group,true);
            const shift=new T.Vector3(travel.x/1000,0,travel.z/1000);
            swept.union(swept.clone().translate(shift));
            return localBounds(swept,center,-1);
          });
        }
      }
      register(id,'floor',footprint,center);
    }
    // Custom furniture is modelled around a floor-centred origin. Only the placement
    // search uses this starting point; there is no reserved slot in the room.
    for(const [index,{id,label,width,depth,height,object,spaces}] of collection.entries()){
      roots[id]=object;
      const drawerBounds=new T.Box3();
      let reach=0;
      const areas=spaces.map(({drawer,drawerId,y,...area})=>{
        const key=area.layer?id+'/'+area.layer:id;
        surfaceHeights.set(key,y/1000);
        if(drawerId || drawer){
          const group=drawer || object.children.find(node=>node.userData.drawerId===drawerId);
          drawers.set(key,{group,rest:group.position.z});
          area.travel={x:0,z:toMillimeters(group.userData.drawerTravel)};
          drawerBounds.expandByObject(group,true);
          reach=Math.max(reach,area.travel.z);
        }
        return area;
      });
      // Reserve only the pull-out width. The chair can still sit at the desk's open side.
      const drawerClearance=reach?{x:toMillimeters(drawerBounds.getCenter(point).x),
        width:toMillimeters(drawerBounds.max.x-drawerBounds.min.x),depth:reach}:null;
      register(id,'floor',{label,width,depth,height,drawerClearance,viewIndex:10+index,
        initiallyStored:true,acceptsSurface:true,spaces:areas},
        {x:plan.room.width/2,z:plan.room.depth/2});
    }
    // The lamp's footprint includes the inline switch and plug resting next to the base.
    function decoration(id,support,width,depth,offsetX=0,offsetZ=0){
      roots[id].localToWorld(point.set(offsetX,0,offsetZ));
      box.setFromObject(roots[id],true);
      register(id,'surface',{width,depth,height:Math.ceil((box.max.y-box.min.y)*1000)},{
        x:toMillimeters(point.x),z:toMillimeters(point.z),support
      },surfaceHeights.get(support));
    }
    decoration('vase','nightW',158,158);
    decoration('deskLamp','nightE',285,242,-.057,.028);
    // Preserve the original meshes and their interaction metadata when detaching desk accessories.
    const desk=roots.desk;
    roots.keyboard=desk.getObjectByName('键盘底板');
    roots.mouse=desk.getObjectByName('鼠标');
    function assemble(id,pattern){
      const group=new T.Group();
      group.name=labels[id];
      const parts=desk.children.filter(obj=>pattern.test(obj.name));
      desk.add(group);
      group.add(...parts);
      roots[id]=group;
    }
    assemble('speaker',/^(桌面音箱|音箱顶盖)$/);
    assemble('cup',/^(陶瓷杯碟|陶杯|杯把|咖啡)$/);
    assemble('pens',/^(笔筒|笔筒内口|铅笔 \d+)$/);
    assemble('monitor',/^(显示器底座|显示器支架|显示器铝框|屏幕黑边|息屏玻璃)$/);
    assemble('folders',/^(桌上资料夹 \d+|资料夹纸签|指孔铜圈|指孔)$/);
    for(const id of ['keyboard','mouse','speaker','cup','pens','monitor','folders']){
      const object=roots[id];
      object.updateWorldMatrix(true,true);
      box.setFromObject(object);
      box.getCenter(point);
      const size=box.getSize(new T.Vector3());
      const width=Math.ceil(size.x*1000),depth=Math.ceil(size.z*1000);
      const height=Math.ceil((box.max.y-surfaceHeights.get('desk'))*1000);
      register(id,'surface',{width,depth,height},{
        x:toMillimeters(point.x),z:toMillimeters(point.z),support:'desk'
      },surfaceHeights.get('desk'));
    }
    box.setFromObject(roots.artwork,true);
    box.getCenter(point);
    register('artwork','wall',{width:toMillimeters(box.max.x-box.min.x),depth:45},
      {x:toMillimeters(point.x),z:toMillimeters(point.z)});

    // Separately measure the lamp foot, moving arms and shade so low objects can fit beneath them.
    for(const item of items){
      if(['vase','pens','speaker'].includes(item.id))item.radius=Math.max(item.width,item.depth)/2;
      if(item.id!=='deskLamp')continue;
      const bottom=surfaceHeights.get('nightE');
      item.parts=[];
      for(const node of roots.deskLamp.children){
        const a=new T.Box3().setFromObject(node,true);
        if(a.isEmpty())continue;
        const size=a.getSize(new T.Vector3()),center=a.getCenter(new T.Vector3());
        item.parts.push({dx:toMillimeters(center.x)-item.home.x,dz:toMillimeters(center.z)-item.home.z,
          width:Math.ceil(size.x*1000),depth:Math.ceil(size.z*1000),low:Math.floor((a.min.y-bottom)*1000),
          high:Math.ceil((a.max.y-bottom)*1000)});
      }
    }
    const shadeDesk=window.CET_STUDY_DESK.tabletop(desk);
    const layout=window.CET_ROOM_LAYOUT.create({plan,items});
    function atHome(placement,home){
      return placement && placement.x===home.x && placement.z===home.z &&
        placement.turn===home.turn && placement.support===home.support;
    }
    const travel=new T.Vector3(),orientation=new T.Quaternion();
    function updateDrawers(){
      for(const content of contents){
        const {drawer,base,pivot,bounds,object}=content;
        const {group,rest}=drawer;
        if(content.lastZ===group.position.z)continue;
        content.lastZ=group.position.z;
        travel.set(0,0,group.position.z-rest).applyQuaternion(group.parent.getWorldQuaternion(orientation));
        pivot.position.copy(base).add(travel);
        pivot.updateWorldMatrix(true,true);
        bounds.setFromObject(object);
      }
    }
    function sync(){
      contents.length=0;
      let changedRoom=false;
      const placed=layout.list();
      for(const {id,kind,placement,initiallyStored,drawerClearance} of placed){
        const {pivot,object,bounds,supportHeight,home}=registry.get(id);
        pivot.visible=Boolean(placement);
        const stillHome=initiallyStored?!placement:atHome(placement,home);
        if(kind!=='surface' && !stillHome)changedRoom=true;
        for(const reveal of reveals.get(id) ?? [])reveal.visible=!stillHome;
        if(!placement)continue;
        const key=placement.layer?placement.support+'/'+placement.layer:placement.support;
        let y=kind==='surface'?surfaceHeights.get(key):supportHeight;
        if(id==='chair'){
          const rug=window.CET_INTERIOR_FINISHES.rug;
          if(placement.x>=rug.x&&placement.x<=rug.x+rug.width&&placement.z>=rug.z&&placement.z<=rug.z+rug.depth){
            y=rug.height/1000;
          }
        }
        pivot.position.set(placement.x/1000,y,placement.z/1000);
        pivot.rotation.y=-placement.turn*Math.PI/2;
        if(drawers.has(key))contents.push({drawer:drawers.get(key),base:pivot.position.clone(),pivot,bounds,object});
        pivot.updateWorldMatrix(true,true);
        bounds.setFromObject(object);
        if(drawerClearance)bounds.expandByScalar(drawerClearance.depth/1000);
        else if(id==='desk' || id==='nightW' || id==='nightE')bounds.expandByScalar(.40);
      }
      updateDrawers();
      shadeDesk(placed);
      setFlexibleOcclusion(changedRoom);
      deskLamp.setAvailable(registry.get('deskLamp').pivot.visible);
    }
    layout.subscribe(sync);
    sync();
    return {
      layout,updateDrawers,
      object:id=>registry.get(id)?.object,
      intersects:ray=>[...registry.values()].some(({pivot,bounds})=>pivot.visible && ray.intersectsBox(bounds))
    };
  }

  window.CET_ROOM_LAYOUT_SCENE={create};
})();
