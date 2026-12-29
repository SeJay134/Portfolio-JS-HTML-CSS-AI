import * as THREE from 'three';
import { planetMaterial, energyMaterial, rimMaterial } from '../materials/planetMaterial.js';
import { createLabel } from '../typography/label.js';
import { orbitPosition } from '../animations/orbit.js';

export function createPlanet(spec, font) {
  const group = new THREE.Group();
  const mesh = new THREE.Mesh(new THREE.SphereGeometry(spec.radius, 48, 32), planetMaterial(spec.color));
  const energy = new THREE.Mesh(new THREE.SphereGeometry(spec.radius*.96, 36, 24), energyMaterial(spec.color));
  const rim = new THREE.Mesh(new THREE.SphereGeometry(spec.radius*1.003, 40, 28), rimMaterial(spec.color));
  group.add(energy, createLabel(spec.name, spec.radius, font), mesh, rim);
  return { group, mesh, energy, rim, spec };
}
export function createOrbit(spec) {
  const points = Array.from({length:161}, (_,i) => {
    const p = orbitPosition({...spec, phase:0, speed:1}, i*Math.PI*2/160);
    return new THREE.Vector3(p.x,p.y,p.z);
  });
  return new THREE.Line(new THREE.BufferGeometry().setFromPoints(points),
    new THREE.LineBasicMaterial({color:spec.color, transparent:true, opacity:.34, depthWrite:false}));
}
export function updatePlanet(obj, time, camera) {
  obj.group.quaternion.copy(camera.quaternion);
  obj.energy.rotation.y = time*.13;
  obj.energy.material.uniforms.time.value = time;
  obj.rim.material.uniforms.time.value = time;
  obj.mesh.rotation.y = time*.11;
}
