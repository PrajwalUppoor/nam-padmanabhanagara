import fs from 'node:fs/promises';
import path from 'node:path';
import dotenv from 'dotenv';
import { fileURLToPath } from 'node:url';
import { GEO_BOUNDS } from '../src/game/geo.ts';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const out = path.join(root, 'scripts/data-refresh');
await fs.mkdir(out, { recursive: true });
const env = dotenv.parse(await fs.readFile(path.join(root, '../.env')));
const task = process.argv[2] || 'osm';
async function save(name, data) {
  const file = path.join(out, name + '.json');
  await fs.writeFile(file + '.tmp', JSON.stringify(data));
  await fs.rename(file + '.tmp', file);
}
async function json(url, options = {}) {
  const response = await fetch(url, { signal: AbortSignal.timeout(180000), ...options });
  if (!response.ok) throw new Error(`Source HTTP ${response.status}`);
  return response.json();
}
if (task === 'current') {
  const data = await json('http://127.0.0.1:5173/api/map');
  if (!data.buildings?.length || !data.roads?.length) throw new Error('Incomplete current map');
  const backup = 'current-' + new Date().toISOString().replace(/[:.]/g, '-');
  await save(backup, data);
  await save('current', data);
  console.log(JSON.stringify({ backup, counts: Object.fromEntries(Object.entries(data).map(([k,v]) => [k, v.length])) }));
} else if (task === 'osm') {
  const b = GEO_BOUNDS;
  const bbox = `${b.south},${b.west},${b.north},${b.east}`;
  const selectors = ['building', 'highway', 'amenity', 'shop', 'tourism', 'leisure', 'landuse', 'natural', 'waterway', 'barrier', 'traffic_calming'];
  const query = `[out:json][timeout:120];(${selectors.map(t => `nwr["${t}"](${bbox});`).join('')});out body geom;`;
  const endpoint = process.argv[3] || 'https://overpass-api.de/api/interpreter';
  const data = await json(endpoint, { method: 'POST', headers: {'Content-Type':'application/x-www-form-urlencoded'}, body: new URLSearchParams({data:query}) });
  if (data.remark || !data.elements?.some(e=>e.tags?.building)) throw new Error('Incomplete Overpass response; no import performed');
  await save('osm', { ...data, source: endpoint, fetchedAt: new Date().toISOString(), bounds: b,
    attribution: '© OpenStreetMap contributors', license: 'https://www.openstreetmap.org/copyright' });
  console.log(JSON.stringify({ source: endpoint, elements: data.elements.length, timestamp: data.osm3s?.timestamp_osm_base }));
} else if (task === 'elevation') {
  const b=GEO_BOUNDS, points=[];
  for(let y=0;y<25;y++) for(let x=0;x<25;x++) points.push({grid_x:x,grid_y:y,lat:b.south+(b.north-b.south)*y/24,lng:b.west+(b.east-b.west)*x/24});
  let rows=[];
  try {
    const checkpoint=JSON.parse(await fs.readFile(path.join(out,'elevation-progress.json'),'utf8'));
    if(JSON.stringify(checkpoint.bounds)===JSON.stringify(b) && Array.isArray(checkpoint.rows) && checkpoint.rows.every((r,i)=>r.lat===points[i]?.lat && r.lng===points[i]?.lng && Number.isFinite(r.elevation_m))) rows=checkpoint.rows;
  } catch (error) { if(error.code!=='ENOENT') throw error; }
  for(let i=rows.length;i<points.length;i+=100){
    const batch=points.slice(i,i+100);
    const url=new URL('https://api.open-meteo.com/v1/elevation');
    url.searchParams.set('latitude',batch.map(p=>p.lat.toFixed(7)).join(','));
    url.searchParams.set('longitude',batch.map(p=>p.lng.toFixed(7)).join(','));
    const data=await json(url);
    if(data.elevation?.length!==batch.length || data.elevation.some(v=>!Number.isFinite(v))) throw new Error('Incomplete elevation batch; no import performed');
    rows.push(...batch.map((p,j)=>({...p,elevation_m:data.elevation[j]})));
    await save('elevation-progress',{bounds:b,rows});
    console.log(`Elevation ${rows.length}/${points.length}`);
    if(rows.length<points.length) await new Promise(resolve=>setTimeout(resolve,11000));
  }
  const min=Math.min(...rows.map(r=>r.elevation_m));
  await save('elevation',{source:'Open-Meteo / Copernicus DEM GLO-90',resolutionMeters:90,attribution:'© Open-Meteo; Copernicus DEM',fetchedAt:new Date().toISOString(),bounds:b,rows:rows.map(r=>({...r,relative_height:r.elevation_m-min}))});
  console.log(JSON.stringify({count:rows.length,min,max:Math.max(...rows.map(r=>r.elevation_m))}));
} else if(task==='google'){
  const streetViewKey = env.STREET_VIEW_API_KEY || env.GOOGLE_MAPS_API_KEY;
  if(!streetViewKey) throw new Error('Google Street View API key not configured');
  const points=[{id:'core',lat:12.9215,lng:77.5601},{id:'promont-reference',lat:12.9206,lng:77.5369}];
  const results=[];
  for(const p of points){
    const u=new URL('https://maps.googleapis.com/maps/api/streetview/metadata');
    u.searchParams.set('location',`${p.lat},${p.lng}`);u.searchParams.set('key',streetViewKey);
    const d=await json(u);
    // Store panorama IDs and our own request point, not imagery or Google geometry.
    results.push({...p,status:d.status,reason:d.error_message || null,pano_id:d.pano_id || null});
  }
  await save('google-availability',{checkedAt:new Date().toISOString(),results});
  console.log(JSON.stringify(results));
} else if(task==='streetview-grid'){
  const streetViewKey = env.STREET_VIEW_API_KEY || env.GOOGLE_MAPS_API_KEY;
  if(!streetViewKey) throw new Error('Google Street View API key not configured');
  const b=GEO_BOUNDS, step=Number(process.argv[3]||0.0015), points=[];
  for(let lat=b.south;lat<=b.north+1e-9;lat+=step) for(let lng=b.west;lng<=b.east+1e-9;lng+=step) points.push({lat:Number(lat.toFixed(7)),lng:Number(lng.toFixed(7))});
  const rows=[];
  for(const p of points){
    const u=new URL('https://maps.googleapis.com/maps/api/streetview/metadata');
    u.searchParams.set('location',`${p.lat},${p.lng}`);u.searchParams.set('key',streetViewKey);u.searchParams.set('radius','80');
    const d=await json(u);
    if(d.status==='OK' && d.pano_id) rows.push({lat:p.lat,lng:p.lng,pano_id:d.pano_id,date:d.date||null});
  }
  await save('streetview-grid',{source:'Google Street View Metadata API',fetchedAt:new Date().toISOString(),bounds:b,stepDegrees:step,radiusMeters:80,rows,notes:'Panorama metadata only. Imagery is requested at runtime under Google Maps Platform policies.'});
  console.log(JSON.stringify({sampled:points.length,panoramas:rows.length}));
} else throw new Error('Unknown source task');
