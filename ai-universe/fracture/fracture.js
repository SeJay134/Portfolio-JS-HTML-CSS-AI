import * as THREE from 'three';

// Normalized screen coordinates. The opening and the solid surround share the
// same jagged edge; the latter writes depth so nearer objects can cross it.
export function fractureOutline(count=80) {
  return Array.from({length:count},(_,i)=>{
    const a=i*2*Math.PI/count;
    const jag=1+.052*Math.sin(i*.71)+.034*Math.sin(i*1.31)+.018*Math.cos(i*2.47);
    const x=Math.cos(a),y=Math.sin(a);
    const bias=1+.14*Math.sin(a*3+.7)+.09*Math.cos(a*2-1.1)+.075*Math.sin(a*5+.4);
    const inner=[x*.92*jag*bias+.045,y*.87*jag*bias-.025];
    const k=1.35/Math.max(Math.abs(x),Math.abs(y));
    return {inner,outer:[x*k,y*k]};
  });
}
function ringGeometry(outline, wall=false, solid=false) {
  const pos=[],colors=[];
  const put=(p,z,c,alpha=1)=>{pos.push(p[0],p[1],z);colors.push(c.r,c.g,c.b,alpha);};
  const mix=(p,q,t)=>[p[0]+(q[0]-p[0])*t,p[1]+(q[1]-p[1])*t];
  const outer=new THREE.Color(0x080b18), rim=new THREE.Color(0x98dfff), back=new THREE.Color(0x0d1630);
  for(let i=0;i<outline.length;i++){
    const a=outline[i],b=outline[(i+1)%outline.length];
    const tint=.5+.5*Math.sin(i*2.4);
    const edge=wall ? outer.clone().lerp(rim,.23+.68*tint) : outer;
    if(solid){
      // A few disconnected, fully opaque slabs provide true depth occlusion.
      if(Math.sin(i*.31+1.4)+.4*Math.sin(i*.91)<.12)continue;
      const a0=mix(a.inner,a.outer,.55+.12*Math.sin(i*.8)),b0=mix(b.inner,b.outer,.55+.12*Math.sin((i+1)*.8));
      put(a0,-.025,outer);put(a.outer,-.025,outer);put(b.outer,-.025,outer);
      put(a0,-.025,outer);put(b.outer,-.025,outer);put(b0,-.025,outer);
    }else if(wall){
      // Offset the rear lip laterally so even a front view shows the cut.
      const lip=p=>[p[0]*.991+.003,p[1]*.991-.004];
      const u=lip(a.inner),v=lip(b.inner);
      put(a.inner,0,edge,.82);put(b.inner,0,edge,.82);put(v,-.13,back,.72);
      put(a.inner,0,edge,.82);put(v,-.13,back,.72);put(u,-.13,back,.72);
    }else{
      const steps=[0,.12,.31,.59,1],alpha=[.48,.61,.76,.90,1];
      for(let j=0;j<steps.length-1;j++){
        const r=steps[j],s=steps[j+1],c=edge.clone().lerp(outer,r),d=edge.clone().lerp(outer,s);
        const a0=mix(a.inner,a.outer,r),a1=mix(a.inner,a.outer,s);
        const b0=mix(b.inner,b.outer,r),b1=mix(b.inner,b.outer,s);
        put(a0,0,c,alpha[j]);put(a1,0,d,alpha[j+1]);put(b1,0,d,alpha[j+1]);
        put(a0,0,c,alpha[j]);put(b1,0,d,alpha[j+1]);put(b0,0,c,alpha[j]);
      }
    }
  }
  const geo=new THREE.BufferGeometry();
  geo.setAttribute('position',new THREE.Float32BufferAttribute(pos,3));
  geo.setAttribute('color',new THREE.Float32BufferAttribute(colors,4));
  geo.computeVertexNormals();
  return geo;
}
function makeShardGeometry(i){
  const shape=new THREE.Shape();
  shape.moveTo(-.50,-.35);shape.lineTo(.52,-.17+.12*Math.sin(i*2));
  shape.lineTo(.08+.22*Math.sin(i),.56);shape.lineTo(-.25-.12*Math.cos(i),.18);shape.closePath();
  const geo=new THREE.ExtrudeGeometry(shape,{depth:.12,bevelEnabled:true,bevelThickness:.035,bevelSize:.025,bevelSegments:1,steps:1});
  geo.center();return geo;
}
export function createFracture(camera){
  const outline=fractureOutline();
  const layer=new THREE.Group();
  camera.add(layer);
  const face=new THREE.Mesh(ringGeometry(outline),new THREE.MeshBasicMaterial({vertexColors:true,side:THREE.DoubleSide,transparent:true,depthWrite:false}));
  const wall=new THREE.Mesh(ringGeometry(outline,true),new THREE.MeshBasicMaterial({vertexColors:true,side:THREE.DoubleSide,transparent:true,depthWrite:false}));
  const edgePoints=[];
  for(let i=0;i<outline.length;i++)if(Math.sin(i*1.73)>.44){edgePoints.push(new THREE.Vector3(...outline[i].inner,.015),new THREE.Vector3(...outline[(i+1)%outline.length].inner,.015));}
  const edge=new THREE.LineSegments(new THREE.BufferGeometry().setFromPoints(edgePoints),new THREE.LineBasicMaterial({color:0xd2f6ff,transparent:true,opacity:.76,depthWrite:false}));
  const slabs=new THREE.Mesh(ringGeometry(outline,false,true),new THREE.MeshBasicMaterial({vertexColors:true,side:THREE.DoubleSide}));
  layer.add(slabs,face,wall,edge);
  // Fold independent triangular panes toward the viewer along their outer hinges.
  const panes=[], highlights=[], shadows=[], shade=[];
  for(let i=2;i<outline.length;i+=5+(i%3)){
    const a=outline[i].inner,b=outline[(i+2)%outline.length].inner;
    const lift=.42+.48*(.5+.5*Math.sin(i*3.2));
    const u=[a[0]*1.095,a[1]*1.095,.04];
    const v=[b[0]*1.095,b[1]*1.095,.04];
    const tip=[a[0]*.96+(b[0]-a[0])*.31,a[1]*.96+(b[1]-a[1])*.31,lift];
    panes.push(...u,...v,...tip);
    highlights.push(...u,...tip,...tip,...v);
    // Contact shadow with a feathered penumbra displaced from the key light.
    const center=[(u[0]+v[0]+tip[0])/3+.024,(u[1]+v[1]+tip[1])/3-.032];
    const tri=[u,v,tip];
    for(let j=0;j<3;j++){
      shadows.push(...center,.018);
      for(const q of [tri[j],tri[(j+1)%3]])
        shadows.push(center[0]+1.55*(q[0]-center[0]+.024),center[1]+1.55*(q[1]-center[1]-.032),.018);
      shade.push(0,0,0,.96, 0,0,0,.04, 0,0,0,.04);
    }
  }
  const geometry=values=>{
    const g=new THREE.BufferGeometry();
    g.setAttribute('position',new THREE.Float32BufferAttribute(values,3));
    return g;
  };
  const folded=geometry(panes);
  folded.computeVertexNormals();
  const glass=new THREE.Mesh(folded,new THREE.MeshPhysicalMaterial({
    color:0xb9d7ff,transmission:.68,thickness:.26,ior:1.48,roughness:.1,
    clearcoat:1,side:THREE.DoubleSide,depthWrite:false,envMapIntensity:1.3
  }));
  glass.name='Folded glass';
  const shadowGeometry=geometry(shadows);
  shadowGeometry.setAttribute('color',new THREE.Float32BufferAttribute(shade,4));
  const shadow=new THREE.Mesh(shadowGeometry,new THREE.MeshBasicMaterial({
    vertexColors:true,side:THREE.DoubleSide,transparent:true,depthWrite:false
  }));
  shadow.name='Pane shadows';
  const glints=new THREE.LineSegments(geometry(highlights),new THREE.LineBasicMaterial({
    color:0xc4ecff,transparent:true,opacity:.49,depthWrite:false,blending:THREE.AdditiveBlending
  }));
  layer.add(glass,shadow,glints);
  // Angular hairline cracks extend away from the aperture into the page.
  const cracks=[];
  for(let i=1;i<outline.length;i+=6){
    const [x,y]=outline[i].inner;
    let prev=new THREE.Vector3(x,y,.035);
    for(let j=1;j<=7;j++){
      const t=j*.073, bend=.034*Math.sin(i*7+j*4.3)+.12*t*Math.cos(i);
      const next=new THREE.Vector3(x*(1+t)-y*bend,y*(1+t)+x*bend,.035);
      cracks.push(prev,next);
      if(j===1||j===3){
        const sign=j===1?1:-1;
        const fork=next.clone().add(new THREE.Vector3(.05*x-sign*.067*y,.05*y+sign*.067*x,0));
        cracks.push(next,fork,fork,fork.clone().add(new THREE.Vector3(.085*x,.085*y,0)));
      }
      prev=next;
    }
  }
  const fissures=new THREE.LineSegments(new THREE.BufferGeometry().setFromPoints(cracks),
    new THREE.LineBasicMaterial({color:0xa7daff,blending:THREE.AdditiveBlending,transparent:true,opacity:.54,depthWrite:false}));
  layer.add(fissures);
  const shards=new THREE.Group();camera.add(shards);
  const geometries=[0,1,2].map(makeShardGeometry);
  const materials=[0xbdeaff,0x94bdff,0xcbbdff].map(color=>
    new THREE.MeshPhysicalMaterial({color,transmission:.76,thickness:.18,ior:1.5,
      depthWrite:false,side:THREE.DoubleSide,roughness:.08,clearcoat:1,
      metalness:.14,envMapIntensity:1.6,flatShading:true}));
  const debris=Array.from({length:10},(_,i)=>{
    const a=i*2.399963;
    const mesh=new THREE.Mesh(geometries[i%3],materials[i%3]);
    const bevel=new THREE.LineSegments(new THREE.EdgesGeometry(mesh.geometry,32),
      new THREE.LineBasicMaterial({color:0xc8edff,transparent:true,opacity:.47,depthWrite:false}));
    mesh.add(bevel);
    shards.add(mesh);
    const s=i%4===0?.48+.16*Math.sin(i):.14+.17*(.5+.5*Math.cos(i*3.7));
    mesh.name='Floating glass';
    mesh.scale.setScalar(s*(i%4===0?2.3:2.7));
    return {mesh,a,i,s,rad:.965+.11*Math.sin(i*4.2),depth:2.8*Math.sin(i*2.8)+.35};
  });
  // Point particles follow the fracture edge rather than filling the text area.
  const dustCount=125,positions=new Float32Array(dustCount*3);
  const dustGeo=new THREE.BufferGeometry();
  dustGeo.setAttribute('position',new THREE.BufferAttribute(positions,3).setUsage(THREE.DynamicDrawUsage));
  const dust=new THREE.Points(dustGeo,new THREE.PointsMaterial({color:0x9fbaff,size:.024,transparent:true,opacity:.62,depthWrite:false,blending:THREE.AdditiveBlending}));
  dust.frustumCulled=false;shards.add(dust);
  const microCount=68;
  const micro=new THREE.InstancedMesh(geometries[0],new THREE.MeshStandardMaterial({color:0x9bceff,transparent:true,opacity:.38,depthWrite:false}),microCount);
  micro.instanceMatrix.setUsage(THREE.DynamicDrawUsage);micro.frustumCulled=false;shards.add(micro);
  const dummy=new THREE.Object3D();
  const edgeAt=a=>outline[Math.floor(((a%(2*Math.PI)+2*Math.PI)%(2*Math.PI))/(2*Math.PI)*outline.length)].inner;
  let w=1,h=1,depth=12,centerX=0;
  return {
    resize(distance,offset=0,wide=false){
      // Keep even the nearest debris behind the full orbital envelope.
      depth=distance+12;
      h=depth*Math.tan(THREE.MathUtils.degToRad(camera.fov/2));w=h*camera.aspect*(wide ? .72 : 1);
      centerX=offset*.90;layer.position.set(centerX,0,-depth);layer.scale.set(w,h,1);
      layer.updateMatrix();
    },
    update(t,px,py){
      fissures.material.opacity=.46+.09*Math.sin(t*.63);
      edge.material.opacity=.47+.13*Math.sin(t*.8);
      for(const d of debris){
        const {mesh,a,i,rad}=d;
        const f=rad+.065*Math.sin(t*.27+i);
        const [ex,ey]=edgeAt(a);
        mesh.position.set(centerX+ex*w*f+px*.14,ey*h*f+py*.12,-depth+d.depth+.35*Math.sin(t*.27+i));
        mesh.rotation.set(i*.63+t*(.09+i%3*.02),i*.38+t*.11,i*.57+t*.065);
      }
      for(let i=0;i<microCount;i++){
        const a=i*2.399963,[ex,ey]=edgeAt(a);
        const r=.94+.23*(.5+.5*Math.sin(i*3.73))+.025*Math.sin(t*.35+i);
        const z=-depth+3.5*Math.sin(i*2.31)+.20*Math.cos(t*.3+i);
        const size=.027+.105*Math.pow(.5+.5*Math.cos(i*5.31),2);
        dummy.position.set(centerX+ex*w*r+px*.10,ey*h*r+py*.08,z);
        dummy.rotation.set(i*.51+t*.12,i*.78+t*.08,i*.29-t*.09);
        dummy.scale.setScalar(size);dummy.updateMatrix();
        micro.setMatrixAt(i,dummy.matrix);
      }
      micro.instanceMatrix.needsUpdate=true;
      const attr=dustGeo.attributes.position;
      for(let i=0;i<dustCount;i++){
        const a=i*2.399963;
        const [ex,ey]=edgeAt(a);
        const r=.74+.46*(.5+.5*Math.sin(i*3.1+t*.24));
        attr.setXYZ(i,centerX+ex*w*r+px*.08,ey*h*r+py*.06,-depth+3.5*Math.sin(i*2.5+t*.15));
      }
      attr.needsUpdate=true;
    }
  };
}
