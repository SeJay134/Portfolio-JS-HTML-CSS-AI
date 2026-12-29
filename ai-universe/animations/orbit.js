// Angles are radians; time is measured in seconds.
export function orbitPosition(p,t) {const a=p.phase+t*p.speed;const x=p.orbit*Math.cos(a);const z=p.orbit*Math.sin(a);return {x,y:z*Math.sin(p.tilt),z:z*Math.cos(p.tilt)}}
