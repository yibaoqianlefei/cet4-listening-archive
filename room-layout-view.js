(() => {
  'use strict';

  const drawing=window.CET_ROOM_PLAN;
  const {node}=drawing;
  // A single catalogue supplies both room and warehouse cards. Locations and sizes are live.
  const groups=['家具','数码','文具','日用','装饰'];
  const descriptions={
    bed:['家具','胡桃木与镀铬钢管','地面'],
    bhShelf:['家具','奶油白落地柜体与雾蓝背板','错落开放格 · 双抽'],
    bhLibrary:['家具','奶油白落地柜体与砖红抽面','双层开放格 · 双抽'],
    bhDesk:['家具','浅白蜡木桌面','海军蓝侧板与右侧三抽柜落地'],
    bhNightL:['家具','雾蓝落地柜体与奶油白顶板','开放格 · 单抽'],
    bhNightR:['家具','奶油白落地柜体与雾蓝顶板','双抽'],
    bhSideboard:['家具','海军蓝落地柜体与暖黄抽面','开放格 · 四抽'],
    closet:['家具','暖白、雾蓝与海军蓝','落地 · 三扇移门'],
    nightW:['家具','木纹与烤漆','柜面 · 2 层抽屉'],
    nightE:['家具','木纹与烤漆','柜面 · 2 层抽屉'],
    desk:['家具','橡木与烤漆','桌面 · 3 层抽屉'],
    chair:['家具','藤编靠背与镀铬钢管','深蓝软座 · 地面'],
    bookcase:['家具','木纹与玻璃','上下柜各两层 · 左右双抽'],
    monitor:['数码','玻璃与铝合金','台面'],
    keyboard:['数码','铝合金与磨砂键帽','台面或抽屉'],
    mouse:['数码','磨砂外壳','台面或抽屉'],
    speaker:['数码','编织网布','台面或抽屉'],
    folders:['文具','布纹书脊与纸签','台面或层板'],
    pens:['文具','釉面陶瓷与木材','台面或抽屉'],
    deskLamp:['日用','黑色金属','台面 · 双击开关'],
    cup:['日用','釉面陶瓷','台面或抽屉'],
    vase:['装饰','白瓷与花束','台面'],
    artwork:['装饰','装饰画框','墙面']
  };
  // Lightweight front views avoid a WebGL renderer or a thumbnail request per card.
  const night='<path fill="#a39887" d="M10 16h40v30H10z"/><path fill="#f8f4ea" d="M12 19h36v11H12zM12 32h36v11H12z"/><path d="M28 24h4m-4 13h4M14 46v3m32-3v3"/>';
  // The case sides and bottom panel meet the floor directly.
  function cabinetIcon(x,y,w,h,finish,panels,pulls){
    return `<g stroke="#526675" stroke-width="1.2">
      <rect x="${x}" y="${y}" width="${w}" height="${h}" fill="${finish}"/>
      ${panels}${pulls.map(([cx,cy])=>`<circle cx="${cx}" cy="${cy}" r="1.35" fill="#1b242b" stroke="none"/>`).join('')}</g>`;
  }
  const pictures={
    nightW:night,nightE:night,
    bhShelf:cabinetIcon(18,3,24,45,'#f2eee3',`
      <path d="M20 5h20v34H20z" fill="#abc4cc" stroke="none"/>
      <path d="M20 13h20M20 22h20M20 31h20" stroke="#f2eee3" stroke-width="2"/>
      <path d="M27 5v7m6 11v7m-6 2v7" stroke="#243e5c" stroke-width="2" stroke-linecap="butt"/>
      <path d="M19 40h11v7H19z" fill="#243e5c"/><path d="M30 40h11v7H30z"/>`,[[24.5,43.5],[35.5,43.5]]),
    bhLibrary:cabinetIcon(5,9,50,34,'#f2eee3',`
      <path d="M38 11h15v30H38z" fill="#abc4cc" stroke="none"/>
      <path d="M7 26h46M22 11v30m16-30v30"/>
      <path d="M22 11h16v15H22z" fill="#b6503e"/><path d="M22 26h16v15H22z" fill="#abc4cc"/>`,[[30,18.5],[30,33.5]]),
    bhDesk:`<rect x="6" y="16" width="4" height="26" fill="#243e5c" stroke="#243e5c" stroke-width="1.2"/>
      ${cabinetIcon(37,16,18,26,'#f2eee3',`
        <path d="M37 16h18v8H37z" fill="#abc4cc"/><path d="M37 32h18"/>`,[[46,20.5],[46,28],[46,37]])}
      <rect x="3" y="13" width="54" height="4" fill="#eee4cc" rx=".8" stroke="#526675"/>`,
    bhNightL:cabinetIcon(14,8,32,35,'#abc4cc',`
      <path d="M14 8h32v4H14z" fill="#f2eee3"/>
      <path d="M16 13h28v13H16z" fill="#243e5c" stroke="none"/>
      <path d="M16 28h28v13H16z" fill="#f2eee3"/>`,[[30,34.5]]),
    bhNightR:cabinetIcon(14,8,32,35,'#f2eee3',`
      <path d="M14 8h32v4H14zM16 25h28v16H16z" fill="#abc4cc"/>`,[[30,18],[30,33]]),
    bhSideboard:cabinetIcon(3,15,54,22,'#243e5c',`
      <path d="M5 17h15v18H5zM40 17h15v18H40z" fill="#f2eee3"/>
      <path d="M40 17h15v9H40z" fill="#e1ad42"/><path d="M5 26h15"/>
      <path d="M22 17h16v18H22z" fill="#abc4cc" stroke="none"/>`,[[12.5,21.5],[12.5,30.5],[47.5,21.5],[47.5,30.5]]),
    bed:`<rect x="9" y="6" width="42" height="22" rx="2" fill="#b2c1c7" stroke="#714c37" stroke-width="2"/>
      <path d="M11 10h38" stroke="#233e5a" stroke-width="4"/>
      <path d="M12 23v-8h17v8m2 0v-8h17v8" fill="#cfa973"/>
      <path d="M17 23v-5h10v5m6 0v-5h10v5" fill="#33465e"/>
      <path d="M22 19v3m16-3v3" stroke="#8796bb" stroke-width="3"/>
      <path d="M10 23h40l6 12v9H4v-9z" fill="#9bafc4"/>
      <path d="M10 30h38l2 7H8z" fill="#eee3cc" stroke="none"/>
      <path d="M11 30h36" stroke="#333534" stroke-width="3" stroke-dasharray="4 4" stroke-linecap="butt"/>
      <path d="M10 34q12 4 21-2h17l1 4H10z" fill="#38755e" stroke="none"/>
      <path d="M4 39h52v6H4z" fill="#88583c"/>
      <path d="M12 46v1a3 3 0 0 1-6 0v-6q0-3 3-3h42q3 0 3 3v6a3 3 0 0 1-6 0v-1" stroke="#899498" stroke-width="2.5"/>`,
    closet:`<g stroke="#526675" stroke-width="1.25">
      <path d="M12 3h36v46H12z" fill="#f2eee3"/>
      <path d="M13 4h11v44H13z" fill="#abc4cc" stroke="none"/>
      <path d="M13 37h11v11H13zM36 4h11v8H36z" fill="#243e5c" stroke="none"/>
      <path d="M13 36h11" stroke="#e1ad42"/>
      <circle cx="30" cy="14" r="2.3" fill="#b6503e" stroke="none"/>
      <path d="M24 4v44m12-44v44M13 47h34"/>
      <path d="M20 25v6m12-6v6m8-6v6" stroke="#202934" stroke-width="1.9"/></g>`,
    desk:'<path fill="#e6c293" d="M6 17h48v5H6zM9 22h4v24H9zm27 0h15v24H36z"/><path fill="#fffbef" d="M38 24h11v20H38z"/><path d="M38 30h11m-11 7h11M13 30h23"/>',
    chair:`<path d="M13 15l2 13h28q4 0 4 4v10q0 4-4 4H15l-6-5h27q4 0 4-4v-6M44 15l1 13" stroke="#859195" stroke-width="2.5"/>
      <rect x="10" y="5" width="36" height="17" rx="4" fill="#855637" stroke="#754626"/>
      <rect x="13" y="8" width="30" height="11" rx="2" fill="#e5bf83" stroke="none"/>
      <path d="M16 9l6 9m0-9 6 9m0-9 6 9m0-9 6 9M22 9l-6 9m12-9-6 9m12-9-6 9m12-9-6 9" stroke="#a3744f" stroke-width="1"/>
      <path d="M14 25h30l6 5v3H10v-3z" fill="#254462" stroke="#192f49"/>`,
    bookcase:'<path d="M11 5h38v44H11z" fill="#b7835e"/><path fill="#f5ecda" d="M15 9h30v19H15z"/><path stroke="#5c776a" stroke-width="3" d="M19 13v12m5-11v11m12-11v11m3-12 3 12"/><path d="M30 7v41M12 35h36M21 31h2m14 0h2"/>',
    monitor:'<path fill="#b2b8b8" d="M26 34h8v10h7v3H19v-3h7z"/><rect x="5" y="8" width="50" height="29" rx="3" fill="#343e44"/><path fill="#637078" stroke="none" d="M8 11h22L17 31H8z"/><path stroke="#bec7c7" stroke-width="4" d="M7 34h46"/>',
    keyboard:'<path d="M8 16h44l5 23H3z" fill="#faf7ed"/><path stroke-dasharray="3 3" stroke-width="3" d="M11 21h39M10 27h41M9 33h10m23 0h10"/><path d="M21 33h17"/>',
    mouse:'<rect x="17" y="6" width="26" height="43" rx="13" fill="#faf9f3"/><path d="M30 7v15m-12 0h24"/><rect x="28" y="12" width="4" height="8" rx="2" fill="#4d625b"/>',
    speaker:'<rect x="14" y="9" width="32" height="37" rx="10" fill="#b2a995"/><ellipse cx="30" cy="13" rx="13" ry="5" fill="#43504c"/><path stroke-dasharray="1 4" d="M19 24h22M19 29h22M19 34h22M19 39h22"/>',
    folders:'<path fill="#a56745" d="M9 9h12v37H9z"/><path fill="#d0a876" d="M22 9h12v37H22z"/><path fill="#658378" d="m35 10 11-2 6 36-11 2z"/><path stroke="#fff5db" stroke-width="5" d="M15 15v13m13-13v13m13-13 2 13"/>',
    pens:'<path stroke="#b48b53" stroke-width="4" d="M24 28 18 8m13 18V5m5 21 6-16"/><path fill="#82988a" d="M15 21h30l-4 25H19z"/><path d="M18 26h24"/>',
    deskLamp:'<path stroke-width="4" d="M22 46h25m-13-1 12-18-20-16-5 5"/><path fill="#303637" d="m12 15 10-4 6 6-3 11L5 24z"/><circle cx="45" cy="27" r="3" fill="#c6b69d"/>',
    cup:'<ellipse cx="29" cy="43" rx="23" ry="4" fill="#f7ead2"/><path d="M44 21q20 0 1 13h-5" stroke-width="3"/><path fill="#7f9f8e" d="M11 15h34l-5 22q-1 6-12 6t-12-6z"/><ellipse cx="28" cy="15" rx="17" ry="5" fill="#684332" stroke="#e2d0ab"/>',
    vase:'<path d="M30 35 15 17m15 18V12m0 21 15-17" stroke="#587650"/><path fill="#fffaf0" d="M22 25h16l4 16q0 7-12 7t-12-7z"/><g fill="#d98e86" stroke="#b5645e"><circle cx="15" cy="16" r="6"/><circle cx="30" cy="10" r="7"/><circle cx="45" cy="16" r="6"/></g>',
    artwork:'<path fill="#fff9ec" d="M11 4h38v46H11z"/><path fill="#be913e" stroke="none" d="M30 15h11v27H30z"/><circle fill="#34352e" cx="25" cy="24" r="10"/>'
  };

  function create({plan,layout,onInspect}){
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
          <div class="layout-drawing">
            <button type="button" data-action="room" class="layout-back" hidden>‹ 全屋</button>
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
    const filters=dialog.querySelector('.layout-filters');
    let category='';
    for(const name of ['',...groups]){
      const filter=document.createElement('button');
      filter.type='button';
      filter.dataset.category=name;
      filter.textContent=name||'全部';
      filters.append(filter);
    }
    const selection=dialog.querySelector('.layout-selection');
    const action=name=>dialog.querySelector('[data-action="'+name+'"]');
    const tabs=[...dialog.querySelectorAll('[data-tab]')];
    const arrows=[...dialog.querySelectorAll('[data-nudge]')];
    const {width,depth}=plan.room;
    const picker=dialog.querySelector('.space-picker select');
    const size=dialog.querySelector('.space-size');
    const mobile=window.CET_MOBILE_LANDSCAPE;
    const localPoint=e=>mobile.point(e.clientX,e.clientY);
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
    const contextKey=()=>tab+'/'+(space?.key||'room');
    function remember(){
      memories.set(contextKey(),{category,scroll:inventory.scrollTop});
    }
    let pendingScroll=null,snapping=true,solo=false;
    function recall(){
      const state=memories.get(contextKey());
      category=state?.category||'';
      pendingScroll=state?.scroll||0;
    }
    function undoRedo(name){
      cancelDrag();
      draft=null;
      const result=layout[name]();
      setStatus(result);
      render();
    }
    function restoreLast(){
      const pose=layout.last(selectedId);
      if(pose&&(!space||keyOf(pose)===space.key)&&layout.check(selectedId,pose).ok){
        commit(selectedId,pose);
      }else{
        const reason=pose?layout.check(selectedId,pose).message:'原来的家具已入库。';
        startPlacement();
        setStatus({ok:false,message:(reason||'原位不在这里。')+(draft?' 已预览可用位置。':' 请更换空间。')});
      }
    }
    function clearSelection(){
      selectedId=null;draft=null;solo=false;
      setStatus({});
      render();
    }
    const roomBounds=drawing.architecture(stage,plan);
    const shell=stage.querySelector('g');
    const sheet=node('g',{},stage);
    const detail=node('g',{'pointer-events':'none'},sheet);
    let sideways=false;
    // Face the long edge of the desk in the detail view, retaining world coordinates in storage.
    function viewPoint(x,y){
      return sideways?{x:space.x+y-space.z,y:space.z-x+space.x}:{x,y};
    }
    let [left,top,fullWidth,fullHeight]=roomBounds;
    let space=null,available=[];
    const keyOf=pose=>pose?.support?pose.support+'/'+(pose.layer||'top'):'';
    function refreshSpaces(){
      available=layout.spaces();
      const entries=layout.list();
      picker.replaceChildren(new Option('全屋 · 2D 平面图',''));
      for(const area of available){
        const count=entries.filter(item=>keyOf(item.placement)===area.key).length;
        picker.add(new Option(area.label+(count?'  ('+count+')':''),area.key));
      }
      picker.value=space?.key||'';
    }
    function changeSpace(key){
      remember();
      space=available.find(area=>area.key===key)||null;
      recall();
      picker.value=space?.key||'';
      dialog.classList.toggle('in-space',!!space);
      action('room').hidden=size.hidden=!space;
      shell.style.display=space?'none':'';
      detail.replaceChildren();
      sideways=!!space && space.depth>1.6*space.width;
      sheet.setAttribute('transform',sideways?`rotate(-90 ${space.x} ${space.z})`:'');
      dialog.classList.toggle('sideways-space',sideways);
      if(space){
        const {x,z,width:w,depth:d,blocked,height:h}=space;
        const margin=Math.max(w,d)*.075;
        const [across,down]=sideways?[d,w]:[w,d];
        left=x-across/2-margin;top=z-down/2-margin;
        fullWidth=across+margin*2;fullHeight=down+margin*2;
        size.textContent=across+' × '+down+' mm'+(h?'　净高 '+h+' mm':'');
        const face=(a,fill,stroke,weight)=>node('rect',{x:a.x-a.width/2,y:a.z-a.depth/2,width:a.width,
          height:a.depth,rx:4,fill,stroke,'stroke-width':weight},detail);
        face({...space,width:w+20,depth:d+20},'#d3b28a','#917352',2);
        face(space,space.layer?'#f5e5cc':'#fcf2de','#bc9c75',2);
        for(const area of blocked){
          face(area,'#b2b9b0','#747f77',3);
          const text=node('text',{x:area.x,y:area.z,fill:'#34483e','font-size':34,'font-weight':600,
            'text-anchor':'middle','dominant-baseline':'central'},detail);
          if(sideways)text.setAttribute('transform',`rotate(90 ${area.x} ${area.z})`);
          text.textContent=area.label;
        }
      }else [left,top,fullWidth,fullHeight]=roomBounds;
      setView(1,left+fullWidth/2,top+fullHeight/2);
      draft=null;
      setStatus({});
    }
    function switchSpace(key){
      const item=pickItem(selectedId);
      changeSpace(key);
      if(item?.kind!=='surface'||!space&&item?.placement?.layer)selectedId=null;
      render();
      if(space&&selectedId&&keyOf(item.placement)!==space.key)startPlacement();
    }
    picker.addEventListener('change',()=>switchSpace(picker.value));
    refreshSpaces();
    const furniture=node('g',{},sheet);
    const ghost=node('g',{'aria-hidden':'true',class:'layout-draft'},sheet);
    let tab='room',selectedId=null,draft=null,gesture=null;

    let zoom=1,pan=null;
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
    }
    function changeZoom(next,anchor){
      const box=stage.viewBox.baseVal;
      const pose=draft?.pose||pickItem(selectedId)?.placement;
      const cx=box.x+box.width/2,cy=box.y+box.height/2;
      const fraction=1-zoom/Math.max(1,Math.min(3,next));
      const target=pose&&(!space||keyOf(pose)===space.key)?viewPoint(pose.x,pose.z):{x:cx,y:cy};
      setView(next,anchor?cx+(anchor.x-cx)*fraction:target.x,
        anchor?cy+(anchor.y-cy)*fraction:target.y);
    }
    setView(1,width/2,depth/2);
    stage.addEventListener('wheel',event=>{
      if(event.ctrlKey||gesture||pan)return;
      event.preventDefault();
      changeZoom(zoom-Math.sign(event.deltaY)*.5,point(event,stage));
    },{passive:false});

    function pickItem(id){
      return layout.list().find(item=>item.id===id);
    }

    function setStatus(result){
      status.dataset.error=String(result.ok===false);
      status.textContent=result.message||'';
    }

    function drawItem(parent,item,pose,{fixed=false,placeholder=false}={}){
      const {kind,id,label:caption}=item;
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
        node('title',{},group).textContent=caption;
      }else if(fixed){
        node('title',{},group).textContent=caption+'（固定）';
      }
      drawing.symbol(group,item,pose,{draft:placeholder,clearance:placeholder||(!draft&&selectedId===id)});
    }

    function drawPlan(items){
      furniture.replaceChildren();
      const visible=space?items.filter(item=>keyOf(item.placement)===space.key):drawing.objects(plan,items);
      for(const item of visible){
        drawItem(furniture,item,item.placement,{fixed:item.fixed});
      }
      if(!space)drawing.avoidDeskOverlap(furniture,visible);
      drawDraft();
    }

    function drawDraft(){
      ghost.replaceChildren();
      help.dataset.error='false';
      if(!draft)return;
      const item=pickItem(draft.id);
      if(!item)return;
      const result=check(draft.id,draft.pose);
      ghost.classList.toggle('is-invalid',!result.ok);
      drawItem(ghost,item,result.placement||draft.pose,{placeholder:true});
      action('place').disabled=!result.ok;
      help.dataset.error=String(!result.ok);
      help.textContent=!result.ok?result.message:item.frontClearance?'虚线为开门区，需留空 50 cm。点选位置或确认放置。':
        item.drawerClearance?'虚线内预留抽屉空间。点选位置或确认放置。':'点选新位置，或确认放置在预览处。';
    }

    function dimensions(item){
      const cm=value=>Math.round(value/10);
      return [cm(item.width),cm(item.depth)].join(' × ')+' cm';
    }
    function locationName(item){
      if(!item.placement)return '仓库';
      if(item.kind==='wall')return ['北墙','东墙','南墙','西墙'][item.placement.turn];
      const space=available.find(a=>a.key===keyOf(item.placement));
      return space?space.label.replace(' · ',' ').replace('层抽屉','层'):'地面';
    }
    const typeOf=item=>descriptions[item.id]?.[0]||'家具';
    // Reuse card nodes and their illustrations across placement and tab changes.
    const cards=new Map();
    function card(item){
      let button=cards.get(item.id);
      const [type,finish,rule]=descriptions[item.id]||['家具','',''];
      if(!button){
        button=document.createElement('button');
        button.type='button';
        button.className='layout-card';
        button.dataset.selectId=item.id;
        button.dataset.type=type;
        const icon=node('svg',{viewBox:'0 0 60 54','aria-hidden':'true'},button);
        // Only the local illustration table supplies SVG markup.
        icon.innerHTML=pictures[item.id]||'';
        const description=document.createElement('span');
        for(const tag of ['strong','small','small'])description.append(document.createElement(tag));
        description.firstChild.textContent=item.label;
        description.children[1].textContent=dimensions(item);
        button.append(description);
        cards.set(item.id,button);
      }
      const label=locationName(item);
      button.setAttribute('aria-pressed',String(item.id===selectedId));
      const tall=space?.height&&item.height>space.height;
      button.classList.toggle('too-tall',Boolean(tall));
      button.lastChild.lastChild.textContent=tall?'超出净高':item.groupCount?'含 '+item.groupCount+' 件物品':label;
      button.title=[type,item.label,finish,dimensions(item),label,rule].join(' · ');
      return button;
    }
    function showCards(items,selected){
      if((selected&&typeOf(selected)!==category)||!items.some(i=>typeOf(i)===category))category='';
      for(const button of filters.children){
        const value=button.dataset.category;
        const count=value?items.filter(i=>typeOf(i)===value).length:items.length;
        button.setAttribute('aria-pressed',String(category===value));
        button.title=(value||'全部')+' · '+count+' 件';
        button.hidden=!count&&!!value;
      }
      filters.hidden=items.length===0;
      const nodes=[];
      for(const type of groups){
        if(category&&type!==category)continue;
        const group=items.filter(i=>typeOf(i)===type);
        if(space?.height)group.sort((a,b)=>Number(a.height>space.height)-Number(b.height>space.height));
        if(!group.length)continue;
        const heading=document.createElement('h3');
        heading.textContent=type;
        const total=document.createElement('span');
        total.textContent=group.length+' 件';
        heading.append(total);
        nodes.push(heading,...group.map(card));
      }
      inventory.replaceChildren(...nodes);
    }

    function render(){
      const list=layout.list();
      const selected=list.find(item=>item.id===selectedId);
      const focusId=document.activeElement?.getAttribute('data-select-id');
      const mapFocusId=document.activeElement?.getAttribute('data-item-id');
      drawPlan(list);
      const stock=space?list.filter(i=>i.kind==='surface'):list;
      const inRoom=stock.filter(item=>item.placement);
      const inWarehouse=stock.filter(item=>!item.placement);
      tabs.forEach((button,index)=>{
        button.setAttribute('aria-pressed',String(button.dataset.tab===tab));
        button.querySelector('span').textContent=index===0?inRoom.length:inWarehouse.length;
      });
      const shown=tab==='room'?inRoom:inWarehouse;
      historyState();
      showCards(shown,selected);
      if(pendingScroll!==null){inventory.scrollTop=pendingScroll;pendingScroll=null;}
      if(shown.length===0){
        const empty=document.createElement('p');
        empty.className='layout-empty';
        empty.textContent=space?(tab==='warehouse'?'仓库中没有可摆放的小件。':'房间里没有小件，可从仓库取出。'):tab==='warehouse'?'仓库是空的。可从房间或模型查看窗口收纳家具和摆件。':'房间里的可布置物件已收纳。';
        inventory.append(empty);
      }
      if(focusId)inventory.querySelector('[data-select-id="'+CSS.escape(focusId)+'"]')?.focus({preventScroll:true});
      if(mapFocusId)furniture.querySelector('[data-item-id="'+CSS.escape(mapFocusId)+'"]')?.focus({preventScroll:true});
      selection.hidden=!selected;
      const elsewhere=space && keyOf(selected?.placement)!==space.key;
      tools.hidden=!selected||(!selected.placement||elsewhere)&&!draft;
      if(!selected){
        help.textContent=space?'选择右侧物件放入此处，拖动可调整位置。':tab==='room'?'拖动家具可移动，点选后可旋转或收纳。':'将仓库卡片拖到图上，触屏长按拿起。';
        return;
      }
      const working=Boolean(draft);
      const wallItem=selected.kind==='wall';
      selection.querySelector('.layout-tool-name').textContent=selected.label;
      const enter=action('space');
      enter.hidden=working||!!space||!selected.placement||(!selected.spaces&&selected.kind!=='surface');
      enter.textContent=selected.initiallyStored?'布置物品':selected.spaces?(selected.id==='bookcase'?'抽屉与层板':'台面与抽屉'):'局部布置';
      selection.querySelector('.layout-size').textContent=dimensions(selected);
      const [type,finish,rule]=descriptions[selected.id]||['家具','',''];
      const spec=selected.height?'高 '+(selected.height/10).toFixed(1)+' cm':type;
      selection.querySelector('.layout-facts').textContent=[finish,spec,rule].filter(Boolean).join(' · ');
      action('fine').hidden=selected.id!=='chair'&&selected.kind!=='surface';
      action('rotate').textContent=action('fine').hidden?'↻ 90°':'↻ '+Math.round((draft?.pose||selected.placement||selected.home).turn*90)+'°';
      action('rotate').title='顺时针旋转 90°';
      action('restore').hidden=working||!!selected.placement||!!space||!layout.last(selected.id);
      action('solo').hidden=working||!selected.groupCount;
      action('partial').hidden=!draft?.conflicts;
      const count=list.filter(i=>i.placement?.support===selected.id).length;
      action('store').textContent=count?'收纳 '+(count+1)+' 件':'放入仓库';
      if(count)selection.querySelector('.layout-facts').textContent='收纳时一起带走 '+count+' 件物品，可整组还原';
      action('rotate').hidden=wallItem;
      for(const button of arrows)button.hidden=wallItem&&button.dataset.nudge.startsWith('0,');
      action('place').hidden=!working;
      action('cancel').hidden=!working;
      action('inspect').hidden=!onInspect||working;
      action('move').textContent=selected.groupCount?'整组布置':elsewhere?'放到这里':selected.placement?'移动布置':'取出布置';
      action('move').hidden=working;
      action('store').hidden=!selected.placement||working;
      for(const button of arrows){
        const direction=button.getAttribute('aria-label').slice(0,2);
        button.setAttribute('aria-label',direction+(selected.kind==='surface'?'一':'五')+'厘米');
      }
      dialog.querySelector('.layout-nudge').setAttribute('aria-label',selected.kind==='surface'?'微调位置，每次一厘米':'微调位置，每次五厘米');
      if(!working)help.textContent=elsewhere?'点击「放到这里」预览位置。':!selected.placement?'选择「取出布置」，再到图上摆放。':
        wallItem?'拖向其他墙面，在可用墙段挂画。':selected.frontClearance?'虚线为开门区，书柜前需留空 50 cm。':
        selected.kind==='surface'?(space?'拖动调整位置，方向键每次微调 1 cm。':'从上方选择台面、开放格或抽屉，或直接拖到台面。'):
        selected.spaces?'从上方选择台面、开放格或抽屉，可单独布置物件。':'直接拖动或用方向键微调，点击空白取消选择。';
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
      if(!space&&item.placement?.layer)changeSpace(keyOf(item.placement));
      else if(space&&item.kind!=='surface')changeSpace('');
      selectedId=id;solo=false;
      tab=item.placement?'room':'warehouse';
      draft=null;
      setStatus({});
      render();
    }

    function startPlacement(){
      const item=pickItem(selectedId);
      if(!item)return;
      const pose=space?layout.suggest(selectedId,space.key):item.placement||layout.suggest(selectedId);
      if(space&&!pose){
        setStatus({ok:false,message:space.height&&item.height>space.height?'物件超过此处净高，请选择更高的空间。':'没有足够的空位，请先移开其他物件。'});
        return;
      }
      if(!space&&pose?.layer)changeSpace(keyOf(pose));
      if(!pose){
        setStatus({ok:false,message:item.kind==='surface'?'请先从仓库取出可以承托摆件的家具。':'当前没有合适的放置位置。'});
        return;
      }
      draft={id:item.id,pose:{...pose}};
      setStatus({});
      render();
      stage.focus({preventScroll:true});
    }

    function check(id,pose){
      if(space && (Math.abs(pose.x-space.x)>space.width/2 || Math.abs(pose.z-space.z)>space.depth/2)){
        return {ok:false,message:'请放在当前空间内。'};
      }
      return layout.check(id,pose);
    }

    function commit(id,pose,{partial=false,keepTab=false}={}){
      const originTab=tab,scroll=inventory.scrollTop,filter=category;
      const valid=check(id,pose);
      const result=valid.ok?layout.place(id,valid.placement,{group:!solo,partial}):valid;
      if(result.conflicts){selectedId=id;draft={id,pose,conflicts:result.conflicts};}
      if(result.ok){
        tab=keepTab?originTab:'room';
        if(keepTab){selectedId=null;category=filter;pendingScroll=scroll;}
        draft=null;solo=false;
      }
      setStatus({...result,message:result.message||(result.ok?'已放置'+pickItem(id).label:'此处无法放置。')});
      render();
    }

    function revise(dx,dz,turn=0){
      const item=pickItem(selectedId);
      const pose=draft?.pose||item?.placement;
      if(!pose||space&&keyOf(pose)!==space.key||item.kind==='wall'&&turn)return;
      if(item.kind==='wall'&&pose.turn%2)[dx,dz]=[dz,dx];
      if(sideways)[dx,dz]=[-dz,dx];
      if(item.kind==='surface'){dx/=5;dz/=5;}
      const next={...pose,x:pose.x+dx,z:pose.z+dz,turn:((pose.turn||0)+turn)%4};
      if(draft){
        setStatus({});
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

    function point(event,frame=sheet){
      const point=stage.createSVGPoint();
      point.x=event.clientX;
      point.y=event.clientY;
      return point.matrixTransform(frame.getScreenCTM().inverse());
    }

    const menu=dialog.querySelector('.layout-drop-menu');
    const dock=dialog.querySelector('.layout-stage');
    const touchLabel=document.createElement('span');
    touchLabel.className='layout-touch-label';
    touchLabel.hidden=true;
    dialog.append(touchLabel);
    const warehouse=tabs[1];
    let cardDrag=null,hoverHost=null,hoverTimer=0,suppressClick=false;
    function hideLayers(){
      clearTimeout(hoverTimer);hoverHost=null;
      menu.hidden=true;menu.replaceChildren();
    }
    function resetDrag(){
      touchLabel.hidden=true;
      clearTimeout(cardDrag?.timer);cardDrag=null;gesture=null;pan=null;
      stage.classList.remove('is-dragging');
      dialog.classList.remove('dragging-prop');
      warehouse.classList.remove('drop-ready');
      hideLayers();
    }
    function cancelDrag(){
      const active=gesture||cardDrag;
      if(active?.moved)draft=active.prior||null;
      resetDrag();
      if(active&&dialog.open)render();
    }
    function inside(el,e){
      const r=el.getBoundingClientRect();
      return e.clientX>=r.left&&e.clientX<=r.right&&e.clientY>=r.top&&e.clientY<=r.bottom;
    }
    function showLayers(host,at,id){
      if(!gesture||hoverHost!==host)return;
      const list=available.filter(a=>a.support===host);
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
      if(space)return;
      const host=layout.list().find(i=>i.spaces&&i.placement&&
        Math.abs(i.placement.x-p.x)<=(i.placement.turn%2?i.depth:i.width)/2&&
        Math.abs(i.placement.z-p.y)<=(i.placement.turn%2?i.width:i.depth)/2);
      if(!menu.hidden){
        const r=mobile.rect(menu),q=localPoint(e);
        if(q.x>=r.left-16&&q.x<=r.right+16&&q.y>=r.top-12&&q.y<=r.bottom+12)return;
      }
      if(hoverHost===host?.id)return;
      hideLayers();
      if(host){
        hoverHost=host.id;
        const at=localPoint(e);
        hoverTimer=setTimeout(()=>showLayers(host.id,at,id),350);
      }
    }
    function nearest(id,candidate){
      const item=pickItem(id);
      if(item.kind==='wall')return layout.wallPose(candidate);
      const {a,b}=sheet.getScreenCTM(),unit=1/Math.hypot(a,b);
      const zones=item.kind==='surface'?(space?[space]:available.filter(a=>!a.layer)):
        [{x:width/2,z:depth/2,width,depth}];
      const angle=candidate.turn*Math.PI/2,c=Math.abs(Math.cos(angle)),s=Math.abs(Math.sin(angle));
      const w=(c*item.width+s*item.depth)/2,d=(s*item.width+c*item.depth)/2;
      for(const area of zones){
        const dx=area.width/2-w,dz=area.depth/2-d;
        if(dx<0||dz<0)continue;
        const border=(axis,range)=>{
          const delta=candidate[axis]-area[axis];
          const edge=area[axis]+Math.sign(delta)*range;
          const limit=(gesture.snap?.[axis]===edge?16:10)*unit;
          return snapping&&Math.abs(candidate[axis]-edge)<limit?edge:candidate[axis];
        };
        const pose={x:border('x',dx),z:border('z',dz),turn:candidate.turn,support:area.support,layer:area.layer};
        if(layout.check(id,pose).ok){gesture.snap=pose;return pose;}
      }
      gesture.snap=null;
      return candidate;
    }
    function track(event){
      const {id,origin,dx,dz}=gesture,item=pickItem(id);
      if(event.pointerType==='touch'&&gesture.moved){
        const at=localPoint(event),r=mobile.rect(dialog);
        touchLabel.textContent=item.label;
        touchLabel.hidden=false;
        touchLabel.style.left=Math.max(62,Math.min(r.width-62,at.x-r.left))+'px';
        touchLabel.style.top=(at.y-r.top<58?at.y-r.top+34:at.y-r.top-54)+'px';
      }
      const p=point(event);
      const toStock=!!item.placement&&inside(warehouse,event);
      warehouse.classList.toggle('drop-ready',toStock);
      gesture.stock=toStock;
      const option=[...menu.children].find(el=>inside(el,event));
      for(const el of menu.children)el.classList.toggle('target',el===option);
      gesture.invalid=toStock||(!option&&!inside(stage,event))||(option&&!option.pose);
      if(gesture.invalid){
        draft=null;drawDraft();
        help.textContent=toStock?'松手放入仓库':option?'这里放不下，请换一层。':'拖回图纸继续布置，松手取消。';
        return;
      }
      if(!option&&item.kind==='surface')hoverLayers(id,event,p);
      const candidate={x:Math.round(p.x+dx),z:Math.round(p.y+dz),turn:origin.turn||0};
      if(space)Object.assign(candidate,{support:space.support,layer:space.layer});
      draft={id,pose:option?.pose||nearest(id,candidate)};
      setStatus({});
      drawDraft();
      if(option||hoverHost)help.dataset.error='false';
      if(option)help.textContent='松手放入 '+available.find(a=>a.key===option.dataset.drop).label;
      else if(item.kind==='surface'&&!space&&hoverHost)help.textContent='停留选择台面、开放格或抽屉，滑到选项后松手。';
    }
    function beginCard(){
      const card=cardDrag;
      if(!card||card.scrolling)return;
      const item=pickItem(card.id);
      gesture={...card,fromCard:true,origin:item.placement||layout.last(item.id)||item.home,dx:0,dz:0,moved:true,prior:draft};
      card.moved=true;solo=false;
      stage.classList.add('is-dragging');
      dialog.classList.toggle('dragging-prop',item.kind==='surface'&&!space);
      help.textContent='已拿起'+item.label+'，拖到目标位置后松手。';
    }
    inventory.addEventListener('pointerdown',e=>{
      const button=e.target.closest('[data-select-id]');
      if(!button||e.button!==0||!e.isPrimary||gesture)return;
      cardDrag={id:button.dataset.selectId,pointer:e.pointerId,start:localPoint(e),scroll:inventory.scrollTop,
        touch:e.pointerType==='touch',prior:draft};
      if(cardDrag.touch)cardDrag.timer=setTimeout(beginCard,250);
      button.setPointerCapture(e.pointerId);
    });
    dialog.addEventListener('click',e=>{
      if(suppressClick){e.preventDefault();e.stopImmediatePropagation();suppressClick=false;}
    },true);
    stage.addEventListener('pointerdown',event=>{
      if(!event.isPrimary||event.button!==0)return;
      const pressedId=event.target.closest('[data-item-id]')?.dataset.itemId;
      if(!pressedId&&!draft){
        const box=stage.viewBox.baseVal;
        pan={pointer:event.pointerId,x:event.clientX,y:event.clientY,screen:point(event,stage),
          inverse:stage.getScreenCTM().inverse(),cx:box.x+box.width/2,cy:box.y+box.height/2};
        stage.setPointerCapture(event.pointerId);return;
      }
      const item=pickItem(draft?.id||pressedId);
      const origin=draft?.pose||item?.placement;
      if(!item||!origin||space&&keyOf(origin)!==space.key)return;
      const p=point(event),onModel=!draft&&pressedId===item.id;
      const grab=onModel||Math.hypot(origin.x-p.x,origin.z-p.y)<Math.min(item.width,item.depth)/2;
      gesture={id:item.id,pointer:event.pointerId,x:event.clientX,y:event.clientY,origin,
        dx:grab?origin.x-p.x:0,dz:grab?origin.z-p.y:0,prior:draft,onModel,moved:false};
      stage.setPointerCapture(event.pointerId);
    });
    dialog.addEventListener('pointermove',event=>{
      if(cardDrag?.pointer===event.pointerId&&!gesture){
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
        const p=new DOMPoint(event.clientX,event.clientY).matrixTransform(pan.inverse);
        setView(zoom,pan.cx+pan.screen.x-p.x,pan.cy+pan.screen.y-p.y);
        return;
      }
      if(gesture?.pointer!==event.pointerId)return;
      if(!gesture.moved&&Math.hypot(event.clientX-gesture.x,event.clientY-gesture.y)<5)return;
      if(!gesture.moved){
        gesture.moved=true;
        if(selectedId!==gesture.id)select(gesture.id);
        stage.classList.add('is-dragging');
        dialog.classList.toggle('dragging-prop',pickItem(gesture.id).kind==='surface'&&!space);
      }
      track(event);
    });
    dialog.addEventListener('pointerup',event=>{
      if(cardDrag?.pointer===event.pointerId){
        clearTimeout(cardDrag.timer);
        if(cardDrag.moved||cardDrag.scrolling){suppressClick=true;setTimeout(()=>suppressClick=false,0);}
        cardDrag=null;
      }
      if(pan?.pointer===event.pointerId){
        if(!pan.moved)clearSelection();
        pan=null;return;
      }
      if(gesture?.pointer!==event.pointerId)return;
      const {id,moved,onModel,fromCard}=gesture;
      if(!moved&&onModel){resetDrag();select(id);return;}
      if(!moved)gesture.dx=gesture.dz=0;
      track(event);
      if(gesture.stock){
        resetDrag();draft=null;selectedId=null;
        setStatus(layout.store(id));render();return;
      }
      if(gesture.invalid){cancelDrag();return;}
      const pose=draft.pose,valid=check(id,pose);
      if(!valid.ok&&moved){
        const target=space||available.find(a=>!a.layer&&Math.abs(a.x-pose.x)<=a.width/2&&Math.abs(a.z-pose.z)<=a.depth/2);
        const near=target&&pickItem(id).kind==='surface'&&layout.suggest(id,target.key,pose);
        cancelDrag();
        if(near){
          selectedId=id;draft={id,pose:near};render();
          setStatus({ok:false,message:valid.message+' 已预览附近空位，确认后放置。'});
        }else setStatus(valid);
        return;
      }
      resetDrag();
      commit(id,pose,{keepTab:fromCard});
    });
    for(const name of ['pointercancel','lostpointercapture'])dialog.addEventListener(name,e=>{
      if((gesture||cardDrag||pan)?.pointer===e.pointerId)cancelDrag();
    });
    window.addEventListener('blur',cancelDrag);
    window.addEventListener('beforeunload',e=>{
      if(layout.history().dirty){e.preventDefault();e.returnValue='';}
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
      if(name==='undo'||name==='redo')return undoRedo(name);
      if(name==='retry')return setStatus(layout.retry()?{message:'已保存布局。'}:{ok:false,message:'保存失败，请检查浏览器存储权限。'});
      if(name==='snap'){
        snapping=!snapping;
        button.setAttribute('aria-pressed',String(snapping));
        return setStatus({message:snapping?'已开启边缘吸附。':'已关闭吸附，仍会检查边界和碰撞。'});
      }
      if(name==='restore'){solo=false;return restoreLast();}
      if(name==='solo'){solo=true;return startPlacement();}
      if(name==='partial'&&draft)return commit(draft.id,draft.pose,{partial:true});
      if(name==='fine')return revise(0,0,1/6);
      if(['plus','minus','fit'].includes(name)){
        changeZoom(name==='fit'?1:zoom+(name==='plus'?.5:-.5));
      }else if(name==='space'){
        arrange(selectedId);
      }else if(name==='room'){
        switchSpace('');
      }else if(button.hasAttribute('data-category')){
        category=button.dataset.category;
        inventory.scrollTop=0;
        if(selectedId&&category&&typeOf(pickItem(selectedId))!==category){
          selectedId=null;
          draft=null;
        }
        setStatus({});
        render();
      }else if(nextTab){
        remember();tab=nextTab;recall();
        selectedId=null;
        draft=null;
        setStatus({});
        render();
      }else if(selectId){
        select(selectId);
        if(space&&keyOf(pickItem(selectId).placement)!==space.key)startPlacement();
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
        solo=false;startPlacement();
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
      if(gesture||cardDrag){event.preventDefault();cancelDrag();return;}
      if(!draft)return;
      event.preventDefault();
      draft=null;
      setStatus({});
      render();
    });
    dialog.addEventListener('keydown',event=>{
      event.stopPropagation();
      const k=event.key.toLowerCase();
      if((event.ctrlKey||event.metaKey)&&(k==='z'||k==='y')){
        event.preventDefault();undoRedo(k==='y'||event.shiftKey?'redo':'undo');
      }else if(k==='escape'&&(gesture||cardDrag)){
        event.preventDefault();cancelDrag();
      }
    });
    dialog.addEventListener('close',()=>{
      cancelDrag();draft=null;
    });

    layout.subscribe(()=>{
      refreshSpaces();
      historyState();
      if(space){
        const next=available.find(s=>s.key===space.key);
        if(!next||['x','z','width','depth'].some(k=>next[k]!==space[k]))changeSpace(next?.key||'');
      }
      if(!dialog.open)return;
      const item=pickItem(selectedId);
      if(item)tab=item.placement?'room':'warehouse';
      render();
    });

    function open(id){
      if(!dialog.open){
        dialog.showModal();
        selectedId=null;
        tab='room';
        setStatus({});
        changeSpace('');
        pan=null;
      }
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

    function arrange(id){
      const item=pickItem(id);
      open(id);
      if(!item?.placement)return;
      if(item.spaces){
        tab='room';
        switchSpace(available.find(a=>a.support===id)?.key);
      }else if(item.kind==='surface'){
        switchSpace(keyOf(item.placement));
      }else startPlacement();
    }

    return {open,close,take,arrange,get isOpen(){return dialog.open;}};
  }

  window.CET_ROOM_LAYOUT_VIEW={create};
})();
