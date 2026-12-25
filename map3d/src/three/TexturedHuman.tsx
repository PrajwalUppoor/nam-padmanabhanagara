import { useMemo, type MutableRefObject } from 'react';
import { useFrame } from '@react-three/fiber';
import { useGLTF } from '@react-three/drei';
import { clone } from 'three/examples/jsm/utils/SkeletonUtils.js';
import * as THREE from 'three';
import { fitGroundedHuman } from '@/game/modelFit';
import type { LocomotionPose } from '@/game/animationEngine';

export const CITIZEN_MODELS = ['citizen-rigged', 'citizen-bandi-indigo', 'citizen-bandi-maroon'].map(n => `/models/characters/${n}.glb`);
const dyed=new Map<string,THREE.MeshStandardMaterial>();
function dye(base:THREE.MeshStandardMaterial,{shirt,pants}:{shirt:string;pants:string}){
  const key=base.uuid+shirt+pants;const known=dyed.get(key);if(known)return known;
  const mat=base.clone();const uniforms={shirtC:{value:new THREE.Color(shirt)},pantsC:{value:new THREE.Color(pants)}};
  mat.customProgramCacheKey=()=>'we4-dye';
  mat.onBeforeCompile=sh=>{
    Object.assign(sh.uniforms,uniforms);
    sh.vertexShader=sh.vertexShader.replace('#include <common>','#include <common>\nvarying float vTall;').replace('#include <begin_vertex>','#include <begin_vertex>\nvTall=position.y;');
    sh.fragmentShader=sh.fragmentShader.replace('#include <common>','#include <common>\nvarying float vTall; uniform vec3 shirtC, pantsC;').replace('#include <map_fragment>',`#include <map_fragment>
      {vec3 c=diffuseColor.rgb;float l=dot(c,vec3(.33));float skin=smoothstep(.02,.07,c.r-c.b);
      float top=smoothstep(.84,.88,vTall)*(1.-smoothstep(1.47,1.5,vTall))*(1.-skin)*(1.-smoothstep(.12,.3,l));
      float legs=smoothstep(.13,.16,vTall)*(1.-smoothstep(.84,.88,vTall))*(1.-skin);
      c=mix(c,shirtC*(.6+l*7.),top);c=mix(c,pantsC*(.45+l*5.),legs);diffuseColor.rgb=c;}`);
  };
  dyed.set(key,mat);return mat;
}
/** Preserve the source skin texture and give each citizen an independent skeleton. */
export function TexturedHuman({url=CITIZEN_MODELS[0], poseRef, yaw=0, height=1.8, outfit, ground}: {
  url?:string; poseRef:MutableRefObject<LocomotionPose>; yaw?:number; height?:number;
  /** Dyes the dark shirt and the jeans, so one scan can be many people. */
  outfit?:{shirt:string;pants:string}; ground?:number;
}) {
  const {scene}=useGLTF(url);
  const {model,bones}=useMemo(()=>{
    const model=clone(scene);
    const bones=new Map<string,{bone:THREE.Bone; rest:THREE.Quaternion; at:THREE.Vector3}>();
    model.traverse(o=>{
      if(o instanceof THREE.Bone) bones.set(o.name.replace(/\./g,''),{bone:o,rest:o.quaternion.clone(),at:o.position.clone()});
      if(o instanceof THREE.Mesh){o.castShadow=true;o.receiveShadow=true;if(outfit)o.material=dye(o.material as THREE.MeshStandardMaterial,outfit);}
    });
    fitGroundedHuman(model,height,ground??0);
    return {model,bones};
  },[scene,height,outfit]);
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
