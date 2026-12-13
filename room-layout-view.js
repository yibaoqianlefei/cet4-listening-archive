(() => {
  'use strict';

  const drawing=window.CET_ROOM_PLAN;
  const {node}=drawing;
  function create({plan,layout,onInspect,onOrient,onClose}){
    const dialog=document.createElement('dialog');
    dialog.id='room-layout';
    dialog.className='room-layout';
    dialog.setAttribute('aria-labelledby','room-layout-title');
    dialog.innerHTML=`
      <header class="layout-header">
        <h2 id="room-layout-title"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M3 3h18v18H3zM3 13h6m5 0h7M14 3v10M9 13v8"/></svg>房间布置</h2>
        <label class="space-picker">放置空间<select aria-label="放置空间"></select></label>
        <div class="layout-history">
          <button type="button" data-action="undo" aria-label="撤销" title="撤销 Ctrl+Z">↶<span> 撤销</span></button>
          <button type="button" data-action="redo" aria-label="重做" title="重做 Ctrl+Y">↷<span> 重做</span></button>
          <button type="button" data-action="snap" aria-pressed="true" title="边缘吸附">吸附</button>
        </div>
        <button type="button" data-action="close" class="layout-close">返回房间 <span aria-hidden="true">×</span></button>
      </header>
      <div class="layout-body">
        <section class="layout-stage" aria-label="2D 平面图">
          <aside class="layout-elevation" hidden aria-label="家具正立面">
            <button type="button" data-action="room" class="layout-back" hidden>‹ 全屋</button>
            <div class="face-heading"><strong></strong><span>正立面</span></div>
            <div class="elevation-grid" role="group" aria-label="点击台面、抽屉或开放格切换空间"></div>
            <p>当前区域 · <b class="face-current"></b></p>
            <div class="pose-section" hidden><div>正面净空<span></span></div><svg viewBox="0 0 170 65" aria-hidden="true"></svg></div>
          </aside>
          <div class="layout-drawing">
            <span class="space-size" hidden></span>
            <svg class="layout-plan" tabindex="0" role="group" aria-label="可编辑的卧室平面图" aria-describedby="layout-help"></svg>
            <span class="layout-north" aria-hidden="true"><svg viewBox="0 0 24 30"><path d="M12 1 2 28l10-6 10 6z" fill="none" stroke="currentColor" stroke-width="1.5"/><path d="M12 1 2 28l10-6Z" fill="currentColor"/></svg>北</span>
            <div class="layout-zoom" role="group" aria-label="图纸缩放">
              <button type="button" data-action="plus" aria-label="放大图纸" title="放大图纸">+</button>
              <button type="button" data-action="minus" aria-label="缩小图纸" title="缩小图纸">−</button>
              <button type="button" data-action="fit" aria-label="显示全图" title="显示全图"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 9V4h5m6 0h5v5m0 6v5h-5m-6 0H4v-5"/></svg></button>
            </div>
          </div>
          <div class="layout-drop-menu" hidden></div>
          <button type="button" data-action="retry" hidden>布局未保存 · 重试</button>
          <footer class="layout-message"><p class="layout-help" id="layout-help"></p><p class="layout-status" role="status" aria-live="polite"></p></footer>
        </section>
        <aside class="layout-inventory" aria-label="家具和仓库">
          <div class="layout-tabs" role="group" aria-label="家具位置">
            <button type="button" data-tab="room" aria-pressed="true">房间内 <span></span></button>
            <button type="button" data-tab="warehouse" aria-pressed="false">仓库 <span></span></button>
          </div>
          <div class="layout-filters" role="group" aria-label="物品分类"></div>
          <div class="layout-list" aria-label="物品卡片"></div>
          <div class="layout-selection" hidden>
            <div class="layout-meta"><strong class="layout-tool-name"></strong><button type="button" data-action="space" hidden></button><span class="layout-size"></span></div>
            <p class="layout-facts"></p>
            <div class="layout-poses" role="group" aria-label="选择摆放方式" hidden></div>
            <div class="layout-tools">
              <div class="layout-nudge" role="group" aria-label="微调位置，每次五厘米">
                <button type="button" data-nudge="-50,0" aria-label="左移五厘米">←</button>
                <button type="button" data-nudge="0,-50" aria-label="上移五厘米">↑</button>
                <button type="button" data-nudge="0,50" aria-label="下移五厘米">↓</button>
                <button type="button" data-nudge="50,0" aria-label="右移五厘米">→</button>
              </div>
              <button type="button" data-action="fine" title="顺时针旋转十五度">+15°</button>
              <button type="button" data-action="rotate" aria-label="旋转九十度">↻ 旋转</button>
            </div>
            <div class="layout-item-actions">
              <button type="button" data-action="inspect">查看模型</button>
              <button type="button" data-action="orient">摆放方式</button>
              <button type="button" data-action="alternative" hidden></button>
              <button type="button" data-action="store">放入仓库</button>
              <button type="button" data-action="restore">还原原位</button>
              <button type="button" data-action="solo">仅家具</button>
              <button type="button" data-action="partial" hidden>冲突留仓</button>
              <button type="button" data-action="move" class="layout-primary">移动布置</button>
              <button type="button" data-action="cancel" hidden>取消</button>
              <button type="button" data-action="place" class="layout-primary" hidden>放置在此</button>
            </div>
          </div>
        </aside>
      </div>`;
    document.body.append(dialog);
    const stage=dialog.querySelector('.layout-plan');
    const status=dialog.querySelector('.layout-status');
    const help=dialog.querySelector('.layout-help');
    const tools=dialog.querySelector('.layout-tools');
    const inventory=dialog.querySelector('.layout-list');
    const selection=dialog.querySelector('.layout-selection');
    const action=name=>dialog.querySelector('[data-action="'+name+'"]');
    const arrows=[...dialog.querySelectorAll('[data-nudge]')];

    // Ephemeral editor state only. The layout core owns committed poses,
    // collisions, storage and undo/redo. Gestures edit the draft until release.
    const ui={selectedId:null,draft:null,gesture:null,lastPick:null,space:null,
      entries:[],available:[],snapping:true,solo:false};
    let tab='room',category='',pendingScroll=null,pendingRender=false;
    const byId=new Map();
    const keyOf=pose=>pose?.support?pose.support+'/'+(pose.layer||'top'):'';
    const cards=window.CET_LAYOUT_INVENTORY.create(dialog,keyOf);
    const {dimensions,typeOf}=cards;
    const board=window.CET_LAYOUT_BOARD.create({dialog,stage,plan,ui,keyOf,action,pickItem,check});
    const {displayAngle,quarterTurn}=board;
    const elevation=window.CET_LAYOUT_ELEVATION.create(dialog,keyOf,(key,fromFront)=>{
      if(ui.gesture||fromFront&&key===ui.space?.key)return;
      if(fromFront&&!ui.draft&&keyOf(pickItem(ui.selectedId)?.placement)===ui.space?.key)ui.selectedId=null;
      switchSpace(key);
    });
    const gestures=window.CET_LAYOUT_GESTURES.create({dialog,stage,inventory,layout,plan,ui,board,keyOf,
      pickItem,poseChoices,check,commit,revise,activateItem,select,clearSelection,setStatus,render});
    const {interruptGesture}=gestures;

    function refreshSpaces(){
      ui.available=layout.spaces();
      ui.entries=layout.list();
      byId.clear();
      for(const item of ui.entries)byId.set(item.id,item);
      elevation.refresh(ui.available,ui.entries,ui.space);
    }
    refreshSpaces();
    const unsaved=document.createElement('button');
    unsaved.className='layout-unsaved';unsaved.hidden=true;unsaved.type='button';
    unsaved.textContent='布局未保存 · 重试';
    unsaved.addEventListener('click',()=>layout.retry());
    document.body.append(unsaved);
    const historyState=()=>{
      const state=layout.history();
      action('undo').disabled=!state.undo;
      action('redo').disabled=!state.redo;
      unsaved.hidden=action('retry').hidden=!state.dirty;
    };
    const memories=new Map();
    const contextKey=()=>tab+'/'+(ui.space?.key||'room');
    function remember(){
      memories.set(contextKey(),{category,scroll:inventory.scrollTop});
    }
    function recall(){
      const state=memories.get(contextKey());
      category=state?.category||'';
      pendingScroll=state?.scroll||0;
    }
    function undoRedo(name){
      interruptGesture();
      ui.draft=null;
      const result=layout[name]();
      setStatus(result);
      render();
    }
    function restoreLast(){
      const pose=layout.last(ui.selectedId);
      if(pose&&(!ui.space||keyOf(pose)===ui.space.key)&&layout.check(ui.selectedId,pose).ok){
        commit(ui.selectedId,pose);
      }else{
        const reason=pose?layout.check(ui.selectedId,pose).message:'原来的家具已入库。';
        startPlacement();
        setStatus({ok:false,message:(reason||'原位不在这里。')+(ui.draft?' 已预览可用位置。':' 请更换空间。')});
      }
    }
    function clearSelection(){
      ui.selectedId=null;ui.draft=null;ui.solo=false;
      setStatus({});
      render();
    }
    function activateItem(id,event,source){
      const last=ui.lastPick;
      ui.lastPick=null;
      const item=pickItem(id);
      if(!ui.space&&!ui.draft&&item?.placement&&item.spaces?.length){
        if(last?.id===id&&source===last.source&&ui.selectedId===id&&event.timeStamp-last.time<500 &&
            Math.hypot(last.x-event.clientX,last.y-event.clientY)<(event.pointerType==='touch'?24:12)){
          arrange(id);
          return;
        }
        ui.lastPick={id,source,time:event.timeStamp,x:event.clientX,y:event.clientY};
      }
      select(id);
    }
    function changeSpace(key){
      ui.lastPick=null;
      remember();
      ui.space=ui.available.find(area=>area.key===key)||null;
      recall();
      elevation.select(ui.space);
      board.showSpace(ui.space);
      ui.draft=null;
      setStatus({});
    }
    function switchSpace(key){
      const item=pickItem(ui.selectedId);
      changeSpace(key);
      if(!item?.turnable||!ui.space&&item?.placement?.layer)ui.selectedId=null;
      render();
      if(ui.space&&ui.selectedId&&keyOf(item.placement)!==ui.space.key)startPlacement();
    }
    function pickItem(id){
      const item=byId.get(id);
      return ui.draft?.id===id&&ui.draft?.trial?{...item,...ui.draft.trial.item}:item;
    }

    function setStatus(result){
      status.dataset.error=String(result.ok===false);
      status.textContent=result.message||'';
    }

    const quick=selection.querySelector('.layout-poses');
    const section=dialog.querySelector('.pose-section');
    let quickCache=null;
    function poseChoices(id){
      const key=id+'@'+ui.space.key;
      if(quickCache?.key!==key)quickCache={key,values:layout.choices(id,ui.space.key)};
      return quickCache.values;
    }
    function alternative(item){
      if(quickCache.alternative!==undefined)return quickCache.alternative;
      const targets=ui.available.filter(a=>a.key!==ui.space.key&&a.key!==keyOf(item.placement));
      const rank=a=>a.support===ui.space.support?0:a.layer?2:1;
      targets.sort((a,b)=>rank(a)-rank(b));
      if(item.nativeKind==='wall'&&(!item.placement||item.kind!=='wall'))
        targets.unshift({key:'wall',label:'空白墙面'});
      return quickCache.alternative=targets.find(a=>layout.choices(item.id,a.key).some(c=>c.ok))||null;
    }
    function useChoice(choice){
      if(!choice?.ok){setStatus(choice||{ok:false,message:'请选择可用摆法。'});return;}
      if(ui.draft?.id===ui.selectedId&&ui.space&&keyOf(ui.draft.pose)===ui.space.key){
        const next=layout.preview(ui.selectedId,choice,ui.space.key,ui.draft.pose);
        if(!next.ok){setStatus(next);return;}
        choice={...next,label:choice.label};
      }
      ui.draft={id:ui.selectedId,pose:{...choice.placement},trial:choice};
      setStatus({});render();
    }
    function updateChoices(item){
      const show=!!ui.space&&!!item?.turnable;
      quick.hidden=!show;
      selection.classList.toggle('has-poses',show);
      section.hidden=true;
      if(!show)return;
      const choices=poseChoices(item.id);
      const active=ui.draft?.trial;
      const here=keyOf(item.placement)===ui.space.key;
      quick.replaceChildren();
      for(const c of choices){
        const button=document.createElement('button');
        button.type='button';button.dataset.pose=c.tilt+','+c.roll;
        const taken=active?active.tilt===c.tilt&&active.roll===c.roll:
          here&&c.tilt===(item.angles?.tilt??0)&&c.roll===(item.angles?.roll??0);
        button.setAttribute('aria-pressed',String(!!taken));
        button.disabled=!c.ok;
        const hint=c.ok?(c.recommended?'推荐':c.item.height+' mm 高'):c.message;
        button.title=c.label+' · '+hint;
        button.textContent=c.label;
        const detail=document.createElement('small');
        detail.textContent=hint.includes('对角线')?'长度超限':hint.includes('未找到空位')?'无空位':hint;
        button.append(detail);
        button.onclick=()=>useChoice(c);
        quick.append(button);
      }
      if(!active&&!here)return;
      const model=active?.item||item;
      const angle=((ui.draft?.pose||item.placement).turn-board.viewTurn)*Math.PI/2;
      const width=Math.abs(Math.cos(angle))*model.width+Math.abs(Math.sin(angle))*model.depth;
      const across=board.viewTurn%2?ui.space.depth:ui.space.width;
      const top=ui.space.height||Math.max(100,model.height*1.24);
      const scale=Math.min(158/across,54/top);
      const w=width*scale,h=model.height*scale;
      section.hidden=false;
      section.querySelector('span').textContent=ui.space.height?'余高 '+(ui.space.height-model.height)+' mm':'高 '+model.height+' mm';
      const svg=section.querySelector('svg');svg.replaceChildren();
      node('rect',{x:85-across*scale/2,y:59-top*scale,width:across*scale,height:top*scale,fill:'#faf2e1',
        stroke:'#ad9673','stroke-dasharray':'4 2'},svg);
      node('rect',{x:85-w/2,y:59-h,width:w,height:h,rx:1.5,fill:'#74a396',stroke:'#216453'},svg);
      node('path',{d:'M3 60H167',stroke:'#896c50','stroke-width':2},svg);
    }
    function recommend(item){
      const options=poseChoices(item.id);
      const best=options.find(c=>c.recommended);
      if(best)return useChoice(best);
      ui.draft=null;
      render();
      const reason=options[0]?.message||'该区域放不下';
      setStatus({ok:false,message:reason+'。可切换区域或打开摆放方式。'});
    }
    function render(){
      pendingRender=false;
      const list=ui.entries;
      const selected=pickItem(ui.selectedId);
      updateChoices(byId.get(ui.selectedId));
      elevation.render(ui.space,byId.get(ui.space?.support));
      board.render(list);
      historyState();
      category=cards.render(list,{tab,category,selected,areas:elevation.areas,
        space:ui.space,draft:ui.draft,pendingScroll});
      pendingScroll=null;
      selection.hidden=!selected;
      const elsewhere=ui.space && keyOf(selected?.placement)!==ui.space.key;
      tools.hidden=!selected||(!selected.placement||elsewhere)&&!ui.draft;
      if(!selected){
        help.textContent=ui.space?'点击正立面切换区域，选择右侧物件放入此处。':tab==='room'?'双击书桌或柜体进入细部布置，拖动可移动家具。':'将仓库卡片拖到图上，触屏长按拿起。';
        return;
      }
      const working=Boolean(ui.draft);
      const noFit=ui.space&&elsewhere&&!working&&!poseChoices(selected.id).some(c=>c.ok);
      const alt=action('alternative'),target=noFit&&alternative(selected);
      alt.hidden=!target;
      if(target){
        alt.dataset.key=target.key;
        alt.textContent='换到'+target.label;
      }
      const wallItem=selected.kind==='wall';
      selection.querySelector('.layout-tool-name').textContent=selected.label;
      const enter=action('space');
      enter.hidden=working||!!ui.space||!selected.placement||(!selected.spaces&&selected.kind!=='surface');
      enter.textContent=selected.spaces?'细部布置':'局部布置';
      selection.querySelector('.layout-size').textContent=dimensions(selected);
      const [type,finish,rule]=cards.describe(selected.id);
      const spec=selected.height?'高 '+(selected.height/10).toFixed(1)+' cm':type;
      const orientation=selected.angles?'倾转 '+selected.angles.tilt+'° · 侧转 '+selected.angles.roll+'°':rule;
      selection.querySelector('.layout-facts').textContent=[finish,spec,orientation].filter(Boolean).join(' · ');
      action('fine').hidden=selected.id!=='chair'&&selected.kind!=='rug'&&selected.kind!=='surface';
      action('rotate').textContent=action('fine').hidden?'↻ 90°':'↻ '+displayAngle((ui.draft?.pose||selected.placement||selected.home).turn,selected)+'°';
      action('rotate').title='顺时针旋转 90°';
      action('restore').hidden=working||!!selected.placement||!!ui.space||!layout.last(selected.id);
      action('solo').hidden=working||!selected.groupCount;
      action('partial').hidden=!ui.draft?.conflicts;
      const count=list.filter(i=>i.placement?.support===selected.id).length;
      action('store').textContent=count?'收纳 '+(count+1)+' 件':'放入仓库';
      if(count)selection.querySelector('.layout-facts').textContent='收纳时一起带走 '+count+' 件物品，可整组还原';
      action('rotate').hidden=wallItem;
      for(const button of arrows)button.hidden=wallItem&&button.dataset.nudge.startsWith('0,');
      action('place').hidden=!working;
      action('cancel').hidden=!working;
      action('inspect').hidden=!onInspect||working;
      action('orient').hidden=!selected.turnable;
      action('move').textContent=selected.groupCount?'整组布置':elsewhere?'放到这里':selected.placement?'移动布置':'取出布置';
      action('move').hidden=working||!!noFit;
      action('store').hidden=!selected.placement||working;
      for(const button of arrows){
        const direction=button.getAttribute('aria-label').slice(0,2);
        button.setAttribute('aria-label',direction+(selected.kind==='surface'?'一':'五')+'厘米');
      }
      dialog.querySelector('.layout-nudge').setAttribute('aria-label',selected.kind==='surface'?'微调位置，每次一厘米':'微调位置，每次五厘米');
      if(!working)help.textContent=elsewhere?'点击「放到这里」预览位置。':!selected.placement?'选择「取出布置」，再到图上摆放。':
        wallItem?'拖向空白墙面即可挂放。':selected.frontClearance?'虚线为开门区，书柜前需留空 50 cm。':
        selected.kind==='surface'?(ui.space?'拖动圆形手柄旋转，点按转动 15°。方向键微调 1 cm。':'从上方选择台面、开放格或抽屉，或直接拖到台面。'):
        selected.spaces?'从上方选择台面、开放格或抽屉，可单独布置物件。':'直接拖动或用方向键微调，点击空白取消选择。';
      if(noFit){
        help.textContent='该区域没有合适摆法。点左侧换层，或打开「摆放方式」换位置。';
      }
      const active=inventory.querySelector('[aria-pressed="true"]');
      if(active){
        const start=active.offsetTop,end=start+active.offsetHeight;
        if(start<inventory.scrollTop)inventory.scrollTop=start;
        else if(end>inventory.scrollTop+inventory.clientHeight)inventory.scrollTop=end-inventory.clientHeight;
      }
    }

    function select(id){
      const item=pickItem(id);
      if(!item)return;
      if(!ui.space&&item.placement?.layer)changeSpace(keyOf(item.placement));
      else if(ui.space&&!item.turnable)changeSpace('');
      ui.selectedId=id;ui.solo=false;
      tab=item.placement?'room':'warehouse';
      ui.draft=null;
      setStatus({});
      render();
    }

    function startPlacement(){
      const item=pickItem(ui.selectedId);
      if(!item)return;
      if(ui.space&&item.turnable)return recommend(item);
      const computer=item.id==='desktop'||item.id==='laptop';
      const desk=computer&&!ui.space&&!item.placement&&!layout.last(item.id)&&
        ui.available.find(a=>a.key==='desk/top');
      const pose=ui.space?layout.suggest(ui.selectedId,ui.space.key):item.placement||
        (desk&&layout.suggest(item.id,desk.key))||layout.suggest(ui.selectedId);
      if(ui.space&&!pose){
        setStatus({ok:false,message:ui.space.height&&item.height>ui.space.height?'物件超过此处净高，请选择更高的空间。':'没有足够的空位，请先移开其他物件。'});
        return;
      }
      if(!ui.space&&pose?.layer)changeSpace(keyOf(pose));
      if(!pose){
        const message=item.id==='desktop'?'请腾出 76 × 39 cm 的桌面。可先收起原显示器、键盘和鼠标，或取出另一张书桌。':
          item.kind==='surface'?'请先腾出台面，或从仓库取出可摆放物件的家具。':'当前没有合适的放置位置。';
        setStatus({ok:false,message});
        return;
      }
      ui.draft={id:item.id,pose:{...pose}};
      setStatus({});
      render();
      stage.focus({preventScroll:true});
    }

    function check(id,pose){
      if(ui.space && (Math.abs(pose.x-ui.space.x)>ui.space.width/2 || Math.abs(pose.z-ui.space.z)>ui.space.depth/2)){
        return {ok:false,message:'请放在当前空间内。'};
      }
      return ui.draft?.id===id&&ui.draft.trial?layout.checkPreview(ui.draft.trial,pose):layout.check(id,pose);
    }

    function commit(id,pose,{partial=false,keepTab=false}={}){
      const originTab=tab,scroll=inventory.scrollTop,filter=category;
      const valid=check(id,pose);
      const trial=ui.draft?.id===id&&ui.draft.trial;
      const result=!valid.ok?valid:trial?layout.orient(id,trial,trial.destination,valid.placement):
        layout.place(id,valid.placement,{group:!ui.solo,partial});
      if(result.conflicts){ui.selectedId=id;ui.draft={id,pose,conflicts:result.conflicts};}
      if(result.ok){
        tab=keepTab?originTab:'room';
        if(keepTab){ui.selectedId=null;category=filter;pendingScroll=scroll;}
        ui.draft=null;ui.solo=false;
      }
      setStatus({...result,message:result.message||(result.ok?'已放置'+pickItem(id).label:'此处无法放置。')});
      render();
    }

    function revise(dx,dz,turn=0){
      const item=pickItem(ui.selectedId);
      const pose=ui.draft?.pose||item?.placement;
      if(!pose||ui.space&&keyOf(pose)!==ui.space.key||item.kind==='wall'&&turn)return;
      if(item.kind==='wall'&&pose.turn%2)[dx,dz]=[dz,dx];
      [dx,dz]=quarterTurn(dx,dz,board.viewTurn);
      if(item.kind==='surface'){dx/=5;dz/=5;}
      const next={...pose,x:pose.x+dx,z:pose.z+dz,turn:((pose.turn||0)+turn)%4};
      if(ui.draft){
        setStatus({});
        ui.draft.pose=next;
        render();
      }else if(turn&&!layout.check(item.id,next).ok){
        ui.draft={id:item.id,pose:next};
        setStatus({ok:false,message:'旋转后需要重新选择位置。'});
        render();
      }else{
        commit(item.id,next);
      }
    }

    window.addEventListener('beforeunload',e=>{
      if(layout.history().dirty){e.preventDefault();e.returnValue='';}
    });
    stage.addEventListener('keydown',event=>{
      const shifts={ArrowLeft:[-50,0],ArrowUp:[0,-50],ArrowDown:[0,50],ArrowRight:[50,0]};
      if(shifts[event.key]){
        event.preventDefault();
        const id=event.target.closest('[data-item-id]')?.dataset.itemId;
        if(id&&id!==ui.selectedId)select(id);
        revise(...shifts[event.key]);
      }else if(event.key==='Enter'||event.key===' '){
        event.preventDefault();
        if(ui.draft)commit(ui.draft.id,ui.draft.pose);
        else{
          const id=event.target.closest('[data-item-id]')?.dataset.itemId;
          if(id&&id===ui.selectedId&&pickItem(id).spaces?.length)arrange(id);
          else if(id)select(id);
          else if(ui.selectedId)startPlacement();
        }
      }
    });

    dialog.addEventListener('click',event=>{
      const button=event.target.closest('button');
      if(!button||!dialog.contains(button))return;
      const {tab:nextTab,selectId,nudge,action:name}=button.dataset;
      if(name==='undo'||name==='redo')return undoRedo(name);
      if(name==='retry')return setStatus(layout.retry()?{message:'已保存布局。'}:{ok:false,message:'保存失败，请检查浏览器存储权限。'});
      if(name==='snap'){
        ui.snapping=!ui.snapping;
        button.setAttribute('aria-pressed',String(ui.snapping));
        return setStatus({message:ui.snapping?'已开启边缘吸附。':'已关闭吸附，仍会检查边界和碰撞。'});
      }
      if(name==='restore'){ui.solo=false;return restoreLast();}
      if(name==='solo'){ui.solo=true;return startPlacement();}
      if(name==='partial'&&ui.draft)return commit(ui.draft.id,ui.draft.pose,{partial:true});
      if(name==='fine')return revise(0,0,1/6);
      if(['plus','minus','fit'].includes(name)){
        board.changeZoom(name==='fit'?1:board.zoom+(name==='plus'?.5:-.5));
      }else if(name==='space'){
        arrange(ui.selectedId);
      }else if(name==='room'){
        switchSpace('');
      }else if(button.hasAttribute('data-category')){
        category=button.dataset.category;
        inventory.scrollTop=0;
        if(ui.selectedId&&category&&typeOf(pickItem(ui.selectedId))!==category){
          ui.selectedId=null;
          ui.draft=null;
        }
        setStatus({});
        render();
      }else if(nextTab){
        remember();tab=nextTab;recall();
        ui.selectedId=null;
        ui.draft=null;
        setStatus({});
        render();
      }else if(selectId){
        activateItem(selectId,event,'card');
        if(ui.space&&keyOf(pickItem(selectId).placement)!==ui.space.key)startPlacement();
      }else if(nudge){
        revise(...nudge.split(',').map(Number));
      }else if(name==='close'){
        close();
      }else if(name==='rotate'){
        revise(0,0,1);
      }else if(name==='place'&&ui.draft){
        commit(ui.draft.id,ui.draft.pose);
      }else if(name==='cancel'){
        ui.draft=null;
        setStatus({});
        render();
      }else if(name==='move'){
        ui.solo=false;startPlacement();
      }else if(name==='store'){
        const result=layout.store(ui.selectedId);
        if(result.ok){
          ui.draft=null;
          tab='warehouse';
        }
        setStatus(result);
        render();
      }else if(name==='alternative'&&ui.selectedId){
        if(button.dataset.key==='wall')onOrient(ui.selectedId,'wall');
        else switchSpace(button.dataset.key);
      }else if(name==='orient'&&ui.selectedId){
        onOrient(ui.selectedId,ui.space?.key,ui.draft);
      }else if(name==='inspect'&&ui.selectedId){
        onInspect(ui.selectedId);
      }
    });
    dialog.addEventListener('cancel',event=>{
      if(gestures.active){event.preventDefault();interruptGesture();return;}
      if(!ui.draft)return;
      event.preventDefault();
      ui.draft=null;
      setStatus({});
      render();
    });
    dialog.addEventListener('keydown',event=>{
      event.stopPropagation();
      const k=event.key.toLowerCase();
      if((event.ctrlKey||event.metaKey)&&(k==='z'||k==='y')){
        event.preventDefault();undoRedo(k==='y'||event.shiftKey?'redo':'undo');
      }else if(k==='escape'&&(gestures.active)){
        event.preventDefault();interruptGesture();
      }
    });
    dialog.addEventListener('close',()=>{
      interruptGesture();ui.draft=null;
      onClose?.();
    });

    layout.subscribe(()=>{
      quickCache=null;
      refreshSpaces();
      historyState();
      if(ui.space){
        const next=ui.available.find(s=>s.key===ui.space.key);
        if(!next||['x','z','width','depth','frontTurn'].some(k=>next[k]!==ui.space[k]))changeSpace(next?.key||'');
      }
      if(!dialog.open)return;
      const item=pickItem(ui.selectedId);
      if(item)tab=item.placement?'room':'warehouse';
      // A local command renders after updating the selection and ui.draft. Only
      // render here when a change came from outside the editor instead.
      if(pendingRender)return;
      pendingRender=true;
      queueMicrotask(()=>{if(pendingRender&&dialog.open)render();pendingRender=false;});
    });

    function open(id){
      if(!dialog.open){
        dialog.showModal();
        ui.selectedId=null;
        tab='room';
        setStatus({});
        changeSpace('');
      }
      if(id)select(id);
      else render();
    }

    function close(){
      if(dialog.open)dialog.close();
    }

    function take(id){
      open(id);
      if(ui.selectedId===id)startPlacement();
    }

    function arrange(id){
      const item=pickItem(id);
      open(id);
      if(!item?.placement)return;
      if(item.spaces){
        tab='room';
        const first=elevation.first(item);
        switchSpace(id+'/'+(first.layer||'top'));
      }else if(item.kind==='surface'){
        switchSpace(keyOf(item.placement));
      }else startPlacement();
    }

    function showOriented(id){
      const item=pickItem(id);
      changeSpace(keyOf(item.placement));
      select(id);
      setStatus({message:item.placement?'已放置，可在图上继续微调。':'已保存物件角度。'});
    }
    return {open,close,take,arrange,showOriented,get isOpen(){return dialog.open;}};
  }

  window.CET_ROOM_LAYOUT_VIEW={create};
})();
