import * as THREE from 'three';

// Deterministic, one-time CPU texture. No image downloads or per-frame noise passes.
function hash(x,y) {
  let n = Math.imul(x,374761393) + Math.imul(y,668265263);
  n = Math.imul(n ^ (n >>> 13),1274126177);
  return ((n ^ (n >>> 16)) >>> 0)/4294967295;
}
function noise(x,y) {
  const ix=Math.floor(x),iy=Math.floor(y);
  let u=x-ix,v=y-iy; u=u*u*(3-2*u);v=v*v*(3-2*v);
  const a=hash(ix,iy),b=hash(ix+1,iy),c=hash(ix,iy+1),d=hash(ix+1,iy+1);
  return (a+(b-a)*u)*(1-v)+(c+(d-c)*u)*v;
}
function cloud(x,y) {
  return .52*noise(x,y)+.26*noise(x*2.05+19,y*2.05-8)+.14*noise(x*4.1-11,y*4.1+5)+.08*noise(x*8.2,y*8.2);
}
export function createSkyTexture() {
  const canvas=document.createElement('canvas');
  canvas.width=896;canvas.height=640;
  const ctx=canvas.getContext('2d');
  const {width:w,height:h}=canvas;
  const img=ctx.createImageData(w,h);
  for(let y=0;y<h;y++)for(let x=0;x<w;x++){
    const u=x/w,v=y/h;
    const ridge=v-(.80-.60*u+.10*Math.sin(u*7));
    const n=cloud(u*7+1,v*7+2),detail=cloud(u*23-9,v*23+3);
    const lane=Math.exp(-ridge*ridge/ .035);
    const dust=Math.exp(-Math.pow((ridge+.025*Math.sin(u*15))/.035,2))*detail;
    const knots=Math.pow(Math.max(0,(n-.25)*1.6),2);
    const glow=lane*knots*(1-.55*dust);
    const warm=Math.exp(-((u-.76)*(u-.76)*13+(v-.38)*(v-.38)*18))*cloud(u*11+3,v*11+7);
    const cool=Math.exp(-((u-.55)*(u-.55)*10+(v-.57)*(v-.57)*16))*cloud(u*9-2,v*9+12);
    const core=lane*Math.pow(Math.max(0,(detail-.42)*2),3);
    const blue=cloud(u*5+30,v*5-7);
    const haze=.12*cloud(u*4,v*4);
    const k=(y*w+x)*4;
    img.data[k]=Math.min(255,4+glow*(56+94*(1-blue))+core*135+haze*17+warm*48+cool*8);
    img.data[k+1]=Math.min(255,7+glow*(36+81*blue)+core*95+haze*21+warm*21+cool*30);
    img.data[k+2]=Math.min(255,19+glow*(108+78*blue)+core*100+haze*36+warm*5+cool*72);
    img.data[k+3]=255;
  }
  ctx.putImageData(img,0,0);
  let seed=7221;
  const rand=()=>{seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296;};
  for(let i=0;i<1950;i++){
    const x=rand()*w,y=rand()*h;
    const ridge=y/h-(.77-.62*x/w+.08*Math.sin(x/w*8));
    if(rand()>.38+.60*Math.exp(-ridge*ridge/.025))continue;
    const bright=rand(),r=bright>.985?1.7:bright>.92?1:.43;
    ctx.fillStyle=bright>.9?'#fff2db':'#b4c9ff';
    ctx.globalAlpha=.17+bright*.68;
    if(bright>.985){
      const g=ctx.createRadialGradient(x,y,0,x,y,5);
      g.addColorStop(0,'rgba(200,216,255,.65)');g.addColorStop(1,'rgba(100,140,255,0)');
      ctx.fillStyle=g;ctx.fillRect(x-5,y-5,10,10);ctx.fillStyle='#ffffff';
    }
    ctx.beginPath();ctx.arc(x,y,r,0,Math.PI*2);ctx.fill();
  }
  ctx.globalAlpha=1;
  const texture=new THREE.CanvasTexture(canvas);
  texture.colorSpace=THREE.SRGBColorSpace;
  return texture;
}
export function createDeepSky(camera){
  const sky=new THREE.Mesh(new THREE.PlaneGeometry(1,1),new THREE.MeshBasicMaterial({
    map:createSkyTexture(),depthWrite:false,depthTest:false,toneMapped:false
  }));
  sky.position.z=-65;sky.renderOrder=-100;camera.add(sky);
  // A handful of quiet decorative constellation lines, separate from the galaxy texture.
  const pattern=[[-.9,.53],[-.76,.69],[-.61,.51],[-.65,.35],[-.49,.25],[.62,-.65],[.72,-.42],[.85,-.48],[.91,-.22]];
  const group=new THREE.Group();group.position.z=-54;camera.add(group);
  const pts=pattern.map(([x,y])=>new THREE.Vector3(x,y,0));
  const pairs=[0,1,1,2,2,3,3,4,5,6,6,7,7,8];
  const geometry=new THREE.BufferGeometry().setFromPoints(pairs.map(i=>pts[i]));
  group.add(new THREE.LineSegments(geometry,new THREE.LineBasicMaterial({color:0x8ba6e4,transparent:true,opacity:.075,depthWrite:false})));
  group.add(new THREE.Points(new THREE.BufferGeometry().setFromPoints(pts),new THREE.PointsMaterial({color:0xf2eaff,size:1.7,sizeAttenuation:false,transparent:true,opacity:.7,depthWrite:false})));
  let skyX=0, groupX=0;
  return {
    resize(center=.5){
      const h=2*65*Math.tan(THREE.MathUtils.degToRad(camera.fov/2)),w=h*camera.aspect;
      const width=Math.max(w,h*896/640)*1.12;
      skyX=(.5-center)*w;
      sky.scale.set(width,width*640/896,1);
      const ch=2*54*Math.tan(THREE.MathUtils.degToRad(camera.fov/2));
      groupX=(.5-center)*ch*camera.aspect;
      group.scale.set(ch*camera.aspect*.5,ch*.5,1);
    },
    update(x,y,t){sky.position.x=skyX+x*.8+Math.sin(t*.023)*.22;sky.position.y=y*.6;group.position.x=groupX-x*.65+Math.sin(t*.04)*.26;group.position.y=-y*.42;}
  };
}
