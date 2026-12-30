// Radians, seconds. Rotate each circular path about its own line of nodes.
export function orbitPosition(p, t) {
  const a = p.phase + t * p.speed - p.node;
  const u = p.orbit * Math.cos(a);
  const v = p.orbit * Math.sin(a);
  const c = Math.cos(p.node), s = Math.sin(p.node);
  const y = v * Math.cos(p.tilt);
  return { x: u*c - y*s, y: u*s + y*c, z: v*Math.sin(p.tilt) };
}

// Fit the enclosing sphere against the limiting frustum plane. The desktop
// viewport reserves 42% for copy, with 2% clearance on either side of the scene.
export function framing(planets, aspect, wide, fov) {
  const radius = Math.max(...planets.map(p => p.orbit + p.radius));
  const slope = Math.tan(fov * Math.PI / 360) *
    Math.min(.91, aspect * (wide ? .54 : .92));
  return { distance: radius * Math.hypot(1, 1/slope), center: wide ? .71 : .5 };
}

// Maximum safe uniform scale for a sphere against four perspective side planes.
export function fitScale(x,y,z,r,d,aspect,wide){
  const sx=Math.tan(Math.PI/8)*aspect*(wide?.54:.94);
  const sy=Math.tan(Math.PI/8)*.92;
  return d/Math.max(.001,
    z+(Math.abs(x)+r*Math.hypot(1,sx))/sx,
    z+(Math.abs(y)+r*Math.hypot(1,sy))/sy);
}
