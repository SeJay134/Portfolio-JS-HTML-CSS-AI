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

test('glass sits in front of the orbit with a clear central aperture',async()=>{
  const THREE=await import('three');
  const {createFracture}=await import('../fracture/fracture.js');
  const camera=new THREE.PerspectiveCamera(45,.8,.1,100);
  const fracture=createFracture(camera);
  for(const aspect of [.8,1.8]){
    camera.aspect=aspect;camera.updateProjectionMatrix();
    fracture.resize(16,0,aspect>1);
    const cut=camera.getObjectByName('Cut facets');
    assert.ok(cut.layers.isEnabled(1));
    cut.geometry.computeBoundingBox();
    assert.ok(cut.geometry.boundingBox.min.z<-.1);
    const strength=camera.getObjectByName('Fissures').geometry.attributes.strength;
    assert.ok(strength.count>100);
    for(const t of [0,3,9,18]){
      fracture.update(t,.5,-.5);
      camera.updateMatrixWorld();
      let count=0;
      camera.traverse(o=>{
        if(o.name!=='Floating glass')return;
        count++;
        const box=new THREE.Box3().setFromObject(o);
        assert.ok(box.min.z>-16+5.58*1.18 && box.max.z<-.1);
        const c=o.position.clone().project(camera);
        assert.ok(Math.hypot(c.x,c.y)>.4);
      });
      assert.equal(count,10);
    }
  }
});