import test from 'node:test';
import assert from 'node:assert/strict';
import {snap,swipe} from '../interactions/sheet.js';
import {covers,projects} from '../interactions/projects.js';
import {stat} from 'node:fs/promises';
test('sheet levels and directional swipe',()=>{
  assert.deepEqual([3,28,49,81].map(x=>snap(x)),[0,25,40,85]);
  assert.equal(snap(25,-.3),0);
  assert.equal(snap(40,.3),85);
});
test('each project has a local image and technology list',async()=>{
  for(const key of Object.keys(projects)){
    const [file,stack]=covers[key];
    assert.ok(stack.length>0);
    assert.ok((await stat(new URL('../assets/cards/'+file+'.webp',import.meta.url))).size>500);
  }
});
test('horizontal navigation ignores taps and vertical scrolling',()=>{
  assert.deepEqual([swipe(-80,9),swipe(65,0),swipe(70,80),swipe(5,1)],[1,-1,0,0]);
});
