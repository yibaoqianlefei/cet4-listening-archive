(() => {
  'use strict';

  // The room planner uses this same envelope (millimetres) even when the
  // curtain is open. Objects placed near the window must clear its full sweep.
  function clearance(plan){
    const {width,depth}=plan.room,{y,width:span}=plan.window;
    return {left:width-100,right:width,top:Math.max(0,y-325),bottom:Math.min(depth,y+span+325)};
  }

  function create({room,plan,opaque}){
    const T=window.THREE;
    const zone=clearance(plan);
    const x=(zone.right-54)/1000,z0=(zone.top+5)/1000,z1=(zone.bottom-5)/1000;
    const track={kind:'line',x0:x,z0,x1:x,z1};
    const railThickness=.024;
    // TwinHome's ceiling profile has a 16 mm centre, 17/45 height ratio,
    // and three 4.5 mm clips. Mount them to the ceiling, with the folded
    // lower edge 20–28 mm off the floor. Each side parks outside the glazing.
    const mount=plan.room.height/1000-(.016+railThickness*17/90+.0045);
    const state={width:z1-z0,mount,height:mount-.020,fold:'wave',opening:1};
    const foldDepth=.034;
    const curtain=window.CET_TWINHOME_CURTAINS.createTrackCurtain({
      track,state,foldDepth,parkedWidth:.315,rail:true,railStyle:'ceiling',railThickness,
      fabric:window.CET_CURTAIN_FABRIC.create()
    });
    const {group}=curtain;
    // The mirrored leaf runs in the opposite track direction. Orient both
    // cloth normals towards the room so the shadow bias offsets out of the fabric.
    const right=group.getObjectByName('straight-curtain-right').geometry;
    const indices=right.index.array;
    for(let i=0;i<indices.length;i+=3){
      const second=indices[i+1];indices[i+1]=indices[i+2];indices[i+2]=second;
    }
    right.index.needsUpdate=true;
    right.computeVertexNormals();
    window.CET_CURTAIN_FABRIC.dress?.(group,foldDepth);
    const glides=group.getObjectByName('straight-curtain-glides');
    const leaves=['left','right'].map(side=>group.getObjectByName('straight-curtain-'+side).geometry);
    // The longer drop increases drift at the hem. Stagger only the free edge
    // beyond the final glide so the 12 mm centre overlap can close cleanly.
    function separateHems(opening){
      const gap=.004*(1-T.MathUtils.smoothstep(opening,0,.035));
      if(!gap)return;
      leaves.forEach((geometry,i)=>{
        const {position,uv}=geometry.attributes;
        for(let j=position.count-1;j>=0 && uv.getX(j)>.94;j--){
          const inset=gap*T.MathUtils.smoothstep(uv.getX(j),.94,1);
          position.setX(j,position.getX(j)+(i?inset:-inset));
        }
        position.needsUpdate=true;
        geometry.computeVertexNormals();
        geometry.computeBoundingBox();
        geometry.computeBoundingSphere();
      });
    }
    // Native cloth UVs run from the outer edge (U=0) to the meeting edge
    // (U=1) on each leaf; V is 0 at the hem and 1 at the header.
    group.traverse(mesh=>{
      if(!mesh.isMesh)return;
      mesh.userData.curtain=true;
      mesh.castShadow=mesh.receiveShadow=true;
      opaque.push(mesh);
    });
    room.add(group);

    function setOpening(value){
      if(!Number.isFinite(value))return state.opening;
      const next=T.MathUtils.clamp(value,0,1);
      if(next!==state.opening){
        state.opening=next;
        curtain.update(state);
        separateHems(next);
        // The native builder updates both cloth bounds. Its glides share
        // one dynamic buffer, so refresh their picking bounds here too.
        glides.geometry.computeBoundingBox();
        glides.geometry.computeBoundingSphere();
      }
      return state.opening;
    }
    return {group,setOpening};
  }

  window.CET_BAUHAUS_CURTAINS={create,clearance};
})();
