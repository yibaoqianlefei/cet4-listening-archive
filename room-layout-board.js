(() => {
  'use strict';

  const drawing=window.CET_ROOM_PLAN;
  const {node}=drawing;
  function create({dialog,stage,plan,ui,keyOf,action,pickItem,check}){
    const help=dialog.querySelector('.layout-help');
    const size=dialog.querySelector('.space-size');
    const mobile=window.CET_MOBILE_LANDSCAPE;
    const roomBounds=drawing.architecture(stage,plan);
    const shell=stage.querySelector('g');
    const sheet=node('g',{},stage);
    const detail=node('g',{'pointer-events':'none'},sheet);
    // Local view only. Stored positions, 3D drawer travel and collisions stay in room axes.
    let viewTurn=0;
    function quarterTurn(x,y,turn){
      switch(turn){
        case 1:return [-y,x];
        case 2:return [-x,-y];
        case 3:return [y,-x];
        default:return [x,y];
      }
    }
    function viewPoint(x,y){
      const {space}=ui;
      if(!viewTurn)return {x,y};
      const [a,b]=quarterTurn(x-space.x,y-space.z,(4-viewTurn)%4);
      return {x:space.x+a,y:space.z+b};
    }
    function displayAngle(turn,item){
      return (Math.round((turn+(item.localTurn||0)-viewTurn)*90)+360)%360;
    }
    let [left,top,fullWidth,fullHeight]=roomBounds;
    const furniture=node('g',{},sheet);
    const ghost=node('g',{'aria-hidden':'true',class:'layout-draft'},sheet);
    let zoom=1;
    function showSpace(space){
      dialog.classList.toggle('in-space',!!space);
      action('room').hidden=size.hidden=!space;
      shell.style.display=space?'none':'';
      detail.replaceChildren();
      // A top, shelf and drawer must share the same local view.
      const isDrawer=space?.drawerTurn!==undefined;
      viewTurn=space?.frontTurn??0;
      sheet.setAttribute('transform',viewTurn?`rotate(${-90*viewTurn} ${space.x} ${space.z})`:'');
      dialog.querySelector('.layout-north svg').style.transform='rotate('+(-90*viewTurn)+'deg)';
      dialog.classList.toggle('drawer-space',isDrawer);
      if(space){
        const {x,z,width:w,depth:d,blocked,height:h}=space;
        const margin=Math.max(w,d)*.075;
        const [across,down]=viewTurn%2?[d,w]:[w,d];
        left=x-across/2-margin;top=z-down/2-margin;
        fullWidth=across+margin*2;fullHeight=down+margin*2;
        size.textContent=across+' × '+down+' mm'+(h?'　净高 '+h+' mm':'');
        const face=(a,fill,stroke,weight)=>node('rect',{x:a.x-a.width/2,y:a.z-a.depth/2,width:a.width,
          height:a.depth,rx:4,fill,stroke,'stroke-width':weight},detail);
        face({...space,width:w+20,depth:d+20},'#d3b28a','#917352',2);
        face(space,space.layer?'#f5e5cc':'#fcf2de','#bc9c75',2);
        if(isDrawer){
          const front=node('g',{transform:`translate(${x} ${z}) rotate(${viewTurn*90})`},detail);
          node('rect',{x:-across*.12,y:down/2+6,width:across*.24,height:10,rx:4,fill:'#705948'},front);
          node('path',{d:`M-6 ${down/2+20}h12l-6 6Z`,fill:'#705948'},front);
        }
        const side=document.createElement('span');
        side.textContent=isDrawer?'下方为拉手侧':'下方为正面';
        size.append(side);
        for(const area of blocked){
          face(area,'#b2b9b0','#747f77',3);
          const text=node('text',{x:area.x,y:area.z,fill:'#34483e','font-size':34,'font-weight':600,
            'text-anchor':'middle','dominant-baseline':'central'},detail);
          if(viewTurn)text.setAttribute('transform',`rotate(${viewTurn*90} ${area.x} ${area.z})`);
          text.textContent=area.label;
        }
      }else [left,top,fullWidth,fullHeight]=roomBounds;
      setView(1,left+fullWidth/2,top+fullHeight/2);
    }

    // Project the object centre through the same SVG matrix as drag placement.
    // Keep the grip in CSS pixels, even on a zoomed or quarter-turned phone.
    const drawingArea=stage.closest('.layout-drawing');
    const grip=document.createElement('button');
    grip.type='button';grip.className='plan-rotate';grip.hidden=true;
    grip.innerHTML='<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 11a8 8 0 1 1 2 7M4 5v6h6"/></svg><span></span>';
    const spoke=document.createElement('i');
    spoke.className='rotation-line';spoke.hidden=true;
    drawingArea.append(spoke,grip);
    function rotationUI(){
      const {space,draft,selectedId,gesture}=ui;
      const spin=gesture?.spin;
      const item=pickItem(selectedId),p=spin?.candidate||draft?.pose||item?.placement;
      const hide=()=>{grip.hidden=spoke.hidden=true;};
      if(!dialog.open||!item||!p||item.kind==='wall'||gesture&&!spin||
        (space?keyOf(p)!==space.key:p.layer))return hide();
      const matrix=sheet.getScreenCTM();
      if(!matrix)return hide();
      const r=mobile.rect(drawingArea),project=(x,z)=>{
        const q=new DOMPoint(x,z).matrixTransform(matrix);
        const a=mobile.point(q.x,q.y);
        return {x:a.x-r.left,y:a.y-r.top};
      };
      const centre=project(p.x,p.z);
      const scale=Math.hypot(matrix.a,matrix.b);
      const angle=(p.turn-viewTurn)*Math.PI/2;
      let tip;
      for(const side of [spin?.side??0,1,2,3]){
        const t=angle+side*Math.PI/2;
        const len=Math.max(45,(side%2?item.width:item.depth)*scale/2+30);
        const x=centre.x+Math.sin(t)*len,y=centre.y-Math.cos(t)*len;
        tip={x,y,side};
        if(spin||x>27&&x<r.width-27&&y>(space?52:24)&&y<r.height-26&&
          !(x>r.width-78&&y>r.height-157))break;
      }
      if(centre.x<0||centre.x>r.width||centre.y<0||centre.y>r.height)return hide();
      const x=Math.max(23,Math.min(r.width-23,tip.x));
      const y=Math.max(24,Math.min(r.height-25,tip.y));
      const dx=x-centre.x,dy=y-centre.y,deg=displayAngle(p.turn,item);
      if(item.kind==='surface'||item.id==='chair'||item.kind==='rug')action('rotate').textContent='↻ '+deg+'°';
      grip.hidden=spoke.hidden=false;
      grip.style.left=x+'px';grip.style.top=y+'px';
      grip.dataset.side=tip.side;
      grip.lastChild.textContent=deg+'°';
      grip.classList.toggle('label-left',x>r.width-78);
      grip.title='拖动旋转 · 单击转动 '+(item.kind==='surface'||item.kind==='rug'||item.id==='chair'?'15°':'90°');
      grip.setAttribute('aria-label',item.label+' 平面旋转 '+deg+'°');
      spoke.style.left=centre.x+'px';spoke.style.top=centre.y+'px';
      spoke.style.width=Math.hypot(dx,dy)+'px';
      spoke.style.transform='rotate('+Math.atan2(dy,dx)+'rad)';
    }
    new ResizeObserver(rotationUI).observe(drawingArea);

    function setView(scale,cx,cy){
      zoom=Math.max(1,Math.min(3,scale));
      const w=fullWidth/zoom,h=fullHeight/zoom;
      const x=Math.max(left,Math.min(left+fullWidth-w,cx-w/2));
      const y=Math.max(top,Math.min(top+fullHeight-h,cy-h/2));
      stage.setAttribute('viewBox',[x,y,w,h].join(' '));
      stage.classList.toggle('zoomed',zoom>1);
      action('minus').disabled=zoom===1;
      action('plus').disabled=zoom===3;
      action('fit').disabled=zoom===1;
      rotationUI();
    }
    function changeZoom(next,anchor){
      const {space,draft,selectedId}=ui;
      const box=stage.viewBox.baseVal;
      const pose=draft?.pose||pickItem(selectedId)?.placement;
      const cx=box.x+box.width/2,cy=box.y+box.height/2;
      const fraction=1-zoom/Math.max(1,Math.min(3,next));
      const target=pose&&(!space||keyOf(pose)===space.key)?viewPoint(pose.x,pose.z):{x:cx,y:cy};
      setView(next,anchor?cx+(anchor.x-cx)*fraction:target.x,
        anchor?cy+(anchor.y-cy)*fraction:target.y);
    }
    function point(event,frame=sheet){
      const point=stage.createSVGPoint();
      point.x=event.clientX;
      point.y=event.clientY;
      return point.matrixTransform(frame.getScreenCTM().inverse());
    }

    function drawItem(parent,item,pose,{fixed=false,placeholder=false}={}){
      const {kind,id,label:caption}=item,{selectedId,draft}=ui;
      const group=node('g',{
        class:'layout-furniture layout-furniture-'+kind+(fixed?' is-fixed':'')+(selectedId===id?' is-selected':''),
        transform:'translate('+pose.x+' '+pose.z+')'
      },parent);
      if(!fixed&&!placeholder){
        group.setAttribute('data-item-id',id);
        if(item.spaces)group.setAttribute('data-accepts','true');
        group.setAttribute('tabindex','0');
        group.setAttribute('role','button');
        group.setAttribute('aria-label',caption);
        group.setAttribute('aria-pressed',String(selectedId===id));
        node('title',{},group).textContent=caption+(item.spaces?' · 双击进入细部布置':'');
      }else if(fixed){
        node('title',{},group).textContent=caption+'（固定）';
      }
      drawing.symbol(group,item,pose,{draft:placeholder,clearance:placeholder||(!draft&&selectedId===id)});
      return group;
    }

    // Only the active draft moves during a pointer gesture. Its local symbol
    // stays identical until the item, tilt or roll changes.
    let previewKey='';
    function preview(item,pose,valid){
      const key=[item.id,item.kind,item.width,item.depth,item.angles?.tilt,item.angles?.roll,ui.selectedId].join('/');
      ghost.classList.toggle('is-invalid',!valid);
      if(!ghost.firstChild||previewKey!==key){
        ghost.replaceChildren();
        drawItem(ghost,item,pose,{placeholder:true});
        previewKey=key;
      }else{
        const group=ghost.firstChild;
        group.setAttribute('transform','translate('+pose.x+' '+pose.z+')');
        group.firstChild.setAttribute('transform','rotate('+pose.turn*90+')');
      }
    }

    // Reuse unaffected objects on selection, nudge, undo and inventory changes.
    const symbols=new Map();
    function render(items){
      const {space,draft,selectedId}=ui;
      const focus=document.activeElement?.getAttribute('data-item-id');
      const visible=space?items.filter(item=>keyOf(item.placement)===space.key):drawing.objects(plan,items);
      const active=new Set();
      let cursor=furniture.firstChild;
      for(const item of visible){
        const {id,placement:p,angles}=item;
        if(draft?.trial&&draft.id===id)continue;
        active.add(id);
        const key=[item.kind,item.width,item.depth,angles?.tilt,angles?.roll,p.turn,
          selectedId===id,selectedId===id&&!draft].join('/');
        let cached=symbols.get(id);
        if(!cached||cached.key!==key){
          const group=drawItem(null,item,p,{fixed:item.fixed});
          if(cached){
            if(cursor===cached.group)cursor=group;
            cached.group.replaceWith(group);
          }
          cached={key,group};
          symbols.set(id,cached);
        }
        const group=cached.group;
        const translate='translate('+p.x+' '+p.z+')';
        if(group.getAttribute('transform')!==translate)group.setAttribute('transform',translate);
        if(group!==cursor)furniture.insertBefore(group,cursor);
        cursor=group.nextSibling;
      }
      for(const [id,{group}] of symbols){
        if(active.has(id))continue;
        group.remove();
        symbols.delete(id);
      }
      if(!space)drawing.avoidDeskOverlap(furniture,visible);
      if(focus)symbols.get(focus)?.group.focus({preventScroll:true});
      drawDraft();
    }
    function drawDraft(validated){
      const {draft,space}=ui;
      rotationUI();
      help.dataset.error='false';
      if(!draft){ghost.replaceChildren();return;}
      const item=pickItem(draft.id);
      if(!item)return;
      const result=validated||check(draft.id,draft.pose);
      preview(item,result.placement||draft.pose,result.ok);
      action('place').disabled=!result.ok;
      action('place').textContent=draft.trial?'确认放置':'放置在此';
      help.dataset.error=String(!result.ok);
      help.textContent=!result.ok?result.message:draft.trial?
        [draft.trial.label,draft.trial.message,space?.height?'余高 '+(space.height-item.height)+' mm':'高 '+item.height+' mm','拖动微调或确认放置。'].filter(Boolean).join(' · '):item.frontClearance?'虚线为开门区，需留空 50 cm。点选位置或确认放置。':
        item.drawerClearance?'虚线内预留抽屉空间。点选位置或确认放置。':'点选新位置，或确认放置在预览处。';
    }


    return {sheet,grip,showSpace,point,render,drawDraft,preview,rotationUI,
      quarterTurn,displayAngle,changeZoom,setView,get zoom(){return zoom;},get viewTurn(){return viewTurn;}};
  }
  window.CET_LAYOUT_BOARD={create};
})();
