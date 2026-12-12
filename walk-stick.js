(() => {
  'use strict';

  function connect({move,locked}){
    const pad=document.querySelector('#walk-stick');
    const thumb=pad.querySelector('.walk-thumb');
    const mobile=window.CET_MOBILE_LANDSCAPE;
    const coarse=matchMedia('(any-pointer: coarse)');
    const map=document.querySelector('#room-map');
    let id=null,cx=0,cy=0,travel=1;
    function reset(){
      if(id===null)return;
      const held=id;
      id=null;
      if(pad.hasPointerCapture(held))pad.releasePointerCapture(held);
      thumb.style.transform='';
      pad.classList.remove('held');
      move(0,0);
    }
    function sync(){
      reset();
      const touch=coarse.matches||navigator.maxTouchPoints>0;
      pad.hidden=!touch||map.hidden;
      // Short landscape phones start with a compact map. Tapping the title
      // expands it; temporarily yield the thumb area if there is no room.
      if(!pad.hidden){
        const bounds=mobile.rect(map);
        const bottom=parseFloat(getComputedStyle(pad).bottom)||0;
        const tight=map.open&&bounds.bottom+bottom+pad.offsetHeight+6>mobile.height;
        pad.classList.toggle('under-map',tight);
      }
    }
    function update(e){
      if(e.pointerId!==id)return;
      if(locked()){reset();return;}
      const p=mobile.point(e.clientX,e.clientY);
      const dx=(p.x-cx)/travel,dy=(p.y-cy)/travel;
      const radius=Math.hypot(dx,dy);
      const limit=Math.max(1,radius);
      thumb.style.transform='translate3d('+dx*travel/limit+'px,'+dy*travel/limit+'px,0)';
      const scale=radius<=.12 ? 0 : Math.min(1,(radius-.12)/.88)/radius;
      move(dx*scale,-dy*scale);
    }
    pad.addEventListener('pointerdown',e=>{
      if(id!==null||locked()||e.button!==0)return;
      e.preventDefault();
      const bounds=mobile.rect(pad);
      cx=bounds.x+bounds.width/2;cy=bounds.y+bounds.height/2;
      travel=(bounds.width-thumb.offsetWidth)/2;
      id=e.pointerId;
      pad.setPointerCapture(id);
      pad.classList.add('held');
      update(e);
    });
    pad.addEventListener('pointermove',update);
    for(const type of ['pointerup','pointercancel','lostpointercapture']){
      pad.addEventListener(type,e=>{if(e.pointerId===id)reset();});
    }
    pad.addEventListener('contextmenu',e=>e.preventDefault());
    window.addEventListener('blur',reset);
    window.addEventListener('pagehide',reset);
    document.addEventListener('visibilitychange',reset);
    window.addEventListener('resize',sync);
    coarse.addEventListener('change',sync);
    map.addEventListener('toggle',sync);
    const observe=new ResizeObserver(sync);
    observe.observe(map);
    if((coarse.matches||navigator.maxTouchPoints>0)&&mobile.height<450)map.open=false;
    sync();
    return {reset,get active(){return id!==null;}};
  }
  window.ROOM_WALK_STICK={connect};
})();
