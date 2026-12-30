import * as THREE from 'three';

export function createCore(radius) {
  const root = new THREE.Group();
  const lattice = new THREE.Group();
  const shell = new THREE.IcosahedronGeometry(radius*.85, 1);
  const edges = new THREE.EdgesGeometry(shell);
  shell.dispose();
  const lines = new THREE.LineSegments(edges, new THREE.LineBasicMaterial({
    color:0x94beff, transparent:true, opacity:.26, depthWrite:false,
    blending:THREE.AdditiveBlending
  }));
  const vertices = new Map();
  const pos = edges.getAttribute('position');
  for(let i=0;i<pos.count;i++){
    const v=new THREE.Vector3().fromBufferAttribute(pos,i);
    vertices.set(v.toArray().map(n=>n.toFixed(4)).join(','),v);
  }
  const nodes = new THREE.InstancedMesh(new THREE.SphereGeometry(radius*.013,8,6),
    new THREE.MeshBasicMaterial({color:0xa6f4ff}),vertices.size);
  let index=0;
  for(const v of vertices.values()) nodes.setMatrixAt(index++,new THREE.Matrix4().setPosition(v));
  lattice.add(lines,nodes);
  root.add(lattice);
  const rings = [0x80eaff,0xc6a0ff].map((color,i)=>{
    const ring=new THREE.Mesh(new THREE.TorusGeometry(radius*(1.13+i*.075),radius*.005,6,128),
      new THREE.MeshBasicMaterial({color,transparent:true,opacity:.46,depthWrite:false,
        blending:THREE.AdditiveBlending}));
    ring.rotation.order='ZXY';
    ring.rotation.x=1.03;
    root.add(ring);
    return ring;
  });
  // Dipole field lines share one geometry and material.
  const field=new THREE.Group();
  const curve=new THREE.BufferGeometry().setFromPoints(Array.from({length:81},(_,i)=>{
    const a=Math.PI*i/80, r=radius*1.32*Math.sin(a)**2;
    return new THREE.Vector3(r*Math.sin(a),r*Math.cos(a),0);
  }));
  const glow=new THREE.LineBasicMaterial({color:0x82eaff,transparent:true,depthWrite:false,blending:THREE.AdditiveBlending});
  for(let i=0;i<8;i++){
    const line=new THREE.Line(curve,glow);
    line.rotation.y=i*Math.PI/4;
    field.add(line);
  }
  root.add(field);
  return {root,update(t){
    field.rotation.set(.34,t*.19,.48);
    glow.opacity=.13+.06*Math.sin(t*2.2);
    lattice.rotation.set(.35*Math.sin(t*.27),t*.19,t*.07);
    lines.material.opacity=.10+.035*Math.sin(t*1.7);
    rings[0].rotation.z=.38+.13*Math.sin(t*.28);
    rings[1].rotation.z=-.55+.11*Math.cos(t*.31);
  }};
}
