import * as THREE from 'three';
import { core, planets } from '../config/universe.js';
import { createPlanet, createOrbit, updatePlanet, createTrail, updateTrail } from '../planets/createPlanet.js';
import { nextSelection, focusStep } from '../interactions/expertise.js';
import { orbitPosition } from '../animations/orbit.js';
import { createFracture } from '../fracture/fracture.js';
import { createDeepSky } from '../environment/deepSky.js';
import { createStars } from '../environment/stars.js';
import { loadUniverseFont } from '../typography/label.js';
import { illuminate } from '../scene/lighting.js';

export async function mountUniverse(host, {onMotionChange = () => {}, onSelectionChange = () => {}} = {}) {
  const font = await loadUniverseFont();
  const renderer = new THREE.WebGLRenderer({antialias:true, alpha:true});
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.75));
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.05;
  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(45,1,.1,100);
  scene.add(camera);
  const sky = createDeepSky(camera);
  const fracture = createFracture(camera);
  const target = illuminate(scene, renderer);
  const system = new THREE.Group();
  const farStars=createStars(1150,22,48,12345,.065);
  const nearStars=createStars(260,13,21,7841,.055);
  scene.add(system,farStars,nearStars);
  const central = createPlanet(core, font);
  system.add(central.group);
  const orbiters = planets.map(spec => {
    const obj = createPlanet(spec, font);
    obj.trail=createTrail(spec);
    system.add(obj.group,createOrbit(spec),obj.trail);
    return obj;
  });
  const all=[central,...orbiters];
  for(const obj of all)obj.focus=0;
  let selected=null, down=null;
  const raycaster=new THREE.Raycaster(), pointerNDC=new THREE.Vector2(), focusTarget=new THREE.Vector3(), origin=new THREE.Vector3();
  const media = window.matchMedia('(prefers-reduced-motion: reduce)');
  let paused = media.matches, time = 0, last = 0, frame = 0, disposed = false;
  let visible = true;
  let distance=17, px=0,py=0,tx=0,ty=0;
  function pointer(event){if(event.pointerType==='touch')return;const rect=host.getBoundingClientRect();tx=(event.clientX-rect.left)/rect.width*2-1;ty=(event.clientY-rect.top)/rect.height*2-1;}
  function resetPointer(){tx=0;ty=0;}
  host.addEventListener('pointermove',pointer);host.addEventListener('pointerleave',resetPointer);
  function pick(event){
    const rect=renderer.domElement.getBoundingClientRect();
    pointerNDC.set((event.clientX-rect.left)/rect.width*2-1,-(event.clientY-rect.top)/rect.height*2+1);
    raycaster.setFromCamera(pointerNDC,camera);
    const hit=raycaster.intersectObjects(all.map(obj=>obj.mesh),false)[0];
    if(!hit)return null;
    return all.find(obj=>obj.mesh===hit.object)?.spec.name??null;
  }
  function select(name){
    const next=nextSelection(selected,name);
    if(next===selected)return;
    selected=next;onSelectionChange(selected);
    if(paused||!visible||document.hidden)render(true);
  }
  function press(event){if(event.button!==0)return;down={x:event.clientX,y:event.clientY};}
  function release(event){if(!down)return;const moved=Math.hypot(event.clientX-down.x,event.clientY-down.y);down=null;if(moved>9)return;const name=pick(event);if(name)select(name);}
  function cancel(){down=null;}
  function hover(event){if(event.pointerType!=='touch')renderer.domElement.style.cursor=pick(event)?'pointer':'default';}
  renderer.domElement.addEventListener('pointerdown',press);
  renderer.domElement.addEventListener('pointerup',release);
  renderer.domElement.addEventListener('pointercancel',cancel);
  renderer.domElement.addEventListener('pointermove',hover);
  const render = (immediate=false) => {
    if(!paused){px+=(tx-px)*.055;py+=(ty-py)*.055;}
    camera.position.set(px*.55,distance*.53-py*.33,distance*.848);
    camera.lookAt(0,0,0);
    sky.update(px,py,time);
    fracture.update(time,px,py);
    farStars.rotation.y=time*.0015;
    nearStars.rotation.y=time*.008+px*.016;nearStars.rotation.x=py*.012;
    camera.updateMatrixWorld();
    for(const obj of all){
      const p=obj===central?{x:0,y:0,z:0}:orbitPosition(obj.spec,time);
      obj.focus=focusStep(obj.focus,selected===obj.spec.name?1:0,immediate||media.matches);
      origin.set(p.x,p.y,p.z);
      // Focus position in camera space, in front of the fracture and other planets.
      focusTarget.set(0,0,-distance*.63).applyMatrix4(camera.matrixWorld);
      obj.group.position.copy(origin).lerp(focusTarget,obj.focus);
      const focusScale= obj===central?1.06:Math.min(2.1,1.12/obj.spec.radius);
      obj.group.scale.setScalar(1+(focusScale-1)*obj.focus);
      updatePlanet(obj,obj===central?time*.7:time,camera);
      if(obj.trail){updateTrail(obj.trail,obj.spec,time);obj.trail.material.opacity=.75*(1-obj.focus);}
    }
    renderer.render(scene,camera);
  };
  function resize() {
    const w = Math.max(1,host.clientWidth), h = Math.max(1,host.clientHeight);
    camera.aspect = w/h;
    distance = Math.max(16.0, 17.0/camera.aspect);
    camera.position.set(0,distance*.53,distance*.848);
    camera.lookAt(0,0,0);
    camera.updateProjectionMatrix();
    renderer.setSize(w,h);
    sky.resize();
    fracture.resize(distance);
    render();
  }
  function tick(now) {
    frame = 0;
    if(disposed || paused || !visible || document.hidden) return;
    if(last) time += Math.min((now-last)/1000,.05);
    last = now;
    render();
    frame = requestAnimationFrame(tick);
  }
  function sync() {
    if(frame) cancelAnimationFrame(frame);
    frame = 0; last = 0;
    if(!disposed && !paused && visible && !document.hidden) frame = requestAnimationFrame(tick);
    onMotionChange(paused);
  }
  const onPreference = event => {paused = event.matches; sync();};
  const resizeObserver = new ResizeObserver(resize);
  const intersection = new IntersectionObserver(entries => {visible = entries[0].isIntersecting; sync();});
  resize();
  host.append(renderer.domElement);
  host.classList.add('is-live');
  resizeObserver.observe(host);
  intersection.observe(host);
  media.addEventListener('change',onPreference);
  document.addEventListener('visibilitychange',sync);
  sync();
  return {
    toggleMotion(){paused = !paused; sync();},
    select,
    dispose(){
      if(disposed) return;
      disposed = true; sync();
      resizeObserver.disconnect(); intersection.disconnect();
      host.removeEventListener('pointermove',pointer);host.removeEventListener('pointerleave',resetPointer);
      media.removeEventListener('change',onPreference);
      document.removeEventListener('visibilitychange',sync);
      renderer.domElement.removeEventListener('pointerdown',press);
      renderer.domElement.removeEventListener('pointerup',release);
      renderer.domElement.removeEventListener('pointercancel',cancel);
      renderer.domElement.removeEventListener('pointermove',hover);
      const geometries=new Set(),materials=new Set(),textures=new Set();
      scene.traverse(obj => {
        if(obj.geometry)geometries.add(obj.geometry);
        if(obj.isInstancedMesh)obj.dispose();
        if(obj.material)for(const mat of [obj.material].flat()){materials.add(mat);if(mat.map)textures.add(mat.map);}
      });
      for(const g of geometries)g.dispose();for(const m of materials)m.dispose();for(const t of textures)t.dispose();
      target.dispose(); renderer.dispose(); renderer.domElement.remove();
      host.classList.remove('is-live');
    }
  };
}
