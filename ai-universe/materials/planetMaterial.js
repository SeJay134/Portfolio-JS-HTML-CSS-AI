import * as THREE from 'three';
export function planetMaterial(color) {
  return new THREE.MeshPhysicalMaterial({
    color, metalness: .55, roughness: .24, clearcoat: 1,
    clearcoatRoughness: .12, iridescence: .8,
    iridescenceIOR: 1.45, iridescenceThicknessRange: [120, 480]
  });
}
