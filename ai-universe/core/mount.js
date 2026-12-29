import * as THREE from 'three';
import { core, planets } from '../config/universe.js';
import { createPlanet, createOrbit, updatePlanet } from '../planets/createPlanet.js';
import { orbitPosition } from '../animations/orbit.js';
import { createStars } from '../environment/stars.js';
import { loadUniverseFont } from '../typography/label.js';
import { illuminate } from '../scene/lighting.js';

export async function mountUniverse(host, {onMotionChange = () => {}} = {}) {
  const font = await loadUniverseFont();
  const renderer = new THREE.WebGLRenderer({antialias:true, alpha:true});
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.35));
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.05;
  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(45,1,.1,100);
  const target = illuminate(scene, renderer);
  const system = new THREE.Group();
  scene.add(system,createStars());
  const central = createPlanet(core, font);
  system.add(central.group);
  const orbiters = planets.map(spec => {
    const obj = createPlanet(spec, font);
    system.add(obj.group,createOrbit(spec));
    return obj;
  });
  const media = window.matchMedia('(prefers-reduced-motion: reduce)');
  let paused = media.matches, time = 0, last = 0, frame = 0, disposed = false;
  let visible = true;
  const render = () => {
    for (const obj of orbiters) {
      const p = orbitPosition(obj.spec,time);
      obj.group.position.set(p.x,p.y,p.z);
      updatePlanet(obj, time, camera);
    }
    updatePlanet(central, time*.7, camera);
    renderer.render(scene,camera);
  };
  function resize() {
    const w = Math.max(1,host.clientWidth), h = Math.max(1,host.clientHeight);
    camera.aspect = w/h;
    const distance = Math.max(14.0, 15.7/camera.aspect);
    camera.position.set(0,distance*.53,distance*.848);
    camera.lookAt(0,0,0);
    camera.updateProjectionMatrix();
    renderer.setSize(w,h);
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
    dispose(){
      if(disposed) return;
      disposed = true; sync();
      resizeObserver.disconnect(); intersection.disconnect();
      media.removeEventListener('change',onPreference);
      document.removeEventListener('visibilitychange',sync);
      scene.traverse(obj => {
        obj.geometry?.dispose();
        if(obj.material){for(const mat of [obj.material].flat()){mat.map?.dispose();mat.dispose();}}
      });
      target.dispose(); renderer.dispose(); renderer.domElement.remove();
      host.classList.remove('is-live');
    }
  };
}
