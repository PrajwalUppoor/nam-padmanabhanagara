import { Suspense, useRef, useState } from 'react';
import { Canvas, useFrame } from '@react-three/fiber';
import { OrbitControls } from '@react-three/drei';
import { TexturedHuman, CITIZEN_MODELS } from './TexturedHuman';
import { createLocomotionState, evaluateLocomotion } from '@/game/animationEngine';
function Citizen({url,walking}:{url:string;walking:boolean}){
 const state=useRef(createLocomotionState());
 const pose=useRef(evaluateLocomotion(state.current,0));
 useFrame((_,delta)=>{const r=(window as any).__REVIEW__;if(r){Object.assign(state.current,r);pose.current=evaluateLocomotion(state.current,r.hold?0:Math.min(delta,.05));return;}state.current.speed=walking?1.7:0;state.current.mode=walking?'walk':'idle';pose.current=evaluateLocomotion(state.current,Math.min(delta,.05));});
 return <TexturedHuman url={url} poseRef={pose}/>;
}
function Evidence(){useFrame(({scene})=>{
 const meshes:any[]=[];scene.traverse((o:any)=>{if(o.isSkinnedMesh)meshes.push(o);});
 (window as any).__CHARACTER_REVIEW__={skins:meshes.length,textured:meshes.filter(m=>m.material.map?.image).length,independent:new Set(meshes.map(m=>m.skeleton)).size,poses:meshes.map(m=>m.skeleton.bones.find((b:any)=>b.name.replace(/\./g,'')==='ThighL')?.quaternion.toArray())};
 });return null;}
export default function CharacterReview(){
 const [walking,setWalking]=useState(false);
 return <div style={{height:'100vh',background:'#b5c5cf'}}>
 <div style={{position:'absolute',zIndex:2,padding:16,color:'#101820',background:'#ffffffdd'}}>Blender citizen review · shared face, prototype weights <button onClick={()=>setWalking(!walking)}>{walking?'Idle':'Walk'}</button></div>
 <Canvas shadows camera={{position:[3,2.1,6],fov:35}}>
 <color attach="background" args={['#b5c5cf']}/><hemisphereLight intensity={2}/><directionalLight position={[3,6,4]} intensity={3} castShadow/>
 <Suspense fallback={null}>{CITIZEN_MODELS.map((url,i)=><group key={url} position={[(i-1)*1.5,0,0]}><Citizen url={url} walking={walking}/></group>)}<Evidence/></Suspense>
 <mesh rotation={[-Math.PI/2,0,0]} receiveShadow><planeGeometry args={[50,50]}/><meshStandardMaterial color="#8d9698" roughness={.95}/></mesh>
 <OrbitControls target={[0,.9,0]}/></Canvas></div>;
}
