(() => {
  'use strict';
  // Dimensions in mm. Build the meshes and print textures only when an item is used.
  const catalog=[
    ['desktop','台式电脑套装','数码','雾蓝主机、显示器、键盘和鼠标','整套移动 · 建议使用空书桌',760,390,401,.36,-.20],
    ['tower','电脑主机','数码','雾蓝金属机箱与散热格栅','地面或台面',164,304,342,.31,-.62],
    ['phone','智能手机','数码','钛灰边框与双摄镜头','屏幕朝上或翻面',76,154,10,1.15,-.24],
    ['tablet','平板电脑','数码','雾蓝铝壳与窄边玻璃','横屏平放或翻面',250,174,8,1.03,-.23],
    ['laptop','笔记本电脑','数码','银色铝壳、黑色键帽与触控板','开盖 · 桌面',322,270,208,.46,-.39],
    ['camera','复古相机','数码','银色机身与黑色蒙皮','定焦镜头 · 台面或层板',129,94,85,.28,-.49],
    ['earbuds','无线耳机','数码','白瓷色耳机与充电盒','开盖 · 台面或抽屉',68,60,49,.57,-.44],
    ['radio','便携收音机','数码','胡桃木外壳与织物面网','台面或层板',186,80,116,.27,-.45],
    ['thermos','保温杯','日用','海松绿杯身与拉丝钢盖','台面或层板',74,74,236,.24,-.32],
    ['tissue','抽纸盒','日用','桦木盖与暖白盒身','台面或层板',208,122,137,.43,-.57],
    ['glasses','圆框眼镜','日用','玳瑁色镜框与金色镜腿','折叠 · 台面或抽屉',144,61,17,.98,-.27],
    ['pump','洗手液','日用','琥珀色瓶身与黑色压泵','台面或层板',74,100,184,.28,-.52],
    ['keys','钥匙串','日用','黄铜钥匙与红色皮牌','台面或抽屉',106,76,10,1.04,-.36],
    ['perfume','香水瓶','日用','烟蓝玻璃与黄铜瓶颈','台面或层板',78,44,106,.32,-.45],
    ['journal','线圈手账','文具','靛蓝封面与黄铜双线圈','台面或抽屉',158,212,20,.99,-.39]
  ].map(([id,label,type,finish,rule,width,depth,height,pitch,yaw])=>({
    id,label,type,finish,rule,width,depth,height,pitch,yaw,kind:id==='tower'?'floor':'surface'
  }));

  const screen='<rect x="0" y="0" width="40" height="26" rx="2" fill="#203349"/><path d="M2 2h36v22H2z" fill="#8fbdbd"/><circle cx="26" cy="10" r="6" fill="#fbc451" stroke="none"/><path d="M2 23V9l19 14 17-8v8" fill="#bb492d" stroke="none"/>';
  const pc='<rect width="13" height="32" rx="2" fill="#637e92"/><path d="M3 11v18m3-18v18m3-18v18"/><circle cx="9" cy="5" r="1.5" fill="#f8bb4f"/>';
  const icons={
    desktop:'<g transform="translate(2 9)">'+screen+'</g><g transform="translate(45 9)">'+pc+'</g><path d="M17 35v5h10v-5M5 42h28l2 5H3z" fill="#e5e5dc"/><ellipse cx="40" cy="44" rx="3" ry="4" fill="#faf0df"/>',
    tower:'<g transform="translate(20 3) scale(1.5)">'+pc+'</g>',
    phone:'<rect x="18" y="3" width="24" height="48" rx="5" fill="#233448"/><rect x="20" y="6" width="20" height="42" rx="4" fill="#bf592e"/><circle cx="30" cy="33" r="10" fill="#f1ad45"/><path d="M27 9h6M26 45h8"/>',
    tablet:'<g transform="translate(4 10) scale(1.3)">'+screen+'</g>',
    laptop:'<g transform="translate(10 6)">'+screen+'</g><path fill="#bcc6c9" d="M10 32h40l7 13H3z"/><path d="M13 35h34m-36 3h38m-23 4h8"/>',
    camera:'<rect x="5" y="14" width="50" height="32" rx="4" fill="#363737"/><path d="M5 20v-6h17l3-5h12l3 5h15v6Z" fill="#dfdfd1"/><circle cx="31" cy="31" r="13" fill="#cbc6b7"/><circle cx="31" cy="31" r="9" fill="#26364a"/><circle cx="28" cy="28" r="3" fill="#9dc3c4"/>',
    earbuds:'<rect x="10" y="7" width="40" height="18" rx="9" fill="#d1d7da"/><path d="M16 30V18a5 5 0 1 1 7 5v7m21 0V18a5 5 0 1 0-7 5v7" fill="#fff"/><path fill="#fffef6" d="M9 26h42q0 21-12 21H21Q9 47 9 26Z"/><path d="M28 34h4"/>',
    radio:'<rect x="3" y="11" width="54" height="34" rx="4" fill="#99532e"/><path d="M7 15h46v26H7z" fill="#ead8b0"/><circle cx="20" cy="28" r="10" fill="#876d51"/><path d="M35 20h14"/><circle cx="42" cy="32" r="6" fill="#fef7df"/>',
    thermos:'<rect x="20" y="10" width="20" height="41" rx="5" fill="#34645c"/><rect x="21" y="3" width="18" height="11" rx="2" fill="#e0d7bd"/><path d="M20 17h20m-20 28h20"/>',
    tissue:'<path d="M6 24h48v22H6Z" fill="#fff4dc"/><path d="M5 22h50v6H5z" fill="#cb955f"/><path d="M25 23L16 9l10 3 9-7 8 6-8 12Z" fill="white"/>',
    glasses:'<g fill="#abc6ca" stroke="#59341e" stroke-width="3"><circle cx="16" cy="30" r="12"/><circle cx="44" cy="30" r="12"/><path d="M28 27q2-3 4 0M3 27L10 12h9m38 15-7-15h-9" fill="none"/></g>',
    pump:'<rect x="18" y="17" width="24" height="34" rx="7" fill="#995024"/><path d="M18 28h24v15H18z" fill="#faf2d3"/><path d="M27 17v-7h6v7M30 10V5h14" stroke-width="3"/>',
    keys:'<circle cx="20" cy="15" r="10" fill="none" stroke-width="3"/><path d="M19 23l-9 21 6 3 3-6 4 1 1-6-3-1 4-10Z" fill="#d7a045"/><path d="M30 15l22 18-12 13-19-22Z" fill="#bc4727"/>',
    perfume:'<rect x="14" y="18" width="32" height="32" rx="6" fill="#56808d"/><path d="M26 18V7h8v11" fill="#c49347"/><rect x="21" y="3" width="18" height="10" rx="2" fill="#25354a"/><path d="M20 27h20v14H20z" fill="#fff7df"/>',
    journal:'<path d="M14 4h33v46H14Z" fill="#233e54"/><path d="M23 12h16v11H23Z" fill="#fff0d4"/><path stroke="#d38f38" stroke-width="3" d="M10 11h8m-8 8h8m-8 8h8m-8 8h8m-8 8h8M42 4v46"/>'
  };

  function plan(id,{box,pen,circle,x,y,w,d}){
    const ink='#233948',cream='#fbf3df',silver='#c6cdce',gold='#dca24a',blue='#708f9c';
    const slab=(c,r=6)=>box(x,y,w,d,c,ink,r);
    const tower=(a,b)=>{box(a,b,162,298,blue,ink,10);for(let i=0;i<7;i++)box(a+26+i*17,b+32,6,120,ink);};
    if(id==='desktop'){
      tower(216,-190);box(-223,-193,240,164,silver,ink,12);box(-379,-151,552,24,ink,null,7);
      box(-287,58,368,132,cream,ink,10);box(105,72,64,110,cream,ink,31);
      for(let i=0;i<5;i++)box(-275,69+i*23,344,15,blue);
    }else if(id==='tower')tower(-81,-149);
    else if(id==='phone'||id==='tablet'){
      slab(ink,11);box(x+5,y+5,w-10,d-10,blue,null,8);
      circle(w*.16,d*.09,w*.18,gold);box(x+5,d*.25,w-10,d*.25-5,'#b84c32',null,6);
    }else if(id==='laptop'){
      slab(silver,8);box(-159,-133,318,47,ink);box(-137,-63,274,107,ink,null,5);
      box(-52,52,104,70,'#adb7ba',blue,5);
    }else if(id==='camera'){
      box(x,y,w,45,silver,ink,5);box(-29,-4,58,49,ink);circle(-42,-22,11,ink);circle(44,-22,10,ink);
    }else if(id==='earbuds'){
      slab(cream,15);box(-31,-22,62,13,silver,null,6);
      for(const s of [-1,1])circle(s*15,7,10,blue);
    }else if(id==='radio'){
      slab('#a46540');box(x+2,25,w-4,11,cream);circle(61,0,12,silver);
    }else if(id==='thermos'){
      circle(0,0,37,'#29594f');circle(0,0,32,silver);circle(0,0,26,cream);
    }else if(id==='tissue'){
      slab('#d9b88c',14);box(-62,-13,124,26,ink,null,13);pen('M-46 4L-18 -7 4 7 32 -7 51 3',cream,17);
    }else if(id==='glasses'){
      pen('M-66 -10L40 16M66 -10L-40 16',gold,4);
      for(const s of [-1,1]){circle(s*32,0,29,'#603525');circle(s*32,0,25,'#a4bfbd');}
      pen('M-6 -4H6','#603525',4);
    }else if(id==='pump'){
      circle(0,-9,36,'#99562f');circle(0,-9,16,ink);box(-7,-9,14,54,ink,null,5);
    }else if(id==='keys'){
      circle(-27,0,18,ink);circle(-27,0,14,cream);pen('M-22 3L42 27',gold,9);box(-16,-26,66,27,'#b83b26',null,8);
    }else if(id==='perfume'){
      slab(blue,9);circle(0,0,19,ink);
    }else if(id==='journal'){
      slab(ink,5);box(-42,-76,83,42,cream);box(50,y,8,d,gold);
      for(let i=0;i<14;i++)box(-78,-93+i*14,14,5,gold);
    }
  }

  function build(id,{T,add,box,oval,rod,wire,lathe,ring,disc,print,label}){
    const pi=Math.PI,up=-pi/2,ink=0x202631,black=0x10151c,white=0xf6f2e8,alum=0xc6cbcf,
      silver=0xe5e4dd,blue=0x617e90,gold=0xe9ae51,rust=0xbd492b;
    const finish='lacquer',steel='steel';
    // A local front plane also serves as the lid of the laptop or a face-up device.
    function face(x,y,z,angle=0){
      const place=(g,u,v,h)=>g.translate(u,v,h).rotateX(angle).translate(x,y,z);
      function outline(w,h,r){
        const a=w/2,b=h/2,s=new T.Shape();
        r=Math.min(r,a,b);
        s.moveTo(-a+r,-b);s.lineTo(a-r,-b);s.quadraticCurveTo(a,-b,a,-b+r);
        s.lineTo(a,b-r);s.quadraticCurveTo(a,b,a-r,b);
        s.lineTo(-a+r,b);s.quadraticCurveTo(-a,b,-a,b-r);
        s.lineTo(-a,-b+r);s.quadraticCurveTo(-a,-b,-a+r,-b);
        return s;
      }
      function panel(u,v,h,w,l,t,r,c,k){
        const bevel=Math.min(.72,t*.24,r*.32);
        const g=new T.ExtrudeGeometry(outline(w-2*bevel,l-2*bevel,r-bevel),{
          depth:t-2*bevel,curveSegments:4,bevelSegments:2,bevelSize:bevel,bevelThickness:bevel});
        add(place(g,u,v,h-t/2+bevel),c,k);
      }
      function dot(u,v,h,r,t,c,k){
        add(place(new T.CylinderGeometry(r,r,t,32).rotateX(pi/2),u,v,h),c,k);
      }
      function picture(u,v,h,w,l,r,map){
        const g=new T.ShapeGeometry(outline(w,l,r)),p=g.attributes.position,uv=g.attributes.uv;
        for(let i=0;i<p.count;i++)uv.setXY(i,p.getX(i)/w+.5,p.getY(i)/l+.5);
        add(place(g,u,v,h),0xffffff,new T.MeshBasicMaterial({map,toneMapped:false}));
      }
      return {panel,dot,picture};
    }
    const top=face(0,0,0,up),front=face(0,0,0);
    // A series of original landscape prints for the four displays.
    function wallpaper(w,h,variant){
      const mobile=variant==='phone',tablet=variant==='tablet',night=variant==='laptop';
      const W=mobile?384:832,H=Math.round(W*h/w);
      return print(W,H,c=>{
        const gradient=c.createLinearGradient(0,0,0,H);
        gradient.addColorStop(0,night?'#192f56':mobile?'#9e3727':tablet?'#397479':'#48849e');
        gradient.addColorStop(.72,night?'#c78283':mobile?'#ffb553':tablet?'#e7c899':'#f8d7aa');
        c.fillStyle=gradient;c.fillRect(0,0,W,H);
        const disk=(x,y,r,color)=>{c.fillStyle=color;c.beginPath();c.arc(x,y,r,0,2*pi);c.fill();};
        disk(W*(mobile?.52:.7),H*.41,Math.min(W,H)*.164,night?'#fff2c9':'#ffe096');
        const shades=mobile?['#cd5229','#873835','#582c3b','#291e35']:
          tablet?['#6c9684','#356969','#234355','#172739']:
          night?['#79516c','#393755','#182742','#0f1932']:['#d78a4a','#bd5536','#315567','#163045'];
        for(let i=0;i<4;i++){
          c.beginPath();c.moveTo(0,H);
          for(let u=0;u<=W;u+=2){
            const t=u/W,v=.51+i*.102+.084*Math.sin(5*t+i*1.88)+.052*Math.sin(9*t-1.2*i)+.008*Math.sin(31*t+i);
            c.lineTo(u,v*H);
          }
          c.lineTo(W,H);c.closePath();c.fillStyle=shades[i];c.fill();
        }
        c.fillStyle='#fffcf0';c.textAlign='center';
        if(mobile||tablet){
          c.font='500 '+Math.round(H*.112)+'px Arial';c.fillText('09:41',W/2,H*.217);
          c.beginPath();c.roundRect(.38*W,.97*H,.24*W,5,3);c.fill();
        }else{
          c.fillStyle='#faf4e53a';c.beginPath();c.roundRect(W*.347,H*.9,W*.306,H*.082,18);c.fill();
          ['#fff3cd','#e35d38','#69b5bb','#f3b138','#4778ad','#fcf6e8','#ad593c','#659582'].forEach((color,i)=>{
            c.fillStyle=color;c.beginPath();c.roundRect(W*.36+i*W*.035,H*.915,23,23,6);c.fill();
            disk(W*.36+11+i*W*.035,H*.915+11,5,'#ffffffaa');
          });
        }
      },3);
    }
    function tower(x,z){
      const f=face(x,0,z);
      for(const s of [-1,1])for(const t of [-1,1])box(x+s*59,5,z+t*117,26,10,26,ink);
      f.panel(0,174,-6,160,332,286,9,blue,finish);
      f.panel(0,174,142,160,332,13,8,0x91a8b2,finish);
      f.panel(0,138,148.7,130,226,1.2,7,ink);
      for(let i=-8;i<=8;i++)box(x+i*7.45,138,z+149.5,3.8,220,1.6,blue);
      f.dot(42,300,149,12,2,ink);f.dot(42,300,150,9,2,gold,finish);
      for(let i=0;i<2;i++)f.panel(-48+i*22,300,149,15,5,1.5,2,black);
      f.dot(4,300,149,3,2,black);
      for(const s of [-1,1]){
        box(x+s*80,172,z-5,1,305,253,0x526f82);
        for(let j=0;j<14;j++)box(x+s*80.6,91,z-109+7*j,.5,110,3,ink);
        for(const y of [32,314])for(const t of [-1,1])
          rod([x+79*s,y,z+110*t],[x+81*s,y,z+110*t],3,silver,steel);
      }
      for(let j=0;j<10;j++)box(x-50+j*11,340.3,z-52,5,.7,128,ink);
      box(x,175,z-149,133,293,2,ink);
      for(const y of [112,139,166])box(x, y,z-150,96,11,1,blue);
      for(let j=0;j<12;j++)box(x,227+j*7,z-150,98,3,1,blue);
    }
    function keyboard(x,y,z,width,light){
      const pitch=width/15,step=width/16;
      box(x,y+.8,z,width+3,1.6,step*6+3,ink);
      const rows=[[1,1,1,1,1,1,1,1,1,1,1,1,1,1,1],
        [1,1,1,1,1,1,1,1,1,1,1,1,1,2],
        [1.5,1,1,1,1,1,1,1,1,1,1,1,1,1.5],
        [1.8,1,1,1,1,1,1,1,1,1,1,1,2.2],
        [2.3,1,1,1,1,1,1,1,1,1,1,2.7],
        [1,1,1.3,1.3,5.4,1,1,1,1,1]];
      rows.forEach((row,i)=>{
        let left=x-width/2;
        row.forEach((n,j)=>{
          const cx=left+n*pitch/2,cz=z+(i-2.5)*step;
          const color=!i&&!j?rust:light?(n>1&&n<4||i===0?0x83969e:white):0x282d35;
          box(cx,y+2.6,cz,n*pitch-1.6,3.4,step-1.7,color);
          if(n<2.4)box(cx-pitch*n*.22,y+4.34,cz-step*.21,3,.12,1.1,light?ink:alum);
          left+=n*pitch;
        });
      });
    }
    if(id==='tower')tower(0,0);
    if(id==='desktop'){
      tower(297,-42);
      const x=-103;
      top.panel(x,111,5,240,164,10,14,alum,finish);
      box(x,121,-164,51,224,23,alum,finish);
      box(x,232,-150,80,68,22,blue);
      front.panel(x,238,-132,552,320,25,10,alum,finish);
      front.panel(x,241,-119,550,312,2,9,black);
      front.picture(x,244,-117.9,538,302,4,wallpaper(538,302,id));
      front.dot(x,84,-118,2,1,white);
      top.panel(x,-124,7,368,132,14,9,alum,finish);
      keyboard(x,14,124,332,true);
      oval(137,19,127,32,19,55,white,finish);
      oval(137,35,109,3.2,5,10,ink);
      wire([[137,22,73],[137,33,90],[137,37,110],[137,38,125]],.74,ink);
    }
    if(id==='laptop'){
      top.panel(0,-25,6,320,218,12,9,alum,finish);
      top.panel(0,-84,12.2,108,73,.6,5,0x9ba3a9);
      top.panel(0,-84,12.6,105,70,.5,4,alum);
      keyboard(0,12,-9,270,false);
      for(const s of [-1,1]){
        rod([s*73,13,-82],[s*146,13,-82],5.6,ink);
        for(let i=0;i<22;i++)box(145*s,12.1,-60+i*4.7,9,.3,1.1,0x717679);
        for(let j=0;j<2;j++)box(160*s,6,-42+j*24,.4,3.4,13,ink);
      }
      const lid=face(0,13,-82,-.242);
      lid.panel(0,98,0,320,196,7,8,alum,finish);
      lid.panel(0,98,3.7,318,194,1,7,black);
      lid.picture(0,99,4.3,306,176,4,wallpaper(306,176,id));
      lid.dot(0,191,4.3,1.6,.4,blue,finish);
    }
    if(id==='phone'||id==='tablet'){
      const p=id==='phone',w=p?74:248,l=p?152:172,t=p?9:7,r=p?12:10,inset=p?3:8;
      top.panel(0,0,t*.47+.15,w,l,t*.94-.3,r,p?0x777d81:blue,finish);
      top.panel(0,0,t-.5,w-.65,l-.65,1,r,black,finish);
      top.picture(0,0,t+.05,w-inset*2,l-inset*2,r-2,wallpaper(w-inset*2,l-inset*2,id));
      top.panel(0,l/2-(p?7:4),t+.15,p?19:4,p?5:4,.24,2.5,black);
      top.dot(p?6:0,l/2-(p?7:4),t+.32,1.2,.2,0x294050,finish);
      for(const s of [-1,1]){
        box(w*s/2,t/2,-l*.18,1.4,2.4,18,alum,finish);
        for(let i=0;i<6;i++)disc(s*(11+i*2.6),t/2,l/2,.76,.4,ink);
      }
      front.panel(0,t/2,l/2,10,3,.5,1.5,ink);
      // Flush camera surround visible on the reverse.
      const rear=face(0,.28,0,pi/2);
      for(let i=0;i<(p?2:1);i++){
        const a=w/2-12,b=-l/2+13+17*i;
        rear.dot(a,b,0,8,.18,alum);rear.dot(a,b,.1,6.9,.16,black);
        rear.dot(a,b,.19,4.2,.08,0x213e56,finish);rear.dot(a+1,b+1,.25,1.1,.06,blue);
      }
      rear.dot(w/2-25,-l/2+13,0,2.8,.2,white);
    }

    if(id==='camera'){
      front.panel(0,34,-22,126,68,44,6,ink);
      front.panel(0,60,-22,127,17,45,4,alum,finish);
      front.panel(0,4,-22,127,8,45,3,alum,finish);
      front.panel(0,72,-23,38,18,38,4,alum,finish);
      front.panel(0,81,-20,21,4,18,1.5,black);
      front.panel(0,74,-43,25,15,5,3,ink);front.panel(0,74,-46,18,10,.6,2,0x344b60);
      front.panel(-48,30,3,22,46,13,8,0x352e29);
      for(let j=0;j<9;j++)box(-57+j*2.25,30,9.5,.7,35,.7,black);
      for(const x of [-45,44]){
        top.dot(x,23,72,12,8,ink);top.dot(x,23,76,10,2,alum,finish);
        top.dot(x,23,77.3,6,1,x<0?rust:ink,finish);
        for(let j=0;j<28;j++)top.dot(x+12*Math.cos(j*pi/14),23+12*Math.sin(j*pi/14),72,.62,6,silver,steel);
      }
      front.dot(46,43,1,4,3,rust,finish);
      for(const [z,r,d,c] of [[2,31,5,alum],[9,28,11,ink],[15,28,2,silver],[24,27,16,black],
        [34,27,4,alum],[39,26,7,ink],[43,22,1,black],[44,15,1,0x274654],[45,11,1,0x171c2c]]){
        disc(0,33,z,r,d,c,finish);
      }
      for(let j=0;j<68;j++){
        const a=j*pi/34;disc(27*Math.cos(a),33+27*Math.sin(a),24,.73,14,0x444347);
      }
      ring(0,33,44,19,.7,blue,finish);disc(-6,40,45.6,2.7,.4,0x74999c,finish);
      box(-5,31,-44.4,78,44,1,0x273644,finish);
      for(let j=0;j<4;j++)disc(48,15+j*10,-45,3,2,silver);
    }
    if(id==='earbuds'){
      top.panel(0,-6,11,66,39,22,16,white,finish);
      top.panel(0,-6,22,64,37,2,15,alum,finish);
      const lid=face(0,0,-16,-.22);
      rod([-19,19,-16],[19,19,-16],4,alum,finish);
      lid.panel(0,32,0,65,28,8,12,white,finish);
      for(const s of [-1,1]){
        lid.panel(15*s,32,4,23,17,1,8,alum);
        top.dot(s*15,-5,23,12,.7,0x70767c);
        rod([s*21,19,10],[s*21,32,9],4.4,white,finish);
        oval(s*16,32,4,10,9,9,white,finish);
        oval(s*13,33,12,4.8,2.8,1.5,ink);
        oval(s*22,38,7,1.4,1.4,1.4,black);
      }
      disc(0,14,25.6,1.35,.6,0x51b887,finish);
    }
    if(id==='radio'){
      for(const s of [-1,1])box(s*63,3,-4,23,6,46,ink);
      front.panel(0,57,-5,184,104,66,9,0x986242,'wood');
      front.panel(0,57,28,174,94,3,6,0xe4d8b9);
      const fabric=print(256,256,c=>{
        c.fillStyle='#4a382c';c.fillRect(0,0,256,256);
        for(let i=0;i<256;i+=6){
          c.fillStyle='#af8f68';c.fillRect(i,0,3,256);
          c.fillStyle='#d2b589a0';c.fillRect(0,i,256,3);
        }
      },24);
      label(new T.CircleGeometry(40,64).translate(-38,57,30),fabric);
      ring(-38,57,30,40,1.5,gold,steel);
      front.panel(44,81,30,69,21,3,3,ink,finish);
      for(let j=0;j<25;j++)box(14+j*2.5,83,31.7,.7,j%4?5:11,.5,white);
      box(53,81,32,1.7,18,1,rust);
      for(const x of [26,62]){
        disc(x,43,32,15,4,ink);disc(x,43,36,13,6,silver,finish);
        box(x,51,39,1.8,6,.4,ink);
      }
      top.dot(61,6,112,13,6,ink);top.dot(61,6,115,12,1,alum,finish);
      for(let i=0;i<6;i++)box(-64+i*14,110,-4,11,5,16,i?white:rust);
    }

    function badge(z,y,w,h,title,sub,paper='#f6edd6'){
      const map=print(384,Math.round(384*h/w),c=>{
        const mid=c.canvas.height/2;
        c.fillStyle=paper;c.fillRect(0,0,384,2*mid);
        c.fillStyle='#25363c';c.textAlign='center';c.font='bold 58px Georgia';c.fillText(title,192,mid-4);
        c.fillRect(80,mid+20,224,3);c.font='24px Arial';c.fillText(sub,192,mid+60);
      },8);
      label(new T.PlaneGeometry(w,h).translate(0,y,z),map);
    }
    if(id==='thermos'){
      lathe([[0,0],[31,0],[34,2],[36,7],[36,172],[35,178],[32,184],[30,186],[30,199],[0,199]],0x245953,finish,64);
      lathe([[0,188],[32,188],[33,191],[33,198],[0,198]],silver,steel);
      lathe([[0,197],[34,197],[35,199],[35,231],[33,234],[28,235],[0,235]],0xe0dac9,finish,64);
      for(let i=0;i<56;i++){
        const x=34.9*Math.cos(i*pi/28),z=34.9*Math.sin(i*pi/28);
        rod([x,201,z],[x,229,z],.58,alum);
      }
      for(const y of [11,14,168])top.dot(0,0,y,36.2,1.3,0x94b2a7,finish);
      disc(0,62,36,6,.4,gold,finish);
      for(let j=0;j<3;j++)box(0,51-j*3,36,12-3*j,.9,.45,white);
    }
    if(id==='tissue'){
      top.panel(0,0,35,206,120,70,16,white,finish);
      top.panel(0,0,70,202,116,3,14,0xb69973);
      top.panel(0,0,75,206,120,8,16,0xe3b883,'wood');
      top.panel(0,0,79,124,24,1.3,12,0x604128);
      // Both sides of a folded, flaring sheet with a wavy upper edge.
      const g=new T.PlaneGeometry(1,1,40,14),p=g.attributes.position;
      for(let i=0;i<p.count;i++){
        const u=p.getX(i)*2,v=p.getY(i)+.5;
        const fold=Math.sin(9*u+v*1.9);
        p.setXYZ(i,u*(48+24*v)+6*v,79+v*(45+8*Math.sin(5*u)+3*fold),
          (5+11*v)*fold+v*v*12);
      }
      g.computeVertexNormals();
      add(g,0xfffdf4,new T.MeshStandardMaterial({vertexColors:true,roughness:1,side:T.DoubleSide}));
    }
    if(id==='glasses'){
      const tortoise=0x693520;
      for(const s of [-1,1]){
        const rim=new T.TorusGeometry(26,2,10,64).scale(1.08,1,1).rotateX(up);
        add(rim.translate(s*33,12,0),tortoise,finish);
        top.dot(s*33,0,12,25,.9,0xaac8cd,new T.MeshPhysicalMaterial({
          vertexColors:true,transparent:true,opacity:.19,roughness:.11,depthWrite:false}));
        top.panel(64*s,6,12,13,7,4,3,tortoise,finish);
        top.dot(66*s,6,14,1.4,1,gold,steel);
        rod([s*67,3,-6],[s*67,13,-6],1.8,gold,steel);
        const y=s<0?2*Math.cos(pi/7):6.5;
        wire([[67*s,y,-6],[58*s,y,-3],[-21*s,y,13],[-53*s,y,12]],1,gold,steel);
        wire([[-19*s,y,13],[-39*s,y,16],[-60*s,y,8]],2,tortoise,finish);
        oval(s*9,8,5,2.5,3,5,0xe6c493,finish);
      }
      wire([[-6,12,-6],[0,14,-10],[6,12,-6]],1.6,gold,steel);
    }
    if(id==='pump'){
      const amber=0x925022;
      lathe([[0,0],[29,0],[34,2],[36,8],[36,108],[35,114],[32,119],[24,124],[15,128],[14,136],[0,136]],amber,finish,64);
      lathe([[0,43],[36.25,43],[36.25,98],[0,98]],0xf8eed1);
      const wrap=print(640,156,c=>{
        c.fillStyle='#f8eed1';c.fillRect(0,0,640,156);
        c.fillStyle='#30332d';c.textAlign='center';c.font='bold 30px Georgia';c.fillText('SOAP',320,60);
        c.fillRect(269,76,102,2);c.font='12px Arial';c.fillText('CEDAR   /   01',320,101);
        c.font='9px Arial';c.fillText('300 mL',320,134);
      },7);
      label(new T.CylinderGeometry(36.4,36.4,55,64,1,true,-pi).translate(0,70.5,0),wrap);
      lathe([[0,132],[17,132],[17,151],[7,151],[7,172],[0,172]],ink,finish);
      for(let j=0;j<32;j++){
        const x=17*Math.cos(j*pi/16),z=17*Math.sin(j*pi/16);
        rod([x,134,z],[x,149,z],.65,0x3a3632);
      }
      top.panel(0,-18,174,19,62,10,8,ink,finish);
      top.dot(0,-43,168,5,10,ink);
      top.dot(0,0,152,8,3,gold,steel);
    }
    if(id==='perfume'){
      front.panel(0,34,0,76,68,41,10,0x3c6879,finish);
      front.panel(0,34,0,73,66,42,9,0x4c8291,finish);
      front.panel(0,33,21,50,39,1.2,1,white);
      badge(21.7,33,49,38,'BRISE','EAU DE PARFUM');
      top.dot(0,0,73,13,12,gold,steel);
      top.dot(0,0,79,16,4,gold,finish);
      top.dot(0,0,93,19,24,ink,finish);
      top.dot(0,0,105,14,1,0x364357,finish);
    }
    if(id==='keys'){
      add(new T.TorusGeometry(17,1.5,9,56).rotateX(up).translate(-27,3,0),alum,steel);
      add(new T.TorusGeometry(16.4,1,8,56).rotateX(up).translate(-27,4.6,0),alum,steel);
      for(const s of [-1,1]){
        const key=(g,c)=>add(g.rotateY(-s*.32).translate(-11,s>0?1.5:5.5,s*5),c,steel);
        const c=s>0?gold:silver;
        key(new T.TorusGeometry(9,1.5,8,32).rotateX(up),c);
        key(new T.BoxGeometry(52,2.4,8).translate(33,0,0),c);
        for(let j=0;j<6;j++)key(new T.BoxGeometry(3,2.4,3+j%3).translate(34+j*4,0,5),c);
        key(new T.BoxGeometry(46,.5,1.5).translate(34,1.24,-2),alum);
      }
      const tag=face(-24,0,0,up);
      tag.panel(24,19,7,48,24,3,9,rust,finish);
      tag.dot(6,14,8.4,3.2,1,gold,steel);
      tag.dot(6,14,8.9,1.7,.2,ink);
      for(let i=0;i<10;i++)for(const side of [10,28])box(-16+3.7*i,8.55,-side,2,.2,.4,white);
    }
    if(id==='journal'){
      top.panel(4,0,2.3,144,210,2,4,0x183448);
      top.panel(4,0,9,140,206,12,3,0xf1dfbd);
      top.panel(4,0,16,144,210,2,4,0x1f4057);
      for(let i=0;i<14;i++)for(const dx of [-1.8,1.8]){
        const z=-91+i*14+dx;
        ring(-68,9.5,z,8.7,.8,gold,steel);
        top.dot(-64,-z,17,1.6,.5,black);
      }
      top.panel(52,0,17.5,9,210,1.5,2,0xce8131);
      const cover=print(448,256,c=>{
        c.fillStyle='#f7edce';c.fillRect(0,0,448,256);
        c.strokeStyle='#2e464d';c.lineWidth=3;c.strokeRect(12,12,424,232);
        c.fillStyle='#263d46';c.font='bold 45px Georgia';c.fillText('FIELD NOTES',54,92);
        c.fillRect(54,135,340,2);c.fillRect(54,183,340,2);
      },10);
      label(new T.PlaneGeometry(86,49).rotateX(up).translate(-5,17.2,-51),cover);
    }
  }
  window.CET_ROOM_EVERYDAY={catalog,icons,build,plan};
})();
