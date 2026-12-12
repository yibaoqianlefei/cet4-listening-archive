(() => {
  'use strict';

  function create(plan,oak){
    const T=window.THREE,chair=new T.Group(),V=T.Vector3;
    const compact=matchMedia('(pointer: coarse)').matches;
    const {PI,sin,cos,abs}=Math;
    const [x,z,w,d]=plan.items.chair;
    chair.name='包豪斯悬臂椅';
    const chrome=new T.MeshStandardMaterial({color:0xf6f7f9,metalness:.8,roughness:.16,envMapIntensity:2.1});
    const wood=new T.MeshStandardMaterial({map:oak[0],color:0x795338,bumpMap:oak[1],bumpScale:.00025,roughness:.41});
    const dark=new T.MeshStandardMaterial({color:0x19212c,roughness:.69});
    function part(name,g,material){
      const mesh=new T.Mesh(g,material);
      mesh.name=name;
      mesh.castShadow=mesh.receiveShadow=true;
      chair.add(mesh);
      return mesh;
    }
    // Local +X faces the desk. Both uprights, the two springs and the rear floor
    // crosspiece form one continuous tube with tangent bends at all four corners.
    const path=new T.CurvePath();
    let tip=new V(-.173,.596,-.178);
    function line(x,y,z){
      const p=new V(x,y,z);
      path.add(new T.LineCurve3(tip,p));tip=p;
    }
    function bend(x,y,z,ex,ey,ez){
      const end=new V(ex,ey,ez),corner=new V(x,y,z);
      path.add(new T.CubicBezierCurve3(tip,tip.clone().lerp(corner,.552285),end.clone().lerp(corner,.552285),end));
      tip=end;
    }
    line(-.182,.445,-.178);
    bend(-.181,.395,-.178,-.131,.395,-.178);
    line(.139,.395,-.178);
    bend(.191,.395,-.178,.192,.343,-.178);
    line(.195,.066,-.178);
    bend(.196,.014,-.178,.144,.014,-.178);
    line(-.117,.014,-.178);
    bend(-.169,.014,-.178,-.169,.014,-.126);
    line(-.169,.014,.126);
    bend(-.169,.014,.178,-.117,.014,.178);
    line(.144,.014,.178);
    bend(.196,.014,.178,.195,.066,.178);
    line(.192,.343,.178);
    bend(.191,.395,.178,.139,.395,.178);
    line(-.131,.395,.178);
    bend(-.181,.395,.178,-.182,.445,.178);
    line(-.173,.596,.178);
    part('一体折弯镀铬钢管',new T.TubeGeometry(path,compact?112:150,.012,compact?10:14),chrome);

    function texture(size,paint,repeat){
      const canvas=document.createElement('canvas');canvas.width=canvas.height=size;
      paint(canvas.getContext('2d'),size);
      const map=new T.CanvasTexture(canvas);
      map.colorSpace=T.SRGBColorSpace;map.wrapS=map.wrapT=T.RepeatWrapping;
      map.anisotropy=4;map.repeat.set(repeat,repeat);
      return map;
    }
    // A single strip of pale rattan, mapped lengthwise to each reed. Small
    // changes in fibre colour stay in register when the weave curves around.
    let seed=35731;
    function random(){
      seed=(Math.imul(seed,1664525)+1013904223)>>>0;
      return seed/4294967296;
    }
    const fibre=texture(128,(c,size)=>{
      const pixels=c.createImageData(size,size);
      for(let y=0;y<size;y++){
        const offset=y/(size-1)-.5;
        const edge=Math.pow(2*abs(offset),4);
        const grain=(random()-.5)*.10;
        const phase=random()*PI*2;
        for(let i=0;i<size;i++){
          const tint=.95+grain-.28*edge+.021*cos(2*PI*i/size+phase)+.05*(random()-.5);
          pixels.data.set([tint*244,tint*227,tint*192,255],4*(size*y+i));
        }
      }
      c.putImageData(pixels,0,0);
    },1);
    fibre.wrapT=T.ClampToEdgeWrapping;
    const lattice=new T.MeshStandardMaterial({map:fibre,vertexColors:true,roughness:.63});
    const linen=texture(128,(ctx,s)=>{
      const data=ctx.createImageData(s,s);
      let seed=700;
      for(let i=0;i<s*s;i++){
        seed=(Math.imul(seed,1664525)+1013904223)>>>0;
        const y=Math.floor(i/s),v=200+((i+y)%2)*23+26*seed/4294967296+6*sin(PI*y/2);
        data.data.set([v,v,v,255],4*i);
      }
      ctx.putImageData(data,0,0);
    },10);
    const upholstery=new T.MeshStandardMaterial({color:0x304e70,map:linen,roughness:.93,
      bumpMap:linen,bumpScale:.00024,vertexColors:true});
    const welt=new T.MeshStandardMaterial({color:0x142b47,roughness:.85});

    // Roundover profile with the broad faces kept flat. Sample the seat often enough
    // to support a shallow dish, a fuller front roll and compressed edges.
    function pad(name,mat,width,depth,height,radius,y,upholstered){
      const g=new T.BoxGeometry(depth,height,width,compact?12:16,6,compact?14:18);
      const {position:p,uv}=g.attributes,colors=[];
      const half=new V(depth/2,height/2,width/2),inner=half.clone().addScalar(-radius),lo=inner.clone().negate();
      const v=new V(),mid=new V();
      for(let i=0;i<p.count;i++){
        v.fromBufferAttribute(p,i);
        for(const axis of ['x','y','z']){
          const f=v[axis]/half[axis];
          v[axis]=half[axis]*sin(PI*f/2);
        }
        mid.copy(v).clamp(lo,inner);v.sub(mid).setLength(radius).add(mid);
        const a=v.x/half.x,b=v.z/half.z,t=v.y/height+.5;
        const k=(1-a*a)*(1-b*b);
        if(upholstered){
          v.y+=t*(.009*(1-b*b)-.011*k+.005*a);
          const gain=.68+.32*t-.09*k;
          colors.push(gain,gain,gain);
        }
        p.setXYZ(i,v.x+.025,y+v.y,v.z);
        uv.setXY(i,v.z+v.y*.57,v.x+v.y*.84);
      }
      if(upholstered)g.setAttribute('color',new T.Float32BufferAttribute(colors,3));
      else g.setAttribute('uv1',uv);
      g.computeVertexNormals();
      part(name,g,mat);
    }
    pad('胡桃木座板',wood,.411,.362,.018,.006,.415,false);
    pad('靛蓝织物坐垫',upholstery,.416,.369,.049,.021,.448,true);

    // The same rounded contour drives the walnut surround, and the seat piping.
    function contour(halfW,halfH,r,across=12){
      const points=[],steps=compact?6:10;
      for(let i=0;i<4;i++){
        const cx=(i===0||i===3?1:-1)*(halfW-r),cy=(i<2?1:-1)*(halfH-r);
        for(let j=0;j<=steps;j++){
          const t=(i+j/steps)*PI/2;
          points.push([cx+r*cos(t),cy+r*sin(t)]);
        }
        const last=points[points.length-1];
        const segments=i%2?12:across;
        for(let j=1;j<segments;j++){
          const f=1-2*j/segments;
          points.push([i%2?last[0]:last[0]*f,i%2?last[1]*f:last[1]]);
        }
      }
      return points;
    }
    function loop(points,r){
      return new T.TubeGeometry(new T.CatmullRomCurve3(points,true),compact?100:148,r,6,true);
    }
    part('滚边',loop(contour(.207,.183,.024).map(([a,b])=>new V(.025+b,.447+.002*b/.183,a)),.0016),welt);
    const back=(u,v,t=0)=>new V(-.177-v*.14-.019*(1-(u/.21)**2)+t,.711+v,u);
    // Corresponding rings bend together across the full width of the chair.
    // A triangulated flat cutout would leave a straight chord across the curved rails.
    const frame=new T.BufferGeometry(),vertices=[],texCoords=[],indices=[];
    const loops=[
      [.21,.111,.039,-.0075],[.21,.111,.039,.0075],
      [.209,.11,.038,.0098],[.207,.108,.036,.0105],
      [.182,.083,.019,.0105],[.18,.081,.017,.0098],
      [.179,.08,.016,.0075],[.179,.08,.016,.0021],
      [.185,.086,.022,.0021],[.185,.086,.022,-.0021],
      [.179,.08,.016,-.0021],[.179,.08,.016,-.0075],
      [.18,.081,.017,-.0098],[.182,.083,.019,-.0105],
      [.207,.108,.036,-.0105],[.209,.11,.038,-.0098]
    ];
    loops.forEach(([w,h,r,t],j)=>{
      const rim=contour(w,h,r,compact?24:32),n=rim.length;
      const next=(j+1)%loops.length;
      rim.forEach(([u,v],i)=>{
        const p=back(u,v,t),k=(i+1)%n;
        vertices.push(p.x,p.y,p.z);texCoords.push(u*1.9+v*.18,.36+v*1.35+t);
        indices.push(j*n+i,next*n+i,j*n+k,j*n+k,next*n+i,next*n+k);
      });
    });
    frame.setAttribute('position',new T.Float32BufferAttribute(vertices,3));
    frame.setAttribute('uv1',new T.Float32BufferAttribute(texCoords,2));
    frame.setIndex(indices);frame.computeVertexNormals();
    part('弧形胡桃木靠背',frame,wood);
    // Six-way cane. Paired warp/weft strips exchange levels at each crossing.
    // Diagonal binders run on opposite faces, leaving real octagonal openings.
    // Batch the reeds into one indexed mesh so the whole back is one draw.
    function weave(solid){
      const pitch=.0156,position=[],normal=[],color=[],uv=[],index=[];
      const section=solid?[[-1,1],[1,1],[1,-1],[-1,-1]]:[[-1,1],[1,1]];
      const samples=solid?(compact?5:7):4.5;
      const {ceil,min,max}=Math,diag=Math.SQRT1_2;
      const tint=new T.Color(),n=new V();
      function strip(px,py,dx,dy,side,diagonal){
        // Trim both ends in the recessed groove, including the rounded corners.
        let from=-1,to=1;
        for(let j=0;j<24;j++){
          const a=j*PI/12,x=cos(a),y=sin(a);
          const distance=.163*abs(x)+.064*abs(y)+.019-x*px-y*py;
          const dot=dx*x+dy*y;
          if(dot>.0001)to=min(to,distance/dot);
          else if(dot<-.0001)from=max(from,distance/dot);
          else if(distance<0)return;
        }
        if(to-from<.002)return;
        const start=position.length/3;
        const segments=ceil((to-from)/pitch*(diagonal?(solid?3:1.75):samples));
        const half=pitch*(diagonal?.089:.078)*(.971+.058*random());
        const phase=2*PI*random(),tone=.88+.18*random(),grain=random();
        tint.setHex(diagonal?0xe8c78e:0xdcb980).multiplyScalar(tone);
        for(let i=0;i<=segments;i++){
          const t=from+(to-from)*i/segments;
          const wave=2*PI*t/pitch;
          const ripple=sin(wave*.18+phase);
          const drift=.000085*ripple;
          const height=side*(diagonal?.00128+.000086*sin(wave*diag):.00056*sin(wave));
          const slope=side*2*PI/pitch*(diagonal?.000086*diag*cos(wave*diag):.00056*cos(wave));
          const base=position.length/3;
          for(let j=0;j<section.length;j++){
            const [edge,face]=section[j],across=drift+edge*half*(1+.026*ripple);
            const u=px+dx*t-dy*across,v=py+dy*t+dx*across;
            const sag=.0025*(1-(u/.183)**2)*(1-(v/.084)**2);
            const p=back(u,v,height+face*.000215-sag);
            position.push(p.x,p.y,p.z);
            // A slight roundover along the long edges catches grazing light.
            n.set(face,face*(.14-slope*dy)+.32*edge*dx,
              -face*(.038*u/(.21*.21)+slope*dx)-.32*edge*dy).normalize();
            normal.push(n.x,n.y,n.z);
            const shade=(.96+.028*ripple)*(diagonal?1:1-.21*(.5-.5*face*side*sin(wave)))
              *(.76+.24*T.MathUtils.smoothstep(min(.179-abs(u),.08-abs(v)),0,.012));
            color.push(tint.r*shade,tint.g*shade,tint.b*shade);
            uv.push(grain+t/.11,edge>0?1:0);
            if(solid&&i){
              const a=base-4+j,b=base-4+(j+1)%4;
              index.push(a,b,a+4,b,b+4,a+4);
            }
          }
          if(!solid&&i)index.push(base-2,base-1,base,base-1,base+1,base);
        }
        if(!solid)return;
        const a=start,b=start+segments*4;
        index.push(a,a+1,a+2,a,a+2,a+3,b,b+2,b+1,b,b+3,b+2);
      }
      for(const side of [-1,1]){
        for(let i=-12;i<=12;i++)strip((i+.165*side)*pitch,0,0,1,side,false);
        for(let i=-5;i<=5;i++)strip(0,(i+.165*side)*pitch,1,0,-side,false);
        for(let i=-17;i<=16;i++)strip(0,(i+.5)*pitch,diag,diag*side,side,true);
      }
      const geo=new T.BufferGeometry();
      geo.setAttribute('position',new T.Float32BufferAttribute(position,3));
      geo.setAttribute('normal',new T.Float32BufferAttribute(normal,3));
      geo.setAttribute('color',new T.Float32BufferAttribute(color,3));
      geo.setAttribute('uv',new T.Float32BufferAttribute(uv,2));
      geo.setIndex(index);
      return geo;
    }
    // Keep real openings and interlacing in the room, but omit the narrow
    // sidewalls. Only build the solid close-up strands on first inspection.
    const ribbon=lattice.clone();
    ribbon.side=T.DoubleSide;
    ribbon.shadowSide=T.DoubleSide;
    const cane=part('六向藤编靠背',weave(false),ribbon);
    let detail;
    Object.defineProperty(chair.userData,'upgradePreview',{value:copy=>{
      const backrest=copy.getObjectByName(cane.name);
      backrest.geometry=detail??=weave(true);
      backrest.material=lattice;
    }});
    // Four non-slip pads and two recessed attachment collars share a single draw.
    const pads=new T.InstancedMesh(new T.BoxGeometry(1,1,1),dark,6);
    let instance=0;
    for(const s of [-1,1]){
      for(const at of [-.095,.118]){
        pads.setMatrixAt(instance++,new T.Matrix4().makeScale(.043,.007,.023).setPosition(at,.0035,s*.178));
      }
      pads.setMatrixAt(instance++,new T.Matrix4().makeScale(.027,.009,.027).setPosition(-.173,.5955,s*.178));
    }
    pads.name='脚垫与连接件';pads.receiveShadow=true;chair.add(pads);
    // Retain the original placement envelope for saved layouts including angled rotations.
    const bounds=new T.Box3().setFromObject(chair,true);
    const dims=bounds.getSize(new V()),center=bounds.getCenter(new V());
    for(const mesh of chair.children)mesh.position.x-=center.x;
    chair.scale.set(.419/dims.x,1,.42/dims.z);
    // The measured pivot of the old chair was 6 mm aft of the nominal plan centre.
    chair.position.set((x+w/2-6)/1000,0,(z+d/2)/1000);
    return chair;
  }
  window.CET_BAUHAUS_CHAIR={create};
})();
