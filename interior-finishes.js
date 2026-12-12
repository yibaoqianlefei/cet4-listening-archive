(() => {
  'use strict';
  // World dimensions in millimetres are shared with the plan and the mini-map.
  const rug={x:1230,z:800,width:1890,depth:1950,height:17};
  const tile=700;
  const navy='#20384d',ink='#1e272b',rust='#b45134',ochre='#cf963c',sky='#809aa7',oat='#ede1c8';
  // Coordinates on the unrolled rug. Concentrate the pattern on the exposed
  // foot and side borders so it also reads from a standing position.
  const motifs=[
    ['rect',ink,0,0,1890,1950],['rect',oat,14,14,1862,1922],
    ['rect',navy,48,48,1794,1854],['rect',oat,62,62,1766,1826],
    ['rect',sky,100,104,1690,1110],['rect',navy,100,104,1690,136],
    ['circle',ochre,542,674,346],['rect',navy,888,240,400,974],
    ['rect',rust,1288,240,502,268],
    ['rect',ink,100,1214,1690,22],
    ['rect',rust,100,1236,275,405],
    ['rect',navy,100,1641,441,207],
    ['circle',ochre,445,1517,164],
    ['circle',navy,979,1504,296],['circle',oat,979,1504,243],
    ['circle',navy,979,1504,195],['circle',oat,979,1504,147],
    ['circle',navy,979,1504,99],['circle',oat,979,1504,52],
    ['rect',ink,683,1236,592,268],
    ['rect',sky,1372,1236,418,612],['circle',rust,1581,1625,160],
    ['rect',ink,1372,1236,418,177]
  ];
  for(let i=0;i<4;i++){
    motifs.push(['rect',ink,100+i*36,275,15,939],['rect',oat,1649+i*36,508,15,706]);
  }
  function create(T,anisotropy){
    const compact=matchMedia('(pointer: coarse)').matches;
    let seed=1729;
    const random=()=>{seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296;};
    function canvas(w,h=w){
      const c=document.createElement('canvas');c.width=w;c.height=h;
      return c.getContext('2d');
    }
    function texture(ctx,channel,repeat=false,linear=false){
      const t=new T.CanvasTexture(ctx.canvas);
      t.channel=channel;
      if(!linear)t.colorSpace=T.SRGBColorSpace;
      if(repeat)t.wrapS=t.wrapT=T.RepeatWrapping;
      t.anisotropy=Math.min(anisotropy,4);
      return t;
    }
    function fill(c,color,x,y,w,h){c.fillStyle=color;c.fillRect(x,y,w,h);}
    function disc(c,color,x,y,r){
      c.fillStyle=color;c.beginPath();c.arc(x,y,r,0,2*Math.PI);c.fill();
    }
    function grain(c,amount,yarn=false){
      const {width:w,height:h}=c.canvas;
      const pixels=c.getImageData(0,0,w,h),data=pixels.data;
      const warp=Array.from({length:w},()=>random()-.5);
      for(let j=0;j<h;j++){
        const weft=random()-.5;
        for(let i=0;i<w;i++){
          const k=4*(j*w+i);
          const v=amount*(random()-.5+(yarn ? .41*warp[i]+.45*weft+((i+j)%2-.5)*.42 : 0));
          for(let a=0;a<3;a++)data[k+a]+=v;
        }
      }
      c.putImageData(pixels,0,0);
    }
    // A two-by-two repeat of satin porcelain. Grout and the eased lips have
    // matching height and gloss channels, independent of the baked room shadows.
    function porcelain(){
      const n=compact?576:896,half=n/2;
      const c=canvas(n),b=canvas(n);
      const palette=['#d9d3c7','#dbd6cb','#d8d3ca','#dcd6c9'];
      fill(b,'#d2e6de',0,0,n,n);
      for(let j=0;j<4;j++)fill(c,palette[j],j%2*half,Math.floor(j/2)*half,half,half);
      for(const res of [9,31,129]){
        const noise=canvas(res);
        fill(noise,'#878078',0,0,res,res);grain(noise,135);
        c.globalAlpha=.063;c.drawImage(noise.canvas,0,0,n,n);c.globalAlpha=1;
      }
      const chips=['#958a79','#b2a992','#f8f6ed','#beb29e','#ffffff','#958e84','#d0c8b9'];
      c.globalAlpha=.55;
      for(let i=0;i<10400;i++){
        const x=random()*n,y=random()*n,r=(.35+2.25*random()**5)*n/896;
        c.fillStyle=chips[i%chips.length];c.beginPath();
        for(let j=0;j<5;j++){
          const t=j*2*Math.PI/5;
          c.lineTo(x+r*Math.cos(t)*(.51+random()),y+r*Math.sin(t)*(.48+random()*.61));
        }
        c.closePath();c.fill();
      }
      c.globalAlpha=1;
      for(const ctx of [c,b]){
        ctx.save();
        for(let axis=0;axis<2;axis++){
          for(const at of [0,half,n]){
            const joint=half*3.2/tile;
            fill(ctx,ctx===c?'#b3ada1':'#94f4da',at-joint,0,2*joint,n);
            fill(ctx,ctx===c?'#8c867a':'#38ffda',at-joint*.55,0,1.1*joint,n);
            fill(ctx,ctx===c?'#f5f1e7':'#dee5da',at+joint*.6,0,joint*.57,n);
          }
          ctx.translate(n,0);ctx.rotate(Math.PI/2);
        }
        ctx.restore();
      }
      grain(c,8);grain(b,11);
      return [texture(c,1,true),texture(b,1,true,true)];
    }
    function woven(){
      const n=compact?640:1024,c=canvas(n);
      c.save();c.scale(n/rug.width,n/rug.depth);
      for(const [kind,color,...coords] of motifs)(kind==='rect'?fill:disc)(c,color,...coords);
      // Narrow stitched selvedges on both ends.
      for(let x=22;x<rug.width-22;x+=9){
        for(const y of [16,rug.depth-38])fill(c,'#a29479',x,y,3,22);
      }
      c.restore();grain(c,28,true);
      const bump=canvas(128);
      fill(bump,'#adada9',0,0,128,128);grain(bump,112,true);
      return [texture(c,1),texture(bump,2,true,true)];
    }
    // Use a single paint atlas for all four interior elevations. The reveals
    // and window opening are inherited from the actual wall geometry.
    function mural(){
      const w=compact?768:1152,h=Math.round(w*2750/4500);
      const c=canvas(2*w,2*h);
      for(let i=0;i<4;i++){
        const span=i<2?4200:3800;
        c.save();c.translate(i%2*w,Math.floor(i/2)*h);
        c.beginPath();c.rect(0,0,w,h);c.clip();
        // The wall mesh extends 150 mm past both corners. Paint this margin
        // too, to keep the mapping affine across door and window triangles.
        c.scale(w/(span+300),h/2750);c.translate(150,0);
        fill(c,'#f6f1e6',-150,0,span+300,2750);
        const datum=2750-1130;
        fill(c,i===0?'#819ca7':'#b5c2be',-150,datum,span+300,2750-datum);
        // Bed wall: a vertical blue field, a cut terracotta disc and four
        // ink lines. The centre stays quiet behind the movable framed print.
        if(i===0){
          fill(c,'#e8dfc9',0,0,1110,datum);
          disc(c,'#bb563a',1110,1025,344);
          fill(c,'#294861',754,1025,356,595);
          for(let n=0;n<4;n++)fill(c,'#283a42',1135+n*42,1025,14,595);
          fill(c,'#dfd4b9',3390,0,810,datum);
          fill(c,'#24465c',3390,0,34,datum);
          fill(c,'#c69443',3424,0,70,datum);
        }else if(i===1){
          fill(c,'#e6decd',0,0,1660,datum);
          fill(c,'#294458',1660,0,42,datum);
          fill(c,'#d09c44',1702,0,88,datum);
          disc(c,'#d39d47',3210,datum,506);
          fill(c,'#2e4a5c',3210,datum-506,265,506);
          for(let n=0;n<5;n++)fill(c,'#313c40',3502+n*42,datum-506,12,506);
          fill(c,'#b5c2be',-150,datum,span+300,2750-datum);
        }else if(i===2){
          fill(c,'#e8dfc9',0,0,630,datum);
          fill(c,'#b85438',2610,0,62,datum);
          fill(c,'#233e52',2672,0,20,datum);
        }else{
          fill(c,'#dfd4b9',0,0,825,datum);
          fill(c,'#27465a',820,0,38,datum);
        }
        fill(c,'#273c48',-150,datum-11,span+300,17);
        fill(c,'#e0c49a',-150,datum+6,span+300,6);
        c.restore();
      }
      const mineral=canvas(192);
      fill(mineral,'#bcb9b2',0,0,192,192);grain(mineral,86);
      c.globalAlpha=.11;c.fillStyle=c.createPattern(mineral.canvas,'repeat');
      c.fillRect(0,0,w*2,h*2);
      return texture(c,1);
    }
    const walls=mural(),[floor,tileDetail]=porcelain(),[carpet,pile]=woven();
    function bind(name,g,m){
      const {position:p,normal}=g.attributes;
      const uv=new Float32Array(p.count*2),detail=new Float32Array(p.count*2);
      const isWall=name==='Limewash ivory',isRug=name==='Woven rug';
      if(isRug){
        g.computeBoundingBox();
        const {min,max}=g.boundingBox;
        for(let i=0;i<p.count;i++){
          const z=(p.getZ(i)-min.z)/(max.z-min.z);
          p.setZ(i,(rug.z+z*rug.depth)/1000);
        }
        g.computeBoundingBox();
      }
      for(let i=0;i<p.count;i++){
        const x=p.getX(i),y=p.getY(i),z=p.getZ(i);
        let u,v;
        if(isWall){
          const side=Math.abs(normal.getX(i))>.5;
          const slot=side?(x<2.1?2:3):(z<1.9?0:1);
          const s=side?z:x,span=side?3.8:4.2;
          u=(slot%2+(s+.15)/(span+.3))/2;
          v=(1-Math.floor(slot/2)+.002+.996*y/2.75)/2;
          detail[i*2]=s/.78;detail[i*2+1]=y/.78;
        }else if(isRug){
          u=(x*1000-rug.x)/rug.width;v=1-(z*1000-rug.z)/rug.depth;
          detail[i*2]=x/.28;detail[i*2+1]=z/.28;
        }else{
          u=x*500/tile;v=(z+.2)*500/tile;
        }
        uv[i*2]=u;uv[i*2+1]=v;
      }
      g.setAttribute('uv1',new T.BufferAttribute(uv,2));
      if(isWall||isRug)g.setAttribute('uv2',new T.BufferAttribute(detail,2));
      m.color.set(0xffffff);m.map=isWall?walls:isRug?carpet:floor;
      m.roughness=isWall ? .93 : isRug ? .97 : .63;
      if(isWall){
        m.bumpMap.channel=2;m.roughnessMap=null;
      }else{
        m.bumpMap=isRug?pile:tileDetail;
        m.bumpScale=isRug ? .00112 : .0009;
        if(!isRug)m.roughnessMap=tileDetail;
      }
    }
    return bind;
  }
  window.CET_INTERIOR_FINISHES={create,rug,motifs,tile};
})();
