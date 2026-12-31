// Build a self-contained static preview without exposing the full node_modules tree.
import { mkdir, cp, readFile, writeFile, rm } from 'node:fs/promises';
const out = new URL('../dist/', import.meta.url);
const root = new URL('../', import.meta.url);
await rm(out,{recursive:true,force:true});
await mkdir(out,{recursive:true});
for (const name of ['animations','config','core','environment','fracture','interactions','materials','planets','scene','styles','typography','assets','index.js']) {
  await cp(new URL(name,root),new URL(name,out),{recursive:true});
}
await mkdir(new URL('vendor/three/build/',out),{recursive:true});
await cp(new URL('node_modules/three/build/',root),new URL('vendor/three/build/',out),{recursive:true});
await mkdir(new URL('vendor/three/examples/jsm/environments/',out),{recursive:true});
await cp(new URL('node_modules/three/examples/jsm/environments/RoomEnvironment.js',root),new URL('vendor/three/examples/jsm/environments/RoomEnvironment.js',out));
for (const path of ['loaders/FontLoader.js','geometries/TextGeometry.js']) {
  await mkdir(new URL('vendor/three/examples/jsm/'+path.split('/')[0]+'/',out),{recursive:true});
  await cp(new URL('node_modules/three/examples/jsm/'+path,root),new URL('vendor/three/examples/jsm/'+path,out));
}
await cp(new URL('node_modules/three/LICENSE',root),new URL('vendor/three/LICENSE',out));
const html = (await readFile(new URL('index.html',root),'utf8')).replaceAll('./node_modules/three/','./vendor/three/');
await writeFile(new URL('index.html',out),html);
console.log('Static AI Universe preview built in dist/');
