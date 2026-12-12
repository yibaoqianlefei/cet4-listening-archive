(() => {
  'use strict';
  async function installWardrobe(room, opaque, renderer) {
    const T = window.THREE;
    const blob = new Blob([Uint8Array.from(atob(window.CET_WARDROBE_MODEL), c => c.charCodeAt(0))]);
    const decoded = new Response(blob.stream().pipeThrough(new DecompressionStream('deflate')));
    const cabinet = new T.ObjectLoader().parse(await decoded.json());
    // The eight batches retain door-local transforms. Colour is stored as a
    // palette index, so all four paint fields share one untextured finish.
    const swatches=Object.values(window.CET_WARDROBE_FINISHES).map(hex=>new T.Color(hex));
    const materials={
      lacquer:new T.MeshStandardMaterial({vertexColors:true,roughness:.56}),
      hardware:new T.MeshStandardMaterial({vertexColors:true,roughness:.44,metalness:.22})
    };
    const [x,z,w,d]=window.CET_BEDROOM_DATA.plan.items.closet;
    cabinet.traverse(node=>{
      if(!node.isMesh)return;
      const geometry=node.geometry,{swatch}=geometry.attributes;
      const colors=new T.BufferAttribute(new Uint8Array(3*swatch.count),3,true);
      for(let i=0;i<swatch.count;i++){
        const c=swatches[swatch.getX(i)];
        colors.setXYZ(i,c.r,c.g,c.b);
      }
      geometry.deleteAttribute('swatch');
      geometry.setAttribute('color',colors);
      geometry.computeBoundingBox();
      node.material=materials[node.userData.surface];
      node.castShadow=node.receiveShadow=true;
      opaque.push(node);
    });
    cabinet.rotation.y=Math.PI/2;
    cabinet.position.set((x+w/2)/1000,0,(z+d/2)/1000);
    room.add(cabinet);
    const bounds=new T.Box3().setFromObject(cabinet);
    const doors=new Map();
    for(const group of cabinet.children){
      const spec=group.userData.wardrobeDoor;
      if(!spec)continue;
      group.traverse(node=>{if(node.isMesh)node.userData.wardrobeId=spec.id;});
      doors.set(spec.id,{group,spec,home:group.position.x,from:group.position.x,to:group.position.x,
        started:0,duration:0,open:false});
    }
    const [left,middle,right]=[...doors.values()].sort((a,b)=>a.home-b.home);
    // Stop short of a complete overlap so every leaf can be picked up again.
    const travel=(middle.home-left.home)*.80;
    function toggle(id,now){
      const door=doors.get(id);
      if(!door)return;
      let dest=door.home;
      if(!door.open){
        dest+=door===right?-travel:travel;
        if(door.spec.track==='rear'){
          const other=door===left?right:left;
          const clearance=(door.spec.width+other.spec.width)/2+.004;
          // Reserve the entire path of the other leaf, even while it is moving.
          dest=door===left?Math.min(dest,Math.min(other.group.position.x,other.to)-clearance)
            :Math.max(dest,Math.max(other.group.position.x,other.to)+clearance);
        }
      }
      door.open=!door.open;
      door.from=door.group.position.x;
      door.to=dest;
      door.started=now;
      door.duration=440+500*Math.abs(dest-door.from)/travel;
      return door.open;
    }
    function tick(now,reduced){
      let changed=false,speed=0;
      for(const door of doors.values()){
        if(!door.duration)continue;
        const t=reduced?1:Math.min(1,Math.max(0,(now-door.started)/door.duration));
        const s=t*t*t*(10+t*(6*t-15));
        door.group.position.x=door.from+(door.to-door.from)*s;
        speed=Math.max(speed,Math.abs(door.to-door.from)*30000*t*t*(1-t)*(1-t)/door.duration);
        if(t===1)door.duration=0;
        changed=true;
      }
      return {changed,speed};
    }
    return {root:cabinet,bounds,doors,toggle,tick};
  }
  window.CET_WARDROBE={install:installWardrobe};
})();
