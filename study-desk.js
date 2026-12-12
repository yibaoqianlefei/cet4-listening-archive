(() => {
  'use strict';

  function dressDesk(T, desk) {
    const mat=(color,roughness=.72,metalness=0)=>new T.MeshStandardMaterial({color,roughness,metalness});
    const pencilWood=mat(0xe0d5bc,.93),graphite=mat(0x171c20,.38);
    const aluminium=mat(0xb9bfc0,.32,.52);
    const ceramic=new T.MeshPhysicalMaterial({color:0x65847b,roughness:.24,clearcoat:.38,clearcoatRoughness:.2});
    const canvasMap=(w,h,draw)=>{
      const c=document.createElement('canvas');c.width=w;c.height=h;draw(c.getContext('2d'),w,h);
      const t=new T.CanvasTexture(c);t.colorSpace=T.SRGBColorSpace;t.anisotropy=4;return t;
    };
    function add(name,geo,material,x,y,z,parent=desk){
      const mesh=new T.Mesh(geo,material);
      mesh.name=name;mesh.position.set(x,y,z);mesh.castShadow=mesh.receiveShadow=true;parent.add(mesh);
      return mesh;
    }
    function box(name,w,h,d,x,y,z,material,parent){return add(name,new T.BoxGeometry(w,h,d),material,x,y,z,parent);}
    function cylinder(name,rt,rb,h,x,y,z,material){return add(name,new T.CylinderGeometry(rt,rb,h,30),material,x,y,z);}
    function rounded(w,h,r){
      const s=new T.Shape(),a=-w/2,b=-h/2,c=w/2,d=h/2;
      s.moveTo(a+r,b);s.lineTo(c-r,b);s.quadraticCurveTo(c,b,c,b+r);s.lineTo(c,d-r);s.quadraticCurveTo(c,d,c-r,d);
      s.lineTo(a+r,d);s.quadraticCurveTo(a,d,a,d-r);s.lineTo(a,b+r);s.quadraticCurveTo(a,b,a+r,b);return s;
    }
    function slab(name,w,h,d,r,x,y,z,material){
      const g=new T.ExtrudeGeometry(rounded(w,h,r),{depth:d,bevelEnabled:true,bevelThickness:.0008,bevelSize:.0008,bevelSegments:2,curveSegments:6});
      return add(name,g,material,x,y,z);
    }
    const surface=.75;
    const monitorX=-.075;
    // Map the front and top faces in model units, independent of their original UVs.
    function planar(geometry,w,h,top=false){
      const {position:p,uv}=geometry.attributes;
      for(let i=0;i<p.count;i++)uv.setXY(i,.5+p.getX(i)/w,.5+(top?-p.getZ(i):p.getY(i))/h);
      return geometry;
    }
    function finish(map,roughness,metalness=0){
      return new T.MeshStandardMaterial({map,roughness,metalness});
    }
    function plate(w,d,h,r){
      return new T.ExtrudeGeometry(rounded(w-.0016,d-.0016,r),{depth:h-.0016,bevelEnabled:true,
        bevelThickness:.0008,bevelSize:.0008,bevelSegments:1,curveSegments:4})
        .translate(0,0,-(h-.0016)/2).rotateX(-Math.PI/2);
    }
    add('显示器底座',plate(.169,.108,.007,.006),aluminium,monitorX,surface+.0035,-.133);
    const stem=box('显示器支架',.056,.115,.013,monitorX,.807,-.168,aluminium);stem.rotation.x=.13;
    slab('显示器铝框',.443,.29,.013,.011,monitorX,.971,-.16,aluminium);
    slab('屏幕黑边',.439,.258,.002,.009,monitorX,.985,-.146,graphite);
    const glass=canvasMap(256,128,(c,w,h)=>{
      const g=c.createLinearGradient(0,0,w,h);
      for(const [at,color] of [[0,'#44505c'],[.29,'#303944'],[.31,'#252e37'],[.63,'#161f28'],[1,'#10171c']])g.addColorStop(at,color);
      c.fillStyle=g;c.fillRect(0,0,w,h);
      c.transform(1,0,-.38,1,32,0);c.fillStyle='#c0d6e70e';
      for(let i=0;i<3;i++)c.fillRect(i*28,-8,26,101);
    });
    // The bevel projects 0.8 mm beyond the bezel. Seat the glass in front of it.
    const screen=finish(glass,.23,.24);
    add('息屏玻璃',planar(new T.ShapeGeometry(rounded(.428,.247,.006)),.428,.247),screen,monitorX,.985,-.14295);
    const kb=add('键盘底板',plate(.302,.107,.009,.006),aluminium,monitorX,.7545,.094);
    const keyRows=[
      'esc 1 2 3 4 5 6 7 8 9 0 - = back',
      'tab Q W E R T Y U I O P [ ] /',
      'caps A S D F G H J K L ; ’ enter',
      'shift Z X C V B N M , . ? shift',
      'ctrl alt cmd _ cmd alt ← ↑ ↓ →'
    ];
    const keyPos=[],keyUV=[],keyIndices=[];
    // One indexed mesh and a shared legend atlas for every key, including the bevels.
    const compact=matchMedia('(any-pointer:coarse)').matches;
    const legends=canvasMap(compact?768:1024,compact?288:384,(c,w,h)=>{
      c.scale(w/302,h/107);c.translate(151,53.5);
      c.fillStyle='#858886';c.fillRect(-151,-54,302,108);
      c.textAlign='center';c.textBaseline='middle';
      keyRows.forEach((row,i)=>{
        const words=row.split(' ');
        const weights=words.map(s=>s==='_'?5.4:s==='shift'?2.35:s==='caps'||s==='enter'?1.85:s.length>1?1.38:1);
        const unit=293/weights.reduce((a,b)=>a+b,0);
        let x=-146.5;
        words.forEach((word,j)=>{
          const dx=unit*weights[j],z=i*20-40,a=x+dx/2;
          const base=keyPos.length/3;
          for(const [inset,y] of [[.6,4.45],[1.35,8.25],[2,9]]){
            for(const [sx,sz] of [[-1,-1],[-1,1],[1,1],[1,-1]]){
              const u=a+sx*(dx/2-inset),v=z+sz*(10-inset);
              keyPos.push(u*.001,y*.001,v*.001);
              keyUV.push(.5+u/302,.5-v/107);
            }
          }
          for(const ring of [base,base+4])for(let k=0;k<4;k++){
            const m=ring+k,n=ring+(k+1)%4;
            keyIndices.push(m,n,n+4,m,n+4,m+4);
          }
          keyIndices.push(base+8,base+9,base+10,base+8,base+10,base+11);
          c.fillStyle=word==='esc'?'#a9614d':word.length>1?'#c3cbc4':'#f0eee3';
          c.beginPath();c.roundRect(x+1.3,z-8.7,dx-2.6,17.4,1.7);c.fill();
          c.fillStyle=word==='esc'?'white':'#303c3c';
          c.font=word.length>1?'bold 4px Arial':'bold 6px Arial';
          if(word!=='_')c.fillText(word,a,z+.4);
          x+=dx;
        });
      });
    });
    const keys=new T.BufferGeometry();
    keys.setAttribute('position',new T.Float32BufferAttribute(keyPos,3));
    keys.setAttribute('uv',new T.Float32BufferAttribute(keyUV,2));
    keys.setIndex(keyIndices);keys.computeVertexNormals();
    add('低键程键帽',keys,finish(legends,.62),0,0,0,kb).castShadow=false;
    const shell=new T.SphereGeometry(1,24,10,0,Math.PI*2,0,Math.PI/2);
    const vertices=shell.attributes.position;
    for(let i=0;i<vertices.count;i++){
      const z=vertices.getZ(i);
      vertices.setXYZ(i,vertices.getX(i)*.028*(1+.075*z),vertices.getY(i)*.018*(1+.23*z),z*.045);
    }
    shell.computeVertexNormals();
    const mouseSkin=canvasMap(128,192,(c,w,h)=>{
      c.fillStyle='#e2e1d9';c.fillRect(0,0,w,h);
      c.fillStyle='#626764';c.fillRect(63,0,2,78);
      c.fillStyle='#353c39';c.beginPath();c.roundRect(55,34,18,43,9);c.fill();
      c.fillStyle='#9eaaa1';c.fillRect(58,128,12,3);
    });
    const mouse=add('鼠标',planar(shell,.056,.09,true),finish(mouseSkin,.49),.145,.751,.096);
    const wheel=add('滚轮',new T.CylinderGeometry(.008,.008,.005,14),graphite,0,.009,-.018,mouse);
    wheel.rotation.z=Math.PI/2;
    // Batch only books which share an owner. A movable set keeps its own pivot.
    function volumes(name,books,binders=false){
      const count=books.length,cell=64;
      const atlas=canvasMap(cell*count,384,(c,w,h)=>{
        let seed=74;
        const noise=()=>((seed=Math.imul(1664525,seed)+1013904223>>>0)/4294967296);
        books.forEach(({color},i)=>{
          c.save();c.translate(i*cell,0);
          c.fillStyle=color;c.fillRect(0,0,cell,h);
          for(let y=0;y<h;y+=2){
            c.fillStyle='rgba(255,245,218,'+noise()*.105+')';c.fillRect(0,y,cell,1);
          }
          const sheen=c.createLinearGradient(0,0,cell,0);
          for(const [at,alpha] of [[0,.42],[.07,.09],[.14,.24],[.2,0],[.86,0],[1,.33]])sheen.addColorStop(at,'rgba(32,18,10,'+alpha+')');
          c.fillStyle=sheen;c.fillRect(0,0,cell,h);
          c.fillStyle='#ceaf77';
          for(const v of [48,54,h-52])c.fillRect(9,v,46,2);
          if(binders){
            c.fillStyle='#f0e6cf';c.fillRect(14,76,36,155);
            c.fillStyle='#485047';c.textAlign='center';c.font='bold 21px Georgia';c.fillText('0'+(i+1),32,128);
            c.fillRect(19,140,26,1);
            c.fillStyle='#a28f66';for(let j=0;j<3;j++)c.fillRect(20,188+j*9,24,1);
            for(const [r,fill] of [[15,'#42372c'],[13,'#d1b680'],[10,'#201f1a']]){
              c.fillStyle=fill;c.beginPath();c.arc(32,310,r,0,Math.PI*2);c.fill();
            }
          }else{
            c.font='bold 17px Georgia';c.textAlign='center';c.fillText('VOL.',32,105);c.fillText('0'+(i+1),32,132);
          }
          c.restore();
        });
        c.fillStyle='#ded2b6';c.fillRect(0,h-12,w,12);
      });
      const positions=[],normals=[],uv=[],indices=[];
      const unit=new T.BoxGeometry();
      function panel(x,y,z,w,h,d,column,pages=false){
        const {position:p,normal:n,uv:base}=unit.attributes;
        const offset=positions.length/3;
        for(let k=0;k<p.count;k++){
          positions.push(x+p.getX(k)*w,y+p.getY(k)*h,z+p.getZ(k)*d);
          normals.push(n.getX(k),n.getY(k),n.getZ(k));
          const front=n.getZ(k)>.9&&!pages;
          uv.push((column+(front?.025+.95*base.getX(k):.18))/count,
            pages?.014:front?.037+.96*base.getY(k):.89);
        }
        for(const index of unit.index.array)indices.push(index+offset);
      }
      books.forEach(({x,y,z,w,h,d},i)=>{
        panel(x,y+h/2,z-.002,w-.004,h-.005,d-.008,i,true);
        for(const side of [-1,1])panel(x+side*(w-.002)/2,y+h/2,z,.002,h,d,i);
        panel(x,y+h/2,z+d/2-.003,w,h,.006,i);
      });
      unit.dispose();
      const geo=new T.BufferGeometry();
      for(const [key,array,dim] of [['position',positions,3],['normal',normals,3],['uv',uv,2]])
        geo.setAttribute(key,new T.Float32BufferAttribute(array,dim));
      geo.setIndex(indices);
      add(name,geo,finish(atlas,.81),0,0,0);
    }
    const shelf=[];
    let bx=-.628;
    for(let i=0;i<9;i++){
      const w=[.034,.029,.044,.026,.039][i%5],h=[.214,.235,.222,.201,.231,.208][i%6];
      shelf.push({x:bx+w/2,y:.353,z:-.139,w,h,d:.159+(i%3)*.01,
        color:['#8f7454','#655340','#9c845f','#626858','#a68b70','#786653'][i%6]});
      bx+=w+.002;
    }
    volumes('架上精装书',shelf);
    const weave=canvasMap(128,128,ctx=>{
      ctx.fillStyle='#573e2d';ctx.fillRect(0,0,128,128);
      for(let j=0;j<16;j++)for(let i=0;i<16;i++){
        const x=i*8,y=j*8,over=(i+j)%2;
        ctx.fillStyle=over?'#936e4e':'#79593d';ctx.fillRect(x+1,y+1,over?7:5,over?5:7);
        ctx.fillStyle=over?'#a6825d':'#95714f';ctx.fillRect(x+1,y+1,over?6:1,over?1:6);
      }
    });weave.wrapS=weave.wrapT=T.RepeatWrapping;weave.repeat.set(2.2,1.25);
    const fiber=new T.MeshStandardMaterial({map:weave,roughness:.93}),rim=mat(0x674c36,.79);
    box('编织收纳盒',.277,.156,.169,.018,.431,-.142,fiber);
    box('藤编盒盖',.281,.01,.174,.018,.514,-.142,rim);
    box('盒盖编织面',.271,.002,.164,.018,.52,-.142,fiber);
    box('提手背衬',.061,.014,.003,.018,.483,-.056,rim);
    box('提手槽',.048,.006,.003,.018,.484,-.054,graphite);
    const speakerOutline=[[.001,0],[.037,0],[.043,.007],[.045,.025],[.045,.089],[.041,.102],[.035,.106],[.001,.106]];
    const meshCloth=canvasMap(512,192,(c,w,h)=>{
      c.fillStyle='#504f47';c.fillRect(0,0,w,h);
      for(let y=0;y<h;y+=4)for(let x=0;x<w;x+=6){
        const u=x+(y%8?3:0);
        c.fillStyle='#b6afa0';c.fillRect(u,y,5,3);
        c.fillStyle='#ded8c8';c.fillRect(u,y,4,1);
      }
    });
    const fabric=finish(meshCloth,.93);
    const grille=new T.LatheGeometry(speakerOutline.map(([x,y])=>new T.Vector2(x,y)),32);
    for(let i=0;i<grille.attributes.position.count;i++){
      grille.attributes.uv.setY(i,grille.attributes.position.getY(i)/.106);
    }
    add('桌面音箱',grille,fabric,.263,surface,-.168);
    const controls=canvasMap(128,128,(c,w,h)=>{
      c.fillStyle='#333c3c';c.fillRect(0,0,w,h);
      c.strokeStyle='#656c66';c.lineWidth=3;c.beginPath();c.arc(64,64,60,0,Math.PI*2);c.stroke();
      c.fillStyle='#eae9d9';c.font='bold 21px Arial';c.textAlign='center';c.fillText('−    •    +',64,70);
      c.fillStyle='#b7e2ce';c.fillRect(58,99,12,3);
    });
    add('音箱顶盖',planar(new T.CylinderGeometry(.034,.035,.003,32),.07,.07,true),finish(controls,.42),.263,surface+.106,-.168);
    volumes('桌上资料夹 1',['#955f43','#b78e60','#66796d','#465b57'].map((color,i)=>({
      x:.42+i*.041,y:surface,z:-.15,w:.039,h:.253+(i===3?.008:0),d:.176,color
    })),true);
    // A turned ceramic cup with an actual interior, lip and loop handle.
    const cupProfile=[[.001,0],[.027,0],[.032,.006],[.041,.066],[.040,.069],[.036,.069],[.031,.018],[.001,.016]];
    const saucer=[[0,0],[.037,0],[.054,.005],[.058,.009],[.057,.011],[.049,.009],[.035,.006],[0,.006]];
    add('陶瓷杯碟',new T.LatheGeometry(saucer.map(p=>new T.Vector2(...p)),32),mat(0xe4ddcb,.28),-.44,.75,.094);
    add('陶杯',new T.LatheGeometry(cupProfile.map(([x,y])=>new T.Vector2(x,y)),36),ceramic,-.44,.756,.094);
    const handle=add('杯把',new T.TorusGeometry(.022,.004,8,24),ceramic,-.401,.793,.094);handle.scale.y=.81;
    const roast=canvasMap(128,128,(c,w,h)=>{
      const g=c.createRadialGradient(62,65,30,64,64,64);
      for(const [t,color] of [[0,'#472719'],[.7,'#502c1e'],[.89,'#78432a'],[.97,'#d9a866'],[1,'#75422b']])g.addColorStop(t,color);
      c.fillStyle=g;c.fillRect(0,0,w,h);
      c.fillStyle='#deac73';
      for(let i=0;i<55;i++){
        const a=i*.43,r=58+3*Math.sin(i*47);
        c.beginPath();c.arc(64+Math.cos(a)*r,64+Math.sin(a)*r,1+.72*Math.cos(i),0,Math.PI*2);c.fill();
      }
    });
    add('咖啡',planar(new T.CircleGeometry(.0354,36).rotateX(-Math.PI/2),.071,.071,true),finish(roast,.16),-.44,.8135,.094);
    cylinder('笔筒',.031,.025,.077,-.572,.789,-.14,ceramic);
    cylinder('笔筒内口',.026,.026,.002,-.572,.828,-.14,graphite);
    for(let i=0;i<5;i++){
      const pen=cylinder('铅笔 '+i,.0024,.0024,.105,-.572+(i-2)*.007,.846,-.14+Math.sin(i)*.009,mat(i%2?0x75614b:0xb3956a));
      pen.rotation.z=(2-i)*.09;
      const tip=add('削尖木芯',new T.ConeGeometry(.0024,.008,6),pencilWood,0,.0565,0,pen);
      add('石墨笔尖',new T.ConeGeometry(.0008,.003,6),graphite,0,.003,0,tip);
    }
  }

  async function install(room,renderer,plan){
    const T=window.THREE;
    const bytes=Uint8Array.from(atob(window.CET_DESK_MODEL),c=>c.charCodeAt(0));
    const packed=new Response(new Blob([bytes]).stream().pipeThrough(new DecompressionStream('deflate')));
    const desk=new T.ObjectLoader().parse(await packed.json());
    const urls=window.CET_DESK_FINISHES,loader=new T.TextureLoader();
    const [grain,detail]=await Promise.all([loader.loadAsync(urls.oak),loader.loadAsync(urls.detail)]);
    grain.colorSpace=T.SRGBColorSpace;
    for(const t of [grain,detail]){
      t.wrapS=t.wrapT=T.RepeatWrapping;t.anisotropy=Math.min(8,renderer.capabilities.getMaxAnisotropy());
    }
    const lacquerGrain=new T.DataTexture(Uint8Array.from(atob(urls.lacquer),c=>c.charCodeAt(0)),64,64,T.RedFormat);
    lacquerGrain.wrapS=lacquerGrain.wrapT=T.RepeatWrapping;lacquerGrain.repeat.set(54,192);
    lacquerGrain.magFilter=T.LinearFilter;lacquerGrain.minFilter=T.LinearMipmapLinearFilter;
    lacquerGrain.generateMipmaps=true;lacquerGrain.needsUpdate=true;
    const finishes={
      oak:new T.MeshPhysicalMaterial({map:grain,color:0xf1ede4,roughness:.86,roughnessMap:detail,bumpMap:detail,
        bumpScale:.00027,clearcoat:.11,clearcoatRoughness:.53}),
      lacquer:new T.MeshPhysicalMaterial({color:0xe3d6cb,roughness:.58,clearcoat:.14,clearcoatRoughness:.48,
        bumpMap:lacquerGrain,bumpScale:.000036}),
      metal:new T.MeshStandardMaterial({color:0xa6a5a0,metalness:.80,roughness:.34})
    };
    desk.traverse(m=>{if(m.isMesh)m.material=finishes[m.userData.finish];});
    dressDesk(T,desk);
    const [x,z,depth,width]=plan.items.desk;
    desk.position.set((x+depth/2)/1000,0,(z+width/2)/1000);desk.rotation.y=-Math.PI/2;
    room.add(desk);
    return desk;
  }
  // Keep the wood UVs and the live contact map independent. Only the room uses the latter.
  function tabletop(desk){
    const T=window.THREE,top=desk.getObjectByName('frame-top');
    const surface=document.createElement('canvas');
    const mobile=matchMedia('(any-pointer:coarse)').matches;
    surface.width=mobile?384:512;surface.height=mobile?168:224;
    const ctx=surface.getContext('2d'),texture=new T.CanvasTexture(surface);
    texture.channel=1;
    texture.colorSpace=T.NoColorSpace;
    texture.anisotropy=2;
    // The model already has grain along the long edge, including the edge banding.
    top.material=new T.MeshStandardMaterial({
      map:top.material.map,color:0xe5dbd1,roughness:.69,aoMap:texture,aoMapIntensity:.86
    });
    const {position,normal}=top.geometry.attributes;
    const coords=new Float32Array(position.count*2);
    for(let i=0;i<position.count;i++){
      if(normal.getY(i)>.6){
        coords[2*i]=.5+position.getX(i)/1.4;
        coords[2*i+1]=.5-position.getZ(i)/.6;
      }
    }
    top.geometry.setAttribute('uv1',new T.BufferAttribute(coords,2));
    let previous;
    const point=new T.Vector3();
    return items=>{
      const host=items.find(i=>i.id==='desk').placement;
      if(!host)return;
      const props=items.filter(({placement:p})=>p?.support==='desk'&&!p.layer);
      const signature=JSON.stringify([host,...props.map(i=>[i.id,i.placement])]);
      if(previous===signature)return;
      previous=signature;
      ctx.setTransform(surface.width/1400,0,0,surface.height/600,surface.width/2,surface.height/2);
      ctx.fillStyle='#fff';ctx.fillRect(-700,-300,1400,600);
      for(const {id,placement:p,width,depth} of props){
        desk.worldToLocal(point.set(p.x/1000,.75,p.z/1000));
        ctx.save();ctx.translate(point.x*1000,point.z*1000);ctx.rotate((p.turn-host.turn-1)*Math.PI/2);
        const [w,d]=id==='monitor'?[108,169]:[width,depth];
        const round=['mouse','cup','pens','speaker','vase','deskLamp'].includes(id);
        if(id==='deskLamp')ctx.translate(53,-35);
        for(const [pad,alpha] of [[1,.32],[4,.24],[9,.16],[15,.105],[22,.075],[32,.04]]){
          ctx.globalAlpha=alpha;ctx.fillStyle='#000';ctx.beginPath();
          if(round)ctx.ellipse(0,0,(id==='deskLamp'?75:w/2)+pad,(id==='deskLamp'?75:d/2)+pad,0,0,Math.PI*2);
          else ctx.roundRect(-w/2-pad,-d/2-pad,w+2*pad,d+2*pad,pad+3);
          ctx.fill();
        }
        ctx.restore();
      }
      texture.needsUpdate=true;
    };
  }
  window.CET_STUDY_DESK={install,tabletop};
})();
