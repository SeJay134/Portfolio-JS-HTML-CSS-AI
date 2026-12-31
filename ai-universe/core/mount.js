import * as THREE from 'three';
import { core, planets } from '../config/universe.js';
import { createPlanet, createOrbit, updatePlanet, createTrail, updateTrail } from '../planets/createPlanet.js';
import { nextSelection, focusStep } from '../interactions/expertise.js';
import { orbitPosition, framing, fitScale } from '../animations/orbit.js';
import { createFracture } from '../fracture/fracture.js';
import { createDeepSky } from '../environment/deepSky.js';
import { createStars } from '../environment/stars.js';
import { createLabel, shortNames, revealLabel, loadUniverseFont } from '../typography/label.js';
import { illuminate } from '../scene/lighting.js';

export async function mountUniverse(host, {embedded=false, onMotionChange = () => {}, onSelectionChange = () => {}} = {}) {
  const font = await loadUniverseFont();
  const renderer = new THREE.WebGLRenderer({antialias:true, alpha:true});
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.75));
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.12;
  // Software rasterizers share the CPU with the DOM and input handlers.
  const gl=renderer.getContext();
  const info=gl.getExtension('WEBGL_debug_renderer_info');
  const software=info && /swiftshader|llvmpipe|softpipe|software rasterizer/i.test(
    gl.getParameter(info.UNMASKED_RENDERER_WEBGL));
  if(software)renderer.setPixelRatio(.65);
  // Desktop uses real screen-space transmission; phones retain the cheaper glass shell.
  const premiumGlass=!software && window.matchMedia('(min-width: 900px) and (pointer: fine)').matches;
  renderer.transmissionResolutionScale=.65;
  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(45,1,.1,100);
  scene.add(camera);
  const sky = createDeepSky(camera);
  const fracture = createFracture(camera);
  const maxRatio=renderer.getPixelRatio();
  let elapsed=0,samples=0;
  const target = illuminate(scene, renderer);
  const system = new THREE.Group();
  const farStars=createStars(820,22,48,12345,.065);
  const nearStars=createStars(145,13,21,7841,.055);
  scene.add(system,farStars,nearStars);
  const central = createPlanet(core, font, premiumGlass);
  system.add(central.group);
  const orbiters = planets.map(source => {
    const spec={...source,orbit:source.orbit*.92};
    const obj = createPlanet(spec, font, premiumGlass);
    obj.trail=createTrail(spec);
    obj.orbitLine=createOrbit(spec);
    // Soft particles form a tapered beam with a bright head on high-DPI screens.
    const beam=new THREE.BufferGeometry();
    beam.setAttribute('position',new THREE.BufferAttribute(new Float32Array(32*3),3));
    beam.setAttribute('progress',new THREE.Float32BufferAttribute(
      Array.from({length:32},(_,i)=>i/31),1));
    obj.packet=new THREE.Points(beam,new THREE.ShaderMaterial({
      transparent:true,depthWrite:false,blending:THREE.AdditiveBlending,
      uniforms:{pixelRatio:{value:renderer.getPixelRatio()}},
      vertexShader:`
        attribute float progress;
        uniform float pixelRatio;
        varying float intensity;
        void main(){
          intensity=progress*progress;
          gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
          gl_PointSize=pixelRatio*(3.+7.*intensity);
        }`,
      fragmentShader:`
        varying float intensity;
        void main(){
          float d=length(gl_PointCoord-.5);
          float glow=exp(-24.*d*d);
          vec3 rgb=mix(vec3(.05,.43,1.),vec3(.66,1.,1.),glow*intensity);
          gl_FragColor=vec4(rgb,glow*intensity*.63);
        }`
    }));
    obj.packet.frustumCulled=false;
    system.add(obj.packet,obj.group,obj.orbitLine,obj.trail);
    return obj;
  });
  const all=[central,...orbiters];
  const panel=embedded?null:document.querySelector('#details');
  const wave=new THREE.Mesh(new THREE.RingGeometry(.976,1,96),
    new THREE.MeshBasicMaterial({transparent:true,depthWrite:false,blending:THREE.AdditiveBlending}));
  system.add(wave);
  let pulseStart=-Infinity, approach=0, shift=0;
  const sun=new THREE.PointLight(0xb2caff,20,18,2);
  central.group.add(sun);
  const axis=new THREE.Vector3(0,0,1);
  const inverse=new THREE.Quaternion();
  let activity=0;
  for(const obj of all){
    obj.focus=0;
    const alias=shortNames[obj.spec.name];
    if(alias){
      obj.short=createLabel(alias,obj.spec.radius,font);
      obj.group.add(obj.short);
    }
    obj.labelColors=obj.label.material.map(m=>[m.color.clone(),m.emissive.clone()]);
  }
  let selected=null, down=null;
  const raycaster=new THREE.Raycaster(), pointerNDC=new THREE.Vector2(), focusTarget=new THREE.Vector3(), origin=new THREE.Vector3();
  const media = window.matchMedia('(prefers-reduced-motion: reduce)');
  let paused = media.matches, time = 0, orbitTime = 0, last = 0, frame = 0, disposed = false;
  let visible = true, covered = false;
  let distance=17, px=0,py=0,tx=0,ty=0,wide=false;
  const layout=window.matchMedia('(min-width: 900px) and (min-aspect-ratio: 6/5)');
  function aim(){
    const x=.48*px+.37*Math.sin(time*.24);
    const y=-.41*py+.23*Math.sin(time*.34);
    camera.position.set(x,y,distance*(1-.16*approach));
    camera.lookAt(-.34*px,.29*py,0);
  }
  function pointer(event){if(event.pointerType==='touch')return;const rect=host.getBoundingClientRect();tx=(event.clientX-rect.left)/rect.width*2-1;ty=(event.clientY-rect.top)/rect.height*2-1;}
  function tilt(event){
    if(paused || media.matches)return;
    [tx,ty]=event.detail;
  }
  host.addEventListener('orbit-tilt',tilt);
  function resetPointer(){tx=0;ty=0;}
  host.addEventListener('pointermove',pointer);host.addEventListener('pointerleave',resetPointer);
  function pick(event){
    const rect=renderer.domElement.getBoundingClientRect();
    pointerNDC.set((event.clientX-rect.left)/rect.width*2-1,-(event.clientY-rect.top)/rect.height*2+1);
    raycaster.setFromCamera(pointerNDC,camera);
    if(fracture.occludes(raycaster.ray))return null;
    const hit=raycaster.intersectObjects(all.map(obj=>obj.mesh),false)[0];
    if(!hit)return null;
    return all.find(obj=>obj.mesh===hit.object)?.spec.name??null;
  }
  function select(name){
    const next=nextSelection(selected,name);
    if(next===selected)return;
    pulseStart=paused||media.matches?-Infinity:time;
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
  const eye=new THREE.Vector3(), hub=new THREE.Vector3();
  const render = (immediate=false) => {
    approach=focusStep(approach,selected?1:0,immediate||media.matches||paused);
    if(!paused){px+=(tx-px)*.055;py+=(ty-py)*.055;}
    aim();
    sky.update(px,py,time);
    fracture.update(time,px,py);
    farStars.rotation.y=time*.0015;
    nearStars.rotation.y=time*.011+px*.026;nearStars.rotation.x=py*.022;
    camera.updateMatrixWorld();
    const d=camera.position.length();
    let zoom=1.06;
    for(const obj of orbiters){
      const p=orbitPosition(obj.spec,orbitTime);
      origin.set(p.x,p.y,p.z).applyMatrix4(camera.matrixWorldInverse);
      zoom=Math.min(zoom,fitScale(origin.x,origin.y,origin.z+d,obj.spec.radius*1.01,d,camera.aspect,wide));
    }
    system.scale.setScalar(zoom);
    const rect=host.getBoundingClientRect();
    const top=rect.top+shift;
    const edge=selected&&!wide&&panel?panel.getBoundingClientRect().top:Infinity;
    const compact=edge<top+160;
    const blend=THREE.MathUtils.clamp((top+160-edge)/100,0,1);
    shift=blend*Math.max(0,top+rect.height*.5-edge*.5);
    host.style.translate=shift?'0 -'+shift+'px':'';
    if(!embedded)document.body.classList.toggle('compact-view',compact);
    const center=rect.height*.5;
    const room=Math.min(rect.height,edge-top*(1-blend));
    const offset=Math.max(0,center-room*.5)*(1-blend);
    const depthFocus=d*.72;
    const units=2*depthFocus*Math.tan(camera.fov*Math.PI/360)/rect.height;
    wave.visible=false;
    activity=focusStep(activity,document.body.dataset.thinking?1:0,paused||media.matches);
    const flash=Math.exp(-4*(time-pulseStart));
    const power=1+.12*Math.sin(time*1.54)+flash*1.5+activity*(.58+.25*Math.sin(time*7));
    sun.intensity=22*power;
    inverse.copy(camera.quaternion).invert();
    for(const obj of all){
      const p=obj===central?{x:0,y:0,z:0}:orbitPosition(obj.spec,orbitTime);
      obj.focus=focusStep(obj.focus,selected===obj.spec.name?1:0,immediate||media.matches||paused);
      origin.set(p.x,p.y,p.z);
      if(obj.packet){
        const u=(time*.34+obj.spec.phase/6.283)%1;
        obj.packet.visible=!selected && obj.focus<.01 && u<.54;
        if(obj.packet.visible){
          const pos=obj.packet.geometry.attributes.position;
          for(let i=0;i<32;i++){
            const f=THREE.MathUtils.clamp(u/.4-(31-i)*.012,0,1);
            const k=(core.radius+f*(obj.spec.orbit-core.radius-obj.spec.radius))/obj.spec.orbit;
            pos.setXYZ(i,p.x*k,p.y*k,p.z*k);
          }
          const head=u/.4;
          const first=Math.max(0,Math.ceil(31-head/.012));
          const last=Math.min(31,Math.floor(31+(1-head)/.012));
          obj.packet.geometry.setDrawRange(first,Math.max(0,last-first+1));
          pos.needsUpdate=true;
        }
      }
      // Focus position in camera space, behind the fixed screen and ahead of the orbit.
      const recess=Math.max(0,approach-obj.focus);
      origin.z-=recess*3.2;
      const side=obj===central?0:Math.sign(p.x || 1);
      focusTarget.set(side*rect.width*.19*units*(offset>0?blend:1),offset*units,-depthFocus).applyMatrix4(camera.matrixWorld).divideScalar(zoom);
      obj.group.position.copy(origin).lerp(focusTarget,obj.focus);
      const limit=Math.max(1,room*.36)*units/(zoom*obj.spec.radius);
      const focusScale=Math.min(limit,obj===central?.848:Math.min(2.1,1.12/obj.spec.radius));
      const quiet=1-.18*recess;
      obj.group.scale.setScalar(quiet+(focusScale-quiet)*obj.focus);
      // Compare both apparent radii at the orbiter's depth, including on release.
      eye.copy(obj.group.position).multiplyScalar(zoom).applyMatrix4(camera.matrixWorldInverse);
      if(obj===central) hub.copy(eye);
      else if(obj.focus>.001){
        const ratio=eye.z/hub.z;
        const dx=eye.x-hub.x*ratio, dy=eye.y-hub.y*ratio;
        const gap=zoom*(core.radius*central.group.scale.x*ratio+obj.spec.radius*obj.group.scale.x)*1.12;
        const length=Math.hypot(dx,dy);
        if(length<gap){
          eye.x=hub.x*ratio+gap*(length>1e-5?dx/length:1);
          eye.y=hub.y*ratio+gap*(length>1e-5?dy/length:0);
          obj.group.position.copy(eye).applyMatrix4(camera.matrixWorld).divideScalar(zoom);
        }
      }
      updatePlanet(obj,obj===central?time*.7:time,camera);
      if(obj.packet){
        const depth=THREE.MathUtils.clamp(p.z/obj.spec.orbit,-1,1)*(1-obj.focus);
        obj.energy.material.uniforms.exposure.value=1+.46*depth;
        obj.mesh.material.envMapIntensity=1.12+.5*depth;
        obj.halo.material.uniforms.strength.value*=1+.68*depth;
      }
      const shade=1-.68*recess;
      if(!obj.packet){
        obj.energy.material.uniforms.exposure.value=1;
        obj.mesh.material.envMapIntensity=1.12;
      }
      obj.energy.material.uniforms.exposure.value*=shade;
      obj.mesh.material.envMapIntensity*=shade;
      obj.halo.material.uniforms.strength.value*=shade;
      obj.rim.material.uniforms.tint.value.setHex(obj.spec.color).multiplyScalar(shade);
      obj.label.material.forEach((m,i)=>{
        m.color.copy(obj.labelColors[i][0]).multiplyScalar(shade);
        m.emissive.copy(obj.labelColors[i][1]).multiplyScalar(shade);
      });
      const phase=(time-pulseStart)/.88;
      if(selected===obj.spec.name&&phase<1){
        wave.visible=true;
        wave.position.copy(obj.group.position);
        wave.quaternion.copy(camera.quaternion);
        wave.scale.setScalar(obj.spec.radius*obj.group.scale.x*(1+phase*1.45));
        wave.material.color.setHex(obj.spec.color);
        wave.material.opacity=.85*(1-phase)**2;
      }
      revealLabel(obj);
      const u=obj.energy.material.uniforms;
      u.detail.value=obj.focus;
      u.power.value=power;
      if(obj===central){
        obj.halo.material.uniforms.strength.value*=power;
        obj.nucleus.root.scale.setScalar(1+.02*Math.sin(time*1.54)+.04*activity);
      }else{
        // Transform the moving light into the rotating shell's local frame.
        u.sunDir.value.subVectors(central.group.position,obj.group.position)
          .applyQuaternion(inverse).applyAxisAngle(axis,-obj.energy.rotation.z).normalize();
      }
      if(obj.trail){updateTrail(obj.trail,obj.spec,orbitTime);obj.trail.material.opacity=selected ? .35+.4*obj.focus : .62;obj.orbitLine.material.opacity=selected ? .035+.22*obj.focus : .17;}
    }
    renderer.render(scene,camera);
    fracture.composite(renderer,scene,all,power);
  };
  function resize() {
    const w = Math.max(1,host.clientWidth), h = Math.max(1,host.clientHeight);
    camera.aspect = w/h;
    wide=!embedded&&layout.matches;
    const frameFit=framing(planets,camera.aspect,wide,camera.fov);
    distance=frameFit.distance*1.045;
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
    if(disposed || covered || paused || !visible || document.hidden) return;
    if(software && last && now-last<1000/15){
      frame=requestAnimationFrame(tick);
      return;
    }
    if(last) {
      elapsed+=now-last;
      if(++samples>=90){
        const avg=elapsed/samples, current=renderer.getPixelRatio();
        const next=THREE.MathUtils.clamp(current+(avg>29?-.25:avg<19?.125:0),Math.min(1,maxRatio),maxRatio);
        if(next!==current){
          renderer.setPixelRatio(next);
          for(const body of orbiters)body.packet.material.uniforms.pixelRatio.value=next;
        }
        elapsed=samples=0;
      }
      const dt=Math.min((now-last)/1000,software?.12:.05);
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
    if(!disposed && !covered && !paused && visible && !document.hidden) frame = requestAnimationFrame(tick);
    onMotionChange(paused);
  }
  const onPreference = event => {paused = event.matches; if(paused)render(true); sync();};
  const resizeObserver = new ResizeObserver(resize);
  const intersection = new IntersectionObserver(entries => {visible = entries[0].isIntersecting; sync();});
  resize();
  host.append(renderer.domElement);
  host.classList.add('is-live');
  resizeObserver.observe(host);
  const sheetObserver=new ResizeObserver(()=>{if(paused&&selected)render(true);});
  if(panel)sheetObserver.observe(panel);
  intersection.observe(host);
  media.addEventListener('change',onPreference);
  layout.addEventListener('change',resize);
  document.addEventListener('visibilitychange',sync);
  sync();
  return {
    setCovered(value){covered=value;sync();},
    toggleMotion(){paused = !paused; if(paused)render(true); sync();},
    select,
    dispose(){
      if(disposed) return;
      disposed = true; sync();

      sheetObserver.disconnect();
      host.removeEventListener('orbit-tilt',tilt);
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
      fracture.dispose();
      target.dispose(); renderer.dispose(); renderer.domElement.remove();
      host.classList.remove('is-live');
    }
  };
}
