import { useEffect, useMemo, type MutableRefObject } from 'react';
import { useFrame } from '@react-three/fiber';
import { useGLTF } from '@react-three/drei';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { clone } from 'three/examples/jsm/utils/SkeletonUtils.js';
import * as THREE from 'three';
import { fitGroundedHuman } from '@/game/modelFit';
import type { LocomotionPose } from '@/game/animationEngine';

export const CITIZEN_MODELS = ['citizen-rigged', 'citizen-bandi-indigo', 'citizen-bandi-maroon'].map(n => `/models/characters/${n}.glb`);
const dyed=new Map<string,THREE.MeshStandardMaterial>();
function dye(base:THREE.MeshStandardMaterial,{shirt,pants}:{shirt:string;pants:string},woman=false,under=1){
  const key=base.uuid+shirt+pants+woman+under;const known=dyed.get(key);if(known)return known;
  const mat=base.clone();const uniforms={shirtC:{value:new THREE.Color(shirt)},pantsC:{value:new THREE.Color(pants)},soft:{value:woman?1:0},under:{value:under}};
  mat.customProgramCacheKey=()=>'we4-dye';
  mat.onBeforeCompile=sh=>{
    Object.assign(sh.uniforms,uniforms);
    sh.vertexShader=sh.vertexShader.replace('#include <common>','#include <common>\nvarying float vTall, vArm; varying vec3 vRaw;').replace('#include <begin_vertex>','#include <begin_vertex>\nvTall=position.y;vRaw=position;vArm=0.;\n#ifdef USE_SKINNING\n// Bones 4 and 6 are the forearms.\nfor(int k=0;k<4;k++){int b=int(skinIndex[k]+.5);if(b==4||b==6)vArm+=skinWeight[k];}\n#endif');
    sh.fragmentShader=sh.fragmentShader.replace('#include <common>','#include <common>\nvarying float vTall, vArm; varying vec3 vRaw; uniform vec3 shirtC, pantsC; uniform float soft, under;').replace('#include <map_fragment>',`#include <map_fragment>
      // Legs under a skirt or a dhoti are never seen, so they cannot poke through it.
      if(vTall>under&&vTall<.98&&vArm<.5)discard;
      {vec3 c=diffuseColor.rgb;float hand=smoothstep(.45,.6,vArm);c=mix(c,max(c,vec3(.2,.095,.055)),hand);float l=dot(c,vec3(.33));float skin=max(hand,smoothstep(.02,.07,c.r-c.b));
      float top=smoothstep(.84,.88,vTall)*(1.-smoothstep(1.47,1.5,vTall))*(1.-skin)*(1.-smoothstep(.12,.3,l));
      float legs=smoothstep(.13,.16,vTall)*(1.-smoothstep(.84,.88,vTall))*(1.-skin);
      c=mix(c,shirtC*(.6+l*7.),top);c=mix(c,pantsC*(.45+l*5.),legs);
      // Beard and moustache painted over with the skin around them.
      float jaw=soft*smoothstep(1.455,1.475,vTall)*(1.-smoothstep(1.566,1.578,vTall))*smoothstep(.0,.03,vRaw.z)*(1.-smoothstep(.12,.34,l));
      // The mouth stays: its middle sits at (-.045, 1.553) in the scan.
      float mouth=soft*(1.-smoothstep(.7,1.1,length((vRaw.xy-vec2(-.045,1.553))/vec2(.034,.0125))))*step(.05,vRaw.z);
      c=mix(c,vec3(.36,.185,.105),jaw*(1.-mouth));c=mix(c,vec3(.30,.10,.075)*(.75+l*1.5),mouth*.75);diffuseColor.rgb=c;}`);
  };
  dyed.set(key,mat);return mat;
}
/** The person in the scan holds their head this far to one side of the neck. */
const SKULL_X=-.1;
let hairShape:THREE.BufferGeometry|null=null;const hairMat=new THREE.MeshStandardMaterial({vertexColors:true,roughness:.55});
/** Measured on the scan: its crown is near 1.8, the eyes near 1.67. */
function hairdo(){
  if(!hairShape){const parts:THREE.BufferGeometry[]=[],add=(r:number,c:string,at:number[],s:number[]=[1,1,1])=>{const g=new THREE.SphereGeometry(r,14,10).scale(s[0],s[1],s[2]).translate(at[0],at[1],at[2]),q=new THREE.Color(c),n=g.attributes.position.count,a=new Float32Array(n*3);for(let i=0;i<n;i++)q.toArray(a,i*3);g.setAttribute('color',new THREE.BufferAttribute(a,3));parts.push(g);};
    add(.112,'#120d0c',[0,1.695,-.035],[.94,1.05,1]);add(.055,'#120d0c',[0,1.62,-.13]);for(let i=0;i<9;i++)add(.036-i*.0016,'#120d0c',[(i%2?1:-1)*.006,1.56-i*.052,-.145-Math.sin(i*.35)*.02],[1.1,.95,.9]);
    for(let i=0;i<9;i++){const k=(i/8-.5)*2.6;add(.014,i%3?'#f6f1e2':'#f08a12',[Math.sin(k)*.062,1.63+Math.cos(k)*.05,-.165]);}
    hairShape=mergeGeometries(parts)!.translate(SKULL_X,-.008,.012);}
  const m=new THREE.Mesh(hairShape,hairMat);m.castShadow=true;return m;
}
/** Preserve the source skin texture and give each citizen an independent skeleton. */
export function TexturedHuman({url=CITIZEN_MODELS[0], poseRef, yaw=0, height=1.8, outfit, ground, sticks, woman, child, clean, under}: {
  url?:string; poseRef:MutableRefObject<LocomotionPose>; yaw?:number; height?:number;
  /** Dyes the dark shirt and the jeans, so one scan can be many people. */
  outfit?:{shirt:string;pants:string}; ground?:number;
  /** Dandiya sticks, held in both hands. */
  sticks?:boolean;
  /** A clean face, long hair in a plait with flowers, earrings and a bindi. */
  woman?:boolean;
  /** Smaller body, bigger head, smooth face. */
  child?:boolean;
  /** No beard. */
  clean?:boolean;
  /** Legs above this height are under cloth and are not drawn. */
  under?:number;
}) {
  const {scene}=useGLTF(url);
  const {model,bones}=useMemo(()=>{
    const model=clone(scene),scanned=CITIZEN_MODELS.includes(url);
    const bones=new Map<string,{bone:THREE.Bone; rest:THREE.Quaternion; at:THREE.Vector3}>();
    model.traverse(o=>{
      if(o instanceof THREE.Bone) bones.set(o.name.replace(/\./g,''),{bone:o,rest:o.quaternion.clone(),at:o.position.clone()});
      if(o instanceof THREE.Mesh){o.castShadow=true;o.receiveShadow=true;
        // The scan is open where the arms rested on the body; its inside must be drawn too.
        if(scanned)(o.material as THREE.Material).side=THREE.DoubleSide;if(outfit)o.material=dye(o.material as THREE.MeshStandardMaterial,outfit,!!(woman||child||clean),under);}
    });
    const head=woman?bones.get('Head')?.bone:null;
    if(head){const g=hairdo();model.updateMatrixWorld(true);model.add(g);head.attach(g);}
    // Bring the head back over the shoulders; the neck follows softly.
    const top=scanned?bones.get('Head')?.bone:null;if(top)top.position.x-=SKULL_X*.75;
    const skull=child?bones.get('Head')?.bone:null;if(skull)skull.scale.setScalar(1.22);
    fitGroundedHuman(model,height,ground??0);
    return {model,bones};
  },[url,scene,height,ground,outfit,woman,child,clean,under]);
  useEffect(()=>{
    if(!sticks)return;const made:THREE.Object3D[]=[];
    for(const side of ['L','R']){const hand=bones.get(`Forearm${side}`)?.bone;if(!hand)continue;const g=new THREE.Group();
      for(const [y,c,r] of [[.17,'#d6246e',.013],[.03,'#f3b71a',.0135],[-.09,'#d6246e',.013]] as const){const m=new THREE.Mesh(new THREE.CylinderGeometry(r,r,.145,8),new THREE.MeshStandardMaterial({color:c,roughness:.45}));m.position.y=y;m.castShadow=true;g.add(m);}
      hand.updateWorldMatrix(true,false);const s=hand.getWorldScale(new THREE.Vector3()).x/model.getWorldScale(new THREE.Vector3()).x;g.scale.setScalar(1/(s||1));g.position.set(0,.27/(s||1),0);g.rotation.set(1.15,0,side==='L'?.5:-.5);hand.add(g);made.push(g);}
    return ()=>made.forEach(g=>{g.removeFromParent();g.traverse(o=>{if(o instanceof THREE.Mesh){o.geometry.dispose();(o.material as THREE.Material).dispose();}});});
  },[bones,model,sticks]);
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
