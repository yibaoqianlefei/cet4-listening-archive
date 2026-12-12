(() => {
  'use strict';

  // Metres in the bed's local axes. The wall is at z=0, the foot at +z.
  function create(plan,oak){
    const T=window.THREE;
    const bed=new T.Group();
    const upgrades=[];
    const [left,back]=plan.items.bed;
    bed.position.set((left+774)/1000,0,back/1000);
    bed.name='包豪斯双人床';
    function shaded(name,geometry,material,compact){
      // Local ambient visibility was sampled on the complete assembly. It follows
      // the bedding when the layout moves or the inspector clones the bed.
      const shade=window.CET_BED_SHADING;
      const encoded=(compact && shade?.compact[name]) || shade?.full[name];
      if(encoded){
        const light=atob(encoded);
        const {position,color}=geometry.attributes;
        if(light.length===position.count){
          const rgb=color || new T.BufferAttribute(new Float32Array(3*position.count),3);
          for(let i=0;i<position.count;i++){
            const k=(color?color.getX(i):1)*light.charCodeAt(i)/255;
            rgb.setXYZ(i,k,k,k);
          }
          if(!color){
            geometry.setAttribute('color',rgb);
            material=material.clone();
            material.vertexColors=true;
          }
        }
      }
      return material;
    }
    function mesh(name,geometry,material,x=0,y=0,z=0){
      const obj=new T.Mesh(geometry,shaded(name,geometry,material,true));
      obj.name=name;
      obj.position.set(x,y,z);
      obj.castShadow=obj.receiveShadow=true;
      bed.add(obj);
      return obj;
    }
    const {sin,cos,PI,abs,max,min,sqrt,exp}=Math;
    const V=T.Vector3;
    const clamp=(v,lo=0,hi=1)=>max(lo,min(hi,v));
    function smooth(t){t=clamp(t);return t*t*(3-2*t);}
    const bell=t=>exp(-t*t);
    const standard=options=>new T.MeshStandardMaterial(options);
    const walnut=standard({color:0x765239,roughness:.43,map:oak[0],bumpMap:oak[1],bumpScale:.00032});
    const chrome=standard({color:0xf8faff,metalness:.81,roughness:.138,envMapIntensity:2.35});
    const umber=standard({color:0x352018,roughness:.55});
    // Yarn-scale relief is independent of the dyed pattern. Both maps mipmap
    // down to a uniform finish at room distance to avoid shimmering.
    let seed=1773;
    function random(){
      seed=(Math.imul(1664525,seed)+1013904223)>>>0;
      return seed/4294967296;
    }
    function textile(width,height,paint,relief=false){
      const canvas=document.createElement('canvas');
      canvas.width=width;canvas.height=height;
      const ctx=canvas.getContext('2d');
      paint(ctx,width,height);
      const data=ctx.getImageData(0,0,width,height);
      const warp=Array.from({length:width},()=>random()-.5);
      for(let y=0;y<height;y++){
        const weft=random()-.5;
        for(let x=0;x<width;x++){
          const i=4*(y*width+x);
          const twist=((x+y)&1)-.5;
          const gain=1+(.15*(random()-.5)+.051*weft+.04*warp[x]+.09*twist)*(relief?3:1);
          for(let c=0;c<3;c++)data.data[i+c]*=gain;
        }
      }
      ctx.putImageData(data,0,0);
      const texture=new T.CanvasTexture(canvas);
      if(!relief)texture.colorSpace=T.SRGBColorSpace;
      texture.wrapS=texture.wrapT=T.RepeatWrapping;
      texture.anisotropy=4;
      return texture;
    }
    function fill(ctx,color,x,y,w,h){ctx.fillStyle=color;ctx.fillRect(x,y,w,h);}
    const yarn=textile(256,256,(c,w,h)=>fill(c,'#eeeeed',0,0,w,h));
    const relief=textile(256,256,(c,w,h)=>fill(c,'#929292',0,0,w,h),true);
    function fabric(color,map=yarn,scale=.00052){
      return standard({color,map,bumpMap:relief,bumpScale:scale,roughness:.91,vertexColors:true});
    }
    yarn.repeat.set(3.5,3.5);relief.repeat.set(3.5,3.5);
    const denim=fabric(0x798ca8),cuff=fabric(0x899bb6),ochre=fabric(0xc19a66);
    const sheet=fabric(0x897365),cloud=fabric(0xa5b8bc,yarn,.001),navy=fabric(0x1f395a,yarn,.001);
    cloud.vertexColors=navy.vertexColors=false;
    function bands(base,stripes){
      return fabric(0xffffff,textile(512,256,(c,w,h)=>{
        fill(c,base,0,0,w,h);
        for(const [x,width,color] of stripes)fill(c,color,x,0,width,h);
        for(const x of [0,w-8])fill(c,'#19253e',x,0,8,h);
      }));
    }
    const indigo=bands('#2c2c36',[[34,48,'#293854'],[96,112,'#596493'],[324,92,'#555e87'],[456,20,'#293351']]);
    const olive=bands('#716343',[[72,15,'#45547b'],[207,34,'#4e5372'],[254,5,'#344068'],[401,29,'#475473']]);
    const fine=[];
    for(let x=14;x<500;x+=101)fine.push([x,24,'#242540'],[x+28,5,'#b5a49a'],[x+79,4,'#d2c6ab']);
    const wine=bands('#743932',fine);
    const woven=fabric(0xffffff,textile(1024,640,(c,w,h)=>{
      fill(c,'#d6c5ab',0,0,w,h);
      c.fillStyle='#24573f';c.beginPath();c.moveTo(0,130);
      c.bezierCurveTo(265,152,482,100,648,163);
      c.bezierCurveTo(846,212,923,150,1024,146);
      c.lineTo(1024,458);c.bezierCurveTo(828,321,677,504,513,377);
      c.bezierCurveTo(362,270,269,415,0,461);c.fill();
      c.fillStyle='#91b2c0';c.beginPath();c.moveTo(0,72);
      c.bezierCurveTo(214,191,236,115,406,176);
      c.bezierCurveTo(543,306,269,241,293,416);
      c.bezierCurveTo(308,495,222,508,224,640);c.lineTo(0,640);c.fill();
      c.strokeStyle='#302b24';c.lineWidth=5;
      for(const [x,y,r,a] of [[324,499,16,.63],[395,444,20,.21],[466,532,25,1.06],[546,429,21,.7]]){
        c.beginPath();c.ellipse(x,y,r,14,a,0,PI*2);c.stroke();
      }
      fill(c,'#e6dac5',0,0,w,139);
      for(let i=0;i<14;i++)fill(c,'#201f1d',i*w/14,69*(i%2),w/14+1,69);
      c.strokeStyle='#1a3729';c.lineWidth=14;c.strokeRect(0,0,w,h);
    }),.0013);
    // Fine stress lines are local to seams and creases. The long pleats live in
    // the mesh, these softer ridges only perturb the light across the cotton.
    function pressedCotton(mat,lines,scale){
      const draw=(c,w,h)=>{
        fill(c,'#868686',0,0,w,h);
        for(const [x,y,endX,endY,bow,width] of lines){
          const dx=endX-x,dy=endY-y,length=Math.hypot(dx,dy);
          c.save();c.translate(x*w,y*h);c.scale(w,h);
          c.rotate(Math.atan2(dy,dx));
          for(let i=0;i<44;i++){
            const t=i/43;
            const grad=c.createLinearGradient(0,0,length,0);
            const tone=Math.round(135+79*(Math.exp(-(((t-.31)/.14)**2))-.97*Math.exp(-(((t-.54)/.11)**2))));
            for(const [stop,alpha] of [[0,0],[.24,.83],[.5,1],[.8,.62],[1,0]]){
              grad.addColorStop(stop,'rgba('+tone+','+tone+','+tone+','+alpha+')');
            }
            const offset=(t-.5)*width;
            c.strokeStyle=grad;c.lineWidth=width/36;c.beginPath();
            c.moveTo(0,offset*.37);
            c.bezierCurveTo(length*.36,offset+bow,length*.7,offset+bow*.78,length,.42*offset);
            c.stroke();
          }
          c.restore();
        }
      };
      mat.bumpMap=textile(1024,512,draw,true);
      mat.bumpScale=scale;
    }
    pressedCotton(denim,[
      [.86,.09,.59,.25,.022,.04],[.89,.097,.73,.194,-.015,.021],
      [.92,.21,.56,.20,-.026,.03],[.98,.18,.77,.235,-.021,.017],
      [.53,.31,.28,.081,.026,.035],[.12,.24,.48,.074,-.03,.048],
      [.42,.13,.26,.22,.014,.022],[.67,.14,.43,.22,-.03,.025],
      [.09,.33,.32,.28,.012,.024],[.14,.69,.28,.81,-.026,.031],
      [.72,.57,.91,.42,.012,.019],[.93,.52,.79,.65,-.016,.026]
    ],.00145);
    pressedCotton(cuff,[
      [.76,.015,.68,.88,.014,.028],[.72,.14,.68,.67,-.008,.022],
      [.45,.03,.66,.84,-.036,.026],[.57,.12,.38,.83,-.029,.029],
      [.26,.98,.33,.05,-.018,.031],[.27,.87,.21,.04,-.026,.015],
      [.87,.11,.95,.92,.031,.032],[.41,.21,.51,.98,.019,.024]
    ],.00078);
    seed=65749;
    // The long faces stay planar. The short segments are concentrated on the fillets.
    function slab(name,mat,w,h,d,x,y,z,r=.009){
      const span=(mat===cloud||mat===navy) ? .069 : .18;
      const segments=[w,h,d].map(size=>4+Math.ceil((size-2*r)/span));
      const g=new T.BoxGeometry(w,h,d,...segments);
      const {position:p,normal:n,uv}=g.attributes;
      const half=new V(w/2,h/2,d/2),core=half.clone().addScalar(-r),v=new V(),dir=new V();
      for(let i=0;i<p.count;i++){
        v.fromBufferAttribute(p,i);
        for(let k=0;k<3;k++){
          const axis=['x','y','z'][k],q=v[axis]/half[axis],count=segments[k];
          const edge=Math.round((1-abs(q))*count*.5);
          dir[axis]=Math.sign(q)*max(0,2-edge);
          v[axis]=core[axis]*T.MathUtils.clamp(q*count/(count-4),-1,1);
        }
        dir.normalize();
        v.addScaledVector(dir,r);
        p.setXYZ(i,v.x,v.y,v.z);
        n.setXYZ(i,dir.x,dir.y,dir.z);
        uv.setXY(i,(v.x+v.z+x+z)/1.54,(v.y+v.z*.22+y)/.42);
      }
      if(mat===walnut)g.setAttribute('uv1',uv);
      return mesh(name,g,mat,x,y,z);
    }
    slab('frame',walnut,1.50,.175,1.946,0,.221,1.027,.019);
    slab('下沿阴角',umber,1.456,.022,1.915,0,.1225,1.027,.008);
    slab('headboard',walnut,1.5,.913,.054,0,.589,.027,.017);
    slab('insert',cloud,1.384,.56,.071,0,.624,.0895,.033);
    slab('bolster',navy,1.384,.099,.085,0,.973,.0965,.033);
    for(const s of [-1,1]){
      slab('床头支脚'+s,walnut,.064,.1115,.075,s*.679,.05575,.138);
      mesh(s<0?'uprights':'uprights-R',new T.CylinderGeometry(.0115,.0115,.708,16),chrome,s*.717,.6645,.0655);
      slab('金属嵌条端头'+s,chrome,.023,.012,.022,s*.717,1.0245,.0655,.005);
    }

    // Exact tangent quarter turns in the front plane and semicircular returns
    // running under the apron. z=2.072 includes the outside of the tube.
    const path=new T.CurvePath();
    let tip=new V(-.66,.1115,1.906);
    function line(x,y,z){
      const end=new V(x,y,z);
      path.add(new T.LineCurve3(tip,end));
      tip=end;
    }
    function arc(a,b,c){
      const end=new V(...c);
      path.add(new T.CubicBezierCurve3(tip,new V(...a),new V(...b),end));
      tip=end;
    }
    line(-.66,.091,1.906);
    arc([-.66,.049,1.906],[-.66,.015,1.94],[-.66,.015,1.982]);
    arc([-.66,.015,2.023],[-.66,.049,2.057],[-.66,.091,2.057]);
    line(-.66,.352,2.057);
    arc([-.66,.391,2.057],[-.629,.422,2.057],[-.590,.422,2.057]);
    line(.590,.422,2.057);
    arc([.629,.422,2.057],[.66,.391,2.057],[.66,.352,2.057]);
    line(.66,.091,2.057);
    arc([.66,.049,2.057],[.66,.015,2.023],[.66,.015,1.982]);
    arc([.66,.015,1.94],[.66,.049,1.906],[.66,.091,1.906]);
    line(.66,.1115,1.906);
    mesh('rail',new T.TubeGeometry(path,168,.015,16),chrome);
    // Fitted sheet. Concentrate the mesh at the exposed head end, where the elastic
    // gathers at the bottom corners and the weight of each pillow dents the top.
    function fittedSheet(){
      const g=new T.BoxGeometry(2,2,2,24,12,48);
      const {position:p,uv}=g.attributes,colors=[];
      const half=new V(.725,.101,.9325),core=new V(.691,.067,.8985);
      const lower=core.clone().negate(),v=new V(),nearest=new V();
      for(let i=0;i<p.count;i++){
        v.fromBufferAttribute(p,i);
        v.x=sin(v.x*PI/2);v.y=sin(v.y*PI/2);
        v.z=1-2*cos((v.z+1)*PI/4);
        v.multiply(half);
        nearest.copy(v).clamp(lower,core);
        v.sub(nearest).setLength(.034).add(nearest);
        const t=v.z+.9325,h=(v.y+.101)/.202;
        const lateral=smooth((abs(v.x)-.66)/.06);
        const sag=bell((abs(v.x)-.34)/.29)*bell((t-.237)/.19);
        const seam=bell((h-.11)/.046);
        const tuck=bell((t-.079-.114*h)/.021)-.65*bell((t-.114-.115*h)/.018)
          +.68*bell((t-.216-.062*h)/.022)-.48*bell((t-.239-.066*h)/.022);
        v.y-=.009*sag*smooth((h-.72)/.28);
        v.x+=Math.sign(v.x)*lateral*(.005*tuck*(1-.7*h)-.002*seam);
        const k=.96-.26*sag-.16*lateral*seam-.08*tuck*lateral-.18*bell((t-.48)/.064);
        colors.push(k,k,k);
        p.setXYZ(i,v.x,v.y,v.z);uv.setXY(i,v.x+v.y,v.z+v.y*.7);
      }
      g.setAttribute('color',new T.Float32BufferAttribute(colors,3));
      g.computeVertexNormals();
      mesh('mattress',g,sheet,0,.4095,1.0595);
    }
    fittedSheet();
    // Two linked surfaces keep the hems closed when viewed from below.
    function cloth(name,mat,cols,rows,point){
      // The room shares the lighter, intersection-tested mesh on all devices.
      // Cache the dense surface only when the user first inspects the bed.
      mesh(name,clothGeometry(cols,rows,point,true),mat);
      let detail;
      upgrades.push(copy=>{
        if(!detail){
          detail=clothGeometry(cols,rows,point,false);
          shaded(name,detail,mat,false);
        }
        copy.getObjectByName(name).geometry=detail;
      });
    }
    function clothGeometry(cols,rows,point,compact){
      if(compact){
        cols=Math.round(cols*.72);rows=Math.round(rows*.72);
      }
      const pos=[],uv=[],colors=[],index=[],stride=cols+1,count=stride*(rows+1);
      for(const face of [1,-1]){
        for(let j=0;j<=rows;j++)for(let i=0;i<=cols;i++){
          const u=i/cols,v=j/rows;
          const [x,y,z,k=1]=point(u,v,face,compact);
          const id=pos.length/3;
          pos.push(x,y,z);uv.push(u,1-v);colors.push(k,k,k);
          if(i<cols&&j<rows){
            const b=id+1,c=id+stride,d=c+1;
            if(face===1)index.push(id,c,b,b,c,d);
            else index.push(id,b,c,b,d,c);
          }
        }
      }
      function join(a,b){index.push(a,b,b+count,a,b+count,a+count);}
      for(let i=0;i<cols;i++){
        join(i,i+1);
        join(count-1-i,count-2-i);
      }
      for(let j=0;j<rows;j++){
        join((j+1)*stride,j*stride);
        join(j*stride+cols,(j+1)*stride+cols);
      }
      const g=new T.BufferGeometry();
      g.setAttribute('position',new T.Float32BufferAttribute(pos,3));
      g.setAttribute('uv',new T.Float32BufferAttribute(uv,2));
      g.setAttribute('color',new T.Float32BufferAttribute(colors,3));
      g.setIndex(index);g.computeVertexNormals();
      return g;
    }

    // Smooth contact planes for the mattress, raised back cushions and sham.
    // Let the filling spread at pressure points without crossing the adjacent layer.
    const above=(a,b,r)=>a<b-r?b+.14*(a-b):a>b+r?a:b+.14*(a-b)+.86*(a-b+r)**2/(4*r);
    const below=(a,b,r)=>-above(-a,-b,r);
    function leading(x){
      return .582+.174*bell((x+.046)/.267)+.041*bell((x-.26)/.13)-.023*bell((x+.54)/.13);
    }
    // A tapered valley with a higher shoulder on the slack side of the crease.
    function crease(along,cross){
      if(abs(along)>2.6||abs(cross)>3.8)return 0;
      return bell(along)*(.73*bell(cross-1.18)-bell(1.15*cross)+.28*bell(cross+1.46));
    }
    function pillow(name,mat,w,d,h,x,y,z,tilt,yaw,bank,layer){
      const rot=new T.Matrix4().makeRotationFromEuler(new T.Euler(tilt,yaw,bank,'YXZ'));
      const pleats=[];
      for(let i=0;i<9;i++){
        pleats.push([i%2?1:-1,random()*1.65-.825,random()*.26+.15,
          .048+.026*random(),random()-.5,.002+.006*random()]);
      }
      const surface=(u,v,face)=>{
        const a=.48*(2*u-1)+.52*sin((u-.5)*PI),b=.48*(2*v-1)+.52*sin((v-.5)*PI);
        const dist=min(1-abs(a),1-abs(b));
        const fill=Math.pow(max(0,(1-a*a)*(1-b*b)),.46);
        const corner=Math.pow(abs(a*b),7);
        let fold=0;
        for(const [side,base,length,width,skew,amp] of pleats){
          const reach=1-a*side;
          if(reach<.78)fold+=amp*crease(reach/length,(b-base-skew*reach)/width);
        }
        fold+=.006*crease((b+.83)/.32,(a+.63-.23*b)/.056)
             +.005*crease((b-.71)/.27,(a-.52+.33*b)/.072);
        const compression=1-.092*bell((a+.12)/.31)*bell((b-.16)/.45);
        const height=h*.52*fill*compression+.0019-.004*bell((dist-.044)/.024);
        const p=new V(w*.5*a*(.972+.031*b*b-.041*corner-.025*bell((b+.38)/.34))+.004*a*b,
          face*height+.015*a*b+.007*a+.004*b*b+fold*(.78+.22*fill),
          d*.5*b*(.956+.053*a*a-.065*corner)+.007*a*a+.004*b*a).applyMatrix4(rot);
        p.x+=x;p.y+=y;p.z+=z;
        // Short gathers terminate in the seam rather than rippling across the pillow face.
        const gather=.012*crease((a-.78)/.27,(b+.25+.15*a)/.096)
          +.009*crease((a+.79)/.32,(b-.26+.23*a)/.09)
          +.007*crease((a-.77)/.27,(b-.63+.17*a)/.073);
        p.y+=gather;
        p.z+=gather*.6;
        p.y=above(p.y,.516,.025);
        p.z=above(p.z,.130,.023);
        // Cushions lean against one another along the same diagonal plane.
        const n=p.z+p.y-.511;
        const rear=layer===0?0:layer===1?.539:.750;
        const front=layer===0?.519:layer===1?.736:2;
        const delta=below(above(n,rear,.046),front,.042)-n;
        p.z+=.54*delta;p.y+=.46*delta;
        p.z=below(p.z,leading(p.x)-.022,.024);
        const k=(.69+.31*fill+min(0,gather+fold)*17-.13*bell((dist-.054)/.039))*(1-.30*bell((p.y-.511)/.043))*(1-.27*bell((p.z-leading(p.x))/.037))
          *(1-.27*bell((n-front)/.061));
        return [p.x,p.y,p.z,k];
      };
      cloth(name,mat,42,30,surface);
    }
    pillow('back-pillows',ochre,.674,.46,.183,-.353,.631,.306,.53,-.034,-.017,0);
    pillow('back-pillows-R',ochre,.673,.444,.191,.354,.629,.311,.495,.033,.028,0);
    pillow('accent-pillows',olive,.465,.351,.172,-.269,.655,.508,.586,-.076,.06,1);
    pillow('accent-pillows-R',indigo,.471,.372,.175,.242,.654,.502,.554,.068,-.044,1);
    pillow('lumbar',wine,.366,.234,.127,-.042,.669,.672,.402,-.086,.022,2);

    // Each fold starts at a pressure point or a free edge and tapers along its length.
    // Coordinates are unrolled metres, so texture and seam widths survive the bend.
    const darts=[
      [-.72,.93,.57,.31,.029,.021],[-.42,1.04,.59,.27,.024,.015],[-.48,1.24,-.27,.28,.037,.016],
      [.60,.89,-.34,.25,.029,.015],[.28,1.04,-.42,.38,.026,.019],[.59,1.22,.49,.33,.021,.013],
      [.62,1.41,-.56,.23,.03,.014],[-.32,1.73,.52,.25,.027,.014],[.26,1.77,-.19,.41,.034,.010],
      [.12,.986,.21,.23,.021,.011],[-.17,1.33,.24,.35,.035,.014],[.70,1.82,.46,.26,.024,.014],
      [.58,1.044,-.40,.32,.019,.009],[-.64,1.86,.2,.32,.019,.012],[-.34,1.26,.86,.29,.017,.009],
      [.54,1.15,.39,.38,.016,.008],[-.04,1.08,-.26,.2,.015,.007],[-.27,1.15,-.76,.25,.022,.008]
    ];
    function reliefAt(s,t){
      let h=.017*bell((s-.28)/.39)*bell((t-1.13)/.20)
          -.011*bell((s+.31)/.28)*bell((t-1.09)/.29)
          +.012*bell((s+.62)/.26)*bell((t-1.54)/.41);
      for(const [x,z,slope,span,width,height] of darts){
        const u=(s-x)/span;
        if(abs(u)>2.6)continue;
        h+=height*crease(u,(t-z-slope*(s-x)-.034*u*u)/width);
      }
      return h*1.15;
    }
    function drape(s,t,lift,under){
      const a=abs(s),side=max(0,a-.682),end=max(0,t-1.941),r=.082;
      const dx=side/Math.hypot(r,side),dz=end/Math.hypot(r,end);
      const drop=Math.hypot(side,end,r)-r;
      const tuck=.009*crease((side-.09)/.15,(t-.975-.16*side)/.036)
        +.006*crease((side-.21)/.18,(t-1.18+.22*side)/.039)
        +.007*crease((side-.15)/.14,(t-1.79-.13*side)/.043);
      const puff=reliefAt(s,t);
      const offset=lift-under;
      const x=min(a,.682)+dx*(r+offset+tuck);
      const z=min(t,1.941)+dz*(r+offset+.007*crease(end/.29,(s+.4-end*.2)/.058));
      const y=.581+puff*(1-.82*smooth(drop/.18))-drop+offset*(1-.90*max(dx,dz));
      const k=1+min(0,puff)*14-.13*dx-.1*dz-.14*bell((a-.62)/.09)*bell((t-.85)/.25);
      return [Math.sign(s)*x,y,z,k];
    }
    function cuffEnd(s){return leading(s)+.246-.077*bell(s/.24)+.032*bell((s+.36)/.14);}
    function coverStart(s){return 1.294+.042*bell((s-.28)/.19)-.08*s;}
    function duvet(u,v,face){
      const s=(u-.5)*(1.947+.05*bell((v-.12)/.16)-.019*bell((v-.63)/.15));
      const t=leading(s)+v*(2.261-.031*bell((s-.4)/.38)-.026*bell((s+.57)/.24)-leading(s));
      const p=drape(s,t,0,face<0?.014:0);
      // Lift the bias-cut corners, rounding off the diagonal drop.
      p[1]+=.061*smooth((abs(s)-.77)/.25)*smooth((t-2.04)/.23);
      if(face<0){
        p[1]-=.027*smooth((.72-abs(s))/.11)*smooth((2-t)/.12);
      }
      p[3]*=(1-.38*bell((t-cuffEnd(s))/.031))*(1-.28*bell((t-coverStart(s))/.027))
        *(1-.20*bell((s-.555)/.029)*smooth((t-1.28)/.06));
      return p;
    }
    function turnback(u,v,face){
      const s=(u-.5)*2.016;
      const t=leading(s)+v*(cuffEnd(s)-leading(s));
      const gather=.012*crease((s+.41)/.23,(v-.44-.62*s)/.093)+.022*crease((s-.495)/.27,(v-.53+.51*s)/.135)
        -.012*bell((s+.09)/.22)*bell((v-.34)/.44)+.006*crease((s+.16)/.19,(v-.4-.42*s)/.102);
      const h=.014+sqrt(max(0,4*v*(1-v)))*(.038+gather);
      const p=drape(s,t,face<0?.002:h*(1-.751*smooth((abs(s)-.58)/.19)),0);
      p[3]*=1-.22*bell((s+.027)/.30)*bell((v-.13)/.39)+min(0,gather)*15-.20*bell((v-.923)/.033);
      return p;
    }
    function blanket(u,v,face,compact){
      const s=-.985+u*1.56-.031*v+.029*bell((v-.52)/.13);
      const t=coverStart(s)+v*(.8+.13*bell((s+.51)/.19)+.013*bell((s-.118)/.26));
      const waves=.032*bell((s+.32+.31*v)/.063)+.025*bell((s-.13-.21*v)/.06)
        +.016*bell((s-.45+.18*v)/.043)+.021*bell((t-1.54+.27*s)/.048)
        +.018*crease((s-.41)/.26,(t-1.81-.17*s)/.034)+.008*crease((s+.32)/.18,(t-1.66+.58*s)/.032);
      const ease=1-.90*smooth((max(abs(s)-.60,t-1.912))/.17);
      const h=.015+max(-.001,waves)*ease-.0033*smooth((abs(s)-.69)/.17);
      // The coarser touch mesh spans a longer chord across the underlying ridge.
      const easeOverRidge=compact ? .005*bell((s+.30)/.094)*bell((t-1.78)/.091) : 0;
      const p=drape(s,t,h+easeOverRidge,face<0?.006:0);
      p[3]*=.96+min(0,waves)*7+.065*bell((s-.13-.21*v)/.038);
      return p;
    }
    cloth('duvet',denim,116,88,duvet);
    cloth('turnback',cuff,102,24,turnback);
    cloth('coverlet',woven,80,52,blanket);
    // Use the same parts as the layout raycaster. Keep live references out of
    // Object3D's JSON-cloned userData when the furniture inspector makes a copy.
    Object.defineProperty(bed.userData,'upgradePreview',{value:copy=>{
      if(!matchMedia('(pointer: coarse)').matches)for(const update of upgrades)update(copy);
    }});
    const parts=new Map(bed.children.map(m=>[m.name,m]));
    Object.defineProperty(bed.userData,'sculptRuntime',{value:{
      parts,
      pick(hit){return parts.get(hit?.object?.name);},
      exploded(factor=1.35){
        const copy=bed.clone(),origin=new V(0,.52,1.036);
        for(const part of copy.children){
          part.geometry.computeBoundingBox();
          const centre=part.geometry.boundingBox.getCenter(new V()).add(part.position);
          part.position.addScaledVector(centre.sub(origin),factor-1);
        }
        return copy;
      }
    }});
    return bed;
  }

  // A runner can end up on the rug or on the bare floor after a layout change.
  // Only adjust the feet. Keep the frame, bedding and layout pivot stationary.
  function fitFeet(bed,layout,rug){
    if(!rug)return;
    const T=window.THREE,bounds=new T.Box3().setFromObject(rug,true);
    const rail=bed.getObjectByName('rail').geometry;
    const pos=rail.attributes.position,rest=pos.clone();
    const canvas=document.createElement('canvas');
    canvas.width=canvas.height=64;
    const ctx=canvas.getContext('2d'),g=ctx.createRadialGradient(32,32,0,32,32,32);
    g.addColorStop(0,'rgba(21,13,9,.78)');
    g.addColorStop(.32,'rgba(21,13,9,.4)');
    g.addColorStop(1,'rgba(21,13,9,0)');
    ctx.fillStyle=g;ctx.fillRect(0,0,64,64);
    const material=new T.MeshBasicMaterial({map:new T.CanvasTexture(canvas),transparent:true,depthWrite:false});
    const shadows=new T.Group();
    shadows.name='床脚接触阴影';
    shadows.position.copy(bed.position);
    bed.parent.add(shadows);
    const floor=new T.PlaneGeometry(1,1);
    const feet=[];
    for(const s of [-1,1])for(const front of [false,true]){
      const foot=new T.Mesh(floor,material);
      foot.rotation.x=-Math.PI/2;
      foot.position.set(s*(front?.66:.679),0,front?1.982:.138);
      foot.scale.set(front?.124:.16,front?.211:.168,1);
      shadows.add(foot);
      feet.push({foot,s,front});
    }
    const point=new T.Vector3();
    function update(){
      if(!bed.parent.visible)return;
      for(const {foot,s,front} of feet){
        foot.getWorldPosition(point);
        const onRug=point.x>bounds.min.x&&point.x<bounds.max.x&&point.z>bounds.min.z&&point.z<bounds.max.z;
        const y=onRug?bounds.max.y:0;
        foot.position.y=y+.0004;
        if(front){
          for(let i=0;i<rest.count;i++){
            const h=rest.getY(i);
            if(h<.1115&&s*rest.getX(i)>0)pos.setY(i,h+y*(1-T.MathUtils.smoothstep(h,.05,.1115)));
          }
        }else{
          const leg=bed.getObjectByName('床头支脚'+s);
          leg.scale.y=1-y/.1115;
          leg.position.y=(.1115+y)/2;
        }
      }
      pos.needsUpdate=true;
      rail.computeBoundingBox();
    }
    layout.subscribe(update);
    update();
  }
  window.CET_BAUHAUS_BED={create,fitFeet};
})();
