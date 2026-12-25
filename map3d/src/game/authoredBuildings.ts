import { GENERATED_ASSETS } from './generatedAssets';
import { project } from './geo';
/** Georeferenced overrides. A pin is confirmed; footprint association/heading are inferred. */
export const CAFE_BUILDING_ID = 'building_347139637';
export const CAFE_REFERENCE = {
  name: 'Brahmins Cafe',
  pin: { lat: 12.91836, lng: 77.55911 },
  model: '/models/padmanabhanagar/brahmins-cafe.glb',
  image: '/local-assets/background/brahmins_cafe.png',
  sourceDimensions: { width: 15.7, depth: 32.5, height: 13.5 },
  status: 'Reference-based first pass; footprint and heading inferred, not surveyed',
} as const;

export type PipelineBuilding = { id:string; kind?:string; mapId?:string; buildingId?:string; name:string; model:string; lat:number; lng:number; yaw:number; scale:number; heightWorld:number };
export function pipelineBuilding(id:string):PipelineBuilding|undefined { return (GENERATED_ASSETS as PipelineBuilding[]).find(a=>a.buildingId===id); }
export function authoredName(id:string) { return pipelineBuilding(id)?.name || CAFE_REFERENCE.name; }
export function hasAuthoredBuilding(id: string) { return !!pipelineBuilding(id) || id === CAFE_BUILDING_ID; }

export function authoredHeight(geometry: {lat:number;lng:number}[] | string, id?:string) {
  const entry=id?pipelineBuilding(id):undefined;if(entry)return entry.heightWorld;
  const raw = typeof geometry === 'string' ? JSON.parse(geometry) : geometry;
  if (!Array.isArray(raw) || raw.length < 4) return 9;
  const width=project(raw[0].lat,raw[0].lng).distanceTo(project(raw[3].lat,raw[3].lng));
  return width / CAFE_REFERENCE.sourceDimensions.width * CAFE_REFERENCE.sourceDimensions.height;
}

/** Placeholders whose place has since been built properly. */
const REPLACED=new Set(["leisure_362894524"]);
export function pipelineAsset(kind:string,mapId:string):PipelineBuilding|undefined { return REPLACED.has(mapId)?undefined:(GENERATED_ASSETS as PipelineBuilding[]).find(a=>(a.kind||"building")===kind&&(a.mapId||a.buildingId)===mapId); }
