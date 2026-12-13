(() => {
  'use strict';
  // Embedded payloads also work offline under file://, without a fetch or server.
  function bytes(value){
    if(Uint8Array.fromBase64)return Uint8Array.fromBase64(value);
    const text=atob(value),data=new Uint8Array(text.length);
    for(let i=0;i<data.length;i++)data[i]=text.charCodeAt(i);
    return data;
  }
  function inflate(value){
    const stream=new Blob([bytes(value)]).stream().pipeThrough(new DecompressionStream('deflate'));
    return new Response(stream).arrayBuffer();
  }

  // One UTF-8 ObjectLoader header followed by 4-byte aligned typed arrays.
  // Array references are [byte offset relative to the payload, element count].
  const types={Float32Array,Uint16Array,Int8Array,Uint8Array};
  async function model(value){
    const buffer=await inflate(value);
    const length=new DataView(buffer).getUint32(0,true);
    const doc=JSON.parse(new TextDecoder().decode(new Uint8Array(buffer,4,length)));
    const base=4+Math.ceil(length/4)*4;
    for(const {data} of doc.geometries){
      for(const attr of [...Object.values(data.attributes),data.index]){
        const [offset,count]=attr.array;
        attr.array=new types[attr.type](buffer,base+offset,count);
      }
    }
    return new THREE.ObjectLoader().parse(doc);
  }
  async function woodMaps(renderer,color,detail){
    const loader=new THREE.TextureLoader();
    const maps=await Promise.all([loader.loadAsync(color),loader.loadAsync(detail)]);
    maps[0].colorSpace=THREE.SRGBColorSpace;
    for(const map of maps){
      map.wrapS=map.wrapT=THREE.RepeatWrapping;
      map.anisotropy=Math.min(8,renderer.capabilities.getMaxAnisotropy());
    }
    return maps;
  }
  window.CET_ROOM_ASSETS={bytes,inflate,model,woodMaps};
})();
