(() => {
  'use strict';

  function create({compact=false}={}){
    const T=window.THREE,TAU=2*Math.PI;
    const scene=new T.Group();
    scene.name='白瓷扭褶花器与粉玫瑰';
    let seed=17321;
    function random(){
      seed=(Math.imul(seed,1664525)+1013904223)>>>0;
      return seed/4294967296;
    }
    function makeSurface(withUV=true){
      const positions=[],colors=[],indices=[],uv=[];
      const point=new T.Vector3();
      return {
        add(rows,cols,sample,transform=null){
          const start=positions.length/3;
          for(let i=0;i<=rows;i++)for(let j=0;j<=cols;j++){
            const u=j/cols,v=i/rows,[x,y,z,color]=sample(u,v,i);
            point.set(x,y,z);
            if(transform)point.applyMatrix4(transform);
            positions.push(point.x,point.y,point.z);colors.push(color.r,color.g,color.b);
            if(withUV)uv.push(u,v);
          }
          for(let i=0;i<rows;i++)for(let j=0;j<cols;j++){
            const a=start+i*(cols+1)+j,b=a+cols+1;
            indices.push(a,b,a+1,a+1,b,b+1);
          }
        },
        geometry(){
          const g=new T.BufferGeometry();
          g.setAttribute('position',new T.Float32BufferAttribute(positions,3));
          g.setAttribute('color',new T.Float32BufferAttribute(colors,3));
          if(withUV)g.setAttribute('uv',new T.Float32BufferAttribute(uv,2));
          g.setIndex(indices);g.computeVertexNormals();
          return g;
        }
      };
    }
    function mesh(name,geometry,material,parent){
      const object=new T.Mesh(geometry,material);
      object.name=name;object.castShadow=object.receiveShadow=true;
      parent.add(object);return object;
    }
    function ceramicNormal(){
      const size=128,values=new Uint8Array(size*size);
      for(let y=0;y<size;y++)for(let x=0;x<size;x++)
        values[y*size+x]=Math.round(128+(random()-.5)*76+6*Math.sin(x*.295)*Math.cos(y*.245));
        const canvas=document.createElement('canvas');canvas.width=canvas.height=size;
      const ctx=canvas.getContext('2d'), pixels=ctx.createImageData(size,size);
      for(let y=0;y<size;y++)for(let x=0;x<size;x++){
        const sample=(u,v)=>values[((v+size)%size)*size+(u+size)%size];
        const dx=(sample(x-1,y)-sample(x+1,y))/310;
        const dy=(sample(x,y-1)-sample(x,y+1))/310;
        const length=Math.hypot(dx,dy,1);
        pixels.data.set([128+127*dx/length,128+127*dy/length,128+127/length,255],4*(y*size+x));
      }
      ctx.putImageData(pixels,0,0);
      const map=new T.CanvasTexture(canvas);
      map.wrapS=map.wrapT=T.RepeatWrapping;map.repeat.set(7,4);
      map.name='瓷釉微观起伏';
      return map;
    }
    const porcelain=new T.MeshPhysicalMaterial({name:'象牙白缎面陶瓷',vertexColors:true,
      roughness:.48,clearcoat:.18,clearcoatRoughness:.47,normalMap:ceramicNormal(),normalScale:new T.Vector2(.18,.18),
      side:T.FrontSide});
    const ivory=new T.Color(0xf1eee6),interior=new T.Color(0xb0ad9d),foot=new T.Color(0xdedbd0);
    const envelope=new T.SplineCurve([
      [0,.79],[.027,.866],[.068,.946],[.16,.998],[.32,1],[.53,.955],
      [.72,.875],[.9,.778],[1,.713]
    ].map(([x,y])=>new T.Vector2(x,y)));
    // Sample radius against physical height, including the rounded heel and tapered mouth.
    const profile=envelope.getPoints(160);
    function radiusAt(t){
      const next=profile.findIndex(p=>p.x>=t);
      if(next<1)return profile[next<0?profile.length-1:0].y;
      const a=profile[next-1],b=profile[next];
      return T.MathUtils.lerp(a.y,b.y,(t-a.x)/(b.x-a.x));
    }
    function vase(name,height,radius,x,z,phase){
      const group=new T.Group();group.name=name;
      group.position.set(x,0,z);scene.add(group);
      const surface=makeSurface(),thickness=.0044*height/.275,bevel=thickness/2;
      const floor=.009*height/.275,lip=.0017*height/.275;
      const rings=[[0,0,0,'foot'],[0,.763*radius,0,'foot']];
      // Keep more samples on the lit outside than on the recessed inner wall.
      const count=compact?22:112, columns=compact?72:144;
      const inner=compact?12:count,roll=compact?6:12;
      for(let i=0;i<=count;i++){
        const v=i/count,t=compact?v*(.54+.46*v):v;
        rings.push([t,radius*radiusAt(t),t*(height-bevel),'outer']);
      }
      // The rolled lip joins the outside and inside as one continuous watertight shell.
      for(let i=1;i<=roll;i++){
        const a=Math.PI*i/roll;
        rings.push([1,radius*radiusAt(1)-bevel*(1-Math.cos(a)),height-bevel+Math.sin(a)*bevel,'rim']);
      }
      for(let i=inner-1;i>=0;i--){
        const y=floor+(height-bevel-floor)*i/inner,t=y/(height-bevel);
        rings.push([t,radius*radiusAt(t)-thickness,y,'inside']);
      }
      rings.push([0,.001,floor,'inside'],[0,0,floor,'inside']);
      surface.add(rings.length-1,columns,(u,v,i)=>{
        const [t,base,y,zone]=rings[i],a=u*TAU;
        const turn=phase+.88*t+.088*Math.sin(t*Math.PI);
        const theta=a-turn;
        const wave=Math.cos(6*theta)*.84+Math.cos(12*theta+.36)*.16;
        const flutes=base>.02?(.048+.127*Math.sin(t*Math.PI)**.78+.019*t)*wave:0;
        const r=base*(1+flutes+.012*Math.cos(3*a+.4)+.018*Math.cos(2*a-.55));
        const rim=lip*(.69*Math.cos(6*theta-.31)+.45*Math.cos(3*a+.63))*t**7;
        const color=zone==='inside'?interior.clone().lerp(ivory,.24+.68*t**2):zone==='foot'?foot:ivory;
        return [Math.cos(a)*r,y+rim,Math.sin(a)*r,color];
      });
      const geometry=surface.geometry();
      // The samples at 0° and 360° share the same smoothed normal.
      const normals=geometry.getAttribute('normal'),p=new T.Vector3(),q=new T.Vector3();
      for(let i=0;i<rings.length;i++){
        const a=i*(columns+1),b=a+columns;
        p.fromBufferAttribute(normals,a).add(q.fromBufferAttribute(normals,b)).normalize();
        normals.setXYZ(a,p.x,p.y,p.z);normals.setXYZ(b,p.x,p.y,p.z);
      }
      mesh('连体瓷壳、釉口与内腔',geometry,porcelain,group);
      return group;
    }

    const large=vase('高款白瓷瓶',.275,.071,0,0,.14);
    const flowers=new T.Group();
    flowers.name='六枝粉玫瑰';
    large.add(flowers);
    const petalMaterial=new T.MeshPhysicalMaterial({name:'粉玫瑰缎面花瓣',vertexColors:true,side:T.DoubleSide,
      roughness:.73,sheen:.52,sheenRoughness:.7,sheenColor:0xffab9e,clearcoat:.025});
    const stemMaterial=new T.MeshStandardMaterial({name:'橄榄色花茎',color:0x596039,roughness:.82});
    const leafMaterial=new T.MeshStandardMaterial({name:'墨绿色叶片',vertexColors:true,side:T.DoubleSide,roughness:.82});
    const veinMaterial=new T.MeshStandardMaterial({name:'叶脉',color:0x738059,roughness:.86});
    const green=new T.Color(0x344934),greenRim=new T.Color(0x5f6c48);
    const blush=new T.Color(0xec9ba2),rimPink=new T.Color(0xb8405a),highlight=new T.Color(0xffdfd0);
    const basePink=new T.Color(0xe2aa7f);
    // The room picks the entire vase. Bake bloom transforms into one pink and
    // one green surface there, keeping both beneath the removable bouquet.
    const B=makeSurface(!compact),petals=compact?makeSurface(false):null;
    const outerSteps=[0,4,7,9,10,11,12],innerSteps=[0,4,7,9,10,12];
    const up=new T.Vector3(0,1,0),temp=new T.Vector3();

    function tube(name,curve,steps,radius,sides,material){
      if(!compact){
        mesh(name,new T.TubeGeometry(curve,steps,radius,sides,false),material,flowers);
        return;
      }
      const {normals,binormals}=curve.computeFrenetFrames(steps,false);
      const centers=curve.getSpacedPoints(steps);
      B.add(steps,sides,(u,t,i)=>{
        temp.copy(centers[i]).addScaledVector(normals[i],-radius*Math.cos(u*TAU))
          .addScaledVector(binormals[i],radius*Math.sin(u*TAU));
        return [temp.x,temp.y,temp.z,material.color];
      });
    }

    function flower(name,position,axis,scale){
      const bloom=new T.Group();
      bloom.name=name;bloom.position.copy(position);
      bloom.quaternion.setFromUnitVectors(up,axis.clone().normalize());
      bloom.scale.setScalar(scale);
      if(compact)bloom.updateMatrix();
      else flowers.add(bloom);
      const transform=compact?bloom.matrix:null,surface=petals||makeSurface();
      const rings=[
        {count:7,spread:.041,rise:.035,curl:.004,y:0},
        {count:8,spread:.035,rise:.033,curl:.004,y:.004},
        {count:7,spread:.027,rise:.031,curl:.003,y:.010},
        {count:6,spread:.019,rise:.027,curl:.002,y:.015},
        {count:5,spread:.010,rise:.022,curl:.001,y:.022}
      ];
      for(const [index,ring] of rings.entries())for(let n=0;n<ring.count;n++){
        const spacing=TAU/ring.count,spin=n*spacing+index*.91;
        const variation=.97+random()*.07,tone=.89+random()*.14;
        const ripple=random()*TAU;
        // Retain all five whorls and concentrate rows around the rolled edges.
        const steps=index<2?outerSteps:innerSteps;
        surface.add(compact?steps.length-1:21,compact?(index<2?6:4):21,(u,v,i)=>{
          const t=compact?steps[i]/12:v;
          const side=2*u-1,bow=side*side,edge=t**8;
          const curve=t*(1-.19*bow*t**3);
          const opening=Math.sin(Math.PI*.79*t)**.62;
          // Keep adjacent petals in separate angular sectors for clean visible edges.
          const a=spin+(.08+.030*index)*t+side*spacing*.473*opening;
          const bend=Math.max(0,(t-.83)/.17);
          const r=.0029+ring.spread*(.19+.81*Math.sin(curve*Math.PI*.59)**.83)*variation
            +.0016*bend*bow;
          const waviness=(Math.sin(u*17+ripple)*.00072+Math.sin(u*31+ripple*.8)*.00030)*edge;
          const y=ring.y+ring.rise*Math.sin(curve*Math.PI/2)*variation-ring.curl*bend**1.4+waviness;
          const vein=Math.sin(u*95+2*Math.sin(t*3.4)+ripple)*.016*t;
          const c=basePink.clone().lerp(blush,Math.min(1,t*1.9+.14*index))
            .lerp(highlight,Math.max(0,Math.sin(u*5.3+ripple)+.15)*.16+vein)
            .lerp(rimPink,edge*(.30+.16*Math.sin(u*13+ripple))+(1-t)*.15)
            .lerp(highlight,.57*t**46).multiplyScalar(tone);
          return [r*Math.cos(a),y,r*Math.sin(a),c];
        },transform);
      }
      // A colored bud fills the inner volume between the overlapping petal layers.
      const core=petals||makeSurface(), profile=new T.SplineCurve([
        [0,-.004],[.007,-.003],[.015,.005],[.023,.014],[.027,.023],
        [.026,.029],[.018,.035],[.010,.038],[0,.038]
      ].map(([r,y])=>new T.Vector2(r,y)));
      const coreProfile=profile.getPoints(compact?10:45);
      core.add(coreProfile.length-1,compact?16:72,(u,v,i)=>{
        const a=u*TAU;
        const {x:radius,y}=coreProfile[i];
        const r=radius*(1+.028*Math.sin(a*6-v*3.1));
        const tint=blush.clone().lerp(rimPink,.30+.11*Math.sin(a*11+v*6))
          .lerp(highlight,.27*(1-v));
        return [r*Math.cos(a),y,r*Math.sin(a),tint];
      },transform);
      if(!compact){
        mesh('玫瑰花苞',core.geometry(),petalMaterial,bloom);
        mesh('层叠玫瑰花瓣',surface.geometry(),petalMaterial,bloom);
      }
      // Narrow pointed sepals tuck underneath the outside petals.
      const sepals=compact?B:makeSurface();
      for(let n=0;n<5;n++){
        const a=n*TAU/5;
        sepals.add(compact?5:12,compact?2:8,(u,t)=>{
          const width=.006*Math.sin(Math.PI*t)*(u*2-1),r=.003+.024*t;
          return [r*Math.cos(a)-width*Math.sin(a),-.009+.020*t**1.6,r*Math.sin(a)+width*Math.cos(a),green];
        },transform);
      }
      if(!compact)mesh('五片花萼',sepals.geometry(),leafMaterial,bloom);
    }
    function leaf(root,tip,width,index){
      const length=tip.clone().sub(root);
      const side=new T.Vector3().crossVectors(length, new T.Vector3(.18,.62,1)).normalize();
      const vein=[];
      B.add(compact?12:22,compact?4:12,(u,t)=>{
        const s=u*2-1;
        const teeth=1-.18*(t*20-Math.floor(t*20));
        const w=width*Math.sin(Math.PI*t)**.72*teeth;
        temp.copy(root).addScaledVector(length,t).addScaledVector(side,s*w);
        temp.y+=Math.sin(Math.PI*t)*(.008-.008*s*s);
        const tint=green.clone().lerp(greenRim,.13+.17*(1-t)+.24*Math.abs(s)**3+.08*Math.sin(index+t*45));
        return [temp.x,temp.y,temp.z,tint];
      });
      for(let i=0;i<=12;i++){
        const t=i/12,v=root.clone().addScaledVector(length,t);
        v.y+=Math.sin(Math.PI*t)*.008+.0005;vein.push(v);
      }
      tube('叶片主脉',new T.CatmullRomCurve3(vein),compact?8:12,.00044,compact?3:4,veinMaterial);
      if(compact)return;
      for(const t of [.27,.45,.62,.76])for(const sign of [-1,1]){
        const middle=root.clone().addScaledVector(length,t);
        middle.y+=Math.sin(Math.PI*t)*.008+.0007;
        const end=root.clone().addScaledVector(length,t+.13).addScaledVector(side,sign*width*.78*Math.sin(Math.PI*(t+.13))**.72);
        end.y+=Math.sin(Math.PI*(t+.13))*.003+.0005;
        mesh('叶片侧脉',new T.TubeGeometry(new T.LineCurve3(middle,end),1,.00021,3,false),veinMaterial,flowers);
      }
    }

    function fractionAtHeight(stem,height){
      let low=0,high=1;
      for(let i=0;i<12;i++){
        const t=(low+high)/2;
        if(stem.getPointAt(t).y<height)low=t;
        else high=t;
      }
      return high;
    }

    const arrangement=[
      [ -.076,.429,-.013,-.43,.84,.29,.98 ],
      [ -.016,.405,-.032,-.07,.95,.42,.94 ],
      [  .057,.425,-.027,.37,.86,.29,.94 ],
      [ -.117,.365,.018,-.53,.58,.66,.97 ],
      [  .003,.348,.058,.03,.73,.74,1.06 ],
      [  .112,.364,.022,.53,.62,.56,.99 ]
    ];
    for(const [i,[x,y,z,ax,ay,az,scale]] of arrangement.entries()){
      const bottom=new T.Vector3((i-2.5)*.005,.052,(i%3-1)*.009);
      const neck=new T.Vector3(x*.20,.273,z*.29);
      const end=new T.Vector3(x,y,z);
      const bend=new T.Vector3(x*.63,.273+(y-.273)*.63,z*.66);
      const stem=new T.CatmullRomCurve3([bottom,neck,bend,end]);
      tube('玫瑰枝条 '+(i+1),stem,compact?18:38,.0024,compact?5:8,stemMaterial);
      flower('玫瑰花冠 '+(i+1),end,new T.Vector3(ax,ay,az),scale);
      for(let j=0;j<2;j++){
        // The low leaves start above the highest point of the lip. The stems
        // continue through the opening, so no leaf has to pass through the shell.
        const lower=fractionAtHeight(stem,.294+i*.0015);
        const start=stem.getPointAt(Math.max(lower,.68+j*.13));
        const sign=i%2?1:-1,spread=j===0?.063:.042;
        const tip=start.clone().add(new T.Vector3(sign*(j===0?1:-.65)*spread,j===0?.011:.025,(j===0?.032:-.028)+(i%3-1)*.013));
        leaf(start,tip,j===0?.018:.013,i*2+j);
      }
    }
    if(compact)mesh('六枝玫瑰花苞与花瓣',petals.geometry(),petalMaterial,flowers);
    mesh(compact?'玫瑰枝叶与花萼':'具锯齿边缘的深绿玫瑰叶',B.geometry(),leafMaterial,flowers);
    return {scene,flowers};
  }
  window.CET_VASE_MODEL={create};
})();
