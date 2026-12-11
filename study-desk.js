(() => {
  'use strict';

  function dressDesk(T, desk) {
    const mat=(color,roughness=.72,metalness=0)=>new T.MeshStandardMaterial({color,roughness,metalness});
    const cream=mat(0xded8c7),paper=mat(0xe0d5bc,.93),graphite=mat(0x272924,.45);
    const aluminium=mat(0xc3beb3,.33,.49),brass=mat(0xb6a47e,.48,.54);
    const ceramic=new T.MeshPhysicalMaterial({color:0xb6aaa0,roughness:.36,clearcoat:.22});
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
    // Screen and keyboard sit on the same physical top datum as the storage accessories.
    const monitorX=-.075;
    box('显示器底座',.169,.007,.108,monitorX,surface+.0035,-.133,aluminium);
    const stem=box('显示器支架',.056,.115,.013,monitorX,.807,-.168,aluminium);stem.rotation.x=.13;
    slab('显示器铝框',.443,.29,.013,.011,monitorX,.971,-.16,aluminium);
    slab('屏幕黑边',.439,.258,.002,.009,monitorX,.985,-.146,graphite);
    const screen=new T.MeshPhysicalMaterial({color:0x101414,roughness:.26,metalness:.18,clearcoat:.30,clearcoatRoughness:.28});
    add('息屏玻璃',new T.ShapeGeometry(rounded(.428,.247,.006)),screen,monitorX,.985,-.1435);
    const kb=box('键盘底板',.302,.009,.107,monitorX,.7545,.094,aluminium);
    const keys=[];
    for(let row=0;row<5;row++){
      const count=row===4?9:16;
      for(let col=0;col<count;col++){
        const space=row===4 && col===4,w=space?.113:.0154;
        const x=row===4?(col<4?-.136+col*.018:space?-.008:.066+(col-5)*.018):-.136+col*.018;
        keys.push([x,.007,-.04+row*.019,w]);
      }
    }
    const caps=new T.InstancedMesh(new T.BoxGeometry(1,.004,.015),cream,keys.length);
    const matrix=new T.Matrix4();
    keys.forEach(([x,y,z,w],i)=>{matrix.makeScale(w,1,1).setPosition(x,y,z);caps.setMatrixAt(i,matrix);});
    caps.name='低键程键帽';caps.receiveShadow=true;kb.add(caps);
    const mouse=add('鼠标',new T.SphereGeometry(1,24,12,0,Math.PI*2,0,Math.PI/2),cream,.145,.751,.096);
    mouse.scale.set(.028,.018,.045);
    const spinePalette=[0x8f7454,0x655340,0x9c845f,0x626858,0xa68b70,0x786653];
    function book(name,x,y,z,w,h,d,cover,number){
      const owner=new T.Group();owner.name=name;owner.position.set(x,y,z);desk.add(owner);
      box('书芯',w-.004,h-.005,d-.008,0,h/2,-.002,paper,owner);
      for(const side of [-1,1])box('精装封板',.002,h,d,side*(w-.002)/2,h/2,0,cover,owner);
      box('布面书脊',w,h,.006,0,h/2,d/2-.003,cover,owner);
      for(const v of [.14,.80,.83])box('书脊压线',w*.74,.0014,.001,0,h*v,d/2+.0003,brass,owner);
      if(number%3===0)box('书签',w*.68,.026,.001,0,h*.67,d/2+.0004,paper,owner);
    }
    let bx=-.628;
    for(let i=0;i<9;i++){
      const w=[.034,.029,.044,.026,.039][i%5],h=[.214,.235,.222,.201,.231,.208][i%6];
      book('架上精装书 '+(i+1),bx+w/2,.353,-.139,w,h,.159+(i%3)*.01,mat(spinePalette[i%6]),i);bx+=w+.002;
    }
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
    add('桌面音箱',new T.LatheGeometry(speakerOutline.map(([x,y])=>new T.Vector2(x,y)),36),
      mat(0xb5ae9f,.85),.263,surface,-.168);
    cylinder('音箱顶盖',.034,.035,.003,.263,surface+.106,-.168,cream);
    const folders=[0xb39160,0xc3a474,0x9f805a,0x747768];
    folders.forEach((color,i)=>{
      const x=.42+i*.041,h=.253+(i===3?.008:0);
      book('桌上资料夹 '+(i+1),x,surface,-.15,.039,h,.176,mat(color),1);
      box('资料夹纸签',.02,.079,.001,x,surface+h*.64,-.0605,cream);
      const hole=cylinder('指孔铜圈',.009,.009,.0018,x,surface+.041,-.0605,brass);hole.rotation.x=Math.PI/2;
      const dark=cylinder('指孔',.006,.006,.002,x,surface+.041,-.059,graphite);dark.rotation.x=Math.PI/2;
    });
    const reader=new T.Group();
    reader.name='四级复习 · 书桌讲义';
    reader.position.set(.421,surface,.118);
    desk.add(reader);
    // Repeat a small woven tile in the cover's metre-based extruded UVs.
    const linen=canvasMap(64,64,(ctx,w,h)=>{
      ctx.fillStyle='#d4d1be';ctx.fillRect(0,0,w,h);
      for(let y=0;y<h;y+=4)for(let x=0;x<w;x+=4){
        const warp=((x+y)%8)===0;
        ctx.fillStyle=warp?'#f2efe3':'#b4b3a4';ctx.fillRect(x,y,warp?3:2,warp?2:3);
      }
    });
    linen.wrapS=linen.wrapT=T.RepeatWrapping;linen.repeat.set(95,95);
    const cloth=new T.MeshStandardMaterial({color:0x465845,map:linen,bumpMap:linen,bumpScale:.00008,roughness:.86});
    const cover=add('圆角亚麻布精装封底',new T.ExtrudeGeometry(rounded(.268,.181,.003),{
      depth:.0028,bevelEnabled:true,bevelSize:.0006,bevelThickness:.00045,bevelSegments:2,curveSegments:5
    }),cloth,0,.0006,0,reader);
    cover.rotation.x=-Math.PI/2;
    const tape=new T.Shape();
    tape.moveTo(-.0055,.018);tape.lineTo(.0055,.018);tape.lineTo(.0055,-.020);
    tape.lineTo(0,-.016);tape.lineTo(-.0055,-.020);tape.closePath();
    const silk=new T.MeshPhysicalMaterial({color:0x984837,roughness:.66,sheen:.45,sheenColor:0xc38e71,sheenRoughness:.65,map:linen});
    const bookmark=add('织带书签 · 燕尾端',new T.ExtrudeGeometry(tape,{depth:.00045,bevelEnabled:false}),silk,.075,.004,.085,reader);
    bookmark.rotation.x=-Math.PI/2;
    const cutTex=canvasMap(256,96,(ctx,w,h)=>{
      ctx.fillStyle='#eadfc9';ctx.fillRect(0,0,w,h);
      for(let y=1;y<h;y+=3){
        ctx.strokeStyle=y%4===0?'#baad94':'#d3c7b0';
        ctx.beginPath();ctx.moveTo(0,y);ctx.quadraticCurveTo(w*.55,y+.9*Math.sin(y),w,y+.5);ctx.stroke();
      }
    });
    const edge=new T.MeshStandardMaterial({map:cutTex,roughness:.96});
    const paperFiber=canvasMap(160,160,(ctx,w,h)=>{
      ctx.fillStyle='#eeeae2';ctx.fillRect(0,0,w,h);
      let seed=57;
      function random(){seed=(Math.imul(1664525,seed)+1013904223)>>>0;return seed/4294967296;}
      for(let i=0;i<1500;i++){
        ctx.fillStyle=i%2?'#beb9ac':'#fffdf7';ctx.fillRect(random()*w,random()*h,.6+random()*1.8,.7);
      }
    });
    paperFiber.wrapS=paperFiber.wrapT=T.RepeatWrapping;paperFiber.repeat.set(3,4);
    const pageWidth=512,pageHeight=680;
    const rows=['词句练习','默写考试','速查本','待复习','写作范文'];
    const rowLeft=47,rowRight=452,rowHeight=70,firstRow=277,ruleOffset=14;
    for(const side of [-1,1]){
      const width=.129,depth=.171;
      const crown=x=>.0085*Math.sin(Math.PI*(.5+side*x/width))*Math.exp(-1.5*(.5+side*x/width));
      const block=new T.BoxGeometry(width,.007,depth,24,1,1);
      const verts=block.attributes.position;
      for(let i=0;i<verts.count;i++)if(verts.getY(i)>0)verts.setY(i,verts.getY(i)+crown(verts.getX(i)));
      block.computeVertexNormals();
      add('弧面书芯与分层切口',block,[edge,edge,paper,paper,edge,edge],side*width/2,.0073,0,reader);
      const tex=canvasMap(pageWidth,pageHeight,(ctx,w,h)=>{
        ctx.fillStyle='#f6edd9';ctx.fillRect(0,0,w,h);
        const shadow=ctx.createLinearGradient(side<0?w:0,0,side<0?w-48:48,0);
        shadow.addColorStop(0,'#c1b49e');shadow.addColorStop(.42,'#e6dbc5');shadow.addColorStop(1,'#f6edd9');
        ctx.fillStyle=shadow;ctx.fillRect(side<0?w-48:0,0,48,h);
        // Fine uncoated stock: keep fibres in the paper, underneath the ink.
        for(let j=0;j<14500;j++){
          const x=(j*179+Math.floor(j/97)*13)%w,y=(j*137+Math.floor(j/89)*31)%h;
          ctx.fillStyle=j%3?'rgba(137,111,72,.10)':'rgba(255,253,241,.46)';
          ctx.fillRect(x,y,j%4+1,1);
        }
        ctx.fillStyle='#293b31';ctx.font='24px Georgia';ctx.fillText('CET 4  /  STUDY GUIDE',44,64);
        ctx.fillRect(44,83,424,2);
        ctx.font='bold 57px SimSun,serif';
        if(side<0){
          ctx.fillText('四级复习',44,220);ctx.fillText('考前急救',44,294);
          ctx.fillStyle='#884634';ctx.fillRect(46,342,84,5);
          ctx.fillStyle='#4c463b';ctx.font='26px SimSun,serif';ctx.fillText('翻译讲义 · 梁伟考研英语',44,415);
        }else{
          ctx.fillText('目 录',44,194);
          ctx.font='bold 34px SimSun,serif';
          rows.forEach((title,i)=>{
            const y=firstRow+i*rowHeight;
            const writing=i===rows.length-1;
            ctx.fillStyle=writing?'#884634':'#34483b';
            ctx.fillText(title,rowLeft,y);
            if(writing)ctx.fillText('›',rowRight-18,y);
            ctx.fillStyle='#cbbfa7';ctx.fillRect(rowLeft,y+ruleOffset,rowRight-rowLeft,1);
          });
        }
        ctx.fillStyle='#34483b';ctx.font='21px Georgia';ctx.fillText(side<0?'1':'2',side<0?46:446,629);
      });
      const geo=new T.PlaneGeometry(width,depth,24,1);
      geo.rotateX(-Math.PI/2);
      const pos=geo.attributes.position;
      for(let i=0;i<pos.count;i++){
        pos.setY(i,.011+crown(pos.getX(i)));
      }
      geo.computeVertexNormals();
      const page=add('讲义印刷页',geo,new T.MeshStandardMaterial({map:tex,bumpMap:paperFiber,bumpScale:.00006,roughness:.93}),side*width/2,0,0,reader);
      if(side>0){
        const bottom=firstRow+(rows.length-1)*rowHeight+ruleOffset;
        // Plane UVs start at the lower edge, unlike the printed texture's coordinates.
        page.userData.writingRow=[rowLeft/pageWidth,1-bottom/pageHeight,rowRight/pageWidth,1-(bottom-rowHeight)/pageHeight];
      }
    }
    reader.traverse(mesh=>{if(mesh.isMesh)mesh.userData.translationBook=true;});
    // A turned ceramic cup with an actual interior, lip and loop handle.
    const cupProfile=[[.001,0],[.027,0],[.032,.006],[.041,.066],[.040,.069],[.036,.069],[.031,.018],[.001,.016]];
    cylinder('陶瓷杯碟',.058,.048,.006,-.44,.753,.094,cream);
    add('陶杯',new T.LatheGeometry(cupProfile.map(([x,y])=>new T.Vector2(x,y)),36),ceramic,-.44,.756,.094);
    const handle=add('杯把',new T.TorusGeometry(.022,.004,8,24),ceramic,-.401,.793,.094);handle.scale.y=.81;
    cylinder('咖啡',.035,.035,.001,-.44,.813,.094,mat(0x35251c,.25));
    cylinder('笔筒',.031,.025,.077,-.572,.789,-.14,ceramic);
    cylinder('笔筒内口',.026,.026,.002,-.572,.828,-.14,graphite);
    for(let i=0;i<5;i++){
      const pen=cylinder('铅笔 '+i,.0024,.0024,.105,-.572+(i-2)*.007,.846,-.14+Math.sin(i)*.009,mat(i%2?0x75614b:0xb3956a));
      pen.rotation.z=(2-i)*.09;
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
  window.CET_STUDY_DESK={install};
})();
