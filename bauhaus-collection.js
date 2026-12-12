(() => {
  'use strict';

  // A UTF-8 ObjectLoader header precedes the aligned, shared vertex buffers.
  function decode(buffer){
    const length=new DataView(buffer).getUint32(0,true);
    const doc=JSON.parse(new TextDecoder().decode(new Uint8Array(buffer,4,length)));
    const base=4+Math.ceil(length/4)*4;
    for(const {data} of doc.geometries){
      for(const attr of [...Object.values(data.attributes),data.index]){
        const [offset,count]=attr.array;
        const ArrayType=attr.type==='Float32Array'?Float32Array:Uint16Array;
        attr.array=new ArrayType(buffer,base+offset,count);
      }
    }
    return doc;
  }

  // Give the recesses depth even in the cabinet inspector, which has no shadow map.
  function shadeBack(T,mesh,spaces){
    const bays=spaces.filter(s=>s.layer && !s.drawerId);
    if(!bays.length)return;
    const g=mesh.geometry=mesh.geometry.clone();
    g.computeBoundingBox();
    const min=g.boundingBox.min,size=g.boundingBox.getSize(new T.Vector3());
    const p=g.attributes.position,uv=new Float32Array(2*p.count);
    for(let i=0;i<p.count;i++){
      uv[2*i]=(p.getX(i)-min.x)/size.x;
      uv[2*i+1]=(p.getY(i)-min.y)/size.y;
    }
    g.setAttribute('uv',new T.BufferAttribute(uv,2));
    const w=128,h=Math.max(32,Math.round(w*size.y/size.x)),texels=new Uint8Array(w*h);
    for(let v=0;v<h;v++)for(let u=0;u<w;u++){
      const x=(mesh.position.x+min.x+(u+.5)*size.x/w)*1000;
      const y=(mesh.position.y+min.y+(v+.5)*size.y/h)*1000;
      let distance=0;
      for(const bay of bays){
        distance=Math.max(distance,Math.min(bay.width/2+9-Math.abs(x-bay.x),y-bay.y,bay.y+bay.height+5-y));
      }
      texels[v*w+u]=Math.round(137+106*(1-Math.exp(-distance/34)));
    }
    const map=new T.DataTexture(texels,w,h,T.RedFormat);
    map.minFilter=map.magFilter=T.LinearFilter;
    map.needsUpdate=true;
    mesh.material=mesh.material.clone();
    mesh.material.aoMap=map;
  }

  async function create(renderer){
    const T=window.THREE,asset=window.CET_BAUHAUS_ASSETS;
    const bytes=Uint8Array.from(atob(asset.models),c=>c.charCodeAt(0));
    const stream=new Blob([bytes]).stream().pipeThrough(new DecompressionStream('deflate'));
    const loader=new T.TextureLoader();
    const [models,wood,grain]=await Promise.all([
      asset.binary?new Response(stream).arrayBuffer().then(decode):new Response(stream).json(),
      loader.loadAsync(asset.wood),loader.loadAsync(asset.grain)
    ]);
    wood.colorSpace=T.SRGBColorSpace;
    for(const texture of [wood,grain]){
      texture.wrapS=texture.wrapT=T.RepeatWrapping;
      texture.anisotropy=Math.min(8,renderer?.capabilities?.getMaxAnisotropy()??4);
    }
    const solid=(color,roughness,metalness=0)=>new T.MeshStandardMaterial({color,roughness,metalness});
    const materials={
      ash:new T.MeshPhysicalMaterial({map:wood,bumpMap:grain,roughnessMap:grain,
        roughness:.91,bumpScale:.00023,clearcoat:.13,clearcoatRoughness:.41}),
      steel:solid(0xbfc5c6,.35,.78),
      track:solid(0x565c5b,.43,.72),
      black:new T.MeshPhysicalMaterial({color:0x202024,roughness:.34,clearcoat:.27,clearcoatRoughness:.32})
    };
    const root=new T.ObjectLoader().parse(models);
    return asset.metadata.map((entry,index)=>{
      const object=root.children[index];
      if(object.userData.cabinetId!==entry.id)throw Error('定制柜数据不匹配 '+entry.id);
      object.traverse(mesh=>{
        if(!mesh.isMesh)return;
        const key=mesh.userData.finish;
        const color=asset.colors[key]??key;
        mesh.material=materials[key]??=new T.MeshPhysicalMaterial({
          color,roughness:.62,clearcoat:.11,clearcoatRoughness:.52
        });
        if(mesh.name==='back'||mesh.name==='back-right')shadeBack(T,mesh,entry.spaces);
      });
      const spaces=entry.spaces.map(space=>space.drawerId
        ? {...space,drawer:object.getObjectByName('drawer-motion-'+space.drawerId)}
        : {...space});
      return {...entry,object,spaces};
    });
  }
  window.CET_BAUHAUS_COLLECTION={create};
})();
