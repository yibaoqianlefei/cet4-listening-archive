(() => {
  'use strict';

  const ns='http://www.w3.org/2000/svg';
  const names={bed:'床',chair:'座椅',closet:'衣柜',desk:'书桌',nightW:'左床头柜',nightE:'右床头柜',bookcase:'档案书柜'};
  const kindNames={floor:'落地家具',surface:'台面摆件',wall:'墙面装饰'};
  const icons={
    bed:'M3 18V7h6v6h10a2 2 0 0 1 2 2v3M3 16h18M3 18v2m18-2v2M9 11H3',
    chair:'M7 13V5h10v8M6 13h12v4H6zM7 17v4m10-4v4',
    closet:'M5 3h14v18H5zM12 3v18M9 10v3m6-3v3',
    desk:'M3 8h18v4H3zM5 12v8m14-8v8M11 12h8v6h-8z',
    nightW:'M5 7h14v12H5zM5 13h14m-8-3h2m-2 6h2M6 19v2m12-2v2',
    nightE:'M5 7h14v12H5zM5 13h14m-8-3h2m-2 6h2M6 19v2m12-2v2',
    vase:'M9 4h6l-1 5c2 2 4 4 4 7 0 3-2 5-6 5s-6-2-6-5c0-3 2-5 4-7zM9 4 7 2m8 2 2-2',
    deskLamp:'M7 21h11m-5 0v-7l4-4-4-5M6 5l5-3 5 4-8 6z',
    artwork:'M4 4h16v16H4zM7 16l4-5 3 3 2-2 2 4zM8 8h2',
    bookcase:'M4 3h16v18H4zM4 12h16M8 6v4m4-4v4m-4 4v4m5-4 3 4'
  };
  function node(tag,attrs,parent){
    const el=document.createElementNS(ns,tag);
    for(const [name,value] of Object.entries(attrs))el.setAttribute(name,value);
    parent?.append(el);
    return el;
  }

  function create({plan,layout,onInspect}){
    const dialog=document.createElement('dialog');
    dialog.id='room-layout';
    dialog.className='room-layout';
    dialog.setAttribute('aria-labelledby','room-layout-title');
    dialog.innerHTML='<header class="layout-header">'
      +'<h2 id="room-layout-title">房间布置</h2><button type="button" data-action="close" class="layout-close">返回房间 <span aria-hidden="true">×</span></button></header>'
      +'<div class="layout-body"><section class="layout-stage" aria-labelledby="layout-plan-title">'
      +'<div class="layout-plan-header"><h3 id="layout-plan-title">2D 平面图</h3><span class="layout-dimensions"></span></div>'
      +'<div class="layout-drawing"><span class="layout-north" aria-hidden="true">↑ 北</span>'
      +'<svg class="layout-plan" tabindex="0" role="group" aria-label="可编辑的卧室平面图" aria-describedby="layout-help"></svg></div>'
      +'<p class="layout-help" id="layout-help">拖动家具，或选中后点选新位置。方向键可微调，Enter 确认放置。</p>'
      +'<div class="layout-tools" hidden><span class="layout-tool-name"></span><div class="layout-tool-actions">'
      +'<div class="layout-nudge" role="group" aria-label="微调位置，每次五厘米">'
      +'<button type="button" data-nudge="-50,0" aria-label="左移五厘米">←</button><button type="button" data-nudge="0,-50" aria-label="上移五厘米">↑</button>'
      +'<button type="button" data-nudge="0,50" aria-label="下移五厘米">↓</button><button type="button" data-nudge="50,0" aria-label="右移五厘米">→</button></div>'
      +'<button type="button" data-action="rotate" aria-label="旋转九十度">↻ 旋转</button>'
      +'<button type="button" data-action="cancel" hidden>取消</button><button type="button" data-action="place" class="layout-primary" hidden>放置在此</button></div></div>'
      +'<p class="layout-status" role="status" aria-live="polite"></p></section>'
      +'<aside class="layout-inventory" aria-label="家具和仓库"><div class="layout-tabs" role="group" aria-label="家具位置">'
      +'<button type="button" data-tab="room" aria-pressed="true">房间内 <span></span></button>'
      +'<button type="button" data-tab="warehouse" aria-pressed="false">仓库 <span></span></button></div>'
      +'<div class="layout-list"></div><div class="layout-item-actions" hidden>'
      +'<button type="button" data-action="inspect">查看模型</button>'
      +'<button type="button" data-action="move" class="layout-primary">移动布置</button>'
      +'<button type="button" data-action="store">放入仓库</button></div></aside></div>';
    document.body.append(dialog);
    const stage=dialog.querySelector('.layout-plan');
    const status=dialog.querySelector('.layout-status');
    const help=dialog.querySelector('.layout-help');
    const tools=dialog.querySelector('.layout-tools');
    const inventory=dialog.querySelector('.layout-list');
    const itemActions=dialog.querySelector('.layout-item-actions');
    const phoneLandscape=matchMedia('(orientation:landscape) and (max-height:600px) and (any-pointer:coarse),'
      +' (orientation:portrait) and (max-width:600px) and (pointer:coarse) and (hover:none)');
    function positionTools(){
      (phoneLandscape.matches?inventory:help).after(tools);
    }
    phoneLandscape.addEventListener('change',positionTools);
    positionTools();
    const action=name=>dialog.querySelector('[data-action="'+name+'"]');
    const tabs=[...dialog.querySelectorAll('[data-tab]')];
    const arrows=[...dialog.querySelectorAll('[data-nudge]')];
    const {width,depth,wall}=plan.room;
    const {door,window:win}=plan;
    const fmt=mm=>(mm/1000).toFixed(2);
    dialog.querySelector('.layout-dimensions').textContent=fmt(width)+' × '+fmt(depth)+' m';
    stage.setAttribute('viewBox',[-300,-305,width+570,depth+660].join(' '));
    const defs=node('defs',{},stage);
    const pattern=node('pattern',{id:'layout-grid',width:250,height:250,patternUnits:'userSpaceOnUse'},defs);
    node('path',{d:'M250 0H0V250',class:'layout-grid-stroke'},pattern);
    const architecture=node('g',{'aria-hidden':'true'},stage);
    const rect=(parent,x,y,w,h,klass,rx=0)=>node('rect',{x,y,width:w,height:h,rx,class:klass},parent);
    const path=(parent,d,klass)=>node('path',{d,class:klass},parent);
    const label=(parent,x,y,content,klass)=>{const el=node('text',{x,y,class:klass},parent);el.textContent=content;return el;};
    rect(architecture,0,0,width,depth,'layout-floor');
    rect(architecture,0,0,width,depth,'layout-grid-fill');
    const h=wall/2,end=door.x+door.width,winEnd=win.y+win.width;
    path(architecture,'M'+door.x+' '+(depth+h)+' H'+(-h)+' V'+(-h)+' H'+(width+h)+' V'+win.y+
      ' M'+(width+h)+' '+winEnd+' V'+(depth+h)+' H'+end,'layout-wall').setAttribute('stroke-width',wall);
    rect(architecture,width,win.y,wall,win.width,'layout-window');
    path(architecture,'M'+(width+h)+' '+win.y+'V'+winEnd,'layout-window-line');
    path(architecture,'M'+door.x+' '+depth+'v'+(-door.width)
      +' a'+door.width+' '+door.width+' 0 0 1 '+door.width+' '+door.width,'layout-door-sweep');
    path(architecture,'M'+door.x+' '+depth+'v'+(-door.width),'layout-door-leaf');
    path(architecture,'M0 -225H'+width+'M0 -265v80m'+width+' -80v80'
      +'M-225 0V'+depth+'M-265 0h80m-80 '+depth+'h80','layout-measure');
    rect(architecture,width/2-260,-287,520,123,'layout-measure-bg');
    label(architecture,width/2,-225,fmt(width)+' m','layout-measure-text');
    const vertical=node('g',{transform:'translate(-225 '+(depth/2)+') rotate(-90)'},architecture);
    rect(vertical,-260,-61,520,123,'layout-measure-bg');
    label(vertical,0,0,fmt(depth)+' m','layout-measure-text');
    path(architecture,'M0 '+(depth+207)+'v50h1000v-50m-500 25v25','layout-scale');
    label(architecture,1155,depth+235,'1 m','layout-scale-text');
    const furniture=node('g',{},stage);
    const ghost=node('g',{'aria-hidden':'true',class:'layout-draft'},stage);
    let tab='room',selectedId=null,draft=null,gesture=null;

    function pickItem(id){
      return layout.list().find(item=>item.id===id);
    }

    function setStatus(result){
      status.dataset.error=String(result.ok===false);
      status.textContent=result.message||'';
    }

    function drawItem(parent,item,pose,{fixed=false,placeholder=false}={}){
      const {width:w,depth:d,kind,id,label:caption}=item;
      const tiny=kind!=='floor';
      const group=node('g',{
        class:'layout-furniture layout-furniture-'+kind+(fixed?' is-fixed':'')+(selectedId===id?' is-selected':''),
        transform:'translate('+pose.x+' '+pose.z+')'
      },parent);
      if(!fixed&&!placeholder){
        group.setAttribute('data-item-id',id);
        group.setAttribute('tabindex','0');
        group.setAttribute('role','button');
        group.setAttribute('aria-label',caption);
        group.setAttribute('aria-pressed',String(selectedId===id));
        node('title',{},group).textContent=caption;
      }else if(fixed){
        node('title',{},group).textContent=caption+'（固定）';
      }
      const shape=node('g',{transform:'rotate('+((pose.turn||0)*90)+')'},group);
      if(item.frontClearance && (placeholder || (!draft && selectedId===id))){
        rect(shape,-w/2-17,-d/2-item.frontClearance,w+34,item.frontClearance,'layout-opening-area');
      }
      rect(shape,-w/2,-d/2,w,d,'layout-footprint',Math.min(w,d)*.075);
      if(id==='bookcase')path(shape,'M'+(-w*.38)+' '+(-d*.39)+'h'+w*.76,'layout-furniture-line');
      if(placeholder)return;
      if(id==='bed'){
        rect(shape,-w*.45,-d*.43,w*.9,d*.87,'layout-furniture-panel',55);
        for(const side of [-1,1])rect(shape,side*w*.227-w*.192,-d*.405,w*.384,d*.16,'layout-pillow',55);
        rect(shape,-w*.44,-d*.19,w*.88,d*.62,'layout-duvet',45);
      }else if(id==='desk'){
        rect(shape,-w*.25,-d*.24,w*.13,d*.48,'layout-monitor',22);
        rect(shape,-w*.045,-d*.16,w*.16,d*.32,'layout-furniture-panel',20);
      }else if(id==='closet'){
        path(shape,'M'+(-w*.29)+' '+(-d/6)+'h'+w*.58+'m'+(-w*.58)+' '+d/3+'h'+w*.58,'layout-furniture-line');
      }else if(id==='chair'){
        rect(shape,-w*.32,-d*.34,w*.67,d*.68,'layout-furniture-panel',47);
        rect(shape,-w*.45,-d*.36,w*.16,d*.72,'layout-backrest',28);
      }else if(id==='nightW'||id==='nightE'||id==='bookcase'){
        rect(shape,-w*.41,-d*.36,w*.82,d*.72,'layout-furniture-panel',24);
      }
      if(tiny){
        const iconGroup=node('g',{class:'layout-map-icon',transform:'translate(-78 -78) scale(6.5)'},group);
        node('circle',{cx:12,cy:12,r:13},iconGroup);
        node('path',{d:icons[id]||'M5 5h14v14H5z'},iconGroup);
      }
      if(!tiny&&(id!=='chair'||selectedId===id)){
        const y=id==='bed'?d*.07:id==='desk'?d*.33:id==='nightW'||id==='nightE'?d*.77:0;
        label(group,0,y,caption,'layout-item-name');
      }
    }

    function drawPlan(items){
      const movable=new Set(items.map(item=>item.id));
      furniture.replaceChildren();
      for(const [id,[x,z,w,d]] of Object.entries(plan.items)){
        if(!movable.has(id))drawItem(furniture,{id,label:names[id]||id,kind:'floor',width:w,depth:d},
          {x:x+w/2,z:z+d/2,turn:0},{fixed:true});
      }
      for(const kind of ['floor','wall','surface']){
        for(const item of items)if(item.kind===kind&&item.placement)drawItem(furniture,item,item.placement);
      }
      drawDraft();
    }

    function drawDraft(){
      ghost.replaceChildren();
      if(!draft)return;
      const item=pickItem(draft.id);
      if(!item)return;
      const result=layout.check(draft.id,draft.pose);
      ghost.classList.toggle('is-invalid',!result.ok);
      drawItem(ghost,item,result.placement||draft.pose,{placeholder:true});
      action('place').disabled=!result.ok;
      if(!result.ok)help.textContent=result.message||'请选择合适的位置。';
      else help.textContent=item.frontClearance?'虚线内留空供开门取卷。点选平面图，或点击「放置在此」。':
        '点选平面图，或点击「放置在此」。';
    }

    function card(item){
      const button=document.createElement('button');
      button.type='button';
      button.className='layout-card';
      button.dataset.selectId=item.id;
      button.setAttribute('aria-pressed',String(item.id===selectedId));
      const icon=node('svg',{viewBox:'0 0 24 24','aria-hidden':'true'},button);
      node('path',{d:icons[item.id]||'M5 5h14v14H5z'},icon);
      const description=document.createElement('span');
      const title=document.createElement('strong');
      const detail=document.createElement('small');
      title.textContent=item.label;
      detail.textContent=kindNames[item.kind]+' · '+Math.round(item.width/10)+' × '+Math.round(item.depth/10)+' cm';
      description.append(title,detail);
      button.append(description);
      return button;
    }

    function render(){
      const list=layout.list();
      const selected=list.find(item=>item.id===selectedId);
      const focusId=document.activeElement?.getAttribute('data-select-id');
      const mapFocusId=document.activeElement?.getAttribute('data-item-id');
      drawPlan(list);
      const inRoom=list.filter(item=>item.placement);
      const inWarehouse=list.filter(item=>!item.placement);
      tabs.forEach((button,index)=>{
        button.setAttribute('aria-pressed',String(button.dataset.tab===tab));
        button.querySelector('span').textContent=index===0?inRoom.length:inWarehouse.length;
      });
      const shown=tab==='room'?inRoom:inWarehouse;
      inventory.replaceChildren(...shown.map(card));
      if(shown.length===0){
        const empty=document.createElement('p');
        empty.className='layout-empty';
        empty.textContent=tab==='warehouse'?'仓库是空的。可从房间或模型查看窗口收纳家具和摆件。':'房间里的可布置物件已收纳。';
        inventory.append(empty);
      }
      if(focusId)inventory.querySelector('[data-select-id="'+CSS.escape(focusId)+'"]')?.focus({preventScroll:true});
      if(mapFocusId)furniture.querySelector('[data-item-id="'+CSS.escape(mapFocusId)+'"]')?.focus({preventScroll:true});
      itemActions.hidden=!selected;
      tools.hidden=!selected||!selected.placement&&!draft;
      if(!selected){
        help.textContent='拖动家具，或选中后点选新位置。方向键可微调，Enter 确认放置。';
        return;
      }
      const working=Boolean(draft);
      const wallItem=selected.kind==='wall';
      tools.querySelector('.layout-tool-name').textContent=selected.label;
      action('rotate').hidden=wallItem;
      for(const button of arrows)button.hidden=wallItem&&button.dataset.nudge.startsWith('0,');
      action('place').hidden=!working;
      action('cancel').hidden=!working;
      action('inspect').hidden=!onInspect;
      action('move').textContent=selected.placement?'移动布置':'取出布置';
      action('move').hidden=working;
      action('store').hidden=!selected.placement;
      if(!working)help.textContent=selected.placement?'拖动或点选新位置，方向键每次移动 5 厘米。':'选择「取出布置」，再到平面图上摆放。';
    }

    function select(id){
      const item=pickItem(id);
      if(!item)return;
      selectedId=id;
      tab=item.placement?'room':'warehouse';
      draft=null;
      setStatus({});
      render();
    }

    function startPlacement(){
      const item=pickItem(selectedId);
      if(!item)return;
      const pose=item.placement||layout.suggest(selectedId);
      if(!pose){
        setStatus({ok:false,message:item.kind==='surface'?'请先从仓库取出可以承托摆件的家具。':'当前没有合适的放置位置。'});
        return;
      }
      draft={id:item.id,pose:{...pose}};
      setStatus({});
      render();
      stage.focus();
    }

    function commit(id,pose){
      const result=layout.place(id,pose);
      if(result.ok){
        tab='room';
        draft=null;
      }
      setStatus({...result,message:result.message||(result.ok?'已放置'+pickItem(id).label:'此处无法放置。')});
      render();
    }

    function revise(dx,dz,turn=0){
      const item=pickItem(selectedId);
      const pose=draft?.pose||item?.placement;
      if(!pose||item.kind==='wall'&&(dz||turn))return;
      const next={...pose,x:pose.x+dx,z:pose.z+dz,turn:((pose.turn||0)+turn)%4};
      if(draft){
        draft.pose=next;
        drawDraft();
      }else if(turn&&!layout.check(item.id,next).ok){
        draft={id:item.id,pose:next};
        setStatus({ok:false,message:'旋转后需要重新选择位置。'});
        render();
      }else{
        commit(item.id,next);
      }
    }

    function point(event){
      const point=stage.createSVGPoint();
      point.x=event.clientX;
      point.y=event.clientY;
      return point.matrixTransform(stage.getScreenCTM().inverse());
    }

    function track(event){
      const p=point(event);
      const {origin,dx,dz}=gesture;
      const candidate={x:Math.round(p.x+dx),z:Math.round(p.y+dz),turn:origin.turn||0};
      if(pickItem(gesture.id).kind==='wall')candidate.z=origin.z;
      draft={id:gesture.id,pose:candidate};
      drawDraft();
    }

    stage.addEventListener('pointerdown',event=>{
      if(!event.isPrimary||event.button!==0)return;
      const pressedId=event.target.closest('[data-item-id]')?.dataset.itemId;
      const item=pickItem(draft?.id||pressedId||selectedId);
      const origin=draft?.pose||item?.placement;
      if(!item||!origin)return;
      const p=point(event);
      const onModel=!draft&&pressedId===item.id;
      gesture={id:item.id,pointer:event.pointerId,x:event.clientX,y:event.clientY,origin,
        dx:onModel?origin.x-p.x:0,dz:onModel?origin.z-p.y:0,prior:draft,onModel,moved:false};
      stage.setPointerCapture(event.pointerId);
    });
    stage.addEventListener('pointermove',event=>{
      if(gesture?.pointer!==event.pointerId)return;
      if(!gesture.moved&&Math.hypot(event.clientX-gesture.x,event.clientY-gesture.y)<5)return;
      if(!gesture.moved){
        gesture.moved=true;
        if(selectedId!==gesture.id)select(gesture.id);
        stage.classList.add('is-dragging');
      }
      track(event);
    });
    stage.addEventListener('pointerup',event=>{
      if(gesture?.pointer!==event.pointerId)return;
      const {id,moved,onModel}=gesture;
      stage.classList.remove('is-dragging');
      if(!moved&&onModel){
        gesture=null;
        select(id);
        return;
      }
      track(event);
      gesture=null;
      commit(id,draft.pose);
    });
    stage.addEventListener('pointercancel',event=>{
      if(gesture?.pointer!==event.pointerId)return;
      draft=gesture.prior;
      gesture=null;
      stage.classList.remove('is-dragging');
      render();
    });
    stage.addEventListener('keydown',event=>{
      const shifts={ArrowLeft:[-50,0],ArrowUp:[0,-50],ArrowDown:[0,50],ArrowRight:[50,0]};
      if(shifts[event.key]){
        event.preventDefault();
        const id=event.target.closest('[data-item-id]')?.dataset.itemId;
        if(id&&id!==selectedId)select(id);
        revise(...shifts[event.key]);
      }else if(event.key==='Enter'||event.key===' '){
        event.preventDefault();
        if(draft)commit(draft.id,draft.pose);
        else{
          const id=event.target.closest('[data-item-id]')?.dataset.itemId;
          if(id)select(id);
          else if(selectedId)startPlacement();
        }
      }
    });

    dialog.addEventListener('click',event=>{
      const button=event.target.closest('button');
      if(!button||!dialog.contains(button))return;
      const {tab:nextTab,selectId,nudge,action:name}=button.dataset;
      if(nextTab){
        tab=nextTab;
        selectedId=null;
        draft=null;
        setStatus({});
        render();
      }else if(selectId){
        select(selectId);
      }else if(nudge){
        revise(...nudge.split(',').map(Number));
      }else if(name==='close'){
        close();
      }else if(name==='rotate'){
        revise(0,0,1);
      }else if(name==='place'&&draft){
        commit(draft.id,draft.pose);
      }else if(name==='cancel'){
        draft=null;
        setStatus({});
        render();
      }else if(name==='move'){
        startPlacement();
      }else if(name==='store'){
        const result=layout.store(selectedId);
        if(result.ok){
          draft=null;
          tab='warehouse';
        }
        setStatus(result);
        render();
      }else if(name==='inspect'&&selectedId){
        onInspect(selectedId);
      }
    });
    dialog.addEventListener('cancel',event=>{
      if(!draft)return;
      event.preventDefault();
      draft=null;
      setStatus({});
      render();
    });
    dialog.addEventListener('keydown',event=>event.stopPropagation());
    dialog.addEventListener('close',()=>{
      draft=null;
      gesture=null;
      stage.classList.remove('is-dragging');
    });

    layout.subscribe(()=>{
      if(!dialog.open)return;
      const item=pickItem(selectedId);
      if(item)tab=item.placement?'room':'warehouse';
      render();
    });

    function open(id){
      if(!dialog.open)dialog.showModal();
      if(id)select(id);
      else render();
    }

    function close(){
      if(dialog.open)dialog.close();
    }

    function take(id){
      open(id);
      if(selectedId===id)startPlacement();
    }

    return {open,close,take,get isOpen(){return dialog.open;}};
  }

  window.CET_ROOM_LAYOUT_VIEW={create};
})();
