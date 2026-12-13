(() => {
  'use strict';
  function create({dialog,stage,inventory,layout,plan,ui,board,keyOf,pickItem,poseChoices,
    check,commit,revise,activateItem,select,clearSelection,setStatus,render}){
    const {sheet,grip,point,setView,changeZoom,drawDraft,rotationUI}=board;
    const warehouse=dialog.querySelector('[data-tab="warehouse"]');
    const help=dialog.querySelector('.layout-help');
    let pan=null;
    const {width,depth}=plan.room;
    const mobile=window.CET_MOBILE_LANDSCAPE;
    const localPoint=e=>mobile.point(e.clientX,e.clientY);

    // Keep input capture and movement thresholds synchronous. Paint only the
    // most recent sample for this frame, and commit the actual release point.
    let frame=0,latest=null;
    function queue(callback,event){
      latest={callback,event};
      if(!frame)frame=requestAnimationFrame(flush);
    }
    function discard(){
      if(frame)cancelAnimationFrame(frame);
      frame=0;latest=null;
    }
    function flush(){
      const work=latest;
      discard();
      if(work)work.callback(work.event);
    }
    grip.addEventListener('pointerdown',e=>{
      if(ui.gesture||pan||!e.isPrimary||e.button!==0)return;
      const item=pickItem(ui.selectedId),origin=ui.draft?.pose||item?.placement;
      if(!origin)return;
      ui.lastPick=null;
      const start=point(e);
      grip.setPointerCapture(e.pointerId);
      ui.gesture={id:item.id,pointer:e.pointerId,x:e.clientX,y:e.clientY,origin,prior:ui.draft,
        spin:{start:Math.atan2(start.y-origin.z,start.x-origin.x),side:Number(grip.dataset.side),
          item,candidate:origin,step:item.kind==='surface'||item.kind==='rug'||item.id==='chair'?1:90}};
    });
    function spinAt(event){
      const {spin,origin,id}=ui.gesture;
      if(!ui.gesture.moved&&Math.hypot(event.clientX-ui.gesture.x,event.clientY-ui.gesture.y)<4)return;
      const p=point(event);
      const delta=(Math.atan2(p.y-origin.z,p.x-origin.x)-spin.start)*180/Math.PI;
      const degrees=Math.round((origin.turn*90+delta)/spin.step)*spin.step;
      const turn=((degrees%360+360)%360)/90;
      if(ui.gesture.moved&&spin.candidate.turn===turn)return;
      spin.candidate={...origin,turn};
      ui.gesture.moved=true;
      const valid=check(id,spin.candidate);
      // Project the grip before changing the SVG to avoid a forced layout.
      rotationUI();
      stage.classList.add('turning');
      board.preview(spin.item,valid.placement||spin.candidate,valid.ok);
      help.dataset.error=String(!valid.ok);
      help.textContent=valid.ok?'松手应用角度，Esc 取消。':valid.message+' 松手恢复原角度。';
      grip.classList.toggle('invalid',!valid.ok);
    }
    function finishSpin(event){
      spinAt(event);
      const {spin,moved,id,prior}=ui.gesture;
      resetDrag();
      if(!moved){revise(0,0,spin.step===1?1/6:1);return;}
      const result=check(id,spin.candidate);
      if(!result.ok){render();setStatus(result);return;}
      if(prior){
        ui.draft={...prior,pose:result.placement};render();
      }else commit(id,result.placement);
    }
    grip.addEventListener('click',e=>{
      if(e.detail===0)revise(0,0,pickItem(ui.selectedId)?.kind==='surface'||['chair','rug'].includes(ui.selectedId)?1/6:1);
    });
    stage.addEventListener('wheel',event=>{
      if(event.ctrlKey||ui.gesture||pan)return;
      event.preventDefault();
      changeZoom(board.zoom-Math.sign(event.deltaY)*.5,point(event,stage));
    },{passive:false});
    const menu=dialog.querySelector('.layout-drop-menu');
    const dock=dialog.querySelector('.layout-stage');
    const touchLabel=document.createElement('span');
    touchLabel.className='layout-touch-label';
    touchLabel.hidden=true;
    dialog.append(touchLabel);
    let cardDrag=null,hoverHost=null,hoverTimer=0,suppressClick=false;
    function hideLayers(){
      clearTimeout(hoverTimer);hoverHost=null;
      menu.hidden=true;menu.replaceChildren();
    }
    function resetDrag(){
      discard();
      touchLabel.hidden=true;
      clearTimeout(cardDrag?.timer);cardDrag=null;ui.gesture=null;pan=null;
      stage.classList.remove('is-dragging','turning');
      grip.classList.remove('invalid');
      dialog.classList.remove('dragging-prop');
      warehouse.classList.remove('drop-ready');
      hideLayers();
    }
    function cancelDrag(){
      const active=ui.gesture||cardDrag;
      if(active?.moved)ui.draft=active.prior||null;
      resetDrag();
      if(active&&dialog.open)render();
    }
    function inside(el,e){
      const r=el.getBoundingClientRect();
      return e.clientX>=r.left&&e.clientX<=r.right&&e.clientY>=r.top&&e.clientY<=r.bottom;
    }
    function showLayers(host,at,id){
      if(!ui.gesture||hoverHost!==host)return;
      const list=ui.available.filter(a=>a.support===host);
      for(const a of list){
        const target=document.createElement('button');
        target.type='button';target.dataset.drop=a.key;
        const pose=layout.suggest(id,a.key);
        target.pose=pose;
        target.disabled=!pose;
        target.textContent=a.label.split(' · ').pop()+(a.height?' · '+Math.floor(a.height/10)+' cm':'')+
          (!pose?(a.height&&pickItem(id).height>a.height?' 过高':' 无空位'):'');
        menu.append(target);
      }
      menu.hidden=false;
      const r=mobile.rect(dock);
      const x=at.x-r.left,y=at.y-r.top;
      menu.style.left=Math.max(3,Math.min(r.width-menu.offsetWidth-3,x+menu.offsetWidth+14<r.width?x+10:x-menu.offsetWidth-10))+'px';
      menu.style.top=Math.max(3,Math.min(r.height-menu.offsetHeight-3,y-22))+'px';
    }
    function hoverLayers(id,e,p){
      if(ui.space)return;
      const host=ui.entries.find(i=>i.spaces&&i.placement&&
        Math.abs(i.placement.x-p.x)<=(i.placement.turn%2?i.depth:i.width)/2&&
        Math.abs(i.placement.z-p.y)<=(i.placement.turn%2?i.width:i.depth)/2);
      if(!menu.hidden){
        const r=mobile.rect(menu),q=localPoint(e);
        if(q.x>=r.left-16&&q.x<=r.right+16&&q.y>=r.top-12&&q.y<=r.bottom+12)return;
      }
      if(hoverHost===(host?.id??null))return;
      hideLayers();
      if(host){
        hoverHost=host.id;
        const at=localPoint(e);
        hoverTimer=setTimeout(()=>showLayers(host.id,at,id),350);
      }
    }
    function nearest(id,candidate,unit){
      const item=pickItem(id);
      if(item.kind==='wall')return {pose:layout.wallPose(candidate,id)};
      const zones=item.kind==='surface'?(ui.space?[ui.space]:ui.available.filter(a=>!a.layer)):
        [{x:width/2,z:depth/2,width,depth}];
      const angle=candidate.turn*Math.PI/2,c=Math.abs(Math.cos(angle)),s=Math.abs(Math.sin(angle));
      const w=(c*item.width+s*item.depth)/2,d=(s*item.width+c*item.depth)/2;
      for(const area of zones){
        const dx=area.width/2-w,dz=area.depth/2-d;
        if(dx<0||dz<0)continue;
        const border=(axis,range)=>{
          const delta=candidate[axis]-area[axis];
          const edge=area[axis]+Math.sign(delta)*range;
          const limit=(ui.gesture.snap?.[axis]===edge?16:10)*unit;
          return ui.snapping&&Math.abs(candidate[axis]-edge)<limit?edge:candidate[axis];
        };
        const pose={x:border('x',dx),z:border('z',dz),turn:candidate.turn,support:area.support,layer:area.layer};
        const valid=check(id,pose);
        if(valid.ok){ui.gesture.snap=pose;return {pose,valid};}
      }
      ui.gesture.snap=null;
      return {pose:candidate};
    }
    function track(event){
      const {id,origin,dx,dz}=ui.gesture,item=pickItem(id);
      const matrix=sheet.getScreenCTM();
      const p=new DOMPoint(event.clientX,event.clientY).matrixTransform(matrix.inverse());
      const unit=1/Math.hypot(matrix.a,matrix.b);
      const toStock=!!item.placement&&inside(warehouse,event);
      const option=[...menu.children].find(el=>inside(el,event));
      ui.gesture.invalid=toStock||(!option&&!inside(stage,event))||(option&&!option.pose);
      if(event.pointerType==='touch'&&ui.gesture.moved){
        const at=localPoint(event),r=mobile.rect(dialog);
        if(touchLabel.textContent!==item.label)touchLabel.textContent=item.label;
        touchLabel.hidden=false;
        touchLabel.style.left=Math.max(62,Math.min(r.width-62,at.x-r.left))+'px';
        touchLabel.style.top=(at.y-r.top<58?at.y-r.top+34:at.y-r.top-54)+'px';
      }
      warehouse.classList.toggle('drop-ready',toStock);
      ui.gesture.stock=toStock;
      for(const el of menu.children)el.classList.toggle('target',el===option);
      if(ui.gesture.invalid){
        ui.draft=null;drawDraft();
        help.textContent=toStock?'松手放入仓库':option?'这里放不下，请换一层。':'拖回图纸继续布置，松手取消。';
        return;
      }
      if(!option&&item.kind==='surface')hoverLayers(id,event,p);
      const candidate={x:Math.round(p.x+dx),z:Math.round(p.y+dz),turn:origin.turn||0};
      if(ui.space)Object.assign(candidate,{support:ui.space.support,layer:ui.space.layer});
      const trial=ui.gesture.trial||(ui.gesture.prior?.id===id?ui.gesture.prior.trial:null);
      ui.draft={id,trial,pose:candidate};
      const snap=option||nearest(id,candidate,unit);
      ui.draft.pose=snap.pose;
      setStatus({});
      drawDraft(snap.valid);
      if(option||hoverHost)help.dataset.error='false';
      if(option)help.textContent='松手放入 '+ui.available.find(a=>a.key===option.dataset.drop).label;
      else if(item.kind==='surface'&&!ui.space&&hoverHost)help.textContent='停留选择台面、开放格或抽屉，滑到选项后松手。';
    }
    function beginCard(){
      const card=cardDrag;
      if(!card||card.scrolling)return;
      const item=pickItem(card.id);
      const trial=ui.space&&item.turnable&&(ui.draft?.id===item.id&&ui.draft.trial||poseChoices(item.id).find(c=>c.recommended));
      if(ui.space&&item.kind!=='surface'&&!trial){
        card.scrolling=true;
        setStatus({ok:false,message:'这个区域放不下该物品，点击卡片查看替代位置。'});
        return;
      }
      ui.gesture={...card,fromCard:true,trial,origin:trial?.placement||item.placement||layout.last(item.id)||item.home,dx:0,dz:0,moved:true,prior:ui.draft};
      card.moved=true;ui.solo=false;
      stage.classList.add('is-dragging');
      dialog.classList.toggle('dragging-prop',item.kind==='surface'&&!ui.space);
      help.textContent='已拿起'+item.label+'，拖到目标位置后松手。';
    }
    inventory.addEventListener('pointerdown',e=>{
      const button=e.target.closest('[data-select-id]');
      if(!button||e.button!==0||!e.isPrimary||ui.gesture)return;
      cardDrag={id:button.dataset.selectId,pointer:e.pointerId,start:localPoint(e),scroll:inventory.scrollTop,
        touch:e.pointerType==='touch',prior:ui.draft};
      if(cardDrag.touch)cardDrag.timer=setTimeout(beginCard,250);
      button.setPointerCapture(e.pointerId);
    });
    dialog.addEventListener('click',e=>{
      if(suppressClick){e.preventDefault();e.stopImmediatePropagation();suppressClick=false;}
    },true);
    // A second finger changes the entire gesture to zoom/pan. Restore any
    // transient drag and ignore the remaining finger until both lift.
    const fingers=new Map();
    let pinch=null;
    // A fast swipe can start native fling suppression even with touch-action:none.
    // Limit this to the two drawing surfaces so the next toolbar tap still clicks.
    for(const surface of [stage,grip])surface.addEventListener('touchmove',event=>{
      if(event.cancelable)event.preventDefault();
    },{passive:false});
    function pinchState(){
      const [a,b]=fingers.values();
      return {x:(a.x+b.x)/2,y:(a.y+b.y)/2,distance:Math.max(1,Math.hypot(a.x-b.x,a.y-b.y))};
    }
    function endTouch(event){
      if(pinch&&fingers.has(event.pointerId)){
        if(event.type==='pointerup')flush();
        else discard();
      }
      if(fingers.delete(event.pointerId)&&fingers.size<2)pinch=null;
    }
    for(const type of ['pointerup','pointercancel','lostpointercapture'])stage.addEventListener(type,endTouch);
    stage.addEventListener('pointermove',event=>{
      if(!fingers.has(event.pointerId))return;
      fingers.set(event.pointerId,{x:event.clientX,y:event.clientY});
      if(pinch)queue(updatePinch);
    });
    function updatePinch(){
      const p=pinchState();
      const scale=Math.min(3,Math.max(1,pinch.zoom*p.distance/pinch.distance));
      const now=new DOMPoint(p.x,p.y).matrixTransform(pinch.inverse);
      setView(scale,pinch.anchor.x+(pinch.cx-now.x)*pinch.zoom/scale,
        pinch.anchor.y+(pinch.cy-now.y)*pinch.zoom/scale);
    }
    function pressedItem(event){
      const direct=event.target.closest('[data-item-id]')?.dataset.itemId;
      if(direct||!ui.space||ui.draft||event.pointerType!=='touch')return direct;
      // Thin objects such as pens can be only a few pixels wide. Prefer a
      // real hit, otherwise find the nearest edge in the object's own axes.
      const p=point(event),m=sheet.getScreenCTM();
      let best=13/Math.hypot(m.a,m.b),id;
      for(const item of ui.entries){
        const pose=item.placement;
        if(keyOf(pose)!==ui.space.key)continue;
        const dx=p.x-pose.x,dz=p.y-pose.z,a=pose.turn*Math.PI/2;
        const x=Math.abs(dx*Math.cos(a)+dz*Math.sin(a));
        const z=Math.abs(dz*Math.cos(a)-dx*Math.sin(a));
        const d=Math.hypot(Math.max(0,x-item.width/2),Math.max(0,z-item.depth/2));
        if(d<best){id=item.id;best=d;}
      }
      return id;
    }
    stage.addEventListener('pointerdown',event=>{
      if(event.pointerType==='touch'&&!cardDrag&&!ui.gesture?.spin){
        if(fingers.size>=2)return;
        fingers.set(event.pointerId,{x:event.clientX,y:event.clientY});
        if(fingers.size===2){
          cancelDrag();ui.lastPick=null;
          stage.setPointerCapture(event.pointerId);
          const p=pinchState(),inverse=stage.getScreenCTM().inverse(),box=stage.viewBox.baseVal;
          pinch={...p,zoom:board.zoom,inverse,anchor:new DOMPoint(p.x,p.y).matrixTransform(inverse),
            cx:box.x+box.width/2,cy:box.y+box.height/2};
          return;
        }
      }
      if(ui.gesture||!event.isPrimary||event.button!==0)return;
      const pressedId=pressedItem(event);
      if(!pressedId&&!ui.draft){
        const box=stage.viewBox.baseVal;
        pan={pointer:event.pointerId,x:event.clientX,y:event.clientY,screen:point(event,stage),
          inverse:stage.getScreenCTM().inverse(),cx:box.x+box.width/2,cy:box.y+box.height/2};
        stage.setPointerCapture(event.pointerId);return;
      }
      const item=pickItem(ui.draft?.id||pressedId);
      const origin=ui.draft?.pose||item?.placement;
      if(!item||!origin||ui.space&&keyOf(origin)!==ui.space.key)return;
      const p=point(event),onModel=!ui.draft&&pressedId===item.id;
      const grab=onModel||Math.hypot(origin.x-p.x,origin.z-p.y)<Math.min(item.width,item.depth)/2;
      ui.gesture={id:item.id,pointer:event.pointerId,x:event.clientX,y:event.clientY,origin,
        dx:grab?origin.x-p.x:0,dz:grab?origin.z-p.y:0,prior:ui.draft,onModel,moved:false};
      stage.setPointerCapture(event.pointerId);
    });
    function panTo(event){
      const p=new DOMPoint(event.clientX,event.clientY).matrixTransform(pan.inverse);
      setView(board.zoom,pan.cx+pan.screen.x-p.x,pan.cy+pan.screen.y-p.y);
    }
    dialog.addEventListener('pointermove',event=>{
      if(ui.gesture?.spin&&ui.gesture.pointer===event.pointerId)return queue(spinAt,event);
      if(cardDrag?.pointer===event.pointerId&&!ui.gesture){
        const p=localPoint(event),dx=p.x-cardDrag.start.x,dy=p.y-cardDrag.start.y;
        if(!cardDrag.scrolling&&Math.hypot(dx,dy)<6)return;
        clearTimeout(cardDrag.timer);
        if(cardDrag.touch){
          cardDrag.scrolling=true;inventory.scrollTop=cardDrag.scroll-dy;return;
        }
        beginCard();
      }
      if(pan?.pointer===event.pointerId){
        if(!pan.moved&&Math.hypot(event.clientX-pan.x,event.clientY-pan.y)<5)return;
        pan.moved=true;
        queue(panTo,event);
        return;
      }
      if(ui.gesture?.pointer!==event.pointerId)return;
      if(!ui.gesture.moved&&Math.hypot(event.clientX-ui.gesture.x,event.clientY-ui.gesture.y)<(event.pointerType==='touch'?8:5))return;
      if(!ui.gesture.moved){
        ui.gesture.moved=true;
        if(ui.selectedId!==ui.gesture.id)select(ui.gesture.id);
        stage.classList.add('is-dragging');
        dialog.classList.toggle('dragging-prop',pickItem(ui.gesture.id).kind==='surface'&&!ui.space);
      }
      queue(track,event);
    });
    dialog.addEventListener('pointerup',event=>{
      if(ui.gesture?.pointer===event.pointerId){
        discard();
        if(ui.gesture.spin)return finishSpin(event);
      }
      if(cardDrag?.pointer===event.pointerId){
        clearTimeout(cardDrag.timer);
        if(cardDrag.moved||cardDrag.scrolling){suppressClick=true;setTimeout(()=>suppressClick=false,0);}
        cardDrag=null;
      }
      if(pan?.pointer===event.pointerId){
        flush();
        if(!pan.moved)clearSelection();
        pan=null;return;
      }
      if(ui.gesture?.pointer!==event.pointerId)return;
      const {id,moved,onModel,fromCard}=ui.gesture;
      if(!moved&&onModel){resetDrag();activateItem(id,event,'plan');return;}
      ui.lastPick=null;
      if(!moved)ui.gesture.dx=ui.gesture.dz=0;
      track(event);
      if(ui.gesture.stock){
        resetDrag();ui.draft=null;ui.selectedId=null;
        setStatus(layout.store(id));render();return;
      }
      if(ui.gesture.invalid){cancelDrag();return;}
      const pose=ui.draft.pose,valid=check(id,pose);
      if(!valid.ok&&moved){
        const target=ui.space||ui.available.find(a=>!a.layer&&Math.abs(a.x-pose.x)<=a.width/2&&Math.abs(a.z-pose.z)<=a.depth/2);
        const trial=ui.draft.trial;
        const near=target&&pickItem(id).kind==='surface'&&layout.suggest(id,target.key,pose,trial?.item);
        cancelDrag();
        if(near){
          ui.selectedId=id;ui.draft={id,pose:near,trial};render();
          setStatus({ok:false,message:valid.message+' 已预览附近空位，确认后放置。'});
        }else setStatus(valid);
        return;
      }
      resetDrag();
      commit(id,pose,{keepTab:fromCard});
    });
    for(const name of ['pointercancel','lostpointercapture'])dialog.addEventListener(name,e=>{
      if((ui.gesture||cardDrag||pan)?.pointer===e.pointerId)cancelDrag();
    });
    function interruptGesture(){
      fingers.clear();pinch=null;ui.lastPick=null;cancelDrag();
    }
    window.addEventListener('blur',interruptGesture);
    window.addEventListener('orientationchange',interruptGesture);
    return {interruptGesture,get active(){return Boolean(ui.gesture||cardDrag||pinch||pan);}};
  }
  window.CET_LAYOUT_GESTURES={create};
})();
