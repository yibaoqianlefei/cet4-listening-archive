(() => {
  'use strict';

  function create(opaque) {
    const T=window.THREE;
    const drawers=new Map(), bounds=[];

    function register(root,label,prefix=''){
      root.updateWorldMatrix(true,true);
      const envelope=new T.Box3().setFromObject(root);
      const direction=new T.Vector3(0,0,1).applyQuaternion(root.getWorldQuaternion(new T.Quaternion()));
      let reach=0;
      for(const group of root.children){
        const {drawerId,drawerTravel:travel}=group.userData;
        if(!drawerId)continue;
        const id=prefix+drawerId;
        const rails=[-1,1].map(side=>root.getObjectByName('drawer-slide-middle-'+drawerId+'-'+side));
        group.traverse(mesh=>{if(mesh.isMesh)mesh.userData.roomDrawer=id;});
        const layer=drawerId.split('-').pop();
        drawers.set(id,{group,rails,travel,label:label+'第'+layer+'层抽屉',target:0,velocity:0,updated:0,unlatched:false});
        reach=Math.max(reach,travel);
      }
      bounds.push(envelope.clone().translate(direction.multiplyScalar(reach)).union(envelope));
      root.traverse(mesh=>{if(mesh.isMesh)opaque.push(mesh);});
    }

    function toggle(id,now){
      const drawer=drawers.get(id);
      drawer.updated=now;
      drawer.target=drawer.target?0:drawer.travel;
      return drawer.target>0;
    }

    function tick(now,reduced){
      let changed=false,speed=0,shut=false;
      for(const drawer of drawers.values()){
        const position=drawer.group.position.z;
        if(position===drawer.target && !drawer.velocity)continue;
        const dt=Math.max(0,(now-drawer.updated)/1000), rate=drawer.target?3.9:3.2;
        drawer.updated=now;
        // Preserve velocity across a reversal and ease the drawer into the stop.
        const error=position-drawer.target;
        const coefficient=drawer.velocity+rate*error, decay=Math.exp(-rate*dt);
        let next=T.MathUtils.clamp(drawer.target+(error+coefficient*dt)*decay,0,drawer.travel);
        drawer.velocity=(drawer.velocity-rate*coefficient*dt)*decay;
        if(reduced || (Math.abs(next-drawer.target)<.00015 && Math.abs(drawer.velocity)<.001)){
          next=drawer.target;
          drawer.velocity=0;
        }
        drawer.group.position.z=next;
        for(const rail of drawer.rails)rail.position.z=rail.userData.drawerSlideRestZ+next*.5;
        // Arm only after a visible separation. Contact occurs within the last two millimeters.
        if(next>=.008)drawer.unlatched=true;
        if(drawer.unlatched && drawer.target===0 && next<=.002){
          drawer.unlatched=false;
          shut=true;
        }
        changed=true;
        speed=Math.max(speed,Math.abs(drawer.velocity));
      }
      return {changed,speed,shut};
    }

    return {drawers,register,toggle,tick,intersects:ray=>bounds.some(box=>ray.intersectsBox(box))};
  }
  window.CET_ROOM_DRAWERS={create};
})();
