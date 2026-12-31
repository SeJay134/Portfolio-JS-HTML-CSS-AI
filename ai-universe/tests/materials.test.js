import test from 'node:test';
import assert from 'node:assert/strict';
import {core,planets} from '../config/universe.js';
import {energyMaterial} from '../materials/planetMaterial.js';
import {createCore} from '../planets/core.js';

test('all seven bodies have distinct energy shaders',()=>{
  const shaders=[core,...planets].map(p=>energyMaterial(p.color,p.name).fragmentShader);
  assert.equal(new Set(shaders).size,7);
  for(const shader of shaders) assert.ok(!shader.includes('undefined'));
});

test('the nucleus has two rings and deterministic paused motion',()=>{
  const model=createCore(core.radius);
  assert.equal(model.root.children.filter(m=>m.geometry?.type==='TorusGeometry').length,2);
  const snapshot=t=>{
    model.update(t);
    model.root.updateMatrixWorld();
    return model.root.children.flatMap(o=>o.matrixWorld.toArray());
  };
  const start=snapshot(0);
  assert.notDeepEqual(start,snapshot(4));
  assert.deepEqual(start,snapshot(0));
});
