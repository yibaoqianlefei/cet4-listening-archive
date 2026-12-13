(() => {
  'use strict';

  function create() {
    const T=window.THREE;
    const v=(x,y,z=0)=>new T.Vector3(x,y,z);
    const up=v(0,1);
    const depth=v(0,0,1);
    const paint=new T.MeshPhysicalMaterial({
      color:0x22262a,roughness:.31,metalness:.17,clearcoat:.21,clearcoatRoughness:.36
    });
    const basePaint=new T.MeshPhysicalMaterial({
      color:0x252525,roughness:.53,metalness:.10,clearcoat:.13,clearcoatRoughness:.45
    });
    const blackenedSteel=new T.MeshStandardMaterial({color:0x686967,metalness:.73,roughness:.37});
    const steel=new T.MeshStandardMaterial({color:0xded4bd,metalness:.77,roughness:.34});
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
    scene.name='石墨黑平衡臂台灯';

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

    // Centre-to-centre distance of each of the two parallelogram arms is 235 mm.
    const lowerPivot=v(0,.060);
    const elbow=lowerPivot.clone().add(v(Math.sin(.34),Math.cos(.34)).multiplyScalar(.235));
    const upperPivot=elbow.clone().add(v(-Math.sin(.77),Math.cos(.77)).multiplyScalar(.235));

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
      for(const offset of [-.013,.013]) {
        const bar=mesh(owner,'方管连杆',roundedBlock(.008,.249,.011,.003,.00085),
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
    const head=group(scene,'碗形灯头',upperPivot.clone().add(v(-.103,-.080)));
    head.rotation.z=-.55;
    const outer=[[.0625,.000],[.0626,.003],[.0624,.011],[.0611,.025],[.0589,.040],
      [.0545,.054],[.049,.065],[.0415,.075],[.0325,.083],[.025,.087],[.020,.089]];
    const inner=outer.map(([r,y])=>[r-.0016,y]);
    lathe(head,'黑色旋压金属罩',outer,paint,64);
    lathe(head,'浅色反光内胆',[[0,.090],...inner.slice().reverse()],lining,64);
    const rim=mesh(head,'灯罩卷边',new T.TorusGeometry(.0614,.00105,8,64),steel,v(0,.0015));
    rim.rotation.x=Math.PI/2;
    lathe(head,'E27灯座外筒',[[.018,.086],[.021,.087],[.022,.090],[.022,.139],
      [.021,.144],[.0194,.145],[.005,.145],[0,.145]],paint);
    lathe(head,'金属饰圈',[[.0219,.125],[.0223,.1255],[.0223,.129],[.0219,.1295]],steel);
    lathe(head,'顶端绝缘帽',[[.005,.144],[.006,.146],[.006,.150],[.0045,.152],[0,.152]],rubber);
    lathe(head,'灯泡螺口',[[.011,.050],[.013,.051],[.013,.075],[.0113,.079],[0,.079]],steel,32);
    const bulb=lathe(head,'磨砂灯泡',[[0,.012],[.010,.014],[.019,.019],[.024,.025],[.026,.032],
      [.025,.040],[.022,.047],[.016,.053],[.011,.056]],bulbMaterial,40);
    bulb.castShadow=false;
    const lightOrigin=group(head,'灯罩出光点',v(0,.010));
    const lightTarget=group(head,'床头照明方向',v(.207,-.305,.063));
    const headPoint=(x,y,z)=>v(x,y,z).applyAxisAngle(depth,head.rotation.z).add(head.position);
    const neck=headPoint(.017,.092,0),stub=upperPivot.clone().add(v(-.018,-.003));
    rod(scene,'灯头转接节',neck,stub,.0067,steel);
    rod(scene,'灯头连接铰销',stub,upperPivot,.0072,paint);

    // Combine static parts by finish within each distinct picking zone.
    // Keep the spot transform on the head, independent of the mesh batches.
    scene.updateMatrixWorld(true);
    const batches=new Map(),parts=[];
    scene.traverse(part=>{
      if(!part.isMesh)return;
      parts.push(part);
      const shade=part.parent===head;
      const key=part.material.uuid+shade;
      if(!batches.has(key))batches.set(key,{shade,material:part.material,p:[],n:[],uv:[],indices:[]});
      const batch=batches.get(key),offset=batch.p.length/3;
      const g=part.geometry.clone().applyMatrix4(part.matrixWorld);
      for(const [name,attr] of [['p','position'],['n','normal'],['uv','uv']]){
        for(const value of g.attributes[attr].array)batch[name].push(value);
      }
      for(let i=0;i<(g.index?.count??g.attributes.position.count);i++)batch.indices.push(offset+(g.index?g.index.getX(i):i));
      g.dispose();
    });
    for(const part of parts)part.removeFromParent();
    for(const {shade,material,p,n,uv,indices} of batches.values()){
      const g=new T.BufferGeometry();
      g.setAttribute('position',new T.Float32BufferAttribute(p,3));
      g.setAttribute('normal',new T.Float32BufferAttribute(n,3));
      g.setAttribute('uv',new T.Float32BufferAttribute(uv,2));
      g.setIndex(indices);
      const part=mesh(scene,shade?'灯罩与灯头':'底座与双节平衡臂',g,material);
      if(shade)part.userData.roomLight='desk-lamp';
      if(material===bulbMaterial)part.castShadow=false;
    }
    return {scene,bulbMaterial,reflectorMaterial:lining,lightOrigin,lightTarget};
  }
  window.CET_DESK_LAMP_MODEL={create};
})();
