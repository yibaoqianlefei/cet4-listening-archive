(() => {
  'use strict';
  const key='cet-bedroom-window';
  const opposite=side=>side==='left'?'right':'left';
  const name=side=>side==='left'?'左窗扇':'右窗扇';
  const unit=n=>Math.min(1,Math.max(0,n));
  function create({slidingWindow,requestDraw,reduced,onStatus}){
    const {group,opening,setOpening}=slidingWindow;
    const bounds=new THREE.Box3().setFromObject(group).expandByScalar(.015);
    let animation=null;
    function apply(left,right){
      // Free track space before the other sash advances. The model enforces
      // the shared travel limit, even at intermediate points of a reversal.
      if(left<opening.left)setOpening('left',left);
      if(right!==opening.right)setOpening('right',right);
      if(left>opening.left)setOpening('left',left);
    }
    function save({left,right}){
      try{localStorage.setItem(key,JSON.stringify({left,right}));}catch{}
    }
    try{
      const saved=JSON.parse(localStorage.getItem(key));
      if(Number.isFinite(saved?.left)&&Number.isFinite(saved?.right)){
        const left=unit(saved.left);
        apply(left,Math.min(1-left,unit(saved.right)));
      }
    }catch{}

    const shouldClose=side=>(animation?.to[side]??opening[side])>.001;
    function actionLabel(side){
      return '双击'+(shouldClose(side)?'合上':'推开')+name(side);
    }
    function toggle(side){
      const close=shouldClose(side);
      const from={...opening},to={...opening,[side]:close?0:1};
      if(!close)to[opposite(side)]=0;
      const distance=Math.max(Math.abs(from.left-to.left),Math.abs(from.right-to.right));
      animation={from,to,start:performance.now(),duration:220+590*distance};
      save(to);
      onStatus(name(side)+(reduced.matches?'已':'正在')+(close?'合上。':'推开。'));
      requestDraw();
    }
    function tick(time){
      if(!animation)return false;
      const {from,to,start,duration}=animation;
      const t=reduced.matches?1:unit((time-start)/duration);
      const s=t*t*(3-2*t);
      if(t===1){
        apply(to.left,to.right);
        animation=null;
      }else apply(from.left+(to.left-from.left)*s,from.right+(to.right-from.right)*s);
      return true;
    }

    return {bounds,actionLabel,toggle,tick,get moving(){return !!animation;}};
  }
  window.CET_WINDOW_CONTROL={create};
})();
