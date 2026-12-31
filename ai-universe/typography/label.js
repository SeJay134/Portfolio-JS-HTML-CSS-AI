import * as THREE from 'three';
import { FontLoader } from 'three/addons/loaders/FontLoader.js';
import { TextGeometry } from 'three/addons/geometries/TextGeometry.js';

export function loadUniverseFont() {
  return new FontLoader().loadAsync(new URL('../assets/fonts/helvetiker_bold.typeface.json', import.meta.url).href);
}

// Actual bevelled solid meshes, centered and scaled to fit within the shell.
export function createLabel(name, radius, font) {
  const geometry = new TextGeometry(name, {
    font, size: 1, depth: .22, curveSegments: 5,
    bevelEnabled: true, bevelThickness: .047, bevelSize: .034, bevelSegments: 2
  });
  geometry.computeBoundingBox();
  const size = geometry.boundingBox.getSize(new THREE.Vector3());
  const scale = (name === 'AI' ? .78 : 1) * Math.min(radius * 1.40 / size.x, radius * .76 / size.y);
  geometry.center();
  geometry.scale(scale, name.length >= 6 ? (name==='AUTOMATION' ? scale*2 : scale*1.52) : scale, scale);
  const front = new THREE.MeshStandardMaterial({
    color: 0xf3faff, metalness: .62, roughness: .19, emissive: 0xa2b6ff, emissiveIntensity: .49
  });
  const sides = new THREE.MeshStandardMaterial({
    color: name === 'AI' ? 0x779eff : 0xb5c3e8, metalness: .68, roughness: .22, emissive: 0x382055, emissiveIntensity: .25
  });
  const label = new THREE.Mesh(geometry, [front, sides]);
  label.position.z = radius * .48;
  return label;
}

export const shortNames={AGENTS:'AGT',APPS:'APP',PYTHON:'PY',AUTOMATION:'AUTO'};
export function revealLabel(obj){
  if(!obj.short)return;
  const t=THREE.MathUtils.smoothstep(obj.focus,.46,.86);
  obj.short.visible=t<.5;
  obj.label.visible=t>=.5;
  const active=t<.5?obj.short:obj.label;
  active.scale.y=Math.max(.001,Math.abs(t*2-1));
  active.rotation.y=obj.label.rotation.y;
  active.material.forEach((m,i)=>{
    m.emissiveIntensity=(i?.25:.58)+.2*obj.focus;
    if(active===obj.short){
      m.color.copy(obj.label.material[i].color);
      m.emissive.copy(obj.label.material[i].emissive);
    }
  });
}
