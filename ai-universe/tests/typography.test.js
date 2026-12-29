import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { FontLoader } from 'three/addons/loaders/FontLoader.js';
import { createLabel } from '../typography/label.js';
import { core, planets } from '../config/universe.js';

test('each planet label is solid 3D geometry and fits inside its sphere',async()=>{
  const font = new FontLoader().parse(JSON.parse(await readFile(new URL('../assets/fonts/helvetiker_bold.typeface.json',import.meta.url),'utf8')));
  for(const spec of [core,...planets]){
    for(const char of spec.name) assert.ok(font.data.glyphs[char]);
    const label=createLabel(spec.name,spec.radius,font);
    const pos=label.geometry.getAttribute('position');
    let max=0;
    for(let i=0;i<pos.count;i++) max=Math.max(max,Math.hypot(pos.getX(i),pos.getY(i),pos.getZ(i)+label.position.z));
    assert.ok(max<spec.radius, spec.name+' must fit inside its shell');
    label.geometry.computeBoundingBox();
    assert.ok(label.geometry.boundingBox.max.z>label.geometry.boundingBox.min.z);
    label.geometry.dispose();label.material.forEach(m=>m.dispose());
  }
});
