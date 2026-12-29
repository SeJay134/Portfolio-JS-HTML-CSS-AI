import * as THREE from 'three';

// Normalized screen coordinates. The opening and the solid surround share the
// same jagged edge; the latter writes depth so nearer objects can cross it.
export function fractureOutline(count=48) {
  return Array.from({length:count},(_,i)=>{
    const a=i*2*Math.PI/count;
    const jag=1+.045*Math.sin(i*2.71)+.037*Math.sin(i*5.13)+.026*Math.cos(i*.93);
    const x=Math.cos(a),y=Math.sin(a);
    const bias=1+.025*Math.sin(a*3);
    const inner=[x*.94*jag*bias,y*.82*jag];
    const k=1.21/Math.max(Math.abs(x),Math.abs(y));
    return {inner,outer:[x*k,y*k]};
  });
}
function ringGeometry(outline, wall=false) {
  const pos=[],colors=[];
  const shade=new THREE.Color();
  const put=(p,z,c)=>{pos.push(p[0],p[1],z);colors.push(c.r,c.g,c.b);};
  for(let i=0;i<outline.length;i++){
    const a=outline[i],b=outline[(i+1)%outline.length];
    const tint=.5+.5*Math.sin(i*2.4);
    const outer=shade.set(0x080b18).clone();
    const edge=new THREE.Color(0x182437).lerp(new THREE.Color(0x303a58),tint*.5);
    if(wall){
      const back=new THREE.Color(0x121c3d);
      put(a.inner,0,edge);put(b.inner,0,edge);put(b.inner,-.38,back);
      put(a.inner,0,edge);put(b.inner,-.38,back);put(a.inner,-.38,back);
    }else{
      put(a.inner,0,edge);put(a.outer,0,outer);put(b.outer,0,outer);
      put(a.inner,0,edge);put(b.outer,0,outer);put(b.inner,0,edge);
    }
  }
  const geo=new THREE.BufferGeometry();
  geo.setAttribute('position',new THREE.Float32BufferAttribute(pos,3));
  geo.setAttribute('color',new THREE.Float32BufferAttribute(colors,3));
  geo.computeVertexNormals();
  return geo;
}
function makeShardGeometry(i){
  const shape=new THREE.Shape();
  shape.moveTo(-.50,-.35);shape.lineTo(.52,-.17);
  shape.lineTo(.08+.12*Math.sin(i),.56);shape.lineTo(-.25,.18);shape.closePath();
  const geo=new THREE.ExtrudeGeometry(shape,{depth:.12,bevelEnabled:true,bevelThickness:.035,bevelSize:.025,bevelSegments:1,steps:1});
  geo.center();return geo;
}
export function createFracture(camera){
  const outline=fractureOutline();
  const layer=new THREE.Group();
  camera.add(layer);
  const face=new THREE.Mesh(ringGeometry(outline),new THREE.MeshBasicMaterial({vertexColors:true,side:THREE.DoubleSide}));
  const wall=new THREE.Mesh(ringGeometry(outline,true),new THREE.MeshBasicMaterial({vertexColors:true,side:THREE.DoubleSide}));
  const edgePoints=outline.map(p=>new THREE.Vector3(...p.inner,.015));
  const edge=new THREE.LineLoop(new THREE.BufferGeometry().setFromPoints(edgePoints),new THREE.LineBasicMaterial({color:0x7796e9,transparent:true,opacity:.68,depthWrite:false}));
  layer.add(face,wall,edge);
  // Angular hairline cracks extend away from the aperture into the page.
  const cracks=[];
  for(let i=0;i<outline.length;i+=3){
    const p=outline[i].inner, q=outline[i].outer;
    const mid=[p[0]+(q[0]-p[0])*.42,p[1]+(q[1]-p[1])*.42];
    const end=[p[0]+(q[0]-p[0])*.83,p[1]+(q[1]-p[1])*.83];
    cracks.push(new THREE.Vector3(...p,.025),new THREE.Vector3(...mid,.025),new THREE.Vector3(...mid,.025),new THREE.Vector3(...end,.025));
  }
  layer.add(new THREE.LineSegments(new THREE.BufferGeometry().setFromPoints(cracks),new THREE.LineBasicMaterial({color:0x526995,transparent:true,opacity:.43,depthWrite:false})));
  const shards=new THREE.Group();camera.add(shards);
  const geometries=[0,1,2].map(makeShardGeometry);
  const materials=[
    new THREE.MeshStandardMaterial({color:0x26334c,metalness:.78,roughness:.24,emissive:0x253e80,emissiveIntensity:.20}),
    new THREE.MeshStandardMaterial({color:0x546a94,metalness:.72,roughness:.15,emissive:0x26345e,emissiveIntensity:.16}),
    new THREE.MeshStandardMaterial({color:0x453e55,metalness:.82,roughness:.21,emissive:0x653b26,emissiveIntensity:.15})
  ];
  const debris=Array.from({length:26},(_,i)=>{
    const a=i*2.399963;
    const mesh=new THREE.Mesh(geometries[i%3],materials[i%3]);
    shards.add(mesh);
    const s=i%4===0?.48+.16*Math.sin(i):.14+.17*(.5+.5*Math.cos(i*3.7));
    mesh.scale.setScalar(s);
    return {mesh,a,i,s,rad:.90+.11*Math.sin(i*4.2),depth:1.25+.95*Math.sin(i*2.8)};
  });
  // Point particles follow the fracture edge rather than filling the text area.
  const dustCount=100,positions=new Float32Array(dustCount*3);
  const dustGeo=new THREE.BufferGeometry();
  dustGeo.setAttribute('position',new THREE.BufferAttribute(positions,3).setUsage(THREE.DynamicDrawUsage));
  const dust=new THREE.Points(dustGeo,new THREE.PointsMaterial({color:0x9fbaff,size:.024,transparent:true,opacity:.62,depthWrite:false,blending:THREE.AdditiveBlending}));
  dust.frustumCulled=false;shards.add(dust);
  let w=1,h=1,depth=12;
  return {
    resize(distance){
      depth=distance*.90;
      h=depth*Math.tan(THREE.MathUtils.degToRad(camera.fov/2));w=h*camera.aspect;
      layer.position.z=-depth;layer.scale.set(w,h,1);
      layer.updateMatrix();
    },
    update(t,px,py){
      for(const d of debris){
        const {mesh,a,i,rad}=d;
        const f=rad+.035*Math.sin(t*.35+i);
        mesh.position.set(Math.cos(a)*w*.94*f+px*.14,Math.sin(a)*h*.82*f+py*.12,-depth+d.depth+.35*Math.sin(t*.27+i));
        mesh.rotation.set(i*.63+t*(.09+i%3*.02),i*.38+t*.11,i*.57+t*.065);
      }
      const attr=dustGeo.attributes.position;
      for(let i=0;i<dustCount;i++){
        const a=i*2.399963;
        const r=.86+.17*(.5+.5*Math.sin(i*3.1+t*.24));
        attr.setXYZ(i,Math.cos(a)*w*.94*r+px*.08,Math.sin(a)*h*.82*r+py*.06,-depth+.7+1.5*Math.sin(i*2.5+t*.15));
      }
      attr.needsUpdate=true;
    }
  };
}
