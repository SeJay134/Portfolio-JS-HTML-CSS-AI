import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';

export function illuminate(scene, renderer) {
  const room = new RoomEnvironment();
  const pmrem = new THREE.PMREMGenerator(renderer);
  const target = pmrem.fromScene(room, .06);
  room.dispose(); pmrem.dispose();
  scene.environment = target.texture;
  scene.environmentIntensity = .65;
  scene.add(new THREE.AmbientLight(0xb5c9ff, .32));
  const key = new THREE.DirectionalLight(0xcce5ff, 2.5);
  key.position.set(-4, 5, 6); scene.add(key);
  const rim = new THREE.DirectionalLight(0xffa862, 2.2);
  rim.position.set(4, 1, -4); scene.add(rim);
  const fill = new THREE.DirectionalLight(0x6a8cff, 1.2);
  fill.position.set(1,-4,3); scene.add(fill);
  // Light from the nucleus falls off with orbital distance.
  scene.add(new THREE.PointLight(0xab9dff, 32, 13, 2));
  return target;
}
