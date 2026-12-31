import test from 'node:test';
import assert from 'node:assert/strict';
import {FontLoader} from 'three/addons/loaders/FontLoader.js';
import {readFileSync} from 'node:fs';
import {createLabel,shortNames} from '../typography/label.js';
import {core,planets} from '../config/universe.js';
const font=new FontLoader().parse(JSON.parse(readFileSync(new URL('../assets/fonts/helvetiker_bold.typeface.json',import.meta.url),'utf8')));
test('orbit and focus labels fit inside 71 percent of the diameter',()=>{
  for(const p of [core,...planets]){
    const short=shortNames[p.name]||p.name;
    assert.ok(short.length<=4);
    for(const name of [short,p.name]){
      const label=createLabel(name,p.radius,font);
      label.geometry.computeBoundingBox();
      const {max,min}=label.geometry.boundingBox;
      assert.ok(max.x-min.x<=1.42*p.radius,name);
    }
  }
});
