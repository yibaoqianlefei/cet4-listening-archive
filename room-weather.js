(() => {
  'use strict';
  function create({scene,sun,hemisphere,daylight,windowCenter,opening,outside}){
    const T=window.THREE, select=document.querySelector('#room-weather select');
    const reduced=matchMedia('(prefers-reduced-motion: reduce)');
    const dry={rain:0,snow:0,night:0};
    const presets={
      sunny:{...dry,sun:sun.intensity,sky:hemisphere.intensity,window:daylight.intensity,
        env:scene.environmentIntensity,background:scene.backgroundIntensity,veil:0,tint:hemisphere.color.clone()},
      overcast:{...dry,sun:.13,sky:1.76,window:13,env:.49,background:.84,veil:.35,tint:new T.Color(0xd9e5ef)},
      rain:{...dry,sun:.03,sky:1.12,window:7.8,env:.34,background:.57,veil:.43,rain:1,tint:new T.Color(0xbacfe2)},
      mist:{...dry,sun:.32,sky:1.7,window:14.4,env:.57,background:1,veil:.82,tint:new T.Color(0xe0e4db)},
      night:{...dry,sun:0,sky:.35,window:1.2,env:.13,background:.10,veil:.41,night:1,tint:new T.Color(0x859ac0)},
      snow:{...dry,sun:.09,sky:1.72,window:12.0,env:.60,background:.90,veil:.53,snow:1,tint:new T.Color(0xe4edf8)}
    };
    // Place the weather layer outside the glazing so the sash, curtains and
    // interior objects naturally occlude it from every viewpoint.
    const uniforms={veil:{value:0},rain:{value:0},snow:{value:0},night:{value:0},phase:{value:0}};
    const material=new T.ShaderMaterial({uniforms,transparent:true,depthWrite:false,
      vertexShader:`varying vec2 pane;
        void main(){pane=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
      fragmentShader:`varying vec2 pane;
        uniform float veil,rain,snow,night,phase;
        float streaks(vec2 p,float time){
          p.x+=p.y*.08;
          float col=floor(p.x);
          float seed=fract(sin(col*41.37)*1734.61);
          p.y+=time*(1.3+seed*.75)+seed*81.;
          float row=floor(p.y);
          float offset=.15+.7*fract(sin(row*13.12+col*56.3)*946.7);
          float dx=abs(fract(p.x)-offset);
          return (1.-smoothstep(.012,.074,dx))*(1.-smoothstep(.012,.22,abs(fract(p.y)-.46)));
        }
        void main(){
          float drops=rain*(streaks(pane*vec2(60.,12.),phase)+.42*streaks(pane*vec2(93.,21.)+3.,phase*.85));
          float haze=veil*mix(.91,1.,pane.y);
          vec3 fogColor=mix(vec3(.57,.63,.63),vec3(.17,.23,.29),rain);
          fogColor=mix(fogColor,vec3(.77,.85,.91),snow);
          fogColor=mix(fogColor,vec3(.012,.026,.063),night);
          vec3 color=mix(fogColor,vec3(.76,.85,.9),clamp(drops,0.,1.));
          gl_FragColor=vec4(color,clamp(haze+snow*.13*(1.-pane.y)+drops*.45,0.,.97));
          #include <tonemapping_fragment>
          #include <colorspace_fragment>
        }`
    });
    const pane=new T.Mesh(new T.PlaneGeometry(opening.width/1000,(opening.head-opening.sill)/1000),material);
    pane.rotation.y=-Math.PI/2;
    pane.position.copy(windowCenter);pane.position.x+=.146;
    pane.scale.set(1.2,1.22,1);
    pane.name='Outdoor weather layer';
    pane.renderOrder=-1;scene.add(pane);

    // The flakes occupy outdoor depth, so they move at different apparent speeds
    // and disappear behind the mullions, wall and curtains.
    const count=680,positions=new Float32Array(count*3),flakeSeed=new Float32Array(count);
    let seed=39158;
    function random(){
      seed=(Math.imul(seed,1664525)+1013904223)>>>0;
      return seed/4294967296;
    }
    for(let i=0;i<count;i++){
      positions[3*i]=windowCenter.x+.23+random()*5;
      positions[3*i+1]=random()*4.5;
      positions[3*i+2]=windowCenter.z+(random()-.5)*9;
      flakeSeed[i]=random();
    }
    const snowGeometry=new T.BufferGeometry();
    snowGeometry.setAttribute('position',new T.BufferAttribute(positions,3));
    snowGeometry.setAttribute('flakeSeed',new T.BufferAttribute(flakeSeed,1));
    const snowMaterial=new T.ShaderMaterial({
      uniforms:{amount:uniforms.snow,phase:uniforms.phase,pixelRatio:{value:Math.min(window.devicePixelRatio||1,2)}},
      transparent:true,depthWrite:false,
      vertexShader:`attribute float flakeSeed;
        uniform float phase,pixelRatio;
        varying float clarity;
        void main(){
          vec3 p=position;
          p.y=mod(p.y-phase*(.32+flakeSeed*.42),4.5);
          p.z+=.22*sin(phase*.71+flakeSeed*40.);
          vec4 view=modelViewMatrix*vec4(p,1.);
          gl_Position=projectionMatrix*view;
          gl_PointSize=pixelRatio*clamp((7.5+8.5*flakeSeed)/max(.6,-view.z),1.2,5.6);
          clarity=mix(.57,.99,flakeSeed);
        }`,
      fragmentShader:`uniform float amount;
        varying float clarity;
        void main(){
          float r=length(gl_PointCoord-.5);
          float alpha=amount*clarity*(1.-smoothstep(.12,.49,r));
          gl_FragColor=vec4(.95,.98,1.,alpha);
          #include <tonemapping_fragment>
          #include <colorspace_fragment>
        }`
    });
    const flakes=new T.Points(snowGeometry,snowMaterial);
    flakes.name='Outdoor snowfall';
    flakes.frustumCulled=false;
    flakes.renderOrder=-2;
    scene.add(flakes);
    const current={...presets.sunny,tint:presets.sunny.tint.clone()};
    const levels=['sun','sky','window','env','background','veil','rain','snow','night'];
    const storageKey='cet-bedroom-weather';
    const frustum=new T.Frustum(),projection=new T.Matrix4();
    let start=null,goal=presets.sunny,started=0,curtainOpening=1;
    // Filter the current weather's daylight without dimming the world outside
    // or modifying either of the room's electric lights.
    function applyDaylight(){
      const coverage=1-curtainOpening;
      sun.intensity=current.sun*(1-.94*coverage);
      daylight.intensity=current.window*(1-.82*coverage);
      hemisphere.intensity=current.sky*(1-(.54-.23*current.night)*coverage);
      scene.environmentIntensity=current.env*(1-.44*coverage);
    }
    function setCurtainOpening(value){
      curtainOpening=value;
      applyDaylight();
    }
    function apply(){
      applyDaylight();
      hemisphere.color.copy(current.tint);
      scene.backgroundIntensity=current.background;
      if(outside){
        const sky=current.background;
        outside.material.color.setRGB(sky*(1-.77*current.night),sky*(1-.59*current.night),sky*(1-.24*current.night));
      }
      for(const name of ['veil','rain','snow','night'])uniforms[name].value=current[name];
      pane.visible=current.veil>.001;
      flakes.visible=current.snow>.001;
    }
    function connect(invalidate){
      let saved;
      try{saved=localStorage.getItem(storageKey);}catch{}
      select.value=Object.hasOwn(presets,saved)?saved:'sunny';
      goal=presets[select.value];
      for(const key of levels)current[key]=goal[key];
      current.tint.copy(goal.tint);apply();
      window.CET_SOUND?.setRain(goal.rain>0);
      select.addEventListener('change',()=>{
        start={...current,tint:current.tint.clone()};goal=presets[select.value];started=performance.now();
        window.CET_SOUND?.setRain(goal.rain>0);
        try{localStorage.setItem(storageKey,select.value);}catch{}
        invalidate();
      });
      select.addEventListener('keydown',e=>{
        if(['ArrowUp','ArrowDown','ArrowLeft','ArrowRight','Home','End'].includes(e.key))e.stopPropagation();
      });
      document.addEventListener('visibilitychange',()=>{if(!document.hidden)invalidate();});
      reduced.addEventListener('change',invalidate);
    }
    function tick(now,camera,active){
      if(start){
        const t=reduced.matches?1:T.MathUtils.clamp((now-started)/650,0,1);
        const weight=t*t*(3-2*t);
        for(const key of levels)current[key]=T.MathUtils.lerp(start[key],goal[key],weight);
        current.tint.lerpColors(start.tint,goal.tint,weight);apply();
        if(t===1)start=null;
      }
      let animate=false;
      if(active && (current.rain>.001 || current.snow>.001) && !reduced.matches){
        camera.updateMatrixWorld();
        frustum.setFromProjectionMatrix(projection.multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse));
        animate=frustum.intersectsObject(pane);
        if(animate)uniforms.phase.value=(now%3600000)/1000;
      }
      return Boolean(start)||animate;
    }
    return {connect,tick,setCurtainOpening};
  }
  window.CET_ROOM_WEATHER={create};
})();
