import * as THREE from 'three';
export function createStars(count = 900) {
  let seed = 12345;
  const rand = () => { seed = (1664525 * seed + 1013904223) >>> 0; return seed / 4294967296; };
  const positions = new Float32Array(count*3);
  for(let i=0;i<count;i++) {
    const r = 22+rand()*28, z = rand()*2-1, a = rand()*Math.PI*2, s = Math.sqrt(1-z*z);
    positions.set([r*s*Math.cos(a), r*z, r*s*Math.sin(a)], i*3);
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position',new THREE.BufferAttribute(positions,3));
  return new THREE.Points(geometry,new THREE.PointsMaterial({color:0xd7e1ff,size:.075,transparent:true,opacity:.8}));
}
