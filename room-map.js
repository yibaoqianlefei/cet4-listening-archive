(() => {
  'use strict';
  function create(plan,camera,select,layout,entryDoor) {
    const details=document.querySelector('#room-map'),svg=details.querySelector('svg');
    const drawing=window.CET_ROOM_PLAN;
    const el=(tag,attrs,parent=svg)=>drawing.node(tag,attrs,parent);
    const {width:w,depth:d,wall}=plan.room,{door,window:win}=plan;
    const jump=details.querySelector('.map-jump select');
    jump.addEventListener('change',()=>{
      if(jump.value==='')return;
      select(Number(jump.value),true);
      jump.value='';
    });
    drawing.architecture(svg,plan,true);
    const entryLeaf=svg.querySelector('.entry-leaf');
    let doorAngle;
    const defs=el('defs',{});
    const clip=el('clipPath',{id:'map-floor'},defs);
    el('rect',{width:w,height:d},clip);
    const grad=el('radialGradient',{id:'map-sight',gradientUnits:'userSpaceOnUse',r:1120},defs);
    for(const [offset,opacity] of [[0,.62],[.65,.33],[1,.06]])
      el('stop',{offset,'stop-color':'#da7545','stop-opacity':opacity},grad);
    const furniture=el('g',{'aria-hidden':'true','pointer-events':'none'});
    const group=el('g',{'clip-path':'url(#map-floor)','pointer-events':'none'});
    const wedge=el('path',{class:'map-view-cone',fill:'url(#map-sight)'},group);
    const dot=el('circle',{r:154,fill:'#fffaf1',stroke:'#9e452c','stroke-width':18},group);
    const pointer=el('path',{d:'M0 -204 L129 104 L0 49 L-129 104 Z',fill:'#d34e24',stroke:'#fffaf1','stroke-width':24,'stroke-linejoin':'round'},group);
    const targets=el('g',{});
    function destination(index,name,[x,y,width,height],transform=''){
      jump.add(new Option(name,String(index)));
      const hit=el('rect',{x,y,width,height,transform,fill:'transparent',class:'map-destination',
        tabindex:0,role:'button','aria-label':'查看'+name},targets);
      el('title',{},hit).textContent='查看'+name;
      hit.addEventListener('click',e=>select(index,e.detail>0));
      hit.addEventListener('keydown',e=>{
        if(e.key==='Enter'||e.key===' '){e.preventDefault();e.stopPropagation();select(index);}
      });
    }

    function syncFurniture(){
      const visible=drawing.objects(plan,layout?.list()??[]);
      furniture.replaceChildren();
      targets.replaceChildren();
      jump.length=1;
      for(const item of visible){
        const {x,z}=item.placement;
        const group=el('g',{transform:`translate(${x} ${z})`,'data-map-item':item.id},furniture);
        drawing.symbol(group,item,item.placement,{mini:true});
      }
      drawing.avoidDeskOverlap(furniture,visible);
      for(const [index,name,id] of [[0,'床','bed'],[7,'书桌','desk'],[5,'衣柜','closet'],[4,'书柜','bookcase'],
        [1,'窗边'],[6,'房门'],[8,'左床头柜','nightW'],[9,'右床头柜','nightE'],
        ...visible.filter(item=>item.viewIndex!==undefined).map(item=>[item.viewIndex,item.label,item.id])]){
        if(!id){
          const bounds=index===1?[w-50,win.y,wall+50,win.width]:[door.x,d-190,door.width,wall+190];
          destination(index,name,bounds);
          continue;
        }
        const item=visible.find(o=>o.id===id);
        if(!item)continue;
        const {width,depth,placement:{x,z,turn}}=item;
        destination(index,name,[-width/2,-depth/2,width,depth],`translate(${x} ${z}) rotate(${turn*90})`);
      }
    }
    // Coalesce edits while the plan covers the room, or the map is collapsed.
    let furnitureDirty=false;
    layout?.subscribe(()=>{furnitureDirty=true;});
    syncFurniture();

    const left=new THREE.Vector3(), right=new THREE.Vector3(),center=new THREE.Vector3();
    function angle(ray,x){
      // Use the optical center row so downward head tilt does not shift the plan-view bearing.
      ray.set(x,camera.projectionMatrix.elements[9]*-1,.5).unproject(camera).sub(camera.position);
      return Math.atan2(ray.x,-ray.z);
    }
    let previous='';
    function update(){
      if(details.hidden||!details.open)return;
      if(furnitureDirty){
        syncFurniture();
        furnitureDirty=false;
      }
      if(entryDoor&&entryDoor.angle!==doorAngle){
        doorAngle=entryDoor.angle;
        entryLeaf.setAttribute('transform',`rotate(${90-doorAngle*180/Math.PI} ${door.x} ${d})`);
      }
      const x=camera.position.x*1000,y=camera.position.z*1000;
      const mid=angle(center,0),a=angle(left,-1),b=angle(right,1);
      const signature=[x,y,mid,a,b].join('/');
      if(previous===signature)return;
      previous=signature;
      const radius=1120;
      grad.setAttribute('cx',x);grad.setAttribute('cy',y);
      const edge=v=>[x+radius*Math.sin(v),y-radius*Math.cos(v)].join(' ');
      const span=(b-a+2*Math.PI)%(2*Math.PI);
      wedge.setAttribute('d','M'+x+' '+y+'L'+edge(a)+'A'+radius+' '+radius+' 0 '+Number(span>Math.PI)+' 1 '+edge(b)+'Z');
      pointer.setAttribute('transform','translate('+x+' '+y+') rotate('+mid*180/Math.PI+')');
      dot.setAttribute('cx',x);dot.setAttribute('cy',y);
    }
    details.addEventListener('toggle',update);
    return update;
  }
  window.CET_ROOM_MAP={create};
})();
