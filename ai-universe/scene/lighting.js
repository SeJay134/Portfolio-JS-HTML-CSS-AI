import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';

export function illuminate(scene, renderer) {
  const room = new RoomEnvironment();
  const pmrem = new THREE.PMREMGenerator(renderer);
  const target = pmrem.fromScene(room, .06);
  room.dispose();
  pmrem.dispose();
  scene.environment = target.texture;
  scene.environmentIntensity = 1.1;
  scene.add(new THREE.AmbientLight(0xb5c9ff, .65));
  const key = new THREE.DirectionalLight(0xcce5ff, 3);
  key.position.set(-4, 5, 6);
  scene.add(key);
  const rim = new THREE.DirectionalLight(0xffaa66, 2.7);
  rim.position.set(4, 1, -4);
  scene.add(rim);
  return target;
}
