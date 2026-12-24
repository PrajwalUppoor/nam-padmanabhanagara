import {Suspense,useEffect,useState} from 'react';
import {Canvas} from '@react-three/fiber';
import {OrbitControls} from '@react-three/drei';
import {GENERATED_ASSETS} from '@/game/generatedAssets';
import {project} from '@/game/geo';
import {AuthoredBuilding,PipelineReplacement} from './AuthoredBuilding';
import type {PipelineBuilding} from '@/game/authoredBuildings';

export default function AssetReview(){
 const id=new URLSearchParams(location.search).get('id');
 const entry=(GENERATED_ASSETS as PipelineBuilding[]).find(a=>a.id===id);
 const [geometry,setGeometry]=useState(null);const [error,setError]=useState('');
 useEffect(()=>{let active=true;if(!entry||entry.kind&&entry.kind!=='building')return;
  (async()=>{const m=await(await fetch('/data/world/manifest.json')).json();const w=await(await fetch(m.url)).json();const b=w.buildings.find(b=>b.id===entry.buildingId);if(!b)throw Error('Mapped footprint missing');if(active)setGeometry(b.geometry);})().catch(e=>{if(active)setError(e.message);});return()=>{active=false;};
 },[entry]);
 if(!entry)return <p>Unknown installed asset. Use the pipeline install command first.</p>;
 if(error)return <p role="alert">{error}</p>;
 const p=project(entry.lat,entry.lng);const height=entry.heightWorld;
 return <div style={{height:'100dvh',display:'grid',gridTemplateRows:'auto 1fr',background:'#18242d',color:'white'}}>
  <header style={{padding:16}}><a href="/" style={{color:'#9cdaff'}}>Return to game</a><h1>{entry.name} · placement review</h1><p>{entry.lat.toFixed(6)}, {entry.lng.toFixed(6)} · Drag to orbit. Rendering is a technical check; compare the source photo before completing the task.</p></header>
  <Canvas frameloop="demand" camera={{position:[p.x+25,height+12,-p.y+30],fov:45}}>
   <color attach="background" args={['#bcc6ca']}/><hemisphereLight intensity={2}/><directionalLight position={[p.x+20,30,-p.y+20]} intensity={3}/>
   <Suspense fallback={null}>{entry.kind&&entry.kind!=='building'?<PipelineReplacement kind={entry.kind} mapId={entry.mapId!} fallback={null}/>:geometry&&<AuthoredBuilding id={entry.buildingId} geometry={geometry} fallback={null}/>}</Suspense>
   <OrbitControls target={[p.x,height/2,-p.y]}/>
   <mesh rotation={[-Math.PI/2,0,0]} position={[p.x,0,-p.y]}><planeGeometry args={[120,120]}/><meshStandardMaterial color="#7c8685"/></mesh>
  </Canvas>
 </div>;
}
