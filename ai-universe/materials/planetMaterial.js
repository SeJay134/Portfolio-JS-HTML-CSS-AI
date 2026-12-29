import * as THREE from 'three';

// A lightweight physical glass approximation; no expensive transmission pass on phones.
export function planetMaterial(color) {
  return new THREE.MeshPhysicalMaterial({
    color: new THREE.Color(color).lerp(new THREE.Color(0xffffff), .45),
    metalness: .18, roughness: .19, clearcoat: 1, clearcoatRoughness: .08,
    iridescence: .85, iridescenceIOR: 1.45, iridescenceThicknessRange: [120, 440],
    transparent: true, opacity: .23, depthWrite: false,
    side: THREE.FrontSide, envMapIntensity: .85
  });
}

export function energyMaterial(color) {
  return new THREE.ShaderMaterial({
    side: THREE.BackSide,
    uniforms: { tint: { value: new THREE.Color(color) }, time: { value: 0 } },
    vertexShader: `
      varying vec3 p;
      void main() {
        p = normalize(position);
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: `
      uniform vec3 tint;
      uniform float time;
      varying vec3 p;
      void main() {
        vec3 n = normalize(p);
        float a = sin(n.x*8.0 + n.y*5.5 + sin(n.z*7.0 + time*.24)*1.8 + time*.35);
        float b = sin(n.y*17.0 - n.x*4.0 + sin(n.z*9.0 - time*.19)*2.0);
        float wisps = pow(.5+.5*a, 5.0) * (.36+.64*(.5+.5*b));
        float band = pow(.5+.5*sin(n.y*11.0 + n.x*3.0 + time*.27), 9.0);
        float fleck = pow(max(0.0, sin(n.x*67.0)*sin(n.y*81.0)*sin(n.z*59.0)), 19.0);
        vec3 c = vec3(.009,.011,.035) + tint*(.065+wisps*.58);
        c += vec3(.38,.14,.055)*band*.38 + vec3(.62,.76,1.0)*fleck*.55;
        gl_FragColor = vec4(c,1.0);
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
        float wave=.5+.5*sin(p.y*6.0+p.x*4.0+time*.5);
        vec3 c=mix(tint,vec3(1.0,.55,.25),wave*.62);
        gl_FragColor=vec4(c,edge*(.48+.28*wave));
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }
    `
  });
}
