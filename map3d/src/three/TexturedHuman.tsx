import { useMemo, type MutableRefObject } from 'react';
import { useFrame } from '@react-three/fiber';
import { useGLTF } from '@react-three/drei';
import { clone } from 'three/examples/jsm/utils/SkeletonUtils.js';
import * as THREE from 'three';
import { fitGroundedHuman } from '@/game/modelFit';
import type { LocomotionPose } from '@/game/animationEngine';

export const CITIZEN_MODELS = ['citizen-rigged', 'citizen-bandi-indigo', 'citizen-bandi-maroon'].map(n => `/models/characters/${n}.glb`);
/** Preserve the source skin texture and give each citizen an independent skeleton. */
export function TexturedHuman({url=CITIZEN_MODELS[0], poseRef, yaw=0, height=1.8}: {
  url?:string; poseRef:MutableRefObject<LocomotionPose>; yaw?:number; height?:number;
}) {
  const {scene}=useGLTF(url);
  const {model,bones}=useMemo(()=>{
    const model=clone(scene);
    const bones=new Map<string,{bone:THREE.Bone; rest:THREE.Quaternion; at:THREE.Vector3}>();
    model.traverse(o=>{
      if(o instanceof THREE.Bone) bones.set(o.name.replace(/\./g,''),{bone:o,rest:o.quaternion.clone(),at:o.position.clone()});
      if(o instanceof THREE.Mesh){o.castShadow=true;o.receiveShadow=true;}
    });
    fitGroundedHuman(model,height,0);
    return {model,bones};
  },[scene,height]);
  const rotation=useMemo(()=>new THREE.Quaternion(),[]);
  const euler=useMemo(()=>new THREE.Euler(),[]);
  useFrame(()=>{
    const p=poseRef.current;
    const turn=(name:string,x=0,y=0,z=0)=>{
      const joint=bones.get(name.replace(/\./g,''));if(!joint)return;
      euler.set(THREE.MathUtils.clamp(x,-2.4,2.4),THREE.MathUtils.clamp(y,-.6,.6),THREE.MathUtils.clamp(z,-.6,.6));
      joint.bone.quaternion.copy(joint.rest).multiply(rotation.setFromEuler(euler));
    };
    const hips=bones.get('Hips');
    if(hips)hips.bone.position.set(hips.at.x+p.hips.sway,hips.at.y+p.hips.y,hips.at.z);
    turn('Spine',p.torso.pitch,p.torso.yaw,p.torso.roll);
    turn('Head',p.head.pitch,p.head.yaw,p.head.roll);
    for(const [side,leg,arm] of [['L',p.leftLeg,p.leftArm],['R',p.rightLeg,p.rightArm]] as const){
      turn(`Thigh.${side}`,leg.hipPitch,0,leg.hipRoll);
      turn(`Shin.${side}`,leg.kneePitch);
      turn(`Foot.${side}`,leg.anklePitch);
      turn(`UpperArm.${side}`,arm.shoulderPitch,arm.shoulderYaw,arm.shoulderRoll);
      turn(`Forearm.${side}`,-arm.elbowPitch);
    }
  });
  return <group rotation={[0,yaw,0]}><primitive object={model} dispose={null}/></group>;
}
