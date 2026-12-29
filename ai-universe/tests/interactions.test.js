import test from 'node:test';
import assert from 'node:assert/strict';
import { expertise,expertiseKeys,nextSelection,focusStep } from '../interactions/expertise.js';
import {core,planets} from '../config/universe.js';
test('all seven spheres have an accessible expertise direction',()=>{
 assert.deepEqual([...expertiseKeys].sort(),[core,...planets].map(p=>p.name).sort());
 for(const key of expertiseKeys)assert.ok(expertise[key].title&&expertise[key].description);
});
test('selection switches, toggles off, clears and rejects invalid names',()=>{
 assert.equal(nextSelection(null,'AI'),'AI');assert.equal(nextSelection('AI','WEB'),'WEB');
 assert.equal(nextSelection('WEB','WEB'),null);assert.equal(nextSelection('AI',null),null);
 assert.equal(nextSelection('AI','bad'),'AI');assert.equal(nextSelection('AI','toString'),'AI');
});
test('focus converges without overshoot; reduced motion is immediate',()=>{
 let x=0;for(let i=0;i<100;i++){x=focusStep(x,1);assert.ok(x>=0&&x<=1);}assert.equal(x,1);
 for(let i=0;i<100;i++)x=focusStep(x,0);assert.equal(x,0);assert.equal(focusStep(0,1,true),1);
});
