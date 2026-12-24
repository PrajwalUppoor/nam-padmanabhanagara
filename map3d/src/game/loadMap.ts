import { authoredName, hasAuthoredBuilding, authoredHeight } from './authoredBuildings';
/** Static versioned publication avoids a cross-region database scan on every launch. */
export async function loadMapData() {
  const started=performance.now();
  let source='snapshot';
  let data;
  try {
    const manifestResponse=await fetch('/data/world/manifest.json',{cache:'no-cache',signal:AbortSignal.timeout(8000)});
    if(!manifestResponse.ok) throw new Error('No published map');
    const manifest=await manifestResponse.json();
    if(!/^\/data\/world\/[a-f0-9]{16}\.json$/.test(manifest.url)) throw new Error('Invalid map manifest');
    const response=await fetch(manifest.url,{cache:'force-cache',signal:AbortSignal.timeout(30000)});
    if(!response.ok) throw new Error('Map publication unavailable');
    data=await response.json();
    if(!data.buildings?.length || !data.roads?.length) throw new Error('Incomplete published map');
  } catch {
    source='database';
    const response=await fetch('/api/map',{signal:AbortSignal.timeout(60000)});
    if(!response.ok) throw new Error(`Map service returned HTTP ${response.status}`);
    data=await response.json();
  }
  if(!Array.isArray(data.buildings)||!data.buildings.length||!Array.isArray(data.roads)||!data.roads.length) throw new Error('Map has no buildings or roads');
  // Keep physics and visual heights aligned without altering the immutable OSM publication.
  data.buildings = data.buildings.map((building: {id:string;geometry:{lat:number;lng:number}[]|string}) => hasAuthoredBuilding(building.id)
    ? {...building,height:authoredHeight(building.geometry,building.id),name:authoredName(building.id)} : building);
  (window as any).__GTA_MAP__={source,loadMs:Math.round(performance.now()-started),buildings:data.buildings.length,roads:data.roads.length};
  return data;
}
