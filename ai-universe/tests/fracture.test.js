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

test('fracture shards remain behind the moving sphere envelope',async()=>{
  const THREE=await import('three');
  const {createFracture}=await import('../fracture/fracture.js');
  const camera=new THREE.PerspectiveCamera(45,.8,.1,100);
  const fracture=createFracture(camera);
  fracture.resize(16,0,false);
  for(const t of [0,3,9,18]){
    fracture.update(t,.5,-.5);
    camera.updateMatrixWorld();
    const folded=camera.getObjectByName('Folded glass');
    assert.ok(folded.material.transmission>0);
    const pos=folded.geometry.attributes.position;
    assert.ok(pos.count>=30);
    for(let j=2;j<pos.count;j+=3)assert.ok(pos.getZ(j)>pos.getZ(j-1));
    assert.equal(camera.getObjectByName('Pane shadows').geometry.attributes.position.count,pos.count*3);
    let count=0;
    camera.traverse(o=>{
      if(!o.isMesh || o.isInstancedMesh || !o.material.isMeshPhysicalMaterial)return;
      if(o===folded)return;
      assert.equal(o.name,'Floating glass');
      assert.ok(o.material.transmission>0);
      count++;
      assert.ok(new THREE.Box3().setFromObject(o).max.z < -16-5.58*1.18);
    });
    assert.equal(count,10);
  }
});
