(() => {
  'use strict';
  async function installWardrobe(room, opaque, renderer) {
    const T = window.THREE;
    const blob = new Blob([Uint8Array.from(atob(window.CET_WARDROBE_MODEL), c => c.charCodeAt(0))]);
    const decoded = new Response(blob.stream().pipeThrough(new DecompressionStream('deflate')));
    const cabinet = new T.ObjectLoader().parse(await decoded.json());
    const textures = {};
    const loader = new T.TextureLoader();
    for (const [name, urls] of Object.entries(window.CET_WARDROBE_FINISHES)) {
      textures[name] = await Promise.all(urls.map(async (url, i) => {
        const texture = await loader.loadAsync(url);
        texture.colorSpace = i === 0 ? T.SRGBColorSpace : T.NoColorSpace;
        texture.wrapS = texture.wrapT = T.RepeatWrapping;
        texture.anisotropy = Math.min(8, renderer.capabilities.getMaxAnisotropy());
        return texture;
      }));
    }
    function finish(color, type, roughness, metalness = 0) {
      const [map, wear] = textures[type];
      return new T.MeshStandardMaterial({color,map,bumpMap:wear,bumpScale:type==='oak'?.00022:.00008,
        roughness,roughnessMap:wear,metalness});
    }
    const sage = finish(0x9aab90,'oak',.86);
    const materials = {side:sage,door0:sage,door1:sage,door2:sage,
      inside:sage,plinth:sage,
      rail:finish(0xb7b6a9,'brushed',.82,.50),channel:finish(0x949589,'brushed',.90,.38),
      metal:finish(0x96887b,'brushed',.59,.79),dark:finish(0x48453e,'brushed',.77,.56)};
    const [x,z,w,d] = window.CET_BEDROOM_DATA.plan.items.closet;
    cabinet.updateMatrixWorld(true);
    const point=new T.Vector3(), normal=new T.Vector3(), basis=new T.Matrix3();
    cabinet.traverse(node=>{
      if (!node.isMesh) return;
      // Project in cabinet space so grain density remains consistent across board sizes.
      const kind=node.userData.finish, geometry=node.geometry.clone();
      const positions=geometry.attributes.position, normals=geometry.attributes.normal;
      const uv=new Float32Array(positions.count*2);
      basis.getNormalMatrix(node.matrixWorld);
      for(let i=0;i<positions.count;i++){
        point.fromBufferAttribute(positions,i).applyMatrix4(node.matrixWorld);
        normal.fromBufferAttribute(normals,i).applyMatrix3(basis).normalize();
        const top=Math.abs(normal.y)>.65, side=Math.abs(normal.x)>.65;
        const along=top?point.x:point.y,across=top||side?point.z:point.x;
        uv[i*2]=along/.91+(kind==='door1'?.27:0);
        uv[i*2+1]=across/.49+(kind==='door2'?.41:0);
      }
      geometry.setAttribute('uv',new T.BufferAttribute(uv,2));
      geometry.computeBoundingBox();
      node.geometry=geometry;
      node.material=materials[kind];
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
