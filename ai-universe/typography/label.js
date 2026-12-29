import * as THREE from 'three';
// Temporary camera-facing text. Phase 2 replaces this with bevelled 3D lettering.
export function createLabel(name, radius) {
  const canvas = document.createElement('canvas');
  canvas.width = 512; canvas.height = 256;
  const ctx = canvas.getContext('2d');
  ctx.font = 'bold 88px Arial, sans-serif';
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.shadowColor = '#7f95ff'; ctx.shadowBlur = 12;
  ctx.fillStyle = '#fff';
  ctx.fillText(name, 256, 128, 470);
  const map = new THREE.CanvasTexture(canvas);
  map.colorSpace = THREE.SRGBColorSpace;
  const label = new THREE.Sprite(new THREE.SpriteMaterial({ map, depthTest: true }));
  label.position.z = radius * .96;
  label.scale.set(radius * 1.85, radius * .925, 1);
  return label;
}
