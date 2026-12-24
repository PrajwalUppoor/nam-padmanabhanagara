/** Travel only along consecutive road vertices. An open road is never a loop. */
export type RoadPoint = { x: number; z: number };

/** Blended vertex normals make both sides of a bend meet at the same lane point. */
export function lanePosition(path: RoadPoint[], index: number, progress: number, direction: 1 | -1, offset: number) {
  const next = index + direction;
  const normal = (a: RoadPoint, b: RoadPoint) => {
    const length = Math.hypot(b.x-a.x,b.z-a.z) || 1;
    return {x:-(b.z-a.z)/length,z:(b.x-a.x)/length};
  };
  const vertex = (i: number) => {
    const p=path[i], before=path[i-direction], after=path[i+direction];
    const a=before?normal(before,p):normal(p,after||p);
    const b=after?normal(p,after):a;
    return {x:p.x+(a.x+b.x)*offset/2,z:p.z+(a.z+b.z)*offset/2};
  };
  const a=vertex(index),b=path[next]?vertex(next):a;
  return {x:a.x+(b.x-a.x)*progress,z:a.z+(b.z-a.z)*progress};
}

type NetworkRoad<T extends RoadPoint> = {pts:T[];oneWay:boolean;lane:number};
export function buildJunctionIndex<T extends RoadPoint>(roads: NetworkRoad<T>[]) {
  const index=new Map<string,{road:NetworkRoad<T>;index:number}[]>();
  for(const road of roads) road.pts.forEach((point,i)=>{
    const key=`${point.x.toFixed(3)},${point.z.toFixed(3)}`;
    const entries=index.get(key)||[];entries.push({road,index:i});index.set(key,entries);
  });
  return index;
}

/** Exact shared vertices only: proximity alone cannot establish a legal connection. */
export function roadContinuation<T extends RoadPoint>(index: ReturnType<typeof buildJunctionIndex<T>>, end:T, previous:T, source:NetworkRoad<T>) {
  const candidates=index.get(`${end.x.toFixed(3)},${end.z.toFixed(3)}`)||[];
  const incoming={x:end.x-previous.x,z:end.z-previous.z};
  let best:{points:T[];road:NetworkRoad<T>;score:number}|null=null;
  for(const entry of candidates){
    if(entry.road===source)continue;
    for(const direction of [1,-1] as const){
      if(direction===-1&&entry.road.oneWay)continue;
      const next=entry.road.pts[entry.index+direction];if(!next)continue;
      const dx=next.x-end.x,dz=next.z-end.z;
      const denominator=Math.hypot(dx,dz)*Math.hypot(incoming.x,incoming.z);
      if(denominator<.001)continue;
      const score=(incoming.x*dx+incoming.z*dz)/denominator;
      if(score<-.5 || (best&&best.score>=score))continue;
      const points=direction===1?entry.road.pts.slice(entry.index+1):entry.road.pts.slice(0,entry.index).reverse();
      best={points,road:entry.road,score};
    }
  }
  return best;
}
export function advanceRoad(path: RoadPoint[], index: number, progress: number, direction: 1 | -1, distance: number) {
  while (index + direction >= 0 && index + direction < path.length) {
    const a = path[index], b = path[index + direction];
    const length = Math.hypot(b.x - a.x, b.z - a.z);
    const remaining = length * (1 - progress);
    if (length > 0.0001 && distance < remaining) return { index, progress: progress + distance / length, ended: false };
    distance -= remaining;
    index += direction;
    progress = 0;
  }
  return { index, progress, ended: true };
}

export function distanceToRoad(path: RoadPoint[], x: number, z: number) {
  let best = Infinity;
  for (let i = 1; i < path.length; i++) {
    const a = path[i - 1], b = path[i];
    const dx = b.x - a.x, dz = b.z - a.z;
    const t = Math.max(0, Math.min(1, ((x - a.x) * dx + (z - a.z) * dz) / (dx * dx + dz * dz || 1)));
    best = Math.min(best, Math.hypot(x - a.x - t * dx, z - a.z - t * dz));
  }
  return best;
}
