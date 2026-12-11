(() => {
  'use strict';

  const clearance=.08;
  const cornerMargin=.035;

  function intersects(from,to,rect){
    // Intersect the segment's parameter range with the range inside each slab.
    let first=0,last=1;
    for(const axis of ['x','y']){
      const delta=to[axis]-from[axis];
      const min=rect.min[axis],max=rect.max[axis];
      if(Math.abs(delta)<1e-8){
        if(from[axis]<min || from[axis]>max)return false;
        continue;
      }
      const a=(min-from[axis])/delta,b=(max-from[axis])/delta;
      first=Math.max(first,Math.min(a,b));
      last=Math.min(last,Math.max(a,b));
      if(first>last)return false;
    }
    return true;
  }

  function create(plan){
    const {Vector2}=window.THREE;
    const {width,depth}=plan.room;
    const obstacles=Object.values(plan.items).map(([x,z,w,d])=>({
      min:{x:x/1000-clearance,y:z/1000-clearance},
      max:{x:(x+w)/1000+clearance,y:(z+d)/1000+clearance}
    }));
    function blocked(x,z){
      return x<clearance || z<clearance || x>width/1000-clearance || z>depth/1000-clearance ||
        obstacles.some(({min,max})=>x>=min.x && x<=max.x && z>=min.y && z<=max.y);
    }
    const clearSegment=(from,to)=>!obstacles.some(rect=>intersects(from,to,rect));
    const corners=margin=>obstacles.flatMap(({min,max})=>[
      new Vector2(min.x-margin,min.y-margin),new Vector2(min.x-margin,max.y+margin),
      new Vector2(max.x+margin,min.y-margin),new Vector2(max.x+margin,max.y+margin)
    ]).filter(p=>!blocked(p.x,p.y));

    function shortestPath(from,to,margin){
      if(blocked(to.x,to.y) || blocked(from.x,from.y))return null;
      if(clearSegment(from,to))return [from,to];
      const nodes=[from,to,...corners(margin)],open=new Set(nodes.keys());
      const cost=nodes.map(()=>Infinity),parent=[];
      cost[0]=0;
      while(open.size){
        let nearest=-1;
        for(const candidate of open){
          if(nearest<0 || cost[candidate]<cost[nearest])nearest=candidate;
        }
        if(!Number.isFinite(cost[nearest]))return null;
        if(nearest===1)break;
        open.delete(nearest);
        for(const candidate of open){
          const total=cost[nearest]+nodes[nearest].distanceTo(nodes[candidate]);
          if(total>=cost[candidate] || !clearSegment(nodes[nearest],nodes[candidate]))continue;
          cost[candidate]=total;
          parent[candidate]=nearest;
        }
      }
      const result=[to];
      for(let i=1;i!==0;){i=parent[i];result.push(nodes[i]);}
      return result.reverse();
    }

    function roundCorners(path){
      const points=[path[0]];
      for(let i=1;i<path.length-1;i++){
        const before=path[i-1],corner=path[i],after=path[i+1];
        const incoming=corner.distanceTo(before),outgoing=corner.distanceTo(after);
        let rounded=null;
        // Check each chord that the camera will actually follow.
        for(let radius=Math.min(.23,incoming*.4,outgoing*.4);radius>=.025;radius*=.5){
          const start=corner.clone().lerp(before,radius/incoming);
          const end=corner.clone().lerp(after,radius/outgoing);
          const samples=[start];
          for(let j=1;j<=10;j++){
            const t=j/10;
            samples.push(start.clone().lerp(corner,t).lerp(corner.clone().lerp(end,t),t));
          }
          if(samples.slice(1).every((point,j)=>clearSegment(samples[j],point))){rounded=samples;break;}
        }
        points.push(...(rounded || [corner]));
      }
      points.push(path.at(-1));
      return points;
    }

    function route(from,to){
      const path=shortestPath(from,to,cornerMargin) || shortestPath(from,to,.003);
      if(!path)return null;
      const points=roundCorners(path),distances=[0];
      for(let i=1;i<points.length;i++)distances.push(distances[i-1]+points[i-1].distanceTo(points[i]));
      const length=distances.at(-1);
      function pointAt(distance,result){
        if(distance<=0)return result.copy(points[0]);
        if(distance>=length)return result.copy(points.at(-1));
        const end=distances.findIndex(value=>value>=distance);
        const fraction=(distance-distances[end-1])/(distances[end]-distances[end-1]);
        return result.lerpVectors(points[end-1],points[end],fraction);
      }
      return {length,pointAt};
    }

    return {blocked,route};
  }
  window.CET_ROOM_WALK={create};
})();
