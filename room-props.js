(() => {
  'use strict';
  // Dimensions are conservative envelopes in mm. The inventory itself needs no WebGL resources.
  const catalog=[
    ['guitar','原声吉他','文体','云杉面板与玫瑰木琴桥','六弦 · 挂墙或平放',392,119,1008,.12,-.32],
    ['racket','羽毛球拍','文体','碳纤维拍框与缠带手柄','直立或平放',224,38,664,.12,.38],
    ['shuttle','羽毛球','文体','羽片与包皮软木球头','16 片羽裙',68,68,89,.26,-.28],
    ['pen','金属签字笔','文具','滚花黄铜与黑色烤漆','台面或抽屉',146,14,16,.45,-.27],
    ['folio','构成艺术','图书','布面精装与米色书纸','单册 · 平放',164,224,28,.93,-.32],
    ['volumes','设计文库','图书','亚麻书脊与硬质函套','五册 · 立放',150,164,226,.23,-.44],
    ['bird','胡桃木小鸟','装饰','雕刻胡桃木与黄铜','台面或层板',156,72,118,.19,-.46],
    ['clock','圆形座钟','日用','象牙白烤漆与拉丝钢','台面或层板',130,64,148,.13,.32],
    ['aloe','青瓷多肉','装饰','青瓷釉与砂砾土','台面或层板',126,126,148,.38,-.4]
  ].map(([id,label,type,finish,rule,width,depth,height,pitch,yaw])=>({
    id,label,type,finish,rule,width,depth,height,pitch,yaw,
    kind:id==='guitar'?'wall':id==='racket'?'floor':'surface'
  }));
  const icons={
    guitar:'<path fill="#cc894a" d="M27 28C17 16 15 29 14 32C-2 41 17 56 25 46Q27 40 32 38Q38 34 32 30Z"/><path stroke="#56372a" stroke-width="4" d="M24 36L45 9"/><path stroke="#90512e" stroke-width="7" d="M42 12l5-7"/><circle fill="#39291c" cx="24" cy="35" r="4"/><path d="M13 39l7 6"/>',
    racket:'<g transform="rotate(36 30 27)"><ellipse cx="30" cy="17" rx="12" ry="15" fill="#faf5dc" stroke="#205476" stroke-width="3"/><path stroke="#99a8a6" d="M24 6v22M30 3v28M36 6v22M21 10h18M19 17h22M21 24h18"/><path stroke-width="2" d="M30 32v17"/><path stroke="#b44029" stroke-width="6" d="M30 42v11"/></g>',
    shuttle:'<path fill="#f6f4ec" d="M21 19L10 45Q30 52 50 45L39 19"/><path d="M24 19L20 46M30 19v28M36 19l4 27M16 32h28M14 37h32"/><path fill="#fff7ec" d="M20 19V15a10 10 0 0120 0v4Z"/><path stroke="#285440" stroke-width="4" d="M21 19h18"/>',
    pen:'<g transform="rotate(-36 30 27)"><path fill="#252c31" d="M10 23h44v8H10z"/><path fill="#d1a45f" d="M3 27l11-4h10v8H14z"/><path stroke="#d6bb86" stroke-width="2" d="M35 20h16v5"/></g>',
    folio:'<path fill="#c74e31" d="M12 5h35v44H12z"/><path d="M16 5v44M20 12h15"/><circle cx="29" cy="32" r="10" fill="#f7e2af" stroke="none"/><path fill="#24344a" d="M25 39h19V20Z"/>',
    volumes:'<path fill="#2b3d4e" d="M7 8h46v38H7z"/><path stroke-width="8" stroke-linecap="butt" stroke="#c57942" d="M13 10v34M30 10v34"/><path stroke="#ebdeba" stroke-width="7" stroke-linecap="butt" d="M22 10v34M39 10v34"/><path stroke="#a8392b" stroke-width="7" stroke-linecap="butt" d="M47 10v34"/><path stroke="#fff3cf" d="M10 34h40"/>',
    bird:'<path stroke="#a47b37" stroke-width="3" d="M25 33v14m8-15v15M18 48h22"/><path fill="#845539" d="M3 18L14 21Q27 13 36 19C39 4 52 8 51 16L58 19L49 20Q44 42 21 35L3 18Z"/><circle cx="45" cy="14" r="2" fill="#171f26"/>',
    clock:'<path d="M20 42l-4 6M40 42l4 6" stroke-width="4"/><circle cx="30" cy="24" r="19" fill="#fff6e1" stroke-width="3"/><path stroke-width="3" d="M22 17l8 7 11-9"/><path stroke="#bd4128" d="M30 24l3 14"/>',
    aloe:'<path fill="#518376" d="M29 33Q9 33 5 14Q18 14 24 22Q19 9 29 4Q41 10 35 23Q43 12 55 13Q51 30 29 33Z"/><path fill="#9dc4b6" d="M12 28h36l-5 18Q29 54 17 46Z"/>'
  };
  const everyday=window.CET_ROOM_EVERYDAY;
  catalog.push(...everyday.catalog);
  Object.assign(icons,everyday.icons);
  // Small batches use a colour per vertex, so hardware, strings and inlays
  // of the same finish share one draw call. Only build on first use.
  const T=window.THREE,pi=Math.PI,V=(...a)=>new T.Vector3(...a);
  const materials=new Map();
  function print(w,h,draw,grain=0){
    const canvas=document.createElement('canvas');canvas.width=w;canvas.height=h;
    const c=canvas.getContext('2d',{willReadFrequently:!!grain});draw(c);
    if(grain){
      let seed=1729;
      const data=c.getImageData(0,0,w,h),p=data.data;
      for(let i=0;i<p.length;i+=4){
        seed=(Math.imul(seed,1664525)+1013904223)>>>0;
        const v=(seed/4294967296-.5)*grain;
        p[i]+=v;p[i+1]+=v;p[i+2]+=v;
      }
      c.putImageData(data,0,0);
    }
    const map=new T.CanvasTexture(canvas);map.colorSpace=T.SRGBColorSpace;map.anisotropy=4;
    return map;
  }
  function material(key){
    if(typeof key!=='string')return key;
    if(materials.has(key))return materials.get(key);
    const params={vertexColors:true,roughness:.72};
    if(key==='steel')Object.assign(params,{metalness:.82,roughness:.29});
    if(key==='lacquer')Object.assign(params,{metalness:.16,roughness:.29});
    if(key==='wood'){
      const map=print(512,256,c=>{
        c.fillStyle='#f9ead7';c.fillRect(0,0,512,256);
        for(let i=-30;i<550;i++){
          c.fillStyle='rgba(96,48,12,'+(.08+.068*Math.sin(i*1.64)+.035*Math.cos(i*.19))+')';
          for(let y=0;y<256;y++){
            const u=2*pi*y/256;
            c.fillRect(i+3*Math.sin(u+i*.03)+1.3*Math.sin(u*2+i*.048),y,1.15,1);
          }
        }
      },9);
      map.wrapS=map.wrapT=T.RepeatWrapping;
      Object.assign(params,{map,roughness:.44,bumpMap:map,bumpScale:.00016});
    }
    const m=new T.MeshStandardMaterial(params);
    materials.set(key,m);return m;
  }
  function build(model,definition){
    const batches=new Map(),up=V(0,1,0);
    function add(g,color,key='matte'){
      const m=material(key),tint=new T.Color(color);
      if(!batches.has(m))batches.set(m,{points:[],uv:[],normal:[],colors:[],indices:[]});
      const b=batches.get(m),offset=b.points.length/3;
      const {position:p,normal:n,uv}=g.attributes;
      for(let i=0;i<p.count;i++){
        const x=p.getX(i),y=p.getY(i),z=p.getZ(i);
        b.points.push(x*.001,y*.001,z*.001);b.normal.push(n.getX(i),n.getY(i),n.getZ(i));
        b.colors.push(tint.r,tint.g,tint.b);
        if(key==='wood')b.uv.push((x+z*.47)/320,(y+z*.6)/520);
        else b.uv.push(uv?.getX(i)||0,uv?.getY(i)||0);
      }
      for(let i=0;i<(g.index?.count??p.count);i++)b.indices.push(offset+(g.index?g.index.getX(i):i));
      g.dispose();
    }
    function box(x,y,z,w,h,d,c,k){add(new T.BoxGeometry(w,h,d).translate(x,y,z),c,k);}
    function oval(x,y,z,a,b,d,c,k,tilt=0){
      add(new T.SphereGeometry(1,24,14).scale(a,b,d).rotateZ(tilt).translate(x,y,z),c,k);
    }
    function rod(a,b,r,c,k,end=r,steps=12){
      const A=V(...a),B=V(...b),mid=A.clone().lerp(B,.5);
      const g=new T.CylinderGeometry(end,r,B.distanceTo(A),steps);
      g.applyQuaternion(new T.Quaternion().setFromUnitVectors(up,B.sub(A).normalize()));
      add(g.translate(...mid.toArray()),c,k);
    }
    function wire(points,r,c,k,n=24){
      const path=new T.CatmullRomCurve3(points.map(p=>V(...p)));
      add(new T.TubeGeometry(path,n,r,7),c,k);
    }
    function lathe(profile,c,k,segments=40){
      add(new T.LatheGeometry(profile.map(p=>new T.Vector2(...p)),segments),c,k);
    }
    function label(g,map){
      add(g,0xffffff,new T.MeshStandardMaterial({map,roughness:.7}));
    }
    const black=0x202329,ivory=0xfff1ce,chrome=0xe1e5eb,brass=0xd8a25b;
    const {id}=definition;
    const ring=(x,y,z,r,t,c,k)=>add(new T.TorusGeometry(r,t,7,64).translate(x,y,z),c,k);
    const disc=(x,y,z,r,h,c,k)=>rod([x,y,z-h/2],[x,y,z+h/2],r,c,k,r,56);
    if(everyday.icons[id])everyday.build(id,{T,add,box,oval,rod,wire,lathe,ring,disc,print,label});
    if(id==='guitar'){
      // Steel-string auditorium body with separate soundboard, hollow rosette and bound edge.
      const shape=new T.Shape();
      shape.moveTo(0,68);
      shape.bezierCurveTo(-140,68,-203,128,-193,218);
      shape.bezierCurveTo(-185,307,-101,320,-130,381);
      shape.bezierCurveTo(-182,476,-98,540,0,540);
      shape.bezierCurveTo(98,540,182,476,130,381);
      shape.bezierCurveTo(101,320,185,307,193,218);
      shape.bezierCurveTo(203,128,140,68,0,68);
      const hole=new T.Path();hole.absarc(0,371,49,0,pi*2,false);shape.holes.push(hole);
      function plate(z,d,size,c,k){
        add(new T.ExtrudeGeometry(shape,{depth:d,bevelSegments:2,bevelSize:size,
          bevelThickness:size,curveSegments:12}).translate(0,0,z),c,k);
      }
      plate(-48,94,2,0x773c28,'wood');
      plate(-50,2,1,ivory);plate(46,3,1,ivory);plate(49,2,.5,0xfec772,'wood');
      disc(0,371,-46,50,2,0x2e170e);
      for(const [r,t,c] of [[49,.9,0x392322],[53,.9,0x573119],[57,2.4,0x603923],[57,.6,ivory],[62,.9,black]]){
        ring(0,371,51.4,r,t,c);
      }
      const guard=new T.Shape();guard.moveTo(64,382);
      guard.bezierCurveTo(116,406,84,341,121,304);
      guard.bezierCurveTo(153,261,55,260,37,287);
      guard.bezierCurveTo(11,313,67,305,64,382);
      add(new T.ShapeGeometry(guard).translate(0,0,52),0x522520,'wood');
      // Neck, heel, fretboard and geared tuners.
      oval(0,528,5,34,56,45,0x814325,'wood');
      rod([0,520,30],[0,921,30],28,0x995132,'wood',20,24);
      box(0,679,54,54,466,8,0x3d2318,'wood');
      for(const sign of [-1,1])box(sign*27,679,54,1,465,7,ivory);
      for(let f=1;f<=20;f++){
        const y=263+649*2**(-f/12);
        rod([-27,y,58],[27,y,58],.95,chrome,'steel');
        if([3,5,7,9,12,15,17,19].includes(f)){
          for(const x of f===12?[-10,10]:[0])disc(x,y+(y-263)*.03,58.1,3,.5,ivory);
        }
      }
      box(0,913,55,54,5,12,ivory);
      const head=new T.Shape();
      head.moveTo(-23,916);head.lineTo(-38,954);head.lineTo(-34,1071);
      head.quadraticCurveTo(0,1054,34,1071);head.lineTo(38,954);head.lineTo(23,916);
      add(new T.ExtrudeGeometry(head,{depth:19,bevelSize:2,bevelThickness:2,bevelSegments:2}).translate(0,0,32),0x542b1e,'wood');
      add(new T.OctahedronGeometry(10).scale(.7,1.25,.15).translate(0,1040,54),ivory);
      box(0,256,55,151,28,9,0x60331d,'wood');
      box(0,249,59,83,23,5,0x44251c,'wood');
      box(0,263,62,73,4,5,ivory);
      for(let i=0;i<6;i++){
        const n=i-2.5,s=Math.sign(n),x=s*23,y=949+(2.5-Math.abs(n))*39;
        disc(x,y,56,7,7,chrome,'steel');disc(x,y,60,3.7,13,brass,'steel');
        box(x,y,26,16,22,10,chrome,'steel');
        rod([x,y,26],[s*50,y,26],2.5,chrome,'steel');
        oval(s*51,y,26,5,11,7,chrome,'steel');
        disc(n*11,245,62,3,3,ivory);disc(n*11,245,64,1,1,black);
        const path=[[n*11,245,64],[n*11,264,65],[n*8.3,913,62],[x,y,63]];
        for(let j=1;j<path.length;j++)rod(path[j-1],path[j],.68-i*.079,i<4?brass:chrome,'steel',.68-i*.079,6);
      }
      // Flush keyhole plate on the back. No separate rack travels with the guitar.
      disc(0,494,-51.3,10,.6,brass,'steel');
      disc(0,492,-51.7,4,.4,black);
    }
    if(id==='racket'){
      const blue=0x14568a,lime=0xe3ee4a,cy=552;
      lathe([[0,31],[16.5,31],[18,32.5],[18,39],[15,45],[12.5,184],[0,184]],0x26333a);
      const helix=[];
      for(let i=0;i<=144;i++){
        const t=i/144,a=24*pi*t,r=15.15-2.4*t;
        helix.push([Math.cos(a)*r,45+138*t,Math.sin(a)*r]);
      }
      wire(helix,.67,0x64717a,'matte',192);
      lathe([[0,180],[14,180],[14,192],[12,198],[6,222],[4,225],[4,411],[0,411]],blue,'lacquer');
      for(const y of [184,189,346,390])rod([0,y,0],[0,y+3,0],y<200?14.2:4.24,lime);
      const edge=a=>[104*Math.cos(a),cy+136*Math.sin(a),0];
      function arc(a,b,r,c,n){
        const line=[];for(let i=0;i<=n;i++)line.push(edge(a+(b-a)*i/n));
        wire(line,r,c,'lacquer',n);
      }
      arc(0,2*pi,5.35,blue,88);
      for(const a of [.37,pi-.6,pi+1,2*pi-1.23]){
        arc(a,a+.23,5.62,lime,10);arc(a+.25,a+.3,5.6,ivory,5);
      }
      wire([[-14,416,0],[0,415,0],[14,416,0]],6,blue,'lacquer');
      rod([0,397,0],[0,416,0],5.2,blue,'lacquer',8);
      for(let axis=0;axis<2;axis++){
        const count=axis?11:10;
        for(let j=-count;j<=count;j++){
          const t=j/(count+1),v=Math.sqrt(1-t*t);
          const a=axis?[104*v,cy+136*t,.39]:[104*t,cy+136*v,-.39];
          const b=axis?[-104*v,cy+136*t,.39]:[104*t,cy-136*v,-.39];
          rod(a,b,.48,0xfff6d9,'matte',.48,5);
          for(const [x,y] of [a,b])rod([x,y,-5.7],[x,y,5.7],1.48,black,'matte',1.48,7);
        }
      }
    }
    if(id==='shuttle'){
      lathe([[0,60],[12,60],[13,62],[13,73],[12,78],[9,82],[5,84.6],[0,85.5]],0xfaf4e6);
      lathe([[13,61],[13.25,61],[13.25,66],[13,66]],0x1b493c,'lacquer');
      for(let i=0;i<16;i++){
        const a=i*pi/8;
        const point=(s,u=0)=>{const r=10+21*s+u*.31;
          return [r*Math.sin(a)+u*Math.cos(a),62*(1-s),r*Math.cos(a)-u*Math.sin(a)]};
        rod(point(0),point(.975),.86,0xe2d2b3,'matte',.33,7);
        const pos=[],indices=[];
        for(let j=0;j<=12;j++){
          const t=j/12,s=.36+.64*t,w=7.35*Math.sin(Math.pow(t,.74)*pi)**.39;
          for(const f of [-1,0,1])pos.push(...point(s,f*w));
          const k=3*j;
          if(j)for(const l of [k,k+1])indices.push(l-3,l,l+1,l-3,l+1,l-2,l-3,l+1,l,l-3,l-2,l+1);
          if(j%2 && j<11)for(const side of [-1,1])rod(point(s-.042),point(s,side*w),.12,0xd6cbb3,'matte',.055,4);
        }
        // Keep distinct front and back normals on the fine vanes.
        const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(pos,3));g.setIndex(indices);
        const faces=g.toNonIndexed();faces.computeVertexNormals();add(faces,i%3?0xfff9ec:0xf5eee1);g.dispose();
      }
      for(const y of [41,49])for(const dy of [-.6,.6]){
        add(new T.TorusGeometry(10+21*(1-y/62),.58,6,48).rotateX(pi/2).translate(0,y+dy,0),0xede1cd);
      }
    }
    if(id==='pen'){
      const shaft=(x,b,r,r2,c,k='steel')=>rod([x,5.6,0],[b,5.6,0],r,c,k,r2,24);
      shaft(-72,-69,.32,.9,chrome);shaft(-69,-58,1.5,5,brass);
      shaft(-58,-27,5,5,0xad7737);
      for(let s of [-1,1])for(let j=0;j<24;j++){
        const line=[];
        for(let i=0;i<=14;i++){
          const a=j*pi/12+s*i*.25;
          line.push([-58+31*i/14,5.6+5.04*Math.sin(a),5.04*Math.cos(a)]);
        }
        wire(line,.14,0xf4c87b,'steel',14);
      }
      shaft(-27,58,5.6,5.6,0x16252b,'lacquer');
      for(const x of [-27,33,56])shaft(x,x+1.6,5.72,5.72,brass);
      shaft(58,65,5.6,4.4,black,'lacquer');shaft(65,72,3.6,3.6,brass);
      wire([[57,10,0],[56,13,0],[49,14,0],[26,13,0],[23,11.5,0]],1.12,brass,'steel');
      oval(24,11.7,0,2.1,1.2,1.7,brass,'steel');
    }
    if(id==='folio'||id==='volumes'){
      const navy='#192f44',cream='#f7e8c6',red='#b94326';
      const pages=(w,h,vertical)=>print(w,h,c=>{
        c.fillStyle='#f6e7cd';c.fillRect(0,0,w,h);
        c.fillStyle='#77533744';
        for(let i=1;i<(vertical?w:h);i+=2+(i%3)){
          if(vertical)c.fillRect(i,0,.65,h);else c.fillRect(0,i,w,.65);
        }
      },14);
      if(id==='folio'){
        const rust=0xb63e23;
        box(0,14,0,155,21,216,0xeee0c7);
        for(const y of [1.6,26])box(0,y,0,162,3.2,222,rust);
        box(-78,14,0,6.1,27,222,0x912f1d);
        rod([-79,14,-111],[-79,14,111],2.4,0xa43824);
        label(new T.PlaneGeometry(155,21).translate(0,14,108.1),pages(256,96,false));
        label(new T.PlaneGeometry(216,21).rotateY(pi/2).translate(77.6,14,0),pages(256,96,false));
        const cover=print(512,704,c=>{
          c.fillStyle=red;c.fillRect(0,0,512,704);
          c.fillStyle='#64261266';c.fillRect(17,0,7,704);
          c.fillStyle=cream;c.font='bold 68px Arial';c.fillText('FORM',52,98);
          c.font='bold 28px sans-serif';c.fillText('构 成 艺 术',56,149);
          c.font='21px Arial';c.fillText('I   /   01',397,67);
          c.fillRect(54,184,410,3);
          c.beginPath();c.arc(200,397,147,0,pi*2);c.fill();
          c.fillStyle=navy;c.beginPath();c.moveTo(69,572);c.lineTo(455,248);c.lineTo(455,572);c.fill();
          c.fillStyle='#e29f38';c.fillRect(321,285,41,315);
          c.fillStyle=cream;c.font='bold 16px Arial';c.fillText('STUDIES  IN  SHAPE     •     1919  –  1933',55,658);
        },24);
        label(new T.PlaneGeometry(162,222).rotateX(-pi/2).translate(0,27.7,0),cover);
      }else{
        const shell=0x233346;
        for(const s of [-1,1])box(72*s,113,0,5,226,164,shell);
        for(const y of [2.5,223.5])box(0,y,0,141,5,164,shell);
        box(0,113,-79,142,217,5,shell);
        const colors=[red,cream,navy,'#e3a237','#577c72'];
        const names=['构成','色彩','建筑','家具','字体'];
        const atlas=print(640,1024,c=>{
          for(let i=0;i<5;i++){
            c.save();c.translate(128*i,0);
            c.fillStyle=colors[i];c.fillRect(0,0,128,1024);
            c.fillStyle=[1,3].includes(i)?navy:cream;
            c.font='bold 48px Arial';c.fillText('0'+(i+1),37,100);
            c.fillRect(24,139,80,4);
            c.font='bold 49px sans-serif';c.fillText(names[i][0],39,257);c.fillText(names[i][1],39,323);
            c.beginPath();c.arc(64,888,18,0,pi*2);c.fill();
            c.translate(80,431);c.rotate(pi/2);c.font='bold 29px Arial';c.fillText('DESIGN    /    SERIES',0,0);
            c.restore();
          }
        },22);
        const printMat=new T.MeshStandardMaterial({map:atlas,roughness:.8});
        const paper=new T.MeshStandardMaterial({map:pages(128,256,true),roughness:.9});
        for(let i=0;i<5;i++){
          const x=(i-2)*27.5,z=80-i%3*1.3;
          box(x,112,1,22.5,208,149,0xf4e9cf);
          for(const s of [-1,1])box(x+s*12.2,112,1,2.4,214,154,colors[i]);
          box(x,112,z-2,26,214,3.8,colors[i]);
          const panel=new T.PlaneGeometry(26.5,214,10,1);
          const {position,uv}=panel.attributes;
          for(let j=0;j<uv.count;j++){
            const f=uv.getX(j);position.setZ(j,1.95*Math.sin(pi*f));
            uv.setX(j,(i+.015+.97*f)/5);
          }
          panel.computeVertexNormals();add(panel.translate(x,112,z),0xffffff,printMat);
          add(new T.PlaneGeometry(22.5,149).rotateX(-pi/2).translate(x,216.1,1),0xffffff,paper);
        }
      }
    }
    if(id==='bird'){
      const walnut=0x915634;
      for(const x of [-17,7]){
        rod([x,1.7,0],[x,45,0],1.55,brass,'steel');
        rod([x,1.7,-15],[x,1.7,15],1.65,brass,'steel');
      }
      oval(-8,56,0,51,32,33,walnut,'wood',.14);
      oval(31,83,0,24,28,25,0x965832,'wood',-.29);
      rod([-74,76,0],[-37,58,0],4,0x68391e,'wood',20);
      rod([48,85,0],[76,81,0],8.3,brass,'steel',.55,20);
      for(const s of [-1,1]){
        oval(39,91,s*22,3.7,3.7,2.2,black,'lacquer');
        oval(-14,58,s*24,34,17,10,0x754022,'wood',-.18);
      }
    }
    if(id==='clock'){
      for(const s of [-1,1]){
        rod([s*43,3,0],[s*31,39,0],4,chrome,'steel');
        rod([s*43,3,-22],[s*43,3,22],3,black);
      }
      disc(0,82,-2,64,51,0xeadfc6,'lacquer');
      disc(0,82,-28,46,4,0x243246);
      disc(0,82,-31,8,2,brass,'steel');
      ring(0,82,23,61,3.2,chrome,'steel');ring(0,82,24,57,1.3,black);
      const dial=print(512,512,c=>{
        c.fillStyle='#f6f2e3';c.fillRect(0,0,512,512);c.translate(256,256);
        c.fillStyle='#1a2b3b';c.textAlign='center';c.textBaseline='middle';
        for(let i=0;i<60;i++){
          c.rotate(pi/30);c.fillRect(i%5?-1.5:-4,-244,i%5?3:8,i%5?10:24);
        }
        c.font='bold 42px Arial';
        for(let i=1;i<=12;i++)c.fillText(String(i),188*Math.sin(i*pi/6),-188*Math.cos(i*pi/6));
        c.font='17px Arial';c.fillText('Q U A R T Z',0,99);
      },5);
      label(new T.CircleGeometry(57,64).translate(0,82,24.2),dial);
      for(const [angle,len,w,z,c] of [[1.06,35,6,25.4,black],[-1.04,48,4,27,black],[-2.91,55,1.3,28.5,0xc8361b]]){
        add(new T.BoxGeometry(w,len+8,1.3).translate(0,len/2-4,0).rotateZ(angle).translate(0,82,z),c);
      }
      disc(0,82,29,4,5,0xb63824,'lacquer');
    }
    if(id==='aloe'){
      lathe([[0,0],[32,0],[32,4],[38,5],[44,14],[49,38],[50,61],[52,63],[52,67],[49,69],[46,68],[45,53],[0,53]],0x80ab9d,'lacquer');
      lathe([[0,55],[45,55],[45,61],[0,62]],0x513c2c);
      for(let i=0;i<99;i++){
        const a=i*2.4,r=Math.sqrt(i)*4.15;
        add(new T.IcosahedronGeometry(2.6+(i%4)*.55).scale(1,.7,1.2).translate(r*Math.cos(a),62,r*Math.sin(a)),
          [0x9b754c,0xcaaf81,0xe3c69b,0x755641][i%4]);
      }
      // Rosette with fleshy, tapered leaves and warm blush on the tips.
      for(let i=0;i<34;i++){
        const t=i/34,angle=i*2.4,reach=60*(1-t)**.74,h=20+61*t;
        const g=new T.SphereGeometry(1,12,14),p=g.attributes.position;
        for(let j=0;j<p.count;j++){
          const u=(p.getY(j)+1)/2;
          p.setXYZ(j,p.getX(j)*16*(1-.53*t)*(1.4-u),u*h-9*Math.sin(pi*u)+p.getZ(j)*6,
            reach*u-p.getZ(j)*5*t);
        }
        g.rotateY(angle).translate(0,64,0);g.computeVertexNormals();
        add(g,new T.Color(0x376858).lerp(new T.Color(0xa3bd79),.8*t+.18*(i%2)));
      }
    }
    for(const [m,b] of batches){
      const g=new T.BufferGeometry();
      for(const [name,data,size] of [['position',b.points,3],['normal',b.normal,3],['color',b.colors,3],['uv',b.uv,2]]){
        g.setAttribute(name,new T.Float32BufferAttribute(data,size));
      }
      g.setIndex(b.indices);
      if(id==='guitar')g.translate(0,-.066,-.0073);
      if(id==='racket')g.translate(0,-.031,0);
      const mesh=new T.Mesh(g,m);
      mesh.name=definition.label+' · '+(m.map?'纹理':m.metalness>.5?'金属':'主体');
      mesh.castShadow=mesh.receiveShadow=true;
      mesh.userData.layoutItem=id;
      model.add(mesh);
    }
  }
  // Only geometry and per-item finishes belong to this prop. The common
  // wood, steel, lacquer and matte materials can still be in the room.
  function release(model){
    const shared=new Set(materials.values());
    for(const mesh of model.children){
      mesh.geometry.dispose();
      if(shared.has(mesh.material))continue;
      mesh.material.map?.dispose();
      mesh.material.dispose();
    }
    model.clear();
  }
  window.CET_ROOM_PROPS={catalog,icons,build,release};
})();
