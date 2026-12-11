(() => {
  'use strict';
  function create(plan,camera,select,layout) {
    const details=document.querySelector('#room-map'),svg=details.querySelector('svg');
    const ns='http://www.w3.org/2000/svg';
    function el(tag,attrs,parent=svg){
      const n=document.createElementNS(ns,tag);
      for(const [k,v] of Object.entries(attrs))n.setAttribute(k,String(v));
      parent.append(n);return n;
    }
    const {width:w,depth:d}=plan.room,{door,window:win}=plan;
    const margin=240;
    svg.setAttribute('viewBox',[-margin,-margin,w+margin*2,d+margin*2+380].join(' '));
    const defs=el('defs',{});
    const clip=el('clipPath',{id:'map-floor'},defs);
    el('rect',{width:w,height:d},clip);
    const grad=el('radialGradient',{id:'map-sight',gradientUnits:'userSpaceOnUse',r:1120},defs);
    for(const [offset,opacity] of [[0,.42],[.65,.24],[1,.04]])
      el('stop',{offset,'stop-color':'#da7545','stop-opacity':opacity},grad);
    const rect=(x,y,width,height,fill,extra={})=>el('rect',{x,y,width,height,fill,...extra});
    const line=(data,color,width,extra={})=>el('path',{d:data,fill:'none',stroke:color,'stroke-width':width,'stroke-linejoin':'round',...extra});
    const shell='#39493d',wood='#95816a',edge={stroke:wood,'stroke-width':17};
    rect(0,0,w,d,'#e4e9da');
    const end=door.x+door.width;
    const wall=plan.room.wall;
    // Draw the section cut outside the clear interior dimensions.
    const h=wall/2;
    line(`M${door.x} ${d+h} H${-h} V${-h} H${w+h} V${win.y} M${w+h} ${win.y+win.width} V${d+h} H${end}`,shell,wall);
    const wy=win.y,wy2=wy+win.width;
    rect(w,wy,wall,win.width,'#deebea');
    for(const dx of [20,wall-20])line(`M${w+dx} ${wy} V${wy2}`,'#678581',16);
    line(`M${w} ${(wy+wy2)/2} h${wall}`,'#678581',28);
    line(`M${door.x} ${d-door.width} A${door.width} ${door.width} 0 0 1 ${end} ${d}`,'#859181',15,{'stroke-dasharray':'48 34'});
    rect(door.x-13,d-door.width,32,door.width,'#737d6c');

    const furniture=el('g',{'aria-hidden':'true'});
    function drawFurniture(name,[x,y,width,height],owner){
      const rect=(x,y,width,height,fill,extra={})=>el('rect',{x,y,width,height,fill,...extra},owner);
      const line=(data,color,width,extra={})=>el('path',{d:data,fill:'none',stroke:color,
        'stroke-width':width,'stroke-linejoin':'round',...extra},owner);
      const rx=x+width,by=y+height;
      if(name==='bed'){
        rect(x,y,width,height,'#b6a18b',{...edge,rx:44});
        rect(x+22,y+42,width-44,height-62,'#f7f3e8',{...edge,rx:70});
        for(const f of [.06,.53])rect(x+width*f,y+108,width*.405,310,'#fffdf5',{...edge,rx:65});
        rect(x+22,y+515,width-44,height-542,'#e9dfcd',{...edge,rx:55});
        line(`M${x+52} ${y+600} H${rx-52}`,'#b9ab96',16);
        rect(x+20,by-460,width-40,285,'#b09383',{rx:24});
        line(`M${x+48} ${by-430} H${rx-48} M${x+48} ${by-207} H${rx-48}`,'#e2cfc0',15);
      }else if(name==='closet'){
        rect(x,y,width,height,'#b6c3a9',{stroke:'#76856d','stroke-width':20});
        for(const k of [1,2])line(`M${x+12} ${y+height*k/3} H${rx-68}`,'#8c9b81',15);
        for(const dx of [30,65])line(`M${rx-dx} ${y+15} V${by-15}`,'#70826d',14);
      }else if(name==='bookcase'){
        rect(x,y,width,height,'#b59a7e',edge);
        rect(x+31,y+55,width-62,height-83,'#c8b399',edge);
        line(`M${x+width/2} ${y+56} V${by-30}`,wood,17);
        line(`M${x+65} ${y+46} H${rx-65}`,wood,24);
      }else if(name==='desk'){
        rect(x,y,width,height,'#e2d4ba',{...edge,rx:28});
        rect(x+392,y+404,32,442,'#555951',{rx:9});
        rect(x+159,y+474,85,302,'#f8f5e9',{...edge,rx:9});
        line(`M${x+20} ${y+900} H${rx-24}`,wood,12,{'stroke-dasharray':'32 21'});
      }else if(name==='chair'){
        rect(x+48,y+26,width-60,height-52,'#aaa897',{stroke:'#7e8171','stroke-width':17,rx:75});
        rect(x+5,y+20,54,height-40,'#777d70',{rx:22});
      }else{
        rect(x,y,width,height,'#c2bbb7',{stroke:'#89807c','stroke-width':17,rx:16});
        line(`M${x+24} ${by-28} V${y+24} H${rx-24} V${by-28}`,'#89807c',17);
      }
    }
    const scaleY=d+370;
    line(`M0 ${scaleY-64} v64 h1000 v-64 M500 ${scaleY} v-53`,shell,20);
    el('text',{x:1100,y:scaleY,class:'map-scale'}).textContent='1 m';
    const group=el('g',{'clip-path':'url(#map-floor)','pointer-events':'none'});
    const wedge=el('path',{class:'map-view-cone',fill:'url(#map-sight)'},group);
    const pointer=el('path',{d:'M-68 -78 L0 -235 L68 -78 Z',fill:'#a14627',stroke:'#fff9ed','stroke-width':16},group);
    const dot=el('circle',{r:94,fill:'#aa4726',stroke:'#fffaf1','stroke-width':34},group);
    const targets=el('g',{});
    function destination(index,name,[x,y,width,height],transform=''){
      const hit=el('rect',{x,y,width,height,transform,fill:'transparent',class:'map-destination',
        tabindex:0,role:'button','aria-label':'查看'+name},targets);
      el('title',{},hit).textContent='查看'+name;
      hit.addEventListener('click',e=>select(index,e.detail>0));
      hit.addEventListener('keydown',e=>{
        if(e.key==='Enter'||e.key===' '){e.preventDefault();select(index);}
      });
    }

    function objectTransform(item){
      if(!item)return '';
      const {placement,home}=item;
      const dx=placement.x-home.x,dz=placement.z-home.z;
      if(dx===0 && dz===0 && placement.turn===0)return '';
      return `translate(${dx} ${dz}) rotate(${placement.turn*90} ${home.x} ${home.z})`;
    }
    function objectPoint(item,x,z){
      if(!item)return [x,z];
      const {placement,home}=item,angle=placement.turn*Math.PI/2;
      const dx=x-home.x,dz=z-home.z;
      return [placement.x+dx*Math.cos(angle)-dz*Math.sin(angle),
        placement.z+dx*Math.sin(angle)+dz*Math.cos(angle)];
    }
    function syncFurniture(){
      const items=new Map((layout?.list()??[]).map(item=>[item.id,item]));
      furniture.replaceChildren();
      targets.replaceChildren();
      for(const [id,box] of Object.entries(plan.items)){
        const item=items.get(id);
        if(item && !item.placement)continue;
        drawFurniture(id,box,el('g',{transform:objectTransform(item),'data-map-item':id},furniture));
      }
      const lamp=items.get('deskLamp');
      if(!lamp || lamp.placement){
        const [x,y,width,height]=plan.items.nightE;
        const [cx,cy]=objectPoint(lamp,x+width/2+50,y+height*.46);
        el('circle',{cx,cy,r:75,fill:'#353934','data-map-item':'deskLamp'},furniture);
      }
      for(const [id,caption] of [['closet','衣柜'],['bed','床'],['desk','书桌'],['bookcase','书柜']]){
        const item=items.get(id);
        if(item && !item.placement)continue;
        const [x,y,width,height]=plan.items[id];
        const [cx,cy]=objectPoint(item,x+width/2,y+height*(id==='bed'?.54:.5));
        const sideways=(Number(id==='closet'||id==='desk')+(item?.placement.turn??0))%2;
        el('text',{x:cx,y:cy,class:'map-label',transform:sideways?`rotate(-90 ${cx} ${cy})`:''},furniture)
          .textContent=caption;
      }
      for(const [index,name,id] of [[0,'床','bed'],[7,'书桌','desk'],[5,'衣柜','closet'],[4,'书柜','bookcase'],
        [1,'窗边'],[6,'房门'],[8,'左床头柜','nightW'],[9,'右床头柜','nightE']]){
        if(!id){
          const bounds=index===1?[w-115,wy,wall+115,win.width]:[door.x,d-190,door.width,wall+190];
          destination(index,name,bounds);
          continue;
        }
        const item=items.get(id);
        if(!item || item.placement)destination(index,name,plan.items[id],objectTransform(item));
      }
    }
    layout?.subscribe(syncFurniture);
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
