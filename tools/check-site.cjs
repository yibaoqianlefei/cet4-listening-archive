// Offline smoke check. Uses only Node's standard library and the site's own Three.js.
'use strict';
const fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict');
const {gzipSync}=require('node:zlib');

const html=fs.readFileSync('index.html','utf8');
const files=['index.html',...Array.from(html.matchAll(/(?:src|href)="([^"?]+)/g),m=>m[1])];
assert.equal(new Set(files).size,files.length,'Duplicate resource');
const context=vm.createContext({window:{},console,Blob,DecompressionStream,Response,TextDecoder,atob});
let raw=0,gzip=0;
for(const file of files){
  const data=fs.readFileSync(file);
  raw+=data.length;
  gzip+=gzipSync(data).length;
  if(!file.endsWith('.js'))continue;
  const script=new vm.Script(data.toString(),{filename:file});
  if(file.startsWith('vendor/')||file==='room-assets.js'||file==='cabinet-model.js'||
     /^assets\/(?:bauhaus-collection|bedside-model|study-desk-model|wardrobe-model)\.js$/.test(file))
    script.runInContext(context);
}
console.log({files:files.length,raw,gzip});
async function checkModels(w){
  const payloads=[w.CET_CABINET_MODEL.model,w.CET_DESK_MODEL,w.CET_BEDSIDE_MODEL.model,
    w.CET_WARDROBE_MODEL,w.CET_BAUHAUS_ASSETS.models];
  for(const payload of payloads){
    const root=await w.CET_ROOM_ASSETS.model(payload);
    const geometries=new Set();
    root.traverse(node=>{
      if(!node.isMesh||geometries.has(node.geometry))return;
      const g=node.geometry;
      geometries.add(g);
      g.computeBoundingBox();
      assert.ok(!g.boundingBox.isEmpty()&&g.boundingBox.min.toArray().concat(g.boundingBox.max.toArray()).every(Number.isFinite));
      assert.ok(g.index.array.every(i=>i<g.attributes.position.count),'Vertex index out of bounds');
    });
    assert.ok(geometries.size>0);
    console.log(root.name||root.type,geometries.size,'geometries');
  }
}
checkModels(context.window).catch(error=>{console.error(error);process.exitCode=1;});
