import * as THREE from 'three';
import { core, planets } from '../config/universe.js';
import { createPlanet, createOrbit, updatePlanet, createTrail, updateTrail } from '../planets/createPlanet.js';
import { nextSelection, focusStep } from '../interactions/expertise.js';
import { orbitPosition, framing, fitScale } from '../animations/orbit.js';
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
  renderer.toneMappingExposure = 1.12;
  // Desktop uses real screen-space transmission; phones retain the cheaper glass shell.
  const premiumGlass=window.matchMedia('(min-width: 900px) and (pointer: fine)').matches;
  renderer.transmissionResolutionScale=.65;
  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(45,1,.1,100);
  scene.add(camera);
  const sky = createDeepSky(camera);
  const fracture = createFracture(camera);
  const target = illuminate(scene, renderer);
  const system = new THREE.Group();
  const farStars=createStars(820,22,48,12345,.065);
  const nearStars=createStars(145,13,21,7841,.055);
  scene.add(system,farStars,nearStars);
  const central = createPlanet(core, font, premiumGlass);
  system.add(central.group);
  const orbiters = planets.map(spec => {
    const obj = createPlanet(spec, font, premiumGlass);
    obj.trail=createTrail(spec);
    obj.orbitLine=createOrbit(spec);
    obj.packet=new THREE.Line(new THREE.BufferGeometry().setFromPoints(
      Array.from({length:16},()=>new THREE.Vector3())),
      new THREE.LineBasicMaterial({vertexColors:true,transparent:true,opacity:.95,
        blending:THREE.AdditiveBlending,depthWrite:false}));
    const colors=[];
    for(let i=0;i<16;i++){
      const tint=new THREE.Color(spec.color).lerp(new THREE.Color(0xffffff),.52);
      colors.push(...tint.multiplyScalar((i/15)**3).toArray());
    }
    obj.packet.geometry.setAttribute('color',new THREE.Float32BufferAttribute(colors,3));
    obj.packet.frustumCulled=false;
    system.add(obj.packet,obj.group,obj.orbitLine,obj.trail);
    return obj;
  });
  const all=[central,...orbiters];
  for(const obj of all)obj.focus=0;
  let selected=null, down=null;
  const raycaster=new THREE.Raycaster(), pointerNDC=new THREE.Vector2(), focusTarget=new THREE.Vector3(), origin=new THREE.Vector3();
  const media = window.matchMedia('(prefers-reduced-motion: reduce)');
  let paused = media.matches, time = 0, orbitTime = 0, last = 0, frame = 0, disposed = false;
  let visible = true;
  let distance=17, px=0,py=0,tx=0,ty=0,wide=false;
  const layout=window.matchMedia('(min-width: 900px) and (min-aspect-ratio: 6/5)');
  function aim(){
    const x=.18*px+.37*Math.sin(time*.24);
    const y=-.10*py+.23*Math.sin(time*.34);
    camera.position.set(x,y,distance);
    camera.lookAt(0,0,0);
  }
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
    aim();
    sky.update(px,py,time);
    fracture.update(time,px,py);
    farStars.rotation.y=time*.0015;
    nearStars.rotation.y=time*.011+px*.026;nearStars.rotation.x=py*.022;
    camera.updateMatrixWorld();
    const d=camera.position.length();
    let zoom=1.18;
    for(const obj of orbiters){
      const p=orbitPosition(obj.spec,orbitTime);
      origin.set(p.x,p.y,p.z).applyMatrix4(camera.matrixWorldInverse);
      zoom=Math.min(zoom,fitScale(origin.x,origin.y,origin.z+d,obj.spec.radius*1.01,d,camera.aspect,wide));
    }
    system.scale.setScalar(zoom);
    for(const obj of all){
      const p=obj===central?{x:0,y:0,z:0}:orbitPosition(obj.spec,orbitTime);
      obj.focus=focusStep(obj.focus,selected===obj.spec.name?1:0,immediate||media.matches);
      origin.set(p.x,p.y,p.z);
      if(obj.packet){
        const u=(time*.34+obj.spec.phase/6.283)%1;
        obj.packet.visible=!selected && obj.focus<.01 && u<.54;
        if(obj.packet.visible){
          const pos=obj.packet.geometry.attributes.position;
          for(let i=0;i<16;i++){
            const f=THREE.MathUtils.clamp(u/.4-(15-i)*.022,0,1);
            const k=(core.radius+f*(obj.spec.orbit-core.radius-obj.spec.radius))/obj.spec.orbit;
            pos.setXYZ(i,p.x*k,p.y*k,p.z*k);
          }
          pos.needsUpdate=true;
        }
      }
      // Focus position in camera space, in front of the fracture and other planets.
      focusTarget.set(0,0,-distance*.63).applyMatrix4(camera.matrixWorld).divideScalar(zoom);
      obj.group.position.copy(origin).lerp(focusTarget,obj.focus);
      const focusScale= obj===central?1.06:Math.min(2.1,1.12/obj.spec.radius);
      const quiet=selected && selected!==obj.spec.name ? .90 : 1;
      obj.group.scale.setScalar(quiet+(focusScale-quiet)*obj.focus);
      updatePlanet(obj,obj===central?time*.7:time,camera);
      if(obj.trail){updateTrail(obj.trail,obj.spec,orbitTime);obj.trail.material.opacity=selected ? .35+.4*obj.focus : .62;obj.orbitLine.material.opacity=selected ? .035+.22*obj.focus : .17;}
    }
    renderer.render(scene,camera);
  };
  function resize() {
    const w = Math.max(1,host.clientWidth), h = Math.max(1,host.clientHeight);
    camera.aspect = w/h;
    wide=layout.matches;
    const frameFit=framing(planets,camera.aspect,wide,camera.fov);
    distance=frameFit.distance;
    camera.far=Math.max(100,distance+55);
    camera.setViewOffset(w,h,w*(.5-frameFit.center),0,w,h);
    aim();
    camera.updateProjectionMatrix();
    renderer.setSize(w,h);
    sky.resize(frameFit.center);
    fracture.resize(distance,0,wide);
    render();
  }
  function tick(now) {
    frame = 0;
    if(disposed || paused || !visible || document.hidden) return;
    if(last) {
      const dt=Math.min((now-last)/1000,.05);
      time+=dt;
      orbitTime+=dt*(selected ? .25 : 1);
    }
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
  layout.addEventListener('change',resize);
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
      layout.removeEventListener('change',resize);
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
