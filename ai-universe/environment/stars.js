import * as THREE from 'three';
export function createStars(count = 900, minRadius=22, maxRadius=50, seedValue=12345, size=.075) {
  let seed = seedValue;
  const rand = () => { seed = (1664525 * seed + 1013904223) >>> 0; return seed / 4294967296; };
  const positions = new Float32Array(count*3);
  for(let i=0;i<count;i++) {
    const r = minRadius+rand()*(maxRadius-minRadius), z = rand()*2-1, a = rand()*Math.PI*2, s = Math.sqrt(1-z*z);
    positions.set([r*s*Math.cos(a), r*z, r*s*Math.sin(a)], i*3);
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position',new THREE.BufferAttribute(positions,3));
  return new THREE.Points(geometry,new THREE.PointsMaterial({color:0xd7e1ff,size,transparent:true,opacity:.72,depthWrite:false}));
}
