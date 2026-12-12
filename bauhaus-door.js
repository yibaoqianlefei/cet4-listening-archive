(() => {
  'use strict';

  function create(plan,oak){
    const T=window.THREE,{door,room}=plan;
    const w=door.width,h=door.height,pi=Math.PI,half=pi/2;
    const compact=matchMedia('(pointer: coarse)').matches;
    const V=T.Vector3;
    // Assemblies use millimetres in the south wall's local coordinates. -Z faces the room.
    const root=new T.Group(),leaf=new T.Group(),lever=new T.Group(),hall=new T.Group();
    root.name='包豪斯房门';leaf.name='暖白门扇';lever.name='下压把手';hall.name='门外过道';
    root.position.set(door.x/1000,0,room.depth/1000);
    root.scale.setScalar(.001);
    root.add(leaf,hall);leaf.add(lever);
    const axis=new V(19,0,-5),lock=new V(w-89,1000,0);
    leaf.position.copy(axis);lever.position.subVectors(lock,axis);
    hall.visible=false;
    const grain=new Uint8Array(128*128*4);
    let seed=951;
    for(let i=0;i<grain.length;i+=4){
      seed=(Math.imul(seed,1664525)+1013904223)>>>0;
      grain[i]=grain[i+1]=grain[i+2]=221+(seed>>>25)*.265;
      grain[i+3]=255;
    }
    const enamel=new T.DataTexture(grain,128,128);
    enamel.wrapS=enamel.wrapT=T.RepeatWrapping;
    enamel.minFilter=T.LinearMipmapLinearFilter;enamel.magFilter=T.LinearFilter;
    enamel.generateMipmaps=true;enamel.needsUpdate=true;
    const finish=(name,color,roughness,metalness=0,extra={})=>
      new T.MeshStandardMaterial({name,color,roughness,metalness,...extra});
    const white=finish('暖白细砂烤漆',0xfffdf8,.55,0,{map:enamel,roughnessMap:enamel,bumpMap:enamel,bumpScale:.00012});
    const seal=finish('暖灰密封条',0x6a6761,.67);
    const nickel=finish('拉丝镍',0xe9e5d9,.26,.76,{envMapIntensity:1.65});
    const black=finish('哑黑握柄',0x24262a,.42,.23);
    const wood=finish('过道木饰面',0x95613e,.54,0,{map:oak[0],bumpMap:oak[1],bumpScale:.00024});
    const pieces=new Map();
    let parent=root;
    // Geometry is batched by material and moving part, with no per-frame mesh creation.
    function add(material,g,x=0,y=0,z=0){
      if(!pieces.has(parent))pieces.set(parent,new Map());
      const group=pieces.get(parent);
      if(!group.has(material))group.set(material,{v:[],n:[],uv:[],index:[]});
      const b=group.get(material),start=b.v.length/3;
      const {position:p,normal:n,uv}=g.attributes;
      for(let i=0;i<p.count;i++){
        const X=p.getX(i)+x,Y=p.getY(i)+y,Z=p.getZ(i)+z;
        b.v.push(X,Y,Z);b.n.push(n.getX(i),n.getY(i),n.getZ(i));
        if(material===white)b.uv.push((X+Z*.43)/260,(Y+Z*.31)/260);
        else if(material===wood)b.uv.push((Y+Z*.34)/1430,(X+Z*.69)/415);
        else if(material.userData.hallMap)b.uv.push((X+2150)/5200,material.userData.hallMap==='wall'?Y/2800:1-(Z-150)/1900);
        else b.uv.push(uv.getX(i),uv.getY(i));
      }
      if(g.index)for(const index of g.index.array)b.index.push(start+index);
      else for(let i=0;i<p.count;i++)b.index.push(start+i);
      g.dispose();
    }
    function box(mat,x,y,z,width,height,depth){
      add(mat,new T.BoxGeometry(width,height,depth),x,y,z);
    }
    function round(mat,x,y,z,radius,depth){
      add(mat,new T.CylinderGeometry(radius,radius,depth,compact?28:44).rotateX(half),x,y,z);
    }
    const eyeX=215,low=638,high=1800,eyeR=67;
    function slot(r,hole=false){
      const p=hole?new T.Path():new T.Shape();
      p.moveTo(eyeX+r,low);
      p.lineTo(eyeX+r,high);
      p.absarc(eyeX,high,r,0,pi,false);
      p.lineTo(eyeX-r,low);
      p.absarc(eyeX,low,r,pi,2*pi,false);
      p.closePath();
      return p;
    }
    function extrude(mat,shape,z,depth,bevel){
      const g=new T.ExtrudeGeometry(shape,{depth:depth-2*bevel,bevelSize:bevel,
        bevelThickness:bevel,bevelSegments:3,curveSegments:compact?12:20});
      add(mat,g,0,0,z+bevel);
    }
    function slab(mat,x,y,z,width,height,depth,b,cut=false){
      const path=new T.Shape();
      path.moveTo(x+b,y+b);path.lineTo(x+width-b,y+b);
      path.lineTo(x+width-b,y+height-b);path.lineTo(x+b,y+height-b);path.closePath();
      if(cut)path.holes.push(slot(eyeR+b,true));
      extrude(mat,path,z,depth,b);
    }
    function surround(mat,r,inside,z,depth,b){
      const path=slot(r-b);path.holes.push(slot(inside+b,true));
      extrude(mat,path,z,depth,b);
    }

    // Flush room-side reveal, narrow stepped architrave and a stop behind the closed leaf.
    for(const x of [8.5,w-8.5]){
      box(white,x,(h-17)/2,room.wall/2,17,h-17,room.wall);
      box(white,x,(h-17)/2,-5,17,h-17,10);
    }
    for(const x of [-35,w-12])slab(white,x,0,-19,47,h-11,20,1.7);
    box(white,w/2,h-8.5,room.wall/2,w,17,room.wall);
    slab(white,-35,h-11,-19,w+70,46,20,1.6);
    for(const x of [24,w-24]){
      box(white,x,(h-17)/2,59,15,h-17,24);
      box(seal,x,(h-17)/2,45.5,12,h-17,3);
      // Dark reveal visible between the door and the white architrave.
      box(seal,x<w/2?18.8:w-18.8,(h-17)/2,-1,4.4,h-17,3);
    }
    box(white,w/2,h-24,59,w-34,15,24);
    box(seal,w/2,h-24,45.5,w-34,12,3);
    box(seal,w/2,h-18.8,-1,w-34,4.4,3);
    for(const y of [225,1040,h-224]){
      add(nickel,new T.CylinderGeometry(5,5,86,14),axis.x,y,axis.z);
      box(nickel,13,y,0,8,84,6);
    }
    parent=leaf;
    slab(white,21,8,0,w-42,h-29,44,1.65,true);
    // One recessed strip of fluted privacy glass, finished on both faces.
    surround(seal,eyeR+2,eyeR-4,1,42,.6);
    for(const z of [-2.5,40.5])surround(nickel,eyeR+5,eyeR-1,z,6,.9);
    const canvas=document.createElement('canvas');canvas.width=192;canvas.height=384;
    const ctx=canvas.getContext('2d');
    const glow=ctx.createLinearGradient(0,0,0,384);
    for(const [at,col] of [[0,'#b0b9b7'],[.14,'#f5ecdb'],[.51,'#e6e2d8'],[.76,'#bcbbb0'],[1,'#859394']])glow.addColorStop(at,col);
    ctx.fillStyle=glow;ctx.fillRect(0,0,192,384);
    for(let i=0;i<192;i+=12){
      const rib=ctx.createLinearGradient(i,0,i+12,0);
      rib.addColorStop(0,'rgba(23,42,54,.52)');rib.addColorStop(.27,'rgba(76,81,85,.16)');
      rib.addColorStop(.75,'rgba(255,255,251,.62)');rib.addColorStop(1,'rgba(25,41,50,.38)');
      ctx.fillStyle=rib;ctx.fillRect(i,0,12,384);
    }
    const flutes=new T.CanvasTexture(canvas);flutes.colorSpace=T.SRGBColorSpace;flutes.anisotropy=4;
    const glass=finish('竖纹长虹玻璃',0xf3f4ef,.26,.1,{map:flutes,bumpMap:flutes,bumpScale:.001,
      emissive:0xffedcf,emissiveMap:flutes,emissiveIntensity:.17,side:T.DoubleSide});
    const pane=new T.ShapeGeometry(slot(eyeR),24);
    const p=pane.attributes.position;
    for(let i=0;i<p.count;i++)pane.attributes.uv.setXY(i,(p.getX(i)-eyeX+eyeR)/(eyeR*2),(p.getY(i)-low+eyeR)/(high-low+2*eyeR));
    add(glass,pane,0,0,22);

    // Lever and spindle rotate around the same axis on either side.
    for(const face of [-1,1]){
      const z=face===-1?0:44;
      parent=leaf;
      for(const y of [lock.y,lock.y-78]){
        round(seal,lock.x,y,z+face,25,3);
        round(nickel,lock.x,y,z+face*4,24,5);
        round(black,lock.x,y,z+face*7,21.8,3);
      }
      round(nickel,lock.x,lock.y-78,z+face*9,11,4);
      box(black,lock.x,lock.y-78,z+face*12,5,28,6);
      round(nickel,lock.x,lock.y,z+face*10,12,7);
      parent=lever;
      const path=new T.CurvePath(),x=lock.x,y=lock.y;
      const a=new V(x,y,z+face*35),b=new V(x-15,y,z+face*50);
      path.add(new T.LineCurve3(new V(x,y,z+face*12),a));
      path.add(new T.CubicBezierCurve3(a,new V(x,y,z+face*43.3),new V(x-6.7,y,b.z),b));
      path.add(new T.LineCurve3(b,new V(x-132,y,b.z)));
      add(black,new T.TubeGeometry(path,36,10,16));
      add(nickel,new T.CylinderGeometry(10.1,10.1,2,24).rotateZ(half),x-132,y,b.z);
    }
    parent=leaf;
    box(nickel,w-21,lock.y-31,22,1.7,155,24);
    box(black,w-20,lock.y,22,2,23,14);

    // A shallow, enclosed hall is visible only through the open doorway.
    parent=hall;
    const end=1900,wall=finish('过道石灰墙',0xeee1cd,.94,0,{emissive:0x342820});
    const stone=finish('过道石材',0xc5bdb1,.72),paper=finish('版画纸',0xfff8e7,.93);
    const clay=finish('陶红',0xb54c34,.87),blue=finish('靛蓝',0x294760,.88);
    // Bake soft contact shadows and the local pool of light into two small
    // stationary surfaces. The hall adds no real-time lights or shadow passes.
    function hallMap(mat,vertical){
      const c=document.createElement('canvas');c.width=768;c.height=384;
      const g=c.getContext('2d'),depth=vertical?2800:1900;
      g.scale(c.width/5200,c.height/depth);g.translate(2150,0);
      g.fillStyle=vertical?'#fffcf2':'#ded7ce';g.fillRect(-2150,0,5200,depth);
      function shade(x,y,width,height,blur,opacity){
        g.save();g.filter='blur('+blur+'px)';
        g.fillStyle='rgba(49,29,14,'+opacity+')';g.fillRect(x,y,width,height);g.restore();
      }
      if(vertical){
        shade(-2140,2460,5180,500,28,.36);
        shade(-2140,2650,5180,320,9,.4);
        shade(-325,2350,1260,540,19,.51);
        shade(2,918,686,868,4,.49);
        shade(721,0,515,2800,7,.46);
        const light=g.createRadialGradient(855,1150,56,855,1150,840);
        light.addColorStop(0,'#fff3bd');light.addColorStop(.33,'#ffdf9e6b');light.addColorStop(1,'#ffe1a000');
        g.fillStyle=light;g.fillRect(-100,0,2000,2400);
      }else{
        g.fillStyle='#918e86';
        for(let i=-4;i<=4;i++)g.fillRect(i*600,0,3,depth);
        for(let i=0;i<3;i++)g.fillRect(-2150,360+i*600,5200,3);
        shade(-2150,1640,5200,410,16,.56);
        shade(-324,1240,1275,490,17,.64);
        for(const x of [-227,843])shade(x-45,1330,90,310,5,.83);
      }
      mat.map=new T.CanvasTexture(c);mat.map.colorSpace=T.SRGBColorSpace;
      mat.userData.hallMap=vertical?'wall':'floor';
    }
    hallMap(wall,true);hallMap(stone,false);
    box(wall,w/2,1400,end+25,5200,2800,50);
    box(stone,w/2,-26,1100,5200,52,1900);
    box(wall,w/2,2760,1100,5200,50,1900);
    for(const x of [-2110,3010])box(wall,x,1350,1050,80,2700,1850);
    box(wood,w/2,43,end-9,5200,86,18);
    // Recessed geometric print and a slatted panel behind a small bench.
    box(wood,343,1470,end-23,676,862,46);
    box(paper,343,1470,end-47,642,828,5);
    round(clay,324,1585,end-51,206,4,64);
    box(blue,249,1342,end-55,264,384,5);
    for(let i=0;i<5;i++)box(seal,404+i*30,1342,end-55,10,384,5);
    box(seal,962,1380,end-21,438,2760,43);
    for(let i=0;i<15;i++)box(wood,758+i*29,1380,end-54,23,2760,25);
    const opal=finish('过道壁灯',0xffebbd,.45,0,{emissive:0xffd191,emissiveIntensity:1.8});
    round(black,868,1650,end-76,62,32);
    add(opal,new T.SphereGeometry(78,22,14),868,1650,end-166);
    box(wood,308,405,end-255,1210,48,345);
    box(blue,308,456,end-255,1188,54,330);
    for(const x of [-227,843]){
      box(black,x,197,end-255,30,394,304);
      box(wood,x,197,end-255,34,394,255);
    }
    const surfaces=[];
    for(const [group,batches] of pieces){
      for(const [mat,b] of batches){
        const g=new T.BufferGeometry();
        if(group===leaf||group===lever){
          const base=group===leaf?axis:lock;
          for(let i=0;i<b.v.length;i+=3){
            b.v[i]-=base.x;b.v[i+1]-=base.y;b.v[i+2]-=base.z;
          }
        }
        g.setAttribute('position',new T.Float32BufferAttribute(b.v,3));
        g.setAttribute('normal',new T.Float32BufferAttribute(b.n,3));
        g.setAttribute(mat===wood?'uv1':'uv',new T.Float32BufferAttribute(b.uv,2));
        g.setIndex(b.index);
        const mesh=new T.Mesh(g,mat);
        mesh.name=mat.name;
        if(group!==hall){
          mesh.castShadow=mesh.receiveShadow=true;
          mesh.userData.entryDoor=true;surfaces.push(mesh);
        }
        group.add(mesh);
      }
    }
    // Preserve a stable double-tap target as the leaf turns edge-on.
    const opening=new T.Mesh(new T.PlaneGeometry(w-34,h-17),
      new T.MeshBasicMaterial({side:T.DoubleSide,visible:false}));
    opening.position.set(w/2,(h-17)/2,room.wall-1);
    opening.name='门洞点选区';opening.userData.entryDoor=true;
    root.add(opening);surfaces.push(opening);
    const bounds=new T.Box3(new V((door.x-95)/1000,0,(room.depth-w-50)/1000),
      new V((door.x+w+38)/1000,(h+40)/1000,(room.depth+room.wall)/1000));
    const hx=(door.x+axis.x)/1000,hz=(room.depth+axis.z)/1000;
    let openness=0,goal=0,velocity=0,motion=null;
    const smooth=t=>t*t*(3-2*t);
    const unit=t=>Math.max(0,Math.min(1,t));
    function toggle(now){
      goal=1-goal;
      const release=goal===1&&openness===0;
      const duration=Math.max(230,(goal?1020:910)*Math.sqrt(Math.abs(goal-openness)));
      motion={from:openness,last:now,elapsed:release?-130:0,duration,velocity,release,pressed:lever.rotation.z};
      if(release)window.CET_SOUND?.play('entryLatch');
      return Boolean(goal);
    }
    function tick(now,reduced){
      if(!motion)return false;
      const {from,duration,release,pressed}=motion;
      // Loading shaders or resuming a background tab must not skip the whole swing.
      motion.elapsed+=Math.min(145,Math.max(0,now-motion.last));
      motion.last=Math.max(now,motion.last);
      const t=reduced?1:unit(motion.elapsed/duration);
      // Hermite easing retains angular velocity if a second double tap reverses the swing.
      const v=motion.velocity*duration;
      openness=unit(from+(goal-from)*smooth(t)+v*t*(1-t)*(1-t));
      velocity=((goal-from)*6*t*(1-t)+v*(1-4*t+3*t*t))/duration;
      leaf.rotation.y=half*openness;
      const push=release?smooth(unit((motion.elapsed+130)/120))*(1-smooth(unit(t/.32))):0;
      lever.rotation.z=t===1?0:push*.34+pressed*(1-smooth(unit(t/.25)));
      hall.visible=openness>0;
      root.updateMatrixWorld(true);
      window.CET_SOUND?.entryMotion?.(Math.abs(velocity)*650);
      if(t===1){
        if(!goal&&from>0)window.CET_SOUND?.play('entryShut');
        motion=null;velocity=0;
      }
      return true;
    }
    // At full opening this is the actual footprint, including clearance for the lever.
    const openBounds=[door.x+6,room.depth-w+15,86,w-15];
    function inSwing(x,z){
      const dx=x-hx,dz=hz-z;
      return dx>-.12&&dz>-.1&&Math.hypot(dx,dz)<(w+90)/1000;
    }
    return {root,surfaces,bounds,toggle,tick,inSwing,openBounds,
      get angle(){return leaf.rotation.y;},get moving(){return !!motion;},get isOpen(){return !!goal;},
      actionLabel:()=>goal?'双击关闭房门':'双击打开房门'};
  }
  window.CET_BAUHAUS_DOOR={create};
})();
