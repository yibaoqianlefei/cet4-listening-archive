(() => {
  'use strict';
  function create(dialog,keyOf,onChange){
    const picker=dialog.querySelector('.space-picker select');
    const contents=new Map(),areas=new Map();
    function refresh(available,list,space){
      contents.clear();
      areas.clear();
      for(const item of list){
        const key=keyOf(item.placement);
        if(!key)continue;
        if(!contents.has(key))contents.set(key,[]);
        contents.get(key).push(item);
      }
      const options=[new Option('全屋 · 2D 平面图','')];
      for(const area of available){
        areas.set(area.key,area);
        const count=contents.get(area.key)?.length;
        options.push(new Option(area.label+(count?'  ('+count+')':''),area.key));
      }
      picker.replaceChildren(...options);
      select(space);
    }
    function select(space){picker.value=space?.key||'';}
    picker.addEventListener('change',()=>onChange(picker.value,false));
    // Build a front elevation from the local bays, independent of room rotation.
    // The old desk faces west and the archive cabinet faces north.
    const elevation=dialog.querySelector('.layout-elevation');
    const faceGrid=elevation.querySelector('.elevation-grid');
    let displayedHost=null;
    function frontRows(host){
      const rows=[];
      const across=area=>host.id==='desk'?area.z:host.id==='bookcase'?-area.x:area.x;
      const ordered=host.spaces.slice().sort((a,b)=>b.elevation-a.elevation);
      for(const area of ordered){
        let row=rows.at(-1);
        if(!row||row[0].elevation-area.elevation>32)rows.push(row=[]);
        row.push(area);
      }
      for(const row of rows)row.sort((a,b)=>across(a)-across(b));
      return rows;
    }
    function render(space,host){
      elevation.hidden=!space;
      if(!space)return;
      if(!host)return;
      if(displayedHost!==host.id){
        displayedHost=host.id;
        elevation.querySelector('strong').textContent=host.label;
        const rows=frontRows(host);
        const desk=host.id==='desk'||host.id==='bhDesk';
        faceGrid.classList.toggle('desk-front',desk);
        faceGrid.classList.toggle('sideboard-front',host.id==='bhSideboard');
        faceGrid.replaceChildren();
        const colWidth=area=>host.id==='desk'?area.depth:area.width;
        // Drawer and shelf floors in the sideboard differ by the drawer base thickness.
        // The central bay spans both drawer rows.
        const tall=host.id==='bhSideboard'?host.spaces.find(a=>a.layer==='bay-1'):null;
        if(tall){
          rows[2].splice(rows[2].indexOf(tall),1);
          rows[1].splice(1,0,tall);
        }
        const splits=rows.map(row=>{
          let edge=0;
          const total=row.reduce((n,a)=>n+colWidth(a),0);
          return row.map(a=>Math.round((edge+=colWidth(a))*100/total));
        });
        faceGrid.style.gridTemplateRows=rows.map(row=>row[0].layer?'minmax(32px,1fr)':'minmax(32px,.64fr)').join(' ');
        faceGrid.style.setProperty('--levels',rows.length);
        rows.forEach((row,i)=>row.forEach((area,j)=>{
          const button=document.createElement('button');
          button.type='button';
          const key=host.id+'/'+(area.layer||'top');
          button.dataset.spaceKey=key;
          button.className=!area.layer?'face-top':area.travel?'face-drawer':'face-bay';
          let start=j?splits[i][j-1]:0,end=splits[i][j];
          if(tall&&i===2){
            start=j?splits[1][1]:0;end=j?100:splits[1][0];
          }
          if(desk&&area.layer)start=58;
          button.style.gridColumn=(start+1)+'/'+(end+1);
          button.style.gridRow=(i+1)+(area===tall?' / span 2':'');
          const text=document.createElement('span');
          const short=area.label.replace(/第(\d+)层抽屉/,'抽屉 $1').replace('开放格 ','格 ').replace('第 ','').replace(' 层','层');
          text.textContent=short;
          const count=document.createElement('small');
          button.append(text,count);
          faceGrid.append(button);
        }));
      }
      for(const button of faceGrid.children){
        const key=button.dataset.spaceKey;
        const area=areas.get(key),inside=contents.get(key)||[];
        button.setAttribute('aria-pressed',String(key===space.key));
        button.lastChild.hidden=!inside.length;
        button.lastChild.textContent=inside.length;
        const label=area.label+'，'+inside.length+' 件'+(area.height?'，净高 '+area.height+' mm':'');
        button.title=label+(inside.length?' · '+inside.map(i=>i.label).join('、'):'');
        button.setAttribute('aria-label',label);
      }
      elevation.querySelector('.face-current').textContent=space.label.split(' · ').pop();
    }
    faceGrid.addEventListener('click',e=>{
      const key=e.target.closest('[data-space-key]')?.dataset.spaceKey;
      if(key)onChange(key,true);
    });
    return {areas,select,refresh,render,first:host=>frontRows(host)[0][0]};
  }
  window.CET_LAYOUT_ELEVATION={create};
})();
