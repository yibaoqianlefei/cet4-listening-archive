(() => {
  'use strict';

  function create() {
    const T=window.THREE;
    const v=(x,y,z=0)=>new T.Vector3(x,y,z);
    const up=v(0,1);
    const depth=v(0,0,1);
    const paint=new T.MeshPhysicalMaterial({
      color:0x202021,roughness:.43,metalness:.17,clearcoat:.21,clearcoatRoughness:.36
    });
    const basePaint=new T.MeshPhysicalMaterial({
      color:0x252525,roughness:.53,metalness:.10,clearcoat:.13,clearcoatRoughness:.45
    });
    const blackenedSteel=new T.MeshStandardMaterial({color:0x373638,metalness:.76,roughness:.37});
    const steel=new T.MeshStandardMaterial({color:0x9b9b96,metalness:.65,roughness:.34});
    const rubber=new T.MeshStandardMaterial({color:0x161618,roughness:.82});
    // The lathe runs from the socket to the lip. Let the reflected glow fall off along that profile.
    const glowPixels=new Uint8Array(32*4);
    for(let i=0;i<32;i++){
      const shade=Math.round(255*(.16+.84*(1-i/31)**2));
      glowPixels.set([shade,shade,shade,255],i*4);
    }
    const glowMap=new T.DataTexture(glowPixels,1,32);
    glowMap.magFilter=glowMap.minFilter=T.LinearFilter;
    glowMap.needsUpdate=true;
    const lining=new T.MeshStandardMaterial({color:0xe1ddd1,roughness:.59,metalness:.1,
      emissive:0xffd4a7,emissiveMap:glowMap,emissiveIntensity:0});
    const bulbMaterial=new T.MeshStandardMaterial({
      color:0xe8e1d1,roughness:.37,emissive:0xffe6c9,emissiveIntensity:0
    });
    const scene=new T.Group();
    scene.name='黑色双节弹簧台灯';

    function group(parent,name,position) {
      const assembly=new T.Group();
      assembly.name=name;
      if(position)assembly.position.copy(position);
      parent.add(assembly);
      return assembly;
    }

    function mesh(parent,name,geometry,material,position) {
      const part=new T.Mesh(geometry,material);
      part.name=name;
      if(position)part.position.copy(position);
      part.castShadow=part.receiveShadow=true;
      parent.add(part);
      return part;
    }

    function lathe(parent,name,profile,material,segments=48) {
      return mesh(parent,name,new T.LatheGeometry(profile.map(([r,y])=>new T.Vector2(r,y)),segments),material);
    }

    function rod(parent,name,from,to,radius,material,segments=16) {
      const direction=to.clone().sub(from);
      const part=mesh(parent,name,new T.CylinderGeometry(radius,radius,direction.length(),segments),
        material,from.clone().lerp(to,.5));
      part.quaternion.setFromUnitVectors(up,direction.normalize());
      return part;
    }

    function wire(parent,name,points,radius,segments) {
      const path=new T.CatmullRomCurve3(points);
      return mesh(parent,name,new T.TubeGeometry(path,segments,radius,7,false),rubber);
    }

    function roundedBlock(width,height,thickness,radius,bevel) {
      const x=width/2-bevel,y=height/2-bevel,r=radius-bevel;
      const outline=new T.Shape();
      outline.moveTo(-x+r,-y);
      outline.lineTo(x-r,-y);outline.quadraticCurveTo(x,-y,x,-y+r);
      outline.lineTo(x,y-r);outline.quadraticCurveTo(x,y,x-r,y);
      outline.lineTo(-x+r,y);outline.quadraticCurveTo(-x,y,-x,y-r);
      outline.lineTo(-x,-y+r);outline.quadraticCurveTo(-x,-y,-x+r,-y);
      outline.closePath();
      return plateGeometry(outline,thickness,bevel);
    }

    function plateGeometry(outline,thickness,bevel) {
      const core=thickness-2*bevel;
      return new T.ExtrudeGeometry(outline,{
        depth:core,bevelEnabled:true,bevelSize:bevel,bevelThickness:bevel,bevelSegments:2,curveSegments:5
      }).translate(0,0,-core/2);
    }

    const base=group(scene,'圆形加重底座');
    lathe(base,'底座防滑垫',[[0,0],[.067,0],[.071,.001],[.071,.003],[.067,.004],[0,.004]],rubber);
    lathe(base,'直径150毫米圆座',[[0,.002],[.069,.002],[.073,.003],[.075,.006],[.075,.018],
      [.0745,.021],[.073,.024],[.069,.026],[.061,.028],[.05,.029],[.025,.0308],[0,.0315]],basePaint,64);
    lathe(base,'底座转轴套',[[0,.027],[.013,.027],[.0145,.030],[.0145,.049],
      [.013,.052],[.0105,.052],[.0105,.049]],paint);

    // Centre-to-centre distance of each of the two parallelogram arms is 260 mm.
    const lowerPivot=v(0,.060);
    const elbow=lowerPivot.clone().add(v(Math.sin(.39),Math.cos(.39)).multiplyScalar(.26));
    const upperPivot=elbow.clone().add(v(-Math.sin(.82),Math.cos(.82)).multiplyScalar(.26));

    function pin(parent,name,position,radius=.004) {
      rod(parent,name+'轴',position.clone().addScaledVector(depth,-.018),
        position.clone().addScaledVector(depth,.018),radius,blackenedSteel);
      const washer=new T.CylinderGeometry(radius*1.18,radius*1.18,.0025,16).rotateX(Math.PI/2);
      const head=new T.CylinderGeometry(radius*.79,radius*.79,.0025,8).rotateX(Math.PI/2);
      for(const side of [-1,1]) {
        mesh(parent,name+'垫圈',washer,blackenedSteel,position.clone().addScaledVector(depth,side*.0163));
        const screw=mesh(parent,name+'螺钉',head,steel,position.clone().addScaledVector(depth,side*.0178));
        const slot=mesh(parent,'螺钉槽',new T.BoxGeometry(radius*.95,.00065,.0006),
          blackenedSteel,screw.position.clone().addScaledVector(depth,side*.0013));
        slot.rotation.z=side*.48;
      }
    }

    function spring(parent,from,to) {
      const axis=to.clone().sub(from);
      const direction=axis.clone().normalize();
      const sideways=depth.clone().cross(direction);
      const coil=[];
      const turns=18;
      for(let i=0;i<=turns*7;i++) {
        const part=i/(turns*7);
        const angle=part*turns*2*Math.PI;
        coil.push(from.clone().addScaledVector(axis,.10+.80*part)
          .addScaledVector(sideways,.0042*Math.cos(angle)).addScaledVector(depth,.0042*Math.sin(angle)));
      }
      mesh(parent,'螺旋拉簧',new T.TubeGeometry(new T.CatmullRomCurve3(coil),turns*8,.00082,6,false),
        blackenedSteel);
      rod(parent,'拉簧前钩',from,coil[0],.00105,blackenedSteel);
      rod(parent,'拉簧后钩',coil[coil.length-1],to,.00105,blackenedSteel);
    }

    function arm(name,start,end) {
      const owner=group(scene,name,start);
      const span=end.clone().sub(start);
      const normal=v(-span.y,span.x).normalize();
      const direction=span.clone().normalize();
      for(const offset of [-.012,.012]) {
        const bar=mesh(owner,'方管连杆',roundedBlock(.0098,.274,.012,.004,.00085),
          paint,span.clone().multiplyScalar(.5).addScaledVector(normal,offset));
        bar.rotation.z=Math.atan2(-direction.x,direction.y);
        pin(owner,'端部铰接',normal.clone().multiplyScalar(offset),.0036);
        pin(owner,'端部铰接',span.clone().addScaledVector(normal,offset),.0036);
      }
      const fixed=span.clone().multiplyScalar(.045).addScaledVector(normal,.007);
      const moving=span.clone().multiplyScalar(.38).addScaledVector(normal,-.012);
      rod(owner,'拉簧固定销',fixed.clone().addScaledVector(depth,-.013),
        fixed.clone().addScaledVector(depth,.013),.0022,blackenedSteel);
      rod(owner,'连杆拉簧销',moving.clone().addScaledVector(depth,-.013),
        moving.clone().addScaledVector(depth,.013),.0022,blackenedSteel);
      for(const side of [-1,1]) {
        spring(owner,fixed.clone().addScaledVector(depth,side*.011),
          moving.clone().addScaledVector(depth,side*.011));
      }
    }
    arm('下段双连杆',lowerPivot,elbow);
    arm('上段双连杆',elbow,upperPivot);

    function clevis(name,centre,corners) {
      const holder=group(scene,name,centre);
      const outline=new T.Shape(corners.map(([x,y])=>new T.Vector2(x,y)));
      outline.closePath();
      const plate=plateGeometry(outline,.0045,.00085);
      for(const side of [-1,1])mesh(holder,'冲压铰接侧板',plate,paint,v(0,0,side*.0105));
      return holder;
    }

    const heel=clevis('底部双耳铰座',lowerPivot,[[-.023,-.029],[.014,-.027],[.020,-.008],
      [-.007,.018],[-.021,.015]]);
    rod(heel,'底部转轴',v(0,-.030),v(0,.008),.009,paint);
    clevis('中部肘关节',elbow,[[-.021,-.013],[-.022,.008],[-.015,.022],[.003,.025],
      [.021,.014],[.023,.002],[.017,-.012],[.002,-.021]]);
    clevis('灯头三角铰座',upperPivot,[[-.019,-.011],[-.022,.005],[-.004,.020],[.012,.020],
      [.019,-.006],[.011,-.017]]);

    // Local +Y points from the open rim into the socket. Two lathed surfaces share the lip.
    const head=group(scene,'碗形灯头',upperPivot.clone().add(v(-.111,-.079)));
    head.rotation.z=-.55;
    const outer=[[.0625,.000],[.0626,.003],[.0624,.011],[.0611,.025],[.0589,.040],
      [.0545,.054],[.049,.065],[.0415,.075],[.0325,.083],[.025,.087],[.020,.089]];
    const inner=outer.map(([r,y])=>[r-.0016,y]);
    lathe(head,'黑色旋压金属罩',outer,paint,64);
    lathe(head,'浅色反光内胆',[[0,.090],...inner.slice().reverse()],lining,64);
    const rim=mesh(head,'灯罩卷边',new T.TorusGeometry(.0614,.00105,8,64),paint,v(0,.0015));
    rim.rotation.x=Math.PI/2;
    lathe(head,'E27灯座外筒',[[.018,.086],[.021,.087],[.022,.090],[.022,.139],
      [.021,.144],[.0194,.145],[.005,.145],[0,.145]],paint);
    lathe(head,'顶端绝缘帽',[[.005,.144],[.006,.146],[.006,.150],[.0045,.152],[0,.152]],rubber);
    lathe(head,'灯泡螺口',[[.011,.050],[.013,.051],[.013,.075],[.0113,.079],[0,.079]],steel,32);
    const bulb=lathe(head,'磨砂灯泡',[[0,.012],[.010,.014],[.019,.019],[.024,.025],[.026,.032],
      [.025,.040],[.022,.047],[.016,.053],[.011,.056]],bulbMaterial,40);
    bulb.castShadow=false;
    const lightOrigin=group(head,'灯罩出光点',v(0,.010));
    const lightTarget=group(head,'床头照明方向',v(.224,-.285,.076));
    const headPoint=(x,y,z)=>v(x,y,z).applyAxisAngle(depth,head.rotation.z).add(head.position);
    const neck=headPoint(.017,.092,0),stub=upperPivot.clone().add(v(-.018,-.003));
    rod(scene,'灯头转接节',neck,stub,.0067,steel);
    rod(scene,'灯头连接铰销',stub,upperPivot,.0072,paint);

    const cable=group(scene,'电源线与线控开关');
    const feed=headPoint(.020,.112,.005);
    const glandEnd=headPoint(.027,.112,.006);
    rod(cable,'灯头出线护套',feed,glandEnd,.0043,rubber);
    wire(cable,'灯头柔性弯线',[feed,glandEnd,glandEnd.clone().add(v(.025,.016,.004)),
      upperPivot.clone().add(v(-.013,.043,.010)),upperPivot.clone().add(v(.015,.040,.012)),
      upperPivot.clone().add(v(.020,.015,.014)),upperPivot.clone().add(v(.019,.004,.014))],.0017,44);
    wire(cable,'灯臂后侧电缆',[upperPivot.clone().add(v(.019,.004,.014)),
      upperPivot.clone().lerp(elbow,.34).add(v(.013,.001,.015)),
      elbow.clone().add(v(.016,.016,.012)),elbow.clone().add(v(.021,.002,.014)),
      elbow.clone().lerp(lowerPivot,.53).add(v(.013,.005,.014)),
      lowerPivot.clone().add(v(.014,-.005,.013)),v(.048,.035,.030),
      v(.041,.021,.055),v(.009,.014,.068)],.0017,54);
    wire(cable,'底座外电缆',[v(.009,.014,.066),v(-.003,.006,.085),v(-.037,.003,.112),
      v(-.068,.004,.118),v(-.075,.007,.117)],.002,26);

    const switchBox=group(cable,'线控外壳',v(-.105,.007,.115));
    switchBox.rotation.y=.08;
    const switchShell=mesh(switchBox,'线控开关壳',roundedBlock(.057,.026,.014,.009,.002),paint);
    switchShell.rotation.x=Math.PI/2;
    const recess=mesh(switchBox,'开关凹座',roundedBlock(.023,.013,.0018,.004,.0005),rubber,v(0,.0068));
    recess.rotation.x=Math.PI/2;
    const switchRocker=group(switchBox,'线控拨片',v(0,.008,0));
    const paddle=mesh(switchRocker,'线控拨片面板',roundedBlock(.020,.010,.002,.003,.00055),paint);
    paddle.rotation.x=Math.PI/2;
    wire(cable,'插头电缆',[v(-.132,.007,.113),v(-.145,.005,.111),v(-.154,.006,.103),
      v(-.162,.008,.096)],.002,18);
    const plug=group(cable,'双插脚电源插头',v(-.174,.007,.092));
    plug.rotation.y=-.18;
    const plugCase=mesh(plug,'插头绝缘体',roundedBlock(.025,.024,.014,.004,.0014),rubber);
    plugCase.rotation.x=Math.PI/2;
    for(const side of [-1,1])mesh(plug,'插脚',new T.BoxGeometry(.012,.0015,.004),steel,v(-.017,.001,side*.0062));

    return {scene,bulbMaterial,reflectorMaterial:lining,lightOrigin,lightTarget,switchRocker};
  }

  window.CET_DESK_LAMP_MODEL={create};
})();
