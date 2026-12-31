import * as THREE from 'three';

const tau=Math.PI*2;
const rand=i=>THREE.MathUtils.euclideanModulo(Math.sin(i*78.233+4.17)*43758.5453,1);
export function fractureOutline(count=80){
  return Array.from({length:count},(_,i)=>{
    const a=tau*(i+ .86*(rand(i)-.5))/count;
    const x=Math.cos(a),y=Math.sin(a);
    const notch=(center,width)=>Math.max(0,1-Math.abs(Math.atan2(Math.sin(a-center),Math.cos(a-center)))/width);
    const r=.91+.06*Math.cos(3*a+.8)+.046*Math.sin(7*a)+.036*Math.cos(11*a)
      +.044*(rand(i+81)-.5)+.042*Math.sin(2*a-.6)
      -.085*notch(1.25,.31)+.112*notch(3.18,.23)-.075*notch(4.97,.36)+.107*notch(2.48,.39)-.054*notch(2.48,.11)-.12*notch(5.75,.08)
      +.21*notch(.42,.12)+.17*notch(3.84,.19);
    const k=1.43/Math.max(Math.abs(x),Math.abs(y));
    return {inner:[x*r+.038,y*r*.94-.024],outer:[x*k,y*k]};
  });
}

function geometry(points,alpha){
  const g=new THREE.BufferGeometry();
  g.setAttribute('position',new THREE.Float32BufferAttribute(points,3));
  if(alpha)g.setAttribute('strength',new THREE.Float32BufferAttribute(alpha,1));
  g.computeVertexNormals();
  return g;
}

// Join both faces with a chipped bevel. Shared endpoints keep the cut watertight.
function cut(outline){
  const shell=[],facets=[],shade=[],alpha=[];
  const strip=(list,a,b,c,d)=>list.push(...a,...b,...c,...a,...c,...d);
  const rows=outline.map(({inner:[x,y],outer},i)=>{
    const k=.949+.049*rand(i+155);
    return [[...outer,0],[x,y,0],[x*k+.009*(rand(i)-.5),y*k,-.037-.034*rand(i+16)],
      [x*.967,y*.967,-.107],[x*.958,y*.958,-.154]];
  });
  rows.forEach((a,i)=>{
    const b=rows[(i+1)%rows.length];
    for(let j=0;j<4;j++)strip(j===0?shell:facets,a[j],b[j],b[j+1],a[j+1]);
    const fade=p=>[p[0]*.88,p[1]*.88,p[2]];
    strip(shade,a[4],b[4],fade(b[4]),fade(a[4]));
    alpha.push(.68,.68,0,.68,0,0);
  });
  return [geometry(shell),geometry(facets),geometry(shade,alpha)];
}

function cracks(outline){
  const points=[],alpha=[];
  function branch(x,y,a,width,n,seed){
    for(let j=0;j<n;j++){
      const t=j/n, s=seed+j*7;
      const dir=a+(rand(s)-.5)*.88;
      const len=(.019+.058*rand(s+1))*(n<6?.62:1);
      const u=Math.cos(dir),v=Math.sin(dir);
      const X=x+u*len,Y=y+v*len;
      const h=width*(1-t),k=width*(1-t-1/n);
      const A=[x-v*h,y+u*h,.002],B=[x+v*h,y-u*h,.002];
      const C=[X+v*k,Y-u*k,.002],D=[X-v*k,Y+u*k,.002];
      points.push(...A,...B,...C,...A,...C,...D);
      const intensity=(.36+.45*rand(s+2))*(1-t);
      alpha.push(intensity,intensity,intensity*.7,intensity,intensity*.7,intensity*.7);
      if(n>=6&&rand(s+3)>.69)branch(X,Y,dir+(rand(s+4)>.5?1:-1)*.79,width*.54,4,s+324);
      x=X;y=Y;
    }
  }
  outline.forEach(({inner:[x,y]},i)=>{
    if(rand(231+i)>.69)branch(x,y,Math.atan2(y,x)+rand(i)-.5,.0017+.002*rand(i+71),3+Math.floor(rand(i+47)**2*14),i*14);
  });
  return geometry(points,alpha);
}

function shard(i){
  const contour=new THREE.Shape();
  const count=4+i%4;
  for(let j=0;j<count;j++){
    const a=tau*(j+.4*rand(i+j))/count,r=.28+.32*rand(i*13+j);
    contour[j?'lineTo':'moveTo'](r*Math.cos(a),r*Math.sin(a)*(.46+.5*rand(i)));
  }
  contour.closePath();
  const g=new THREE.ExtrudeGeometry(contour,{depth:.055+.15*rand(i+4),bevelThickness:.018,bevelSize:.018,bevelSegments:1,steps:1});
  return g.center();
}

export function createFracture(camera){
  const outline=fractureOutline(137);
  const root=new THREE.Group(),layer=new THREE.Group();
  camera.add(root);root.add(layer);
  const viewport=new THREE.Vector2();
  const frame={value:null},time={value:0},power={value:1};
  const centers=Array.from({length:7},()=>new THREE.Vector3());
  const colors=centers.map(()=>new THREE.Color(0));
  function glass(amount){
    const material=new THREE.ShaderMaterial({
      side:THREE.DoubleSide,transparent:true,depthWrite:false,depthTest:false,
      uniforms:{frame,viewport:{value:viewport},time,power,amount:{value:amount},
        centers:{value:centers},tints:{value:colors}},
      vertexShader:`
        varying vec3 N;
        varying float cavity;
        void main(){
          cavity=clamp(-position.z*6.49,0.,1.);
          N=normalize(normalMatrix*normal);
          gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
        }`,
      fragmentShader:`
        uniform sampler2D frame;
        uniform vec2 viewport;
        uniform vec3 centers[7],tints[7];
        uniform float time,power,amount;
        varying vec3 N;
        varying float cavity;
        void main(){
          vec2 uv=gl_FragCoord.xy/viewport;

          vec3 n=normalize(N)*(gl_FrontFacing?1.:-1.);
          float rim=pow(1.-abs(n.z),2.);
          vec2 delta=n.xy*(.011+.014*rim)*amount;
          vec3 color=texture2D(frame,uv+delta).rgb;
          color.r=texture2D(frame,uv+delta*1.09).r;
          color.b=texture2D(frame,uv+delta*.91).b;
          vec3 reflection=vec3(0.);
          for(int i=0;i<7;i++){
            vec2 d=(uv-centers[i].xy)*vec2(viewport.x/viewport.y,1.);
            float dist=length(d)/max(.01,centers[i].z);
            reflection+=tints[i]*exp(-dist*1.18)*(i==0?power*.8:1.35+1.7*exp(-dist*dist*2.));
          }
          float glint=pow(max(0.,dot(n,normalize(vec3(-.62,.58+.14*sin(time*.49),.55)))),16.);
          float streak=pow(max(0.,dot(n,normalize(vec3(.71,-.42,.49)))),26.);
          color=color*.85+vec3(.033,.046,.061)+reflection*(.26+rim)
            +vec3(.86,.94,1.)*(glint+.76*streak)*(.72+.28*power);
          if(amount>.99){
            float lip=1.-smoothstep(.0,.3,cavity);
            vec3 stone=vec3(.085,.119,.185)+vec3(.13,.17,.24)*lip;
            color=mix(stone,color,.19)+reflection*(.18+.33*rim)
              +vec3(.76,.88,1.)*(glint+.56*streak);
            color*=1.-.62*smoothstep(.4,1.,cavity);
            gl_FragColor=vec4(color,.98-.14*cavity);
            return;
          }
          gl_FragColor=vec4(color,clamp(amount*(.47+.29*rim)+glint,.3,.60));
        }`
    });
    material.forceSinglePass=true;
    return material;
  }
  function mesh(parent,g,m,name,order){
    const obj=new THREE.Mesh(g,m);
    obj.name=name;obj.renderOrder=order;parent.add(obj);return obj;
  }
  const [skin,wall,shade]=cut(outline);
  mesh(layer,shade,new THREE.ShaderMaterial({
    transparent:true,side:THREE.DoubleSide,depthWrite:false,depthTest:false,
    vertexShader:`attribute float strength; varying float a;
      void main(){a=strength;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
    fragmentShader:`varying float a;void main(){gl_FragColor=vec4(.004,.008,.025,a*a*1.45);}`
  }),'Contact shadow',2);
  // Seal the aperture after the entire world, including transparent labels.
  const slab=mesh(layer,skin,new THREE.ShaderMaterial({
    transparent:true,side:THREE.DoubleSide,depthWrite:false,depthTest:false,
    vertexShader:`void main(){gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
    fragmentShader:`void main(){gl_FragColor=vec4(.045,.066,.099,1.);}`
  }),'Opaque screen',1);
  const probe=new THREE.Raycaster();
  probe.layers.set(1);
  mesh(layer,wall,glass(1),'Cut facets',2);
  mesh(layer,cracks(outline),new THREE.ShaderMaterial({
    transparent:true,side:THREE.DoubleSide,depthWrite:false,depthTest:false,
    vertexShader:`attribute float strength; varying float a;
      void main(){a=strength;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
    fragmentShader:`varying float a;void main(){gl_FragColor=vec4(.79,.84,.9,a*.72);}`
  }),'Fissures',3);
  const chips=Array.from({length:10},(_,i)=>{
    const obj=mesh(root,shard(i),glass(.52+.44*rand(i)),'Floating glass',5);
    const anchor=outline[(i*53+13)%outline.length].inner;
    return {obj,anchor,near:.57+.38*rand(i+90),size:i%3===0?.18:.047+.07*rand(i)};
  });
  const dust=new THREE.Points(new THREE.BufferGeometry(),new THREE.PointsMaterial({
    color:0xd9efff,size:.009,transparent:true,opacity:.55,depthWrite:false,depthTest:false
  }));
  const positions=new THREE.BufferAttribute(new Float32Array(110*3),3).setUsage(THREE.DynamicDrawUsage);
  dust.geometry.setAttribute('position',positions);
  const grit=new THREE.InstancedMesh(shard(11),new THREE.MeshBasicMaterial({
    color:0xd9ecff,transparent:true,opacity:.31,depthWrite:false,depthTest:false
  }),57);
  grit.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  dust.frustumCulled=grit.frustumCulled=false;
  root.add(dust,grit);
  root.traverse(o=>o.layers.set(1));
  const dummy=new THREE.Object3D(),pos=new THREE.Vector3();
  let w=1,h=1,depth=3;
  return {
    occludes(ray){
      probe.ray.copy(ray);
      return probe.intersectObject(slab,false).length>0;
    },
    resize(distance,offset=0,wide=false){
      depth=Math.min(3.2,distance*.24);
      h=depth*Math.tan(camera.fov*Math.PI/360);
      w=h*camera.aspect*(wide?.72:1);
      layer.scale.set(w,h,1);
      layer.position.set(offset,0,-depth);
    },
    update(t,px,py){
      time.value=t;
      for(const [i,{obj,anchor:[x,y],near,size}] of chips.entries()){
        const z=near+.02*Math.sin(i+t*.32);
        const r=.99+.046*Math.cos(i+t*.19);
        obj.position.set(w*z*(x*r+px*.026*(1-z)),h*z*(y*r-py*.026*(1-z)),-depth*z);
        obj.scale.setScalar(Math.min(w,h)*size*z);
        obj.rotation.set(i+t*.13,i*.73+t*(.08+.07*rand(i)),i*2.16-t*.06);
      }
      for(let i=0;i<positions.count;i++){
        const [x,y]=outline[(37*i+7)%outline.length].inner;
        const z=.65+.34*rand(i),r=.94+.15*rand(72+i)+.028*Math.sin(i+t*.35);
        const X=w*z*(x*r+px*.018*(1-z)),Y=h*z*(y*r-py*.018*(1-z));
        positions.setXYZ(i,X,Y,-depth*z);
        if(i<grit.count){
          dummy.position.set(X,Y,-depth*z);
          dummy.rotation.set(i+t*.11,2*i-t*.17,i*3.1);
          dummy.scale.setScalar((.009+.041*rand(i+81))*z*Math.min(w,h));
          dummy.updateMatrix();grit.setMatrixAt(i,dummy.matrix);
        }
      }
      positions.needsUpdate=grit.instanceMatrix.needsUpdate=true;
    },
    // Copy the completed color buffer once, including transparent planets.
    composite(renderer,scene,planets,brightness){
      renderer.getDrawingBufferSize(viewport);
      if(frame.value?.image.width!==viewport.x||frame.value.image.height!==viewport.y){
        frame.value?.dispose();
        frame.value=new THREE.FramebufferTexture(viewport.x,viewport.y);
        frame.value.minFilter=frame.value.magFilter=THREE.LinearFilter;
        renderer.initTexture(frame.value);
      }
      renderer.copyFramebufferToTexture(frame.value);
      power.value=brightness;
      planets.forEach(({group,spec},i)=>{
        group.getWorldPosition(pos).project(camera);
        centers[i].set(.5+.5*pos.x,.5+.5*pos.y,i===0?.29:.12+.038*group.scale.x);
        colors[i].setHex(spec.color);
      });
      const mask=camera.layers.mask,clear=renderer.autoClear;
      try{
        renderer.autoClear=false;
        camera.layers.set(1);
        renderer.render(scene,camera);
      }finally{
        camera.layers.mask=mask;renderer.autoClear=clear;
      }
    },
    dispose(){frame.value?.dispose();}
  };
}
