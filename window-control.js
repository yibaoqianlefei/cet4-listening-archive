(() => {
  'use strict';
  const key='cet-bedroom-window';
  const opposite=side=>side==='left'?'right':'left';
  const name=side=>side==='left'?'左窗扇':'右窗扇';
  const unit=n=>Math.min(1,Math.max(0,n));
  function create({slidingWindow,requestDraw,reduced,onStatus}){
    const {group,opening,sashes,travel,setOpening}=slidingWindow;
    const bounds=new THREE.Box3().setFromObject(group).expandByScalar(.015);
    const planes={};
    for(const side of ['left','right']){
      const box=new THREE.Box3().setFromObject(sashes[side]);
      planes[side]=(box.min.x+box.max.x)/2;
    }
    let animation=null,dirty=false;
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
      return name(side)+'可左右拖动，双击'+(shouldClose(side)?'合上':'推开');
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
      const changed=dirty;
      dirty=false;
      if(!animation)return changed;
      const {from,to,start,duration}=animation;
      const t=reduced.matches?1:unit((time-start)/duration);
      const s=t*t*(3-2*t);
      if(t===1){
        apply(to.left,to.right);
        animation=null;
      }else apply(from.left+(to.left-from.left)*s,from.right+(to.right-from.right)*s);
      return true;
    }

    // Intersect the camera ray with the selected track. This keeps the
    // grabbed point under the finger at any zoom or viewing angle.
    function trackZ(side,ray){
      if(ray.direction.x<.001)return null;
      const t=(planes[side]-ray.origin.x)/ray.direction.x;
      return t>0?ray.origin.z+ray.direction.z*t:null;
    }
    function grab(side,ray){
      const z=trackZ(side,ray);
      return z===null?null:{side,z};
    }
    function slide(handle,ray){
      const {side}=handle;
      const z=trackZ(side,ray);
      if(z===null)return;
      animation=null;
      handle.from??={...opening};
      const shift=(side==='left'?1:-1)*(z-handle.z)/travel;
      const value=unit(handle.from[side]+shift);
      const other=Math.min(handle.from[opposite(side)],1-value);
      if(side==='left')apply(value,other);
      else apply(other,value);
      dirty=true;
      requestDraw();
    }
    function release(handle){
      if(!handle?.from)return;
      save(opening);
      const percent=Math.round(opening[handle.side]*100);
      onStatus(name(handle.side)+(percent?'开度 '+percent+'%。':'已合上。'));
      dirty=true;
      requestDraw();
    }
    return {bounds,actionLabel,toggle,tick,grab,slide,release,get moving(){return !!animation;}};
  }
  window.CET_WINDOW_CONTROL={create};
})();
