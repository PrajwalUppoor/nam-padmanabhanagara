import { Component, Suspense, useMemo, useEffect, type ReactNode } from 'react';
import { useGLTF } from '@react-three/drei';
import * as THREE from 'three';
import { project } from '@/game/geo';
import { GROUND_Y } from '@/game/vehicles';
import { CAFE_REFERENCE, pipelineBuilding, pipelineAsset, type PipelineBuilding } from '@/game/authoredBuildings';

class AssetBoundary extends Component<{ children: ReactNode; fallback: ReactNode }, { failed: boolean }> {
  state = { failed: false };
  static getDerivedStateFromError() { return { failed: true }; }
  render() { return this.state.failed ? this.props.fallback : this.props.children; }
}

function Cafe({ geometry }: { geometry: {lat: number; lng: number}[] | string }) {
  const { scene } = useGLTF(CAFE_REFERENCE.model);
  const placement = useMemo(() => {
    const raw = typeof geometry === 'string' ? JSON.parse(geometry) : geometry;
    // This specific OSM quadrilateral starts at NW, then NE, SE, SW.
    const points = raw.slice(0,4).map((p: {lat:number;lng:number}) => {
      const xy = project(p.lat,p.lng);return new THREE.Vector3(xy.x,0,-xy.y);
    });
    const center = points.reduce((a:THREE.Vector3,b:THREE.Vector3)=>a.add(b),new THREE.Vector3()).multiplyScalar(.25);
    const front = points[0].clone().add(points[3]).multiplyScalar(.5).sub(center).normalize();
    return { center, yaw: Math.atan2(front.x,front.z), width: points[0].distanceTo(points[3]), depth: points[0].distanceTo(points[1]) };
  },[geometry]);
  const model = useMemo(() => {
    const clone = scene.clone(true);
    clone.traverse(object => { if (object instanceof THREE.Mesh) { object.castShadow=true; object.receiveShadow=true; } });
    return clone;
  },[scene]);
  return <group name="Brahmins Cafe - authored" position={[placement.center.x,GROUND_Y,placement.center.z]} rotation={[0,placement.yaw,0]} scale={[placement.width/15.7,placement.width/15.7,placement.depth/32.5]}>
    <primitive object={model} dispose={null}/>
  </group>;
}

function PipelineModel({entry}:{entry:PipelineBuilding}) {
  const {scene}=useGLTF(entry.model);
  const model=useMemo(()=>scene.clone(true),[scene]);
  useEffect(()=>{const w=window as any;w.__GTA_ASSET_LOAD__??={};w.__GTA_ASSET_LOAD__[entry.id]=entry.model;return()=>{delete w.__GTA_ASSET_LOAD__[entry.id];};},[entry.id,entry.model]);
  const xy=project(entry.lat,entry.lng);
  return <group name={entry.name} position={[xy.x,GROUND_Y,-xy.y]} rotation={[0,entry.yaw,0]} scale={entry.scale}><primitive object={model} dispose={null}/></group>;
}
export function AuthoredBuilding({ id, geometry, fallback }: { id?:string; geometry: {lat:number;lng:number}[] | string; fallback: ReactNode }) {
  const entry=id?pipelineBuilding(id):undefined;
  return <AssetBoundary key={entry?.model||id} fallback={fallback}><Suspense fallback={fallback}>{entry?<PipelineModel entry={entry}/>:<Cafe geometry={geometry}/>}</Suspense></AssetBoundary>;
}

export function PipelineReplacement({kind,mapId,fallback}:{kind:string;mapId:string;fallback:ReactNode}) {
 const entry=pipelineAsset(kind,mapId);
 if(!entry)return <>{fallback}</>;
 return <AssetBoundary key={entry.model} fallback={fallback}><Suspense fallback={fallback}><PipelineModel entry={entry}/></Suspense></AssetBoundary>;
}
