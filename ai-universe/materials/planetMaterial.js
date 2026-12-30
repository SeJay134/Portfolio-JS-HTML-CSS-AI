import { signatures } from './signatures.js';
import * as THREE from 'three';

// A lightweight physical glass approximation; no expensive transmission pass on phones.
export function planetMaterial(color,premium=false) {
  return new THREE.MeshPhysicalMaterial({
    color: new THREE.Color(color).lerp(new THREE.Color(0xffffff), .45),
    metalness: 0, roughness: premium ? .14 : .11, clearcoat: 1, clearcoatRoughness: .08,
    iridescence: .85, iridescenceIOR: 1.45, iridescenceThicknessRange: [120, 440],
    transmission: premium ? .94 : 0, thickness: .09, ior: 1.38,
    transparent: !premium, opacity: premium ? 1 : .27, depthWrite: false,
    side: THREE.FrontSide, envMapIntensity: 1.12
  });
}

export function energyMaterial(color,name) {
  return new THREE.ShaderMaterial({
    side: THREE.BackSide,
    uniforms: { sunDir:{value:new THREE.Vector3(-.68,.72,.28)},power:{value:1},detail:{value:0}, exposure:{value:1}, tint: { value: new THREE.Color(color) }, time: { value: 0 } },
    vertexShader: `
      varying vec3 p;
      void main() {
        p = normalize(position);
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: `
      uniform float exposure, power, detail;
      uniform vec3 sunDir;
      uniform vec3 tint;
      uniform float time;
      varying vec3 p;

float hash31(vec3 p){p=fract(p*.1031);p+=dot(p,p.yzx+33.33);return fract((p.x+p.y)*p.z);}
float noise3(vec3 p){
 vec3 i=floor(p),f=fract(p);f=f*f*(3.0-2.0*f);
 return mix(mix(mix(hash31(i),hash31(i+vec3(1,0,0)),f.x),mix(hash31(i+vec3(0,1,0)),hash31(i+vec3(1,1,0)),f.x),f.y),
 mix(mix(hash31(i+vec3(0,0,1)),hash31(i+vec3(1,0,1)),f.x),mix(hash31(i+vec3(0,1,1)),hash31(i+vec3(1,1,1)),f.x),f.y),f.z);
}
float fbm(vec3 p){return .55*noise3(p)+.28*noise3(p*2.03+7.0)+.12*noise3(p*4.17-11.0)+.05*noise3(p*8.3);}
      void main() {
        vec3 n=normalize(p);
        vec3 q=n*2.5+vec3(time*.045,-time*.027,time*.012);
        float warp=fbm(q+vec3(8.0,2.0,-3.0));
        float f=fbm(q+vec3(warp*2.8,warp*1.6,warp*2.1));
        float veil=pow(smoothstep(.18,.88,f),2.1);
        float filament=pow(max(0.0,1.0-abs(f-.56)*5.5),2.4)*smoothstep(.35,.82,warp);
        float speck=pow(noise3(n*120.0),22.0);
        vec3 c=vec3(.004,.006,.018)+tint*(.016+veil*.35);
        c+=mix(tint,vec3(.72,.29,.10),warp)*filament*.23+vec3(.68,.83,1.0)*speck*.8;
        ${signatures[name]}
        // Reconstruct the visible hemisphere on the inner back shell.
        vec3 surface=vec3(n.xy,abs(n.z));
        ${name==='AI' ? 'c*=power;' : `
        float light=smoothstep(-.36,.87,dot(surface,sunDir));
        float glint=pow(max(0.,dot(surface,normalize(sunDir+vec3(.001,0.,1.01)))),36.);
        c*=.36+power*light*.98;
        c+=power*(tint*.12*light*light+vec3(.46,.66,1.)*glint*.74);
        `}
        c*=.72+.28*smoothstep(.04,.33,abs(n.y));
        gl_FragColor = vec4(c*exposure,1.0);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }
    `
  });
}

export function rimMaterial(color) {
  return new THREE.ShaderMaterial({
    transparent:true, depthWrite:false, blending:THREE.AdditiveBlending,
    uniforms:{tint:{value:new THREE.Color(color)},time:{value:0}},
    vertexShader:`
      varying vec3 n;
      varying vec3 v;
      varying vec3 p;
      void main(){
        p=normalize(position);
        vec4 mv=modelViewMatrix*vec4(position,1.0);
        n=normalize(normalMatrix*normal); v=-mv.xyz;
        gl_Position=projectionMatrix*mv;
      }
    `,
    fragmentShader:`
      uniform vec3 tint; uniform float time;
      varying vec3 n; varying vec3 v; varying vec3 p;
      void main(){
        float edge=pow(1.0-clamp(dot(normalize(n),normalize(v)),0.0,1.0),3.2);
        float wave=.5+.5*sin(p.y*3.0+p.x*2.0+time*.22);
        float gleam=pow(max(dot(normalize(n),normalize(vec3(-.55,.72,.45))),0.0),65.0);
        float warm=pow(max(dot(normalize(n),normalize(vec3(.8,-.5,.25))),0.0),38.0);
        vec3 nn=normalize(n);
        float arc=exp(-pow(abs(nn.y-(.67+.14*nn.x))/.068,2.0))*(1.0-smoothstep(-.65,-.2,nn.x))*smoothstep(.10,.42,nn.z);
        float crescent=pow(max(dot(nn,normalize(vec3(.78,-.48,.32))),0.0),16.0)*edge;
        float pulse=.85+.15*sin(time*.35);
        vec3 c=mix(tint,vec3(1.0,.55,.25),wave*.18);
        gl_FragColor=vec4(c+vec3(.8,.9,1.0)*(gleam+arc)+vec3(1.0,.52,.17)*(warm+crescent),clamp(edge*(.52+.35*wave)+gleam*.48+warm*.52+arc*.76*pulse+crescent*.42,0.0,1.0));
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }
    `
  });
}
