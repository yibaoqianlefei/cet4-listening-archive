(() => {
  'use strict';

  // Both leaves share the same oatmeal dye from the heading to the hem.
  // Only the luminance of the fibres varies. One small, mipmapped weave is
  // shared by both leaves and remains fixed in fabric coordinates.
  function create(height){
    const T=window.THREE,size=128,pixels=new Uint8Array(size*size*4);
    let seed=1919;
    function noise(){
      seed=(Math.imul(1664525,seed)+1013904223)>>>0;
      return seed/4294967296-.5;
    }
    const warp=Float32Array.from({length:size},()=>noise()*9);
    for(let y=0;y<size;y++){
      const weft=noise()*6;
      for(let x=0;x<size;x++){
        const i=4*(y*size+x);
        const value=Math.round(241+warp[x]+weft+noise()*10);
        pixels[i]=pixels[i+1]=pixels[i+2]=value;
        pixels[i+3]=255;
      }
    }
    const texture=new T.DataTexture(pixels,size,size);
    texture.wrapS=texture.wrapT=T.RepeatWrapping;
    texture.repeat.set(9,height/.15);
    texture.magFilter=T.LinearFilter;
    texture.minFilter=T.LinearMipmapLinearFilter;
    texture.generateMipmaps=true;
    texture.anisotropy=4;
    texture.needsUpdate=true;
    return {texture,color:0xe1cfb1,roughness:.9};
  }

  function dress(group,foldDepth){
    const T=window.THREE;
    for(const side of ['left','right']){
      const mesh=group.getObjectByName('straight-curtain-'+side);
      mesh.material.name='燕麦米纯色亚麻';
      mesh.material.shadowSide=T.DoubleSide;
      mesh.material.vertexColors=true;
      mesh.material.dithering=true;
      // Shade the valleys without painting stripes across the fabric.
      const {position,uv}=mesh.geometry.attributes;
      const light=new Float32Array(position.count*3);
      for(let i=0;i<position.count;i++){
        const depth=T.MathUtils.clamp(position.getX(i)/foldDepth,-1,1);
        const shade=(1-.26*depth)*(uv.getY(i)===1?.88:1);
        light.fill(shade,3*i,3*i+3);
      }
      mesh.geometry.setAttribute('color',new T.BufferAttribute(light,3));
    }
  }
  window.CET_CURTAIN_FABRIC={create,dress};
})();
