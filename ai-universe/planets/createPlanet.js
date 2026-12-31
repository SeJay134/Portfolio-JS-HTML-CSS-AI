import { createCore } from './core.js';
import * as THREE from 'three';
import { planetMaterial, energyMaterial, rimMaterial } from '../materials/planetMaterial.js';
import { createLabel } from '../typography/label.js';
import { orbitPosition } from '../animations/orbit.js';

export function createPlanet(spec, font, premium=false) {
  const group = new THREE.Group();
  const mesh = new THREE.Mesh(new THREE.SphereGeometry(spec.radius, 48, 32), planetMaterial(spec.color,premium));
  const energy = new THREE.Mesh(new THREE.SphereGeometry(spec.radius*.96, 36, 24), energyMaterial(spec.color,spec.name));
  const rim = new THREE.Mesh(new THREE.SphereGeometry(spec.radius*1.003, 40, 28), rimMaterial(spec.color));
  const label=createLabel(spec.name,spec.radius,font);
  group.add(energy,label,mesh,rim);
  // Soft light outside the sphere. A small additive billboard avoids a full-screen bloom pass.
  const halo=new THREE.Mesh(new THREE.PlaneGeometry(spec.radius*4.6,spec.radius*4.6),new THREE.ShaderMaterial({
    transparent:true,depthWrite:false,blending:THREE.AdditiveBlending,
    uniforms:{tint:{value:new THREE.Color(spec.color)},strength:{value:spec.name==='AI' ? .48 : .12}},
    vertexShader:`varying vec2 p;void main(){p=uv*2.0-1.0;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0);}`,
    fragmentShader:`varying vec2 p;uniform vec3 tint;uniform float strength;
    void main(){float r=length(p);float a=exp(-r*r*5.8)*(1.0-smoothstep(.65,1.0,r));gl_FragColor=vec4(tint,a*strength);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
    }`
  }));
  halo.position.z=-spec.radius*1.06;group.add(halo);
  const nucleus=spec.name==='AI' ? createCore(spec.radius) : null;
  if(nucleus)group.add(nucleus.root);
  return {nucleus,group,mesh,energy,rim,halo,label,spec};
}
export function createOrbit(spec) {
  const points = Array.from({length:161}, (_,i) => {
    const p = orbitPosition({...spec, phase:0, speed:1}, i*Math.PI*2/160);
    return new THREE.Vector3(p.x,p.y,p.z);
  });
  const path=new THREE.BufferGeometry().setFromPoints(points);
  const colors=points.flatMap(p=>Array(3).fill(.53+.47*p.z/spec.orbit));
  path.setAttribute('color',new THREE.Float32BufferAttribute(colors,3));
  return new THREE.Line(path,
    new THREE.LineBasicMaterial({color:spec.color, vertexColors:true, transparent:true, opacity:.075, depthWrite:false}));
}
export function updatePlanet(obj, time, camera) {
  obj.group.quaternion.copy(camera.quaternion);
  obj.nucleus?.update(time);
  obj.energy.rotation.z = time*(obj.nucleus ? .09 : .035);
  obj.energy.material.uniforms.time.value = time;
  obj.rim.material.uniforms.time.value = time;
  obj.mesh.rotation.y = time*.11;
  obj.halo.material.uniforms.strength.value=(obj.spec.name==='AI' ? .34 : .10)+.055*Math.sin(time*.7)+.24*(obj.focus||0);
  obj.label.rotation.y=.085*Math.sin(time*.27);
}

export function createTrail(spec) {
  const count=40;
  const positions=new Float32Array(count*3),colors=new Float32Array(count*3);
  const tint=new THREE.Color(spec.color);
  for(let i=0;i<count;i++){
    const fade=Math.pow(i/(count-1),2.7)*.85;
    colors.set([tint.r*fade,tint.g*fade,tint.b*fade],i*3);
  }
  const geo=new THREE.BufferGeometry();
  geo.setAttribute('position',new THREE.BufferAttribute(positions,3).setUsage(THREE.DynamicDrawUsage));
  geo.setAttribute('color',new THREE.BufferAttribute(colors,3));
  const line=new THREE.Line(geo,new THREE.LineBasicMaterial({vertexColors:true,transparent:true,opacity:.75,blending:THREE.AdditiveBlending,depthWrite:false}));
  line.frustumCulled=false;
  return line;
}
export function updateTrail(line,spec,time){
  const pos=line.geometry.attributes.position;
  for(let i=0;i<pos.count;i++){
    const p=orbitPosition(spec,time-(1-i/(pos.count-1))*1.6/spec.speed);
    pos.setXYZ(i,p.x,p.y,p.z);
  }
  pos.needsUpdate=true;
}
