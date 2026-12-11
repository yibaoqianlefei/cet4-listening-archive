(() => {
  'use strict';

  function create({room,plan,roots,deskLamp,reveals,setFlexibleOcclusion}){
    const T=window.THREE;
    const labels={
      bed:'双人床',closet:'衣柜',desk:'书桌',chair:'椅子',nightW:'左床头柜',nightE:'右床头柜',bookcase:'档案书柜',
      vase:'白瓷玫瑰花瓶',deskLamp:'双节弹簧台灯',artwork:'床头艺术画'
    };
    const registry=new Map(),items=[],surfaceHeights=new Map();
    const toMillimeters=metres=>Math.round(metres*1000);
    const box=new T.Box3(),point=new T.Vector3();

    function register(id,kind,geometry,home,supportHeight=0){
      const object=roots[id];
      if(!object || !object.children.length)return;
      const pivot=new T.Group();
      pivot.name='Layout: '+id;
      pivot.position.set(home.x/1000,supportHeight,home.z/1000);
      room.add(pivot);
      // Authored furniture uses different origins. Attach it to a centre pivot without moving it.
      pivot.attach(object);
      object.traverse(mesh=>{if(mesh.isMesh)mesh.userData.layoutItem=id;});
      const item={id,label:labels[id],kind,...geometry,home:{...home,turn:0}};
      registry.set(id,{object,pivot,bounds:new T.Box3(),supportHeight,home:item.home});
      items.push(item);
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
      const tabletop=roots[id].getObjectByName('top');
      if((id==='nightW' || id==='nightE') && tabletop){
        box.setFromObject(tabletop);
        box.getCenter(point);
        surfaceHeights.set(id,box.max.y);
        footprint.acceptsSurface=true;
        footprint.surfaceBounds={
          x:toMillimeters(point.x)-center.x,z:toMillimeters(point.z)-center.z,
          width:toMillimeters(box.max.x-box.min.x)-22,depth:toMillimeters(box.max.z-box.min.z)-22
        };
      }
      register(id,'floor',footprint,center);
    }
    // The lamp's footprint includes the inline switch and plug resting next to the base.
    function decoration(id,support,width,depth,offsetX=0,offsetZ=0){
      roots[id].localToWorld(point.set(offsetX,0,offsetZ));
      register(id,'surface',{width,depth},{
        x:toMillimeters(point.x),z:toMillimeters(point.z),support
      },surfaceHeights.get(support));
    }
    decoration('vase','nightW',158,158);
    decoration('deskLamp','nightE',285,242,-.057,.028);
    box.setFromObject(roots.artwork,true);
    box.getCenter(point);
    register('artwork','wall',{width:toMillimeters(box.max.x-box.min.x),depth:45},
      {x:toMillimeters(point.x),z:toMillimeters(point.z)});

    const layout=window.CET_ROOM_LAYOUT.create({plan,items});
    function atHome(placement,home){
      return placement && placement.x===home.x && placement.z===home.z &&
        placement.turn===home.turn && placement.support===home.support;
    }
    function sync(){
      let changedRoom=false;
      for(const {id,kind,placement} of layout.list()){
        const {pivot,object,bounds,supportHeight,home}=registry.get(id);
        pivot.visible=Boolean(placement);
        const stillHome=atHome(placement,home);
        if(kind!=='surface' && !stillHome)changedRoom=true;
        for(const reveal of reveals.get(id) ?? [])reveal.visible=!stillHome;
        if(!placement)continue;
        const y=kind==='surface'?surfaceHeights.get(placement.support):supportHeight;
        pivot.position.set(placement.x/1000,y,placement.z/1000);
        pivot.rotation.y=-placement.turn*Math.PI/2;
        pivot.updateWorldMatrix(true,true);
        bounds.setFromObject(object);
        if(id==='desk' || id==='nightW' || id==='nightE')bounds.expandByScalar(.40);
      }
      setFlexibleOcclusion(changedRoom);
      deskLamp.setAvailable(registry.get('deskLamp').pivot.visible);
    }
    layout.subscribe(sync);
    sync();
    return {
      layout,object:id=>registry.get(id)?.object,
      intersects:ray=>[...registry.values()].some(({pivot,bounds})=>pivot.visible && ray.intersectsBox(bounds))
    };
  }

  window.CET_ROOM_LAYOUT_SCENE={create};
})();
