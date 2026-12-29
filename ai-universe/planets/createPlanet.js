import * as THREE from 'three';
import { planetMaterial } from '../materials/planetMaterial.js';
import { createLabel } from '../typography/label.js';
import { orbitPosition } from '../animations/orbit.js';

export function createPlanet(spec) {
  const group = new THREE.Group();
  const mesh = new THREE.Mesh(new THREE.SphereGeometry(spec.radius, 48, 32), planetMaterial(spec.color));
  group.add(mesh, createLabel(spec.name, spec.radius));
  return { group, mesh, spec };
}
export function createOrbit(spec) {
  const points = Array.from({length:129}, (_,i) => {
    const t = i * Math.PI * 2 / 128;
    const p = orbitPosition({...spec, phase: 0, speed: 1}, t);
    return new THREE.Vector3(p.x,p.y,p.z);
  });
  return new THREE.Line(new THREE.BufferGeometry().setFromPoints(points),
    new THREE.LineBasicMaterial({color:spec.color, transparent:true, opacity:.3}));
}
