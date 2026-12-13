(() => {
  'use strict';

  // One static frame, one solid batch and one transparent pane per sliding
  // leaf. Profile construction runs once, while moving a leaf only translates it.
  function create({room,plan,opaque}){
    const T=window.THREE;
    const {window:win}=plan;
    const W=win.width/1000,H=(win.head-win.sill)/1000;
    const group=new T.Group();
    group.name='东窗 · 双轨推拉窗';
    // X increases toward the exterior. The first 47 mm of the reveal are
    // reserved for the curtain. Local Z runs left to right from inside.
    group.position.set(plan.room.width/1000+.047,win.sill/1000,win.y/1000);
    room.add(group);
    const tracks={left:.024,right:.068},D=.092;
    // Leave a reachable strip beyond the two 190 mm curtain stacks even
    // when both leaves are parked on the same side.
    const sideInset=.026,overlap=.020,exposed=.246;
    const width=(W-2*sideInset+overlap)/2;
    const travel=width-overlap-exposed;
    const sill=.029,height=H-sill-.030;
    const trackDepth=.033,stile=.028,interlock=.050,rail=.030,seal=.0035;
    const closed={left:sideInset,right:W-sideInset-width};
    const opening={left:0,right:0},sashes={};
    const finish=new T.MeshStandardMaterial({vertexColors:true,roughness:.41,metalness:.31});
    const glass=new T.MeshStandardMaterial({color:0xc7e1e7,roughness:.13,metalness:.02,
      transparent:true,opacity:.067,depthWrite:false,side:T.DoubleSide,forceSinglePass:true,
      envMapIntensity:.52});
    const color=hex=>new T.Color(hex);
    const ink=color(0x2e4051),edge=color(0x536778),rubber=color(0x131d26);
    const recess=color(0x14212a),trim=color(0x738391),track=color(0x909ea5);
    const bronze=color(0xc99347);

    // Assemble chamfered aluminium sections in local coordinates. The four
    // long edges are bevelled in section rather than subdividing entire faces.
    function batch(){
      const position=[],normal=[],colors=[],indices=[];
      const a=new T.Vector3(),b=new T.Vector3(),c=new T.Vector3();
      function face(points,tint){
        const i=position.length/3;
        a.fromArray(points[0]);b.fromArray(points[1]);c.fromArray(points[2]);
        const n=b.sub(a).cross(c.sub(a)).normalize();
        for(const p of points){
          position.push(...p);normal.push(n.x,n.y,n.z);colors.push(tint.r,tint.g,tint.b);
        }
        for(let j=1;j<points.length-1;j++)indices.push(i,i+j,i+j+1);
      }
      // Bounds instead of centres make each section's relationship to glass,
      // stops and seals explicit. Vertical runs use the X/-Z cross-section.
      function bar(x0,x1,y0,y1,z0,z1,tint,bevel=.00055){
        const upright=y1-y0>z1-z0;
        const l=upright?-z1:y0,h=upright?-z0:y1;
        const r=Math.min(bevel,(x1-x0)*.28,(h-l)*.28);
        const section=r?[[x0+r,l],[x1-r,l],[x1,l+r],[x1,h-r],
          [x1-r,h],[x0+r,h],[x0,h-r],[x0,l+r]]:[[x0,l],[x1,l],[x1,h],[x0,h]];
        const cross=end=>section.map(([x,v])=>upright?[x,end,-v]:[x,v,end]);
        const start=cross(upright?y0:z0),end=cross(upright?y1:z1);
        face(start.slice().reverse(),tint);face(end,tint);
        for(let i=0;i<section.length;i++){
          const j=(i+1)%section.length;
          face([start[i],start[j],end[j],end[i]],tint);
        }
      }
      // The handle has a routed slot. Its lip is in front of the stile and
      // its dark floor is 12 mm behind the front plane.
      function pull(y,z,front){
        function profile(path,w,h,r){
          path.moveTo(-w,-h+r);path.quadraticCurveTo(-w,-h,-w+r,-h);
          path.lineTo(w-r,-h);path.quadraticCurveTo(w,-h,w,-h+r);
          path.lineTo(w,h-r);path.quadraticCurveTo(w,h,w-r,h);
          path.lineTo(-w+r,h);path.quadraticCurveTo(-w,h,-w,h-r);path.closePath();
          return path;
        }
        const form=profile(new T.Shape(),.012,.111,.005);
        form.holes.push(profile(new T.Path(),.0073,.099,.0048));
        const g=new T.ExtrudeGeometry(form,{depth:.0126,bevelEnabled:true,bevelThickness:.00035,
          bevelSize:.00035,bevelSegments:1,curveSegments:4});
        g.rotateY(-Math.PI/2).translate(front+.01165,y,z);
        const p=g.attributes.position,n=g.attributes.normal;
        for(let i=0;i<p.count;i++){
          const tint=n.getX(i)<-.75?edge:recess;
          indices.push(position.length/3);
          position.push(p.getX(i),p.getY(i),p.getZ(i));normal.push(n.getX(i),n.getY(i),n.getZ(i));
          colors.push(tint.r,tint.g,tint.b);
        }
        g.dispose();
        bar(front+.004,front+.012,y-.075,y-.06,z-.006,z+.006,bronze,.0006);
      }
      function finishMesh(owner,name){
        const g=new T.BufferGeometry();
        g.setAttribute('position',new T.Float32BufferAttribute(position,3));
        g.setAttribute('normal',new T.BufferAttribute(Int8Array.from(normal,n=>Math.round(n*127)),3,true));
        g.setAttribute('color',new T.BufferAttribute(Uint8Array.from(colors,c=>Math.round(c*255)),3,true));
        g.setIndex(indices);g.computeBoundingBox();g.computeBoundingSphere();
        const mesh=new T.Mesh(g,finish);mesh.name=name;
        mesh.castShadow=mesh.receiveShadow=true;
        owner.add(mesh);opaque.push(mesh);
        return mesh;
      }
      return {bar,pull,finishMesh};
    }

    const frame=batch();
    // Head, sill and jambs, with a narrow interior nosing on the sill.
    frame.bar(0,D,0,.020,0,W,ink,.0012);
    frame.bar(0,D,H-.021,H,0,W,ink,.001);
    frame.bar(0,.0035,.020,.024,.024,W-.024,edge,.0008);
    for(const z of [0,W-.024])frame.bar(0,D,.020,H-.021,z,z+.024,ink,.001);
    for(const x of Object.values(tracks)){
      frame.bar(x-.003,x+.003,.020,sill,.024,W-.024,track);
      frame.bar(x-.003,x+.003,H-.030,H-.021,.024,W-.024,track);
      frame.bar(x-.014,x+.014,sill,sill+height,.024,.026,rubber,.0003);
      frame.bar(x-.014,x+.014,sill,sill+height,W-.026,W-.024,rubber,.0003);
      for(const sign of [-1,1]){
        const lip=x+sign*.019;
        frame.bar(lip-.001,lip+.001,.020,.034,.024,W-.024,trim,.0003);
        frame.bar(lip-.001,lip+.001,H-.037,H-.021,.024,W-.024,edge,.0003);
      }
    }
    frame.finishMesh(group,'双轨窗框与窗台收口').userData.windowFrame=true;

    for(const side of ['left','right']){
      const left=side==='left',sash=sashes[side]=new T.Group();
      sash.name=left?'左窗扇 · 内轨':'右窗扇 · 外轨';
      sash.position.set(tracks[side],sill,closed[side]);
      group.add(sash);
      const solid=batch(),f=-trackDepth/2,b=trackDepth/2;
      solid.bar(f,b,0,rail,0,width,ink,.001);
      solid.bar(f,b,height-rail,height,0,width,ink,.001);
      const meeting=left?width-interlock:0,outer=left?0:width-stile;
      const glassStart=left?stile:interlock,glassEnd=width-(left?interlock:stile);
      solid.bar(f,b,rail,height-rail,outer,outer+stile,ink,.001);
      // Sliding weather seals meet behind the central sightline. Each stays
      // on its own track even when both leaves are parked on one side.
      const brush=left?b:f-.0038;
      const overlapAt=left?width-overlap/2:overlap/2;
      solid.bar(brush,brush+.0038,.0055,height-.0075,overlapAt-.004,overlapAt+.004,rubber);
      const py=.565,pz=left?width-.034:.034,lo=py-.1115,hi=py+.1115;
      solid.bar(f,b,rail,lo,meeting,meeting+interlock,ink,.001);
      solid.bar(f,b,hi,height-rail,meeting,meeting+interlock,ink,.001);
      solid.bar(f+.012,b,lo,hi,meeting,meeting+interlock,recess,.00035);
      solid.bar(f,f+.012,lo,hi,meeting,pz-.0125,ink,.0003);
      solid.bar(f,f+.012,lo,hi,pz+.0125,meeting+interlock,ink,.0003);
      solid.pull(py,pz,f);
      // Glass setting beads and continuous dark gaskets on both faces.
      for(const sign of [-1,1]){
        const x=sign*.005;
        solid.bar(x-.003,x+.003,rail,rail+seal,glassStart,glassEnd,rubber);
        solid.bar(x-.003,x+.003,height-rail-seal,height-rail,glassStart,glassEnd,rubber);
        solid.bar(x-.003,x+.003,rail+seal,height-rail-seal,glassStart,glassStart+seal,rubber);
        solid.bar(x-.003,x+.003,rail+seal,height-rail-seal,glassEnd-seal,glassEnd,rubber);
      }
      const metal=solid.finishMesh(sash,left?'左扇与内嵌拉手':'右扇与内嵌拉手');
      metal.userData.windowSash=side;
      const pane=new T.Mesh(new T.PlaneGeometry(glassEnd-glassStart,height-2*rail).rotateY(-Math.PI/2),glass);
      pane.name=left?'左扇玻璃':'右扇玻璃';pane.position.set(0,height/2,(glassStart+glassEnd)/2);
      pane.userData.windowSash=side;pane.userData.windowGlass=true;
      sash.add(pane);opaque.push(pane);
    }
    // A ray-only surface behind both tracks keeps a second click in the
    // opening useful after the glass has slid away.
    const gap=new T.Mesh(new T.PlaneGeometry(W-2*sideInset,height).rotateY(-Math.PI/2),
      new T.MeshBasicMaterial({visible:false}));
    gap.position.set(D,sill+height/2,W/2);
    gap.userData.windowGap=true;
    group.add(gap);opaque.push(gap);
    group.updateWorldMatrix(true,true);
    function setOpening(side,value){
      if(side!=='left'&&side!=='right')return;
      if(!Number.isFinite(value))return opening[side];
      const left=side==='left';
      const next=T.MathUtils.clamp(value,0,1-opening[left?'right':'left']);
      if(next!==opening[side]){
        opening[side]=next;
        sashes[side].position.z=closed[side]+(left?1:-1)*travel*next;
        sashes[side].updateWorldMatrix(true,true);
      }
      return next;
    }
    return {group,setOpening,opening,travel,sashes};
  }
  window.CET_BAUHAUS_WINDOW={create};
})();
