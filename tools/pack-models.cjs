// Optional post-export step. Run from the site root with Node 18+.
'use strict';
const fs=require('node:fs'),z=require('node:zlib'),vm=require('node:vm');
const arrays={Float32Array,Uint16Array,Int8Array,Uint8Array};
function pack(doc){
  const data=structuredClone(doc), chunks=[];
  let offset=0;
  for(const {data:g} of data.geometries)for(const attr of [...Object.values(g.attributes),g.index]){
    if(!attr||!arrays[attr.type])throw Error('Unsupported geometry attribute');
    const buffer=Buffer.from(new arrays[attr.type](attr.array).buffer);
    const pad=(-buffer.length)&3;
    chunks.push(buffer,Buffer.alloc(pad));
    attr.array=[offset,attr.array.length];
    offset+=buffer.length+pad;
  }
  const header=Buffer.from(JSON.stringify(data)),prefix=Buffer.alloc(4);
  prefix.writeUInt32LE(header.length);
  const bytes=Buffer.concat([prefix,header,Buffer.alloc((-header.length)&3),...chunks]);
  return z.deflateSync(bytes,{level:9}).toString('base64');
}

function convert(value){
  if(typeof value==='object')return pack(value);
  const raw=z.inflateSync(Buffer.from(value,'base64'));
  // The original exporters use deflated JSON. Skip files already in binary form.
  const length=raw.readUInt32LE(0);
  if(length<=raw.length-4&&raw[4]===123)return value;
  return pack(JSON.parse(raw));
}

function update(path,transform){
  const source=fs.readFileSync(path,'utf8'),window={};
  vm.runInNewContext(source,{window});
  transform(window);
  const output=Object.entries(window).map(([key,value])=>'window.'+key+'='+JSON.stringify(value)+';\n').join('');
  if(source!==output){
    fs.writeFileSync(path,output);
    console.log(path, Buffer.byteLength(source),'->',Buffer.byteLength(output));
  }
}
update('cabinet-model.js',w=>w.CET_CABINET_MODEL.model=convert(w.CET_CABINET_MODEL.model));
update('assets/study-desk-model.js',w=>w.CET_DESK_MODEL=convert(w.CET_DESK_MODEL));
update('assets/bedside-model.js',w=>w.CET_BEDSIDE_MODEL.model=convert(w.CET_BEDSIDE_MODEL.model));
update('assets/wardrobe-model.js',w=>w.CET_WARDROBE_MODEL=convert(w.CET_WARDROBE_MODEL));
update('assets/room-surface-finishes.js',w=>{
  const maps=w.CET_ROOM_SURFACE_FINISHES;
  delete maps.linoleum;
  if(Array.isArray(maps.plaster))maps.plaster=maps.plaster[1];
});
update('assets/bedroom-data.js',w=>{
  const room=w.CET_BEDROOM_DATA;
  room.groups=room.groups.filter(g=>!['Graphite','Clear glass','Brushed bronze','Curtain','Curtain.001'].includes(g.name)
    && !['bed','chair'].includes(g.layoutItem)&&!g.name.startsWith('Entry '));
});
