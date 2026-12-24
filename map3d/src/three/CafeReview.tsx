import { Suspense, useEffect } from 'react';
import { Canvas, useThree } from '@react-three/fiber';
import { OrbitControls, useGLTF } from '@react-three/drei';
import { CAFE_REFERENCE } from '@/game/authoredBuildings';

function Model() {
  const {scene}=useGLTF(CAFE_REFERENCE.model);
  const {invalidate}=useThree();
  useEffect(()=>{ invalidate(); document.documentElement.dataset.cafeLoaded='true';return()=>{delete document.documentElement.dataset.cafeLoaded;}; },[invalidate]);
  return <primitive object={scene} />;
}

export default function CafeReview() {
  return <div style={{height:'100dvh',background:'#1b242b',color:'#f4f1e8',display:'grid',gridTemplateRows:'auto 1fr',fontFamily:'system-ui'}}>
    <header style={{padding:'12px 20px'}}><a href="/" style={{color:'#8dd8f2'}}>Return to game</a><h1 style={{fontSize:22,margin:'8px 0'}}>Brahmins Café · Blender asset review</h1><p style={{margin:0,fontSize:13}}>Pin: 12.91836, 77.55911 · Drag to orbit / scroll to zoom · First pass; inferred footprint and rear elevation</p></header>
    <div style={{display:'grid',gridTemplateColumns:'minmax(0, 3fr) minmax(220px, 2fr)',minHeight:0}}>
      <Canvas frameloop="demand" camera={{position:[28,20,45],fov:46}} dpr={[1,1.5]}>
        <color attach="background" args={['#bcc6ca']}/><hemisphereLight args={['#fff4de','#506374',2]}/><directionalLight position={[15,25,15]} intensity={3}/>
        <Suspense fallback={null}><Model/></Suspense><OrbitControls target={[0,6,0]} minDistance={15} maxDistance={100}/>
        <mesh rotation={[-Math.PI/2,0,0]} position={[0,-.03,0]}><planeGeometry args={[160,160]}/><meshStandardMaterial color="#7c8685"/></mesh>
      </Canvas>
      <aside style={{padding:16,overflow:'auto'}}><img src={CAFE_REFERENCE.image} alt="Supplied Brahmins Cafe street reference" style={{width:'100%',borderRadius:8}}/><p>Modeled: sign band, recessed bays, balcony rails, cream panels, terracotta piers and upper glazing.</p><p>Still needed: Kannada lettering, emblem, weathering, wires, trees and a verified rear elevation.</p><a style={{color:'#8dd8f2'}} href={CAFE_REFERENCE.model} download>Download game GLB</a></aside>
    </div>
  </div>;
}
