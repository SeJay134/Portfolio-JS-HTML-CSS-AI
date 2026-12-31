import test from 'node:test';
import assert from 'node:assert/strict';
import { orbitPosition, framing, fitScale } from '../animations/orbit.js';
import { core, planets } from '../config/universe.js';

test('orbits preserve distance from the AI core', () => {
  for (const p of planets) {
    for (const t of [0, 1, 25, 100]) {
      const q = orbitPosition(p, t);
      assert.ok(Math.abs(Math.hypot(q.x,q.y,q.z)-p.orbit) < 1e-9);
    }
  }
});
test('orbits complete a full revolution', () => {
  for (const p of planets) {
    const a = orbitPosition(p, 0);
    const b = orbitPosition(p, 2*Math.PI/p.speed);
    assert.ok(Math.hypot(a.x-b.x,a.y-b.y,a.z-b.z) < 1e-9);
  }
});
test('planet names are unique and orbits avoid the central sphere', () => {
  assert.equal(new Set(planets.map(p=>p.name)).size, planets.length);
  for (const p of planets) assert.ok(p.orbit > core.radius+p.radius);
});


test('the full orbit envelope fits the scene, including narrow phones', () => {
  for (const [w,h,wide] of [[320,440,false],[390,360,false],[768,440,false],
    [900,750,true],[1366,768,true],[2048,1057,true],[2560,1080,true]]) {
    const {distance,center} = framing(planets,w/h,wide,45);
    const focal = h/(2*Math.tan(Math.PI/8));
    for(const p of planets) {
      const r = p.orbit + p.radius;
      const pixels = focal*r/Math.sqrt(distance**2-r**2);
      assert.ok(center*w-pixels >= (wide ? .439 : .039)*w);
      assert.ok(center*w+pixels <= .981*w);
      assert.ok(pixels <= .456*h);
    }
  }
});

test('projected spheres stay separated through a full cycle at parallax extremes', () => {
  const d = framing(planets,2,true,45).distance/1.18;
  for (const dx of [-.55,0,.55]) for(const dy of [-.33,0,.33]) {
    for(let step=0;step<720;step++) {
      const disks = [];
      for(const p of [core,...planets]) {
        const {x,y,z} = p===core ? {x:0,y:0,z:0} : orbitPosition(p,step/10);
        const len = Math.hypot(x-dx,y-dy,z-d);
        const dir = [(x-dx)/len,(y-dy)/len,(z-d)/len];
        const angle = Math.asin(p.radius/len);
        for(const other of disks) {
          const dot = dir.reduce((v,n,i)=>v+n*other.dir[i],0);
          assert.ok(dot < Math.cos(angle+other.angle+.01), p.name+' at step '+step);
        }
        disks.push({dir,angle});
      }
    }
  }
});

test('adaptive zoom keeps moving shells within the viewport',()=>{
  for(const [aspect,wide] of [[.8,false],[1.3,true],[2,true]]){
    const d=framing(planets,aspect,wide,45).distance;
    for(let i=0;i<720;i++) for(const p of planets){
      const {x,y,z}=orbitPosition(p,i/10);
      const k=Math.min(1.18,fitScale(x,y,z,p.radius,d,aspect,wide));
      for(const [v,s] of [[x,aspect*(wide?.54:.94)],[y,.92]]){
        const m=s*Math.tan(Math.PI/8);
        assert.ok((d-k*z)*m-k*Math.abs(v)>=k*p.radius*Math.hypot(1,m)-1e-8);
      }
    }
  }
});
