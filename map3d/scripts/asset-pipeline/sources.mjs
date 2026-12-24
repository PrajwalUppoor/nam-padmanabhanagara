import fs from 'node:fs/promises';
import path from 'node:path';
import dotenv from 'dotenv';
import pg from 'pg';
import {dir,root,stateDir,read,atomic,sha,safeId,inside} from './core.mjs';
async function env(){let e={};try{e=dotenv.parse(await fs.readFile(path.join(root,'.env')));}catch(error){if(error.code!=='ENOENT')throw error;}return {...e,...process.env};}
export function imageType(b){if(b[0]===255&&b[1]===216&&b[2]===255)return 'jpg';if(b.subarray(0,8).equals(Buffer.from([137,80,78,71,13,10,26,10])))return 'png';if(b.toString('ascii',0,4)==='RIFF'&&b.toString('ascii',8,12)==='WEBP')return 'webp';throw Error('Source is not a supported image');}
export async function saveImage(bytes,metadata){if(!bytes.length||bytes.length>20*1024*1024)throw Error('Reference image exceeds 20MB limit');const ext=imageType(bytes),hash=sha(bytes),file=path.join(stateDir,'references',hash+'.'+ext);await fs.mkdir(path.dirname(file),{recursive:true});await fs.writeFile(file,bytes);await atomic(file+'.json',{...metadata,sha256:hash,bytes:bytes.length});return {path:file,sha256:hash,...metadata};}
export async function supabaseReferences(task){const e=await env();const raw=e.SUPABASE_CONNECTION_URL||e.SUPABSE_CONNECTION_URL;if(!raw)throw Error('Missing SUPABASE_CONNECTION_URL');const client=new pg.Client({connectionString:raw.replace('[YOUR-PASSWORD]',e.SUPABASE_DB_PASS||''),connectionTimeoutMillis:15000,statement_timeout:20000});
 try{await client.connect();await client.query('BEGIN READ ONLY');
  const {rows}=await client.query('SELECT id, building_id, lat, lng, heading, pitch, fov, pano_id, base64_data FROM streetview_cache WHERE building_id = $1 ORDER BY id LIMIT 12',[task.mapId]);
  const refs=[];for(const r of rows){const data=r.base64_data;delete r.base64_data;if(!data){refs.push({...r,status:'metadata-only'});continue;}const match=/^data:image\/(?:jpeg|png|webp);base64,([A-Za-z0-9+/=\r\n]+)$/.exec(data);if(!match)throw Error('Unsupported cache image encoding');refs.push(await saveImage(Buffer.from(match[1],'base64'),{source:'supabase-streetview-cache',record:r,rights:'unknown; inspect provenance before authoring/redistribution'}));}
  await atomic(path.join(stateDir,'jobs',safeId(task.id),'supabase-sources.json'),refs);return {records:rows.length,references:refs};
 }catch(error){throw Error(`Supabase read failed (${error.code||'connection/query error'}); credentials and response URLs withheld`);}finally{await client.end().catch(()=>{});}}
export async function googleReference(task,{image=false,heading=0}={}){if(!inside(task.lat,task.lng))throw Error('Asset has no verified map location');const e=await env();if(!e.GOOGLE_MAPS_API_KEY)throw Error('Missing GOOGLE_MAPS_API_KEY');
 const config=await read(path.join(dir,'config.json'));if(image&&!config.googleImageLicense?.allowsStorageAndDerivativeUse)throw Error('Google image caching disabled: configure documented storage/derivative-use license, or use Maps panorama links and supplied photography');
 if(image&&(!config.googleImageLicense?.evidence||!config.googleImageLicense?.attribution))throw Error('License evidence and attribution required');
 const url=new URL('https://maps.googleapis.com/maps/api/streetview'+(image?'':'/metadata'));url.searchParams.set('location',`${task.lat},${task.lng}`);url.searchParams.set('key',e.GOOGLE_MAPS_API_KEY);
 if(image){if(!Number.isFinite(heading)||heading<0||heading>=360)throw Error('Heading must be 0..<360');Object.entries({size:'640x640',heading:String(heading),fov:'80',pitch:'0',return_error_code:'true',source:'outdoor'}).forEach(([k,v])=>url.searchParams.set(k,v));}
 // One request per invocation; no bulk prefetch or unbounded retry.
 const response=await fetch(url,{signal:AbortSignal.timeout(20000)});if(!response.ok)throw Error(`Google returned HTTP ${response.status}`);
 if(image)return saveImage(Buffer.from(await response.arrayBuffer()),{source:'google-licensed',heading,location:{lat:task.lat,lng:task.lng},license:config.googleImageLicense});
 const data=await response.json();if(data.status!=='OK')throw Error(`Google metadata status ${data.status}`);
 const result={pano_id:data.pano_id,url:`https://www.google.com/maps/@?api=1&map_action=pano&pano=${encodeURIComponent(data.pano_id)}`};
 await atomic(path.join(stateDir,'jobs',safeId(task.id),'google-panorama.json'),result);return {...result,cameraLocation:data.location,date:data.date,copyright:data.copyright};
}
