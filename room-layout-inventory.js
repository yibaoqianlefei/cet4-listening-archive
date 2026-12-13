(() => {
  'use strict';

  const drawing=window.CET_ROOM_PLAN;
  const {node}=drawing;
  // A single catalogue supplies both room and warehouse cards. Locations and sizes are live.
  const groups=['家具','文体','图书','文具','日用','装饰','数码'];
  const descriptions={
    rug:['家具','几何图案平织地毯','可铺在家具下方'],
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
    deskLamp:['日用','石墨黑烤漆与钢制拉簧','双击灯罩开关，双击底座预览'],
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
    rug:'<path fill="#eee1c6" d="M9 3h42v48H9z"/><path fill="#869fab" d="M12 6h36v42H12z"/><circle cx="21" cy="19" r="7" fill="#d69a40"/><path fill="#243b51" d="M29 6h7v25h-7zM12 30h36v4H12z"/><circle cx="30" cy="41" r="6" fill="#f0e4ca" stroke="#213750" stroke-width="3"/><path fill="#ad4833" d="M36 8h12v8H36zM12 34h9v10h-9z"/>',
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
    deskLamp:'<path stroke="#25292c" stroke-width="3" d="M32 46l11-19-18-17m11 36 11-19-19-18"/><ellipse cx="34" cy="46" rx="13" ry="3" fill="#20242a"/><path fill="#23272a" d="M9 17Q13 10 17 11L21 5L28 9L24 15Q26 20 23 24Z"/><circle cx="45" cy="27" r="3" fill="#bdbaad"/>',
    cup:'<ellipse cx="29" cy="43" rx="23" ry="4" fill="#f7ead2"/><path d="M44 21q20 0 1 13h-5" stroke-width="3"/><path fill="#7f9f8e" d="M11 15h34l-5 22q-1 6-12 6t-12-6z"/><ellipse cx="28" cy="15" rx="17" ry="5" fill="#684332" stroke="#e2d0ab"/>',
    vase:'<path d="M30 35 15 17m15 18V12m0 21 15-17" stroke="#587650"/><path fill="#fffaf0" d="M22 25h16l4 16q0 7-12 7t-12-7z"/><g fill="#d98e86" stroke="#b5645e"><circle cx="15" cy="16" r="6"/><circle cx="30" cy="10" r="7"/><circle cx="45" cy="16" r="6"/></g>',
    artwork:'<path fill="#fff9ec" d="M11 4h38v46H11z"/><path fill="#be913e" stroke="none" d="M30 15h11v27H30z"/><circle fill="#34352e" cx="25" cy="24" r="10"/>'
  };

  for(const {id,type,finish,rule} of window.CET_ROOM_PROPS.catalog)descriptions[id]=[type,finish,rule];
  Object.assign(pictures,window.CET_ROOM_PROPS.icons);

  const typeOf=item=>descriptions[item.id]?.[0]||'家具';
  const describe=id=>descriptions[id]||['家具','',''];
  function dimensions(item){
    const cm=value=>value<100?value/10:Math.round(value/10);
    return [cm(item.width),cm(item.depth)].join(' × ')+' cm';
  }

  function create(dialog,keyOf){
    const inventory=dialog.querySelector('.layout-list');
    const filters=dialog.querySelector('.layout-filters');
    for(const name of ['',...groups]){
      const filter=document.createElement('button');
      filter.type='button';
      filter.dataset.category=name;
      filter.textContent=name||'全部';
      filters.append(filter);
    }
    const tabs=[...dialog.querySelectorAll('[data-tab]')];

    function write(el,text){
      if(el.textContent!==text)el.textContent=text;
    }
    function locationName(item,areas){
      if(!item.placement)return '仓库';
      if(item.kind==='wall')return ['北墙','东墙','南墙','西墙'][item.placement.turn];
      const space=areas.get(keyOf(item.placement));
      return space?space.label.replace(' · ',' ').replace('层抽屉','层'):'地面';
    }
    // Reuse card nodes and their illustrations across placement and tab changes.
    const cards=new Map(),headings=new Map();
    function card(item,{areas,draft,space,selected}){
      let button=cards.get(item.id);
      const [type,finish,rule]=describe(item.id);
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
        button.append(description);
        cards.set(item.id,button);
      }
      const preview=draft?.id===item.id&&draft.trial;
      const label=preview?'预览 · '+preview.label:locationName(item,areas);
      write(button.lastChild.children[1],dimensions(preview?.item||item));
      button.setAttribute('aria-pressed',String(item.id===selected?.id));
      const tall=!preview&&space?.height&&item.height>space.height;
      button.classList.toggle('too-tall',Boolean(tall));
      write(button.lastChild.lastChild,tall?'需换摆法':item.groupCount?'含 '+item.groupCount+' 件物品':label);
      button.title=[type,item.label,finish,dimensions(item),label,item.angles?'已调整姿态':rule].join(' · ');
      return button;
    }
    function showCards(items,context){
      const {selected,space}=context;
      let {category}=context;
      const sections=new Map(groups.map(type=>[type,[]]));
      for(const item of items)sections.get(typeOf(item)).push(item);
      if((selected&&typeOf(selected)!==category)||!sections.get(category)?.length)category='';
      for(const button of filters.children){
        const value=button.dataset.category;
        const count=value?sections.get(value).length:items.length;
        button.setAttribute('aria-pressed',String(category===value));
        button.title=(value||'全部')+' · '+count+' 件';
        button.hidden=!count&&!!value;
      }
      filters.hidden=items.length===0;
      const nodes=[];
      for(const [type,group] of sections){
        if(!group.length||category&&type!==category)continue;
        if(space?.height)group.sort((a,b)=>Number(a.height>space.height)-Number(b.height>space.height));
        let heading=headings.get(type);
        if(!heading){
          heading=document.createElement('h3');
          heading.append(type,document.createElement('span'));
          headings.set(type,heading);
        }
        write(heading.lastChild,group.length+' 件');
        nodes.push(heading,...group.map(item=>card(item,context)));
      }
      if(nodes.length===inventory.childElementCount&&nodes.every((el,i)=>inventory.children[i]===el))return category;
      const scroll=inventory.scrollTop;
      inventory.replaceChildren(...nodes);
      inventory.scrollTop=scroll;

      return category;
    }
    function render(list,context){
      const {space,tab,pendingScroll}=context;
      const focusId=document.activeElement?.getAttribute('data-select-id');
      const stock=space?list.filter(i=>i.turnable):list;
      const inRoom=stock.filter(item=>item.placement);
      const inWarehouse=stock.filter(item=>!item.placement);
      tabs.forEach((button,index)=>{
        button.setAttribute('aria-pressed',String(button.dataset.tab===tab));
        write(button.querySelector('span'),String(index===0?inRoom.length:inWarehouse.length));
      });
      const shown=tab==='room'?inRoom:inWarehouse;
      const category=showCards(shown,context);
      if(pendingScroll!==null)inventory.scrollTop=pendingScroll;
      if(shown.length===0){
        const empty=document.createElement('p');
        empty.className='layout-empty';
        empty.textContent=space?(tab==='warehouse'?'仓库中没有可摆放的小件。':'房间里没有小件，可从仓库取出。'):tab==='warehouse'?'仓库是空的。可从房间或模型查看窗口收纳家具和摆件。':'房间里的可布置物件已收纳。';
        inventory.append(empty);
      }
      if(focusId)inventory.querySelector('[data-select-id="'+CSS.escape(focusId)+'"]')?.focus({preventScroll:true});
      return category;
    }
    return {render,typeOf,describe,dimensions};
  }
  window.CET_LAYOUT_INVENTORY={create};
})();
