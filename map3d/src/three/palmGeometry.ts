import * as THREE from 'three';
/** Arched fronds and tapered leaflets, shared by all mapped coconut palms. */
export function palmCrownGeometry(){
 const positions:number[]=[];
 const triangle=(a:THREE.Vector3,b:THREE.Vector3,c:THREE.Vector3)=>positions.push(...a.toArray(),...b.toArray(),...c.toArray());
 for(let frond=0;frond<9;frond++){
  const angle=frond*Math.PI*2/9;
  const radial=new THREE.Vector3(Math.cos(angle),0,Math.sin(angle));
  const tangent=new THREE.Vector3(-Math.sin(angle),0,Math.cos(angle));
  const point=(t:number)=>radial.clone().multiplyScalar(t*3).add(new THREE.Vector3(0,Math.sin(t*Math.PI)*.7-t*.7,0));
  for(let j=0;j<15;j++){
   const t=(j+1)/16, a=point(t), b=point(t+.04);
   const width=.55*Math.sin(t*Math.PI)+.08;
   for(const side of [-1,1]){
    const tip=point(t+.12).addScaledVector(tangent,side*width);tip.y-=.12;
    triangle(a,b,tip);
   }
  }
 }
 const geometry=new THREE.BufferGeometry();geometry.setAttribute('position',new THREE.Float32BufferAttribute(positions,3));geometry.computeVertexNormals();return geometry;
}
