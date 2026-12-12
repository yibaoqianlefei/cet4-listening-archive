(() => {
  'use strict';

  const root=document.documentElement;
  const phone=matchMedia('(pointer: coarse) and (hover: none)');
  const portrait=matchMedia('(orientation: portrait)');
  const viewport=window.visualViewport;
  let rotated=false,width=0,height=0,left=0,top=0;

  function sync(){
    const active=phone.matches && portrait.matches;
    const changed=active!==rotated;
    if(active){
      const unzoomed=viewport && Math.abs(viewport.scale-1)<.01;
      width=unzoomed?viewport.height:window.innerHeight;
      height=window.innerWidth;
      left=unzoomed?viewport.offsetLeft:0;
      top=unzoomed?viewport.offsetTop:0;
      root.style.setProperty('--landscape-width',width+'px');
      root.style.setProperty('--landscape-height',height+'px');
      root.style.setProperty('--landscape-left',left+'px');
      root.style.setProperty('--landscape-top',top+'px');
    }
    if(changed){
      rotated=active;
      root.classList.toggle('phone-rotated',rotated);
    }
    if(!active && changed){
      for(const suffix of ['width','height','left','top'])root.style.removeProperty('--landscape-'+suffix);
    }
  }

  window.CET_MOBILE_LANDSCAPE={
    get rotated(){return rotated;},
    get width(){return rotated?width:document.documentElement.clientWidth;},
    get height(){return rotated?height:document.documentElement.clientHeight;},
    point(x,y){return rotated?{x:y-top,y:left+height-x}:{x,y};},
    rect(node){
      const rect=node.getBoundingClientRect();
      return rotated?new DOMRect(rect.top-top,left+height-rect.right,rect.height,rect.width):rect;
    }
  };

  phone.addEventListener('change',sync);
  portrait.addEventListener('change',sync);
  window.addEventListener('resize',sync);
  window.addEventListener('pageshow',sync);
  viewport?.addEventListener('resize',sync);
  viewport?.addEventListener('scroll',sync);
  sync();
})();
