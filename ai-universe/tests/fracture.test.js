import test from 'node:test';
import assert from 'node:assert/strict';
import { fractureOutline } from '../fracture/fracture.js';

test('fracture outline is deterministic, encloses the center, and leaves a solid border',()=>{
  const points=fractureOutline();
  assert.equal(points.length,80);
  assert.deepEqual(points,fractureOutline());
  let area=0;
  for(let i=0;i<points.length;i++){
    const {inner:[x,y],outer:[ox,oy]}=points[i];
    const [nx,ny]=points[(i+1)%points.length].inner;
    assert.ok([x,y,ox,oy].every(Number.isFinite));
    assert.ok(Math.hypot(x,y)>.48);
    assert.ok(Math.hypot(x,y)<Math.hypot(ox,oy));
    assert.ok(Math.max(Math.abs(ox),Math.abs(oy))>1);
    area+=x*ny-y*nx;
  }
  assert.ok(area>3.4);
  assert.ok(points.some(({inner:[x,y]},i)=>{const [ox,oy]=points[(i+40)%80].inner;return Math.hypot(x+ox,y+oy)>.15;}));
});
