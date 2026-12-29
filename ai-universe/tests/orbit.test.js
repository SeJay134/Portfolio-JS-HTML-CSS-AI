import test from 'node:test';
import assert from 'node:assert/strict';
import { orbitPosition } from '../animations/orbit.js';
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
