// STAR extension with lossless metadata and separate binary spectral arrays.
const arrays=["x","y","imag"];
function encode(v){return encodeURIComponent(JSON.stringify(v));}
function decode(v){return JSON.parse(decodeURIComponent(v));}
export function pack(project,workspace=null){
 let chunks=[],offset=0;
 function store(a){let b=new Uint8Array(a.length*8),d=new DataView(b.buffer);a.forEach((v,i)=>{if(!Number.isFinite(v))throw Error("Nonfinite spectral value");d.setFloat64(i*8,v,true);});let ref={offset,count:a.length};offset+=b.length;chunks.push(b);return ref;}
 let metadata=project.map(s=>{let m={...s};for(let k of arrays)if(s[k])m[k]=store(s[k]);if(s.fid)m.fid={...s.fid,re:store(s.fid.re),im:store(s.fid.im)};if(s.matrix)m.matrix={x:store(s.matrix.x),y:store(s.matrix.y),z:s.matrix.z.map(store)};return m;});
 let lines=["data_shiftlab","save_nef_nmr_meta_data","_nef_nmr_meta_data.sf_category nef_nmr_meta_data","_nef_nmr_meta_data.sf_framecode nef_nmr_meta_data","_nef_nmr_meta_data.format_name nmr_exchange_format","_nef_nmr_meta_data.format_version 1.1","_nef_nmr_meta_data.program_name ShiftLab","save_","save_shiftlab_project","_shiftlab_project.sf_category shiftlab_project","_shiftlab_project.sf_framecode shiftlab_project","_shiftlab_project.version 2","_shiftlab_project.metadata "+encode(metadata),...(workspace?["_shiftlab_project.workspace "+encode(workspace)]:[]),"save_",""];
 let header=new TextEncoder().encode(lines.join("\n")),out=new Uint8Array(8+header.length+offset),d=new DataView(out.buffer);out.set([83,76,78,50]);d.setUint32(4,header.length,true);out.set(header,8);let pos=8+header.length;for(let b of chunks){out.set(b,pos);pos+=b.length;}return out;
}
export function unpack(buf){let b=new Uint8Array(buf),d=new DataView(b.buffer,b.byteOffset,b.byteLength);if(b.length<8||String.fromCharCode(...b.slice(0,4))!=="SLN2")throw Error("Not a ShiftLab v2 archive");let len=d.getUint32(4,true),start=8+len;if(start>b.length)throw Error("Truncated header");let nef=new TextDecoder().decode(b.slice(8,start)),m=nef.match(/^_shiftlab_project\.metadata (\S+)$/m);if(!m)throw Error("Missing project metadata");let list=decode(m[1]);if(!Array.isArray(list))throw Error("Invalid project");
 function read(ref){let {offset,count}=ref;if(!Number.isSafeInteger(offset)||!Number.isSafeInteger(count)||offset<0||count<0||offset%8||offset+count*8>b.length-start)throw Error("Invalid binary array bounds");return Array.from({length:count},(_,i)=>d.getFloat64(start+offset+i*8,true));}
 return list.map(s=>{for(let k of arrays)if(s[k])s[k]=read(s[k]);if(s.fid){s.fid.re=read(s.fid.re);s.fid.im=read(s.fid.im);}if(s.matrix){s.matrix.x=read(s.matrix.x);s.matrix.y=read(s.matrix.y);s.matrix.z=s.matrix.z.map(read);}return s;});
}
export function archiveNEF(buf){let b=new Uint8Array(buf),n=new DataView(b.buffer,b.byteOffset,b.byteLength).getUint32(4,true);return new TextDecoder().decode(b.slice(8,8+n));}

export function unpackWorkspace(buf){let spectra=unpack(buf),m=archiveNEF(buf).match(/^_shiftlab_project\.workspace (\S+)$/m),w=m?decode(m[1]):{};return {spectra,workspace:{name:typeof w.name==="string"?w.name:"Untitled project",notes:typeof w.notes==="string"?w.notes:"",active:Number.isInteger(w.active)&&w.active>=0&&w.active<spectra.length?w.active:(spectra.length?0:-1),pinned:Array.isArray(w.pinned)?[...new Set(w.pinned.filter(i=>Number.isInteger(i)&&i>=0&&i<spectra.length))]:[],overlay:!!w.overlay}};}
