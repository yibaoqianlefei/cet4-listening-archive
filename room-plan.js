(() => {
  'use strict';
  // Both maps use millimetres in the room's x/z plane, including the measured model pivots.
  function node(tag,attrs,parent){
    const el=document.createElementNS('http://www.w3.org/2000/svg',tag);
    for(const [name,value] of Object.entries(attrs))el.setAttribute(name,value);
    parent?.append(el);
    return el;
  }
  const rect=(parent,x,y,width,height,fill,extra={})=>node('rect',{x,y,width,height,fill,...extra},parent);
  const line=(parent,d,stroke,size,extra={})=>node('path',{d,stroke,'stroke-width':size,fill:'none',...extra},parent);
  function label(parent,x,y,caption,klass,angle=0){
    const text=node('text',{x,y,class:klass,transform:'rotate('+angle+' '+x+' '+y+')'},parent);
    text.textContent=caption;
    return text;
  }
  function objects(plan,items){
    const ids=new Set(items.map(o=>o.id));
    const fixed=[];
    for(const [id,[x,z,width,depth]] of Object.entries(plan.items)){
      if(!ids.has(id))fixed.push({id,kind:'floor',fixed:true,width,depth,placement:{x:x+width/2,z:z+depth/2,turn:0}});
    }
    return [...fixed,...items.filter(o=>o.placement&&!o.placement.layer)];
  }
  function architecture(svg,plan,mini=false){
    const {room:{width:w,depth:d,wall},door,window:win}=plan;
    const margin=mini?wall+42:wall+305;
    const bounds=[-margin,-margin,w+2*margin,d+2*margin];
    svg.setAttribute('viewBox',bounds.join(' '));
    const g=node('g',{'aria-hidden':true,'pointer-events':'none'},svg);
    rect(g,0,0,w,d,'#f6f2ea');
    const {tile}=window.CET_INTERIOR_FINISHES;
    if(!mini){
      for(let x=tile;x<w;x+=tile)line(g,'M'+x+' 0V'+d,'#dcd8cc',8);
      for(let y=d/2%tile;y<d;y+=tile)line(g,'M0 '+y+'H'+w,'#dcd8cc',8);
    }
    const h=wall/2,end=door.x+door.width,wy=win.y,b=wy+win.width;
    line(g,`M${door.x} ${d+h}H${-h}V${-h}H${w+h}V${wy}M${w+h} ${b}V${d+h}H${end}`,'#344942',wall);
    rect(g,w,wy,wall,win.width,'#c8e7e6');
    for(const dx of [12,wall-12])line(g,`M${w+dx} ${wy}V${b}`,'#537d80',mini?24:13);
    line(g,`M${w} ${wy+win.width/2}h${wall}`,'#537d80',24);
    if(!mini)line(g,`M${w+h-15} ${wy}v${win.width/2}h30V${b}`,'#689594',10);
    const zone=window.CET_BAUHAUS_CURTAINS?.clearance?.(plan);
    if(zone){
      const {left,right,top,bottom}=zone;
      const band=node('g',{class:'curtain-clearance'},g);
      rect(band,left,top,right-left,bottom-top,'#d1e2e8');
      const repeats=mini?12:24,step=(bottom-top)/repeats;
      let folds=`M${left+20} ${top}`;
      for(let i=0;i<repeats;i++)folds+=`q${2*(right-left-40)} ${step/2} 0 ${step}`;
      line(band,folds,'#3c667a',mini?22:11);
      if(!mini)line(band,`M${left} ${top}V${bottom}`,'#3c667a',8,{'stroke-dasharray':'30 19'});
    }
    line(g,`M${door.x} ${d-door.width}a${door.width} ${door.width} 0 0 1 ${door.width} ${door.width}`,'#82968b',mini?22:12,{'stroke-dasharray':'44 28'});
    const leaf=mini?52:44,tip=d-door.width;
    const panel=node('g',{class:'entry-leaf'},g);
    rect(panel,door.x,tip,leaf,door.width,'#fffdf7',{stroke:'#55605e','stroke-width':mini?21:10});
    if(!mini){
      rect(panel,door.x+8,d-282,leaf-16,134,'#abc2c6');
      line(panel,`M${door.x} ${tip+80}h-48v110`,'#38444b',16);
    }
    line(g,`M${door.x} ${d+h}h${door.width}`,'#92a69a',10);
    if(!mini){
      // Dimension strings sit outside the wall so they never block a placed object.
      function dimension(cx,cy,length,caption,angle=0){
        const group=node('g',{transform:`translate(${cx} ${cy}) rotate(${angle})`},g);
        const r=length/2;
        line(group,`M${-r} 0H${r}M${-r} -80v160M${r} -80v160`,'#7d928a',9);
        for(const x of [-r,r])line(group,`M${x-36} 36l72 -72`,'#425d54',16);
        label(group,0,0,caption,'plan-dim');
      }
      const m=wall+145;
      dimension(w/2,-m,w,(w/1000).toFixed(2)+' m');
      dimension(-m,d/2,d,(d/1000).toFixed(2)+' m',-90);
      dimension(w+m,wy+win.width/2,win.width,'窗 '+win.width+(zone?' · 窗帘预留 '+(zone.right-zone.left)+' mm':''),-90);
      dimension(door.x+door.width/2,d+m,door.width,'门 '+door.width);
      const bar=node('g',{transform:`translate(${w-1400} ${d+m})`},g);
      rect(bar,0,-18,1000,36,'#fff',{stroke:'#536d61','stroke-width':10});
      rect(bar,0,-18,500,36,'#536d61');
      label(bar,1230,0,'1 m','plan-dim');
    }
    return bounds;
  }

  const cabinetPanels={
    bhShelf:{top:'#f2eee3',front:['#243e5c','#f2eee3'],pulls:[0,1]},
    bhLibrary:{top:'#f2eee3',front:['#f2eee3','#b6503e','#abc4cc'],pulls:[1]},
    bhDesk:{top:'#eee4cc',front:[null,null,'#abc4cc'],pulls:[2]},
    bhNightL:{top:'#f2eee3',front:['#243e5c'],pulls:[]},
    bhNightR:{top:'#abc4cc',front:['#f2eee3'],pulls:[0]},
    bhSideboard:{top:'#243e5c',front:['#f2eee3','#abc4cc','#e1ad42'],pulls:[0,2]}
  };
  // Draw in each object's local axes. Captions stay upright when furniture turns.
  function symbol(parent,item,pose,{mini=false,draft=false,clearance=false}={}){
    const {id,width:w,depth:d,kind}=item;
    const x=-w/2,y=-d/2;
    const shape=node('g',{transform:'rotate('+pose.turn*90+')'},parent);
    const outline=kind==='surface'?4:mini?19:11;
    const box=(a,b,c,e,fill,stroke,rx=0)=>rect(shape,a,b,c,e,fill,{rx,stroke:stroke||'none','stroke-width':outline});
    const pen=(p,color='#987f62',size=outline)=>line(shape,p,color,size);
    const circle=(cx,cy,r,fill)=>node('circle',{cx,cy,r,fill},shape);
    const wood='#e6cba6',ink='#9c805f';
    if(clearance && item.frontClearance){
      rect(shape,x-17,y-item.frontClearance,w+34,item.frontClearance,'#478c7921',{class:'layout-opening-area'});
    }
    if(clearance && item.drawerClearance){
      const {x:cx,width,depth}=item.drawerClearance;
      rect(shape,cx-width/2,-y,width,depth,'#478c7921',{class:'layout-opening-area'});
    }
    const radius=id==='bed'?48:id==='chair'?65:14;
    if(kind==='rug'){
      const textile=node('g',{transform:'translate('+x+' '+y+')',opacity:mini?.32:draft?.38:.60},shape);
      for(const [type,fill,a,b,width,height] of window.CET_INTERIOR_FINISHES.motifs){
        if(mini&&width<24)continue;
        if(type==='circle')node('circle',{cx:a,cy:b,r:width,fill},textile);
        else rect(textile,a,b,width,height,fill);
      }
    }else if(!draft||kind==='surface'){
      if(item.angles){
        const colors={guitar:'#c88b4c',racket:'#315f7e',deskLamp:'#363d42',folio:'#c24b33',aloe:'#678974'};
        if(id==='guitar' && item.angles.tilt===-90 && !item.angles.roll){
          const guitar=node('g',{},shape);
          node('path',{d:'M0 502C-165 502 -230 384 -175 278S-100 205 -139 119Q-183 8 0 12Q183 8 139 119C100 205 120 173 175 278S165 502 0 502Z',fill:'#da9b51',stroke:'#744021','stroke-width':6},guitar);
          rect(guitar,-24,-438,48,588,'#523724');
          rect(guitar,-36,-502,72,108,'#6e4430');
          node('circle',{cx:0,cy:193,r:53,fill:'#473329'},guitar);
          rect(guitar,-74,300,148,24,'#5c3927');
          for(const k of [-14,0,14])line(guitar,'M'+k+' -430v747','#f2e2c3',3);
        }else if(id==='volumes'&&Math.abs(item.angles.roll)===90&&!item.angles.tilt){
          box(x,y,w,d,'#263c53','#243449',4);
          box(x+6,y+6,w-12,d-12,'#304963',null,2);
          pen('M-68 0H68','#ba954e',2);
          for(let i=0;i<5;i++)box(x+6+i*(w-12)/5,-y-12,(w-12)/5-1,10,
            ['#ba412b','#ccb890','#23394d','#d7992b','#507871'][i]);
        }else if(id==='volumes'&&item.angles.tilt===-90&&!item.angles.roll){
          box(x,y,w,d,'#233346');
          for(const [i,fill] of ['#bb4732','#f6e7c7','#253b50','#dda139','#577b70'].entries()){
            const left=x+5+i*(w-10)/5;
            box(left,y+5,(w-10)/5-1,d-10,fill);
            pen('M'+(left+5)+' '+(y+36)+'h15',i===1||i===3?'#243448':'#f8eacb',3);
          }
        }else if(id==='shuttle'&&(Math.abs(item.angles.roll)===90&&!item.angles.tilt||
            Math.abs(item.angles.tilt)===90&&!item.angles.roll)){
          const angle=item.angles.tilt?-item.angles.tilt:item.angles.roll>0?0:180;
          const shuttle=node('g',{transform:'rotate('+angle+')'},shape);
          node('path',{d:'M-21 -11L42 -31V31L-21 11Z',fill:'#fff8e7',stroke:'#928972','stroke-width':2},shuttle);
          for(let i=-2;i<=2;i++)line(shuttle,'M-21 '+i*4+'L42 '+i*12,'#c4b7a0',1.5);
          rect(shuttle,-42,-13,25,26,'#fcf6e9',{rx:10,stroke:'#978e79','stroke-width':2});
          rect(shuttle,-23,-13,5,26,'#265243');
        }else if(id==='deskLamp'&&item.parts?.length){
          for(const part of item.parts){
            node('polygon',{points:part.outline.map(p=>p.x+','+p.z).join(' '),
              fill:part.width<70?'#777f80':part.high<50?'#384047':'#242c32'},shape);
          }
        }else{
          box(x,y,w,d,colors[id]||'#91a9a0','#415e55',Math.min(16,w/4,d/4));
          if(!mini)pen('M'+(-w*.24)+' 0h'+w*.48,'#fff7df',Math.min(d*.16,7));
        }
      }else if(id==='bed'){
        box(x,y,w,d,'#88583c','#654330',radius);
        box(x+46,y+19,w-92,82,'#233e5a',null,25);
        box(x+32,y+108,w-64,d-172,'#d5dfe3','#768c9c',66);
        for(const side of [-1,1]){
          const cx=side*w*.23;
          const pad=box(cx-w*.205,y+152,w*.41,302,'#cfa973','#946d46',66);
          pad.setAttribute('transform',`rotate(${side*3} ${cx} ${y+303})`);
          box(cx-w*.14,y+284,w*.28,259,'#33465e','#253648',52);
          for(const dx of [-90,45])box(cx+dx,y+284,54,259,'#7584ab');
        }
        box(x+16,y+510,w-32,d-578,'#9bafc4','#5c7288',48);
        box(x+16,y+510,w-32,156,'#becddd','#697f94',30);
        const left=x+116,hem=-y-625,span=w-314,tile=span/14;
        box(left,hem,span,534,'#eee3cc','#6c826c',22);
        node('path',{d:`M${left} ${hem+2*tile}h${span}v278q-323 -255 -767 -84T${left} ${hem+330}Z`,fill:'#38755e'},shape);
        for(let i=0;i<2;i++)line(shape,`M${left+i*tile} ${hem+(i+.5)*tile}h${span-i*tile}`,'#333534',tile,{'stroke-dasharray':tile});
        pen(`M${x+90} ${-y-126}v40q0 55 55 55h${w-290}q55 0 55 -55v-40`,'#e8ecec',mini?43:30);
      }else if(id==='closet'){
        box(x,y,w,d,'#f2eee3','#526675');
        for(const k of [-1,1])pen(`M${x} ${k*d/6}h${w-90}`,'#9bafb5');
        for(const [i,color] of ['#243e5c','#f2eee3','#abc4cc'].entries()){
          box(-x-(i===1?48:81),y+i*d/3,44,d/3,color,'#526675');
          pen(`M${-x-116} ${y+(i+.5)*d/3-66}v132`,'#243e5c',20);
        }
      }else if(id==='desk'){
        box(x,y,w,d,wood,ink,24);
      }else if(cabinetPanels[id]){
        const {top,front,pulls}=cabinetPanels[id];
        box(x,y,w,d,top,'#526675');
        if(id==='bhDesk')box(x+9,y+9,36,d-18,'#243e5c');
        if(id==='bhNightL')for(const edge of [x+9,-x-37])box(edge,y+9,28,d-18,'#abc4cc');
        const span=(w-36)/front.length;
        front.forEach((color,i)=>{
          if(!color)return;
          const start=x+18+i*span;
          box(start,-y-54,span,54,color,'#526675');
          if(pulls.includes(i))circle(start+span/2,-y-27,mini?21:14,'#1b242b');
        });
      }else if(id==='chair'){
        box(x+44,y+10,w-52,d-20,'#375674','#203750',radius);
        if(!mini)box(x+65,y+30,w-95,d-60,'none','#839bad',44);
        pen(`M${x+54} ${y+25}q-54 ${d/2-25} 0 ${d-50}`,'#815638',mini?69:45);
        if(!mini)for(const k of [-1,1])circle(x+45,k*(d/2-42),16,'#d9d8cf');
      }else if(id==='bookcase'){
        box(x,y,w,d,'#d4b18b','#886744');
        box(x+28,y+72,w-56,d-103,'#f1dec1',ink,5);
        pen(`M${x} ${y+42}h${w}M0 ${y}v70`,ink,20);
        for(const k of [-1,1])pen(`M${k*52} ${y-15}v36`,'#654e36',29);
      }else if(id==='guitar'||id==='racket'){
        if(id==='guitar'){
          box(x,-54,w,110,'#b57b43','#664127',44);
          box(-34,-9,68,74,'#563c2c',null,10);
          pen('M-87 53H87','#efc479',15);
        }else{
          box(x,-6,w,12,'#297195',null,6);
          circle(0,0,18,'#283747');
        }
      }else if(window.CET_ROOM_EVERYDAY?.icons[id]){
        window.CET_ROOM_EVERYDAY.plan(id,{box,pen,circle,x,y,w,d});
      }else if(kind==='surface'){
        if(id==='cup'){
          circle(0,-3,58,'#c3ad8e');
          circle(0,-3,54,'#fffbed');
          box(-14,30,28,28,'#fffbed','#947d62',12);
          circle(0,-3,43,'#d7c6ae');
          circle(0,-3,35,'#734937');
        }else if(id==='pens'){
          circle(0,0,31,'#b49e84');
          circle(0,0,25,'#6d695c');
          for(const [cx,cy] of [[-12,-11],[4,-5],[10,14],[-9,8]])circle(cx,cy,5,'#e2b676');
        }else if(id==='monitor'){
          box(x,-84,w,168,'#b8ae9b','#958b78',8);
          box(15,y,19,d,'#343e3a',null,4);
          box(x+6,-28,22,56,'#837e6f');
        }else if(id==='folders'){
          for(let i=0;i<4;i++){
            box(x,y+41*i,w,38,['#b39160','#c3a474','#9f805a','#747768'][i],null,3);
            pen(`M${x+4} ${y+9+41*i}h${w-9}`,'#f1e4c5',7);
          }
        }else if(id==='keyboard'){
          box(x,y,w,d,'#fdfbf2','#888477',8);
          if(!mini){
            for(let i=1;i<5;i++)pen(`M${x+i*w/5} ${y+4}v${d-8}`,'#b7b49f',3);
            for(let i=1;i<14;i++)pen(`M${x+21} ${y+i*d/14}h${w-24}`,'#b7b49f',2);
          }
        }else if(id==='mouse'){
          box(x,y,w,d,'#fffdf6','#928c79',27);
          pen('M7 0h23','#928c79',5);
        }else if(id==='speaker'){
          circle(0,0,45,'#907b62');
          circle(0,0,39,'#f5ecd6');
          circle(0,0,26,'#c1b8a4');
        }else if(id==='vase'){
          node('ellipse',{cx:-1,cy:18,rx:154,ry:85,fill:'#678261'},shape);
          for(let i=0;i<6;i++)circle(125*Math.cos(i*Math.PI/3),18+65*Math.sin(i*Math.PI/3),41,'#d78d86');
          circle(0,16,42,'#ffd8bb');
        }else if(id==='deskLamp'){
          circle(69,-8,75,'#22262b');
          circle(69,-8,68,'#383f44');
          circle(69,-8,15,'#151a1e');
          pen('M69 -8L147 -18L-98 11','#191e23',16);
          pen('M69 -8L147 -18L-98 11','#555d60',4);
          circle(147,-18,12,'#24282d');circle(147,-18,5,'#bbb5a9');
          circle(-108,15,62,'#1d2125');circle(-102,14,53,'#33393e');
          circle(-86,12,24,'#171c21');circle(-80,11,17,'#4c5358');
          circle(-80,11,6,'#a7a198');
        }else if(id==='shuttle'){
          circle(0,0,33,'#d6cab5');circle(0,0,29,'#fffbef');circle(0,0,15,'#637e72');circle(0,0,12,'#fff8e9');
        }else if(id==='pen'){
          box(x+12,-5.6,w-20,11.2,'#273638',null,4);
          node('path',{d:'M-72 0L-58 -5H-27V5H-58Z',fill:'#c29457'},shape);
          box(65,-3.6,7,7.2,'#c29457');pen('M24 -3H55','#e3be82',2);
        }else if(id==='folio'){
          box(x,y,w,d,'#ba452d');circle(-17,14,46,'#eed9ad');
          node('path',{d:'M-59 70H63V-32Z',fill:'#253b50'},shape);
          box(21,-21,13,98,'#e6a944');pen('M-60 -81h58','#f9ebc9',10);
          pen('M-64 -53H64','#f9ebc9',2);pen('M-75 -108V108','#943321',3);
        }else if(id==='volumes'){
          box(x,y,w,d,'#223951');
          for(let i=0;i<5;i++)box(-67+i*27,y+8,24,d-12,'#eedfbf',['#ba412b','#ccb890','#23394d','#d7992b','#507871'][i]);
        }else if(id==='bird'){
          box(x,-5,w,10,'#c2914e');box(-55,-32,106,64,'#935638',null,32);circle(32,0,23,'#70472c');
        }else if(id==='clock'){
          box(x,y,w,d,'#fff5df','#898880',15);pen('M-54 25H54','#284359',5);
        }else if(id==='aloe'){
          circle(0,0,52,'#729984');
          for(let i=0;i<7;i++)circle(35*Math.sin(i*.898),35*Math.cos(i*.898),20,'#558465');
          circle(0,0,27,'#a1b87b');
        }
      }else if(kind==='wall'){
        box(x,y,w,d,'#b9744d','#7f573e');
        if(!mini)pen(`M${x+36} 0h${w-72}`,'#edc399',12);
      }else{
        box(x,y,w,d,'#e2d8c6','#958b7e',26);
        pen(`M${x} ${-y-37}h${w}M-56 ${-y-16}h112`,'#82776b');
      }
    }
    rect(shape,x,y,w,d,'transparent',{rx:radius,class:'layout-footprint'});
    if(draft||kind!=='floor')return;
    const sideways=Boolean(pose.turn%2);
    const caption={bed:mini?'床':'双人床',desk:'书桌',closet:'衣柜',bookcase:'书柜',
      bhShelf:'书架',bhLibrary:'书柜',bhDesk:'书桌',bhSideboard:'边柜'}[id];
    if(!caption)return;
    const vertical=((id==='bookcase'||cabinetPanels[id])&&sideways)||(id==='closet'&&!sideways);
    const offset=id==='desk'?-d*.335:id==='bookcase'?28:0;
    const dx=[0,-offset,0,offset][pose.turn],dy=[offset,0,-offset,0][pose.turn];
    const text=label(parent,dx,dy,caption,mini?'map-label':'layout-item-name',vertical?-90:0);
    if(id==='desk')text.classList.add('desk-caption');
  }
  function avoidDeskOverlap(parent,items){
    const title=parent.querySelector('.desk-caption');
    if(!title)return;
    if(title.classList.contains('map-label')){
      // Keep the navigation label legible at miniature scale even on a busy desktop.
      const transform=title.parentNode.getAttribute('transform');
      const overlay=node('g',{transform},parent);
      overlay.append(title);
      return;
    }
    // The layout editor retains the desk symbol while accessories move.
    title.removeAttribute('display');
    const desk=items.find(i=>i.id==='desk').placement;
    const centerLine=Number(title.getAttribute(desk.turn%2?'x':'y'));
    const half=desk.turn%2?175:120;
    const edge=centerLine-half,extent=half*2;
    for(const {width,depth,placement:p} of items){
      if(p?.support!=='desk'||p.layer)continue;
      const size=(p.turn+desk.turn)%2?width:depth;
      const center=desk.turn%2?p.x-desk.x:p.z-desk.z;
      if(center+size/2>edge && center-size/2<edge+extent){title.setAttribute('display','none');return;}
    }
  }
  window.CET_ROOM_PLAN={node,objects,architecture,symbol,avoidDeskOverlap};
})();
