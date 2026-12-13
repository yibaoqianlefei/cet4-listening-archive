(() => {
  'use strict';

  async function install(room,renderer,plan){
    const T=window.THREE, asset=window.CET_BEDSIDE_MODEL;
    const assets=window.CET_ROOM_ASSETS;
    const [model,[wood,detail]]=await Promise.all([
      assets.model(asset.model),assets.woodMaps(renderer,asset.wood,asset.detail)
    ]);
    const finishes={
      wood:new T.MeshPhysicalMaterial({map:wood,bumpMap:detail,roughnessMap:detail,bumpScale:.00023,
        roughness:.87,clearcoat:.09,clearcoatRoughness:.56}),
      paint:new T.MeshPhysicalMaterial({color:0xeeece7,roughness:.53,clearcoat:.14,clearcoatRoughness:.49}),
      metal:new T.MeshStandardMaterial({color:0xa5a5a3,roughness:.41,metalness:.77})
    };
    model.traverse(mesh=>{if(mesh.isMesh)mesh.material=finishes[mesh.userData.finish];});
    const cabinets=['nightW','nightE'].map((key,index)=>{
      const [x,z,width]=plan.items[key];
      const cabinet=index===0?model:model.clone(true);
      cabinet.name=key;
      // The cabinet back clears the existing 12 mm skirting board.
      cabinet.position.set((x+width/2)/1000,0,z/1000+.208);
      room.add(cabinet);
      return cabinet;
    });
    const left=cabinets[0], tabletop=left.getObjectByName('top');
    left.updateWorldMatrix(true,true);
    const topBounds=new T.Box3().setFromObject(tabletop);
    const mount=topBounds.getCenter(new T.Vector3());
    mount.y=topBounds.max.y;
    // Preserve the vase's original offset from the center of the tabletop.
    mount.x-=.048;
    const vase=window.CET_VASE_MODEL.create({compact:true}).scene;
    vase.position.copy(left.worldToLocal(mount));
    left.add(vase);
    vase.traverse(mesh=>{if(mesh.isMesh)mesh.userData.roomVase=true;});
    return {westBedside:left,eastBedside:cabinets[1],vase};
  }
  window.CET_BEDSIDE={install};
})();
