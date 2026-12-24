import fs from 'node:fs/promises';
import path from 'node:path';
import { createHash } from 'node:crypto';
import { fileURLToPath } from 'node:url';
import { GEO_BOUNDS } from '../src/game/geo.ts';

// Reproducible publication from backed-up input. Never writes to the source databases.
const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const read = async name => JSON.parse(await fs.readFile(path.join(root, 'scripts/data-refresh', name), 'utf8'));
const [current, osm, elevation] = await Promise.all(['current.json','osm.json','elevation.json'].map(read));
if (osm.remark || osm.elements.length < 10000 || elevation.rows.length !== 625) throw new Error('Incomplete sources');
const buildings = new Map(current.buildings.map(b => [b.id,b]));
const roads = new Map(current.roads.map(r => [r.id,r]));
const places = new Map(current.places.map(p => [p.id,p]));
let importedBuildings=0, importedRoads=0;
const walkways = new Set(['footway','path','steps','cycleway','pedestrian']);
const positive = v => { const n=Number.parseFloat(v); return Number.isFinite(n)&&n>0?n:null; };
for (const e of osm.elements) {
  const t=e.tags||{};
  const geometry=e.geometry?.map(p=>({lat:p.lat,lng:p.lon}));
  if (geometry?.some(p=>!Number.isFinite(p.lat)||!Number.isFinite(p.lng))) throw new Error('Invalid OSM coordinates');
  if(e.type==='way' && t.building && geometry?.length>=4){
    const id=`building_${e.id}`, old=buildings.get(id)||{};
    if(!old.last_edited_by && !old.custom_model_url){
      const levels=positive(t['building:levels']);
      buildings.set(id,{...old,id,geometry,name:t.name||old.name||null,name_kn:t['name:kn']||old.name_kn,
        height:positive(t.height)||(levels?levels*3.1:old.height||9),levels:levels||old.levels||3,
        building_type:t.building==='yes'?'residential':t.building,
        color:t['building:colour']||old.color||'#d7ccb6',roof_shape:t['roof:shape']||old.roof_shape||'flat',
        osm_tags:t,source:'OpenStreetMap',height_source:t.height?'survey-tag':levels?'levels-estimate':'estimate'});
      importedBuildings++;
    }
  }
  if(e.type==='way' && t.highway && geometry?.length>=2){
    const id=`road_${e.id}`, old=roads.get(id)||{};
    if(!old.last_edited_by){
      const pedestrian=walkways.has(t.highway), lanes=positive(t.lanes);
      const width=positive(t.width)||(pedestrian?2:lanes?lanes*3:({primary:10,secondary:8,tertiary:6,service:3.5,living_street:4}[t.highway]||5));
      roads.set(id,{...old,id,geometry,name:t.name||old.name||null,name_kn:t['name:kn'],road_type:t.highway,
        width,lanes:pedestrian?0:lanes||1,sidewalk:t.sidewalk||'unknown',sidewalk_width:['both','left','right','yes'].includes(t.sidewalk)?1.1:0,
        one_way:t.oneway==='yes'||t.oneway==='1'||t.oneway==='-1',
        ...(t.oneway==='-1'?{geometry:[...geometry].reverse()}:{}),
        surface:t.surface||null,traffic_enabled:!pedestrian&&t.access!=='private'&&t.motor_vehicle!=='no',
        source:'OpenStreetMap',width_source:t.width?'survey-tag':lanes?'lanes-estimate':'estimate'});
      importedRoads++;
    }
  }
  if(t.name&&(t.amenity||t.shop||t.tourism)){
    const p=e.type==='node'?{lat:e.lat,lng:e.lon}:geometry?.length?{lat:geometry.reduce((s,p)=>s+p.lat,0)/geometry.length,lng:geometry.reduce((s,p)=>s+p.lng,0)/geometry.length}:null;
    if(p) places.set(`osm_${e.type}_${e.id}`,{id:`osm_${e.type}_${e.id}`,display_name:t.name,display_name_kn:t['name:kn'],primary_type:t.amenity||t.shop||t.tourism,...p,source:'OpenStreetMap'});
  }
}
const pick=(o,keys)=>Object.fromEntries(keys.filter(k=>o[k]!=null).map(k=>[k,o[k]]));
const data={
  buildings:[...buildings.values()].map(b=>pick(b,['id','name','name_kn','geometry','height','levels','building_type','color','roof_shape','custom_model_url','is_enterable','interior_scene','collision_enabled','material_config','source','height_source'])),
  roads:[...roads.values()].map(r=>pick(r,['id','name','name_kn','geometry','road_type','width','lanes','sidewalk','sidewalk_width','one_way','surface','traffic_enabled','source','width_source'])),
  vegetation:current.vegetation,places:[...places.values()],gameObjects:current.gameObjects,
  elevation:elevation.rows,trafficInfra:current.trafficInfra,landUse:current.landUse,npcSpawns:current.npcSpawns,mapTiles:[],
};
// Metadata is public; large embedded images and editor history are excluded from the play payload.
const body=JSON.stringify(data), version=createHash('sha256').update(body).digest('hex').slice(0,16);
const out=path.join(root,'public/data/world'); await fs.mkdir(out,{recursive:true});
await fs.writeFile(path.join(out,`${version}.json`),body);
const manifest={version,url:`/data/world/${version}.json`,bytes:Buffer.byteLength(body),bounds:GEO_BOUNDS,
  publishedAt:new Date().toISOString(),sourceTimestamp:osm.osm3s.timestamp_osm_base,
  attribution:'© OpenStreetMap contributors; elevation: Open-Meteo / Copernicus DEM GLO-90',
  counts:Object.fromEntries(Object.entries(data).map(([k,v])=>[k,v.length])),importedBuildings,importedRoads};
await fs.writeFile(path.join(out,'manifest.json.tmp'),JSON.stringify(manifest,null,2));
await fs.rename(path.join(out,'manifest.json.tmp'),path.join(out,'manifest.json'));
console.log(JSON.stringify(manifest));
