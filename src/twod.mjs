import {params} from "./formats.mjs";
// Bruker processed 2rr uses XDIM-sized submatrices, padded at edges.
export function bruker2rr(buffer,procs,proc2s){
 const a=params(procs),b=params(proc2s),nx=Number(a.SI),ny=Number(b.SI),tx=Number(a.XDIM),ty=Number(b.XDIM);
 if(![nx,ny,tx,ty].every(v=>Number.isSafeInteger(v)&&v>0)||nx*ny>4194304)throw Error("Invalid or oversized 2D matrix");
 if(Number(a.DTYP??0)!==0)throw Error("Only int32 processed matrices supported");
 const bx=Math.ceil(nx/tx),by=Math.ceil(ny/ty),n=bx*by*tx*ty;
 if(!Number.isSafeInteger(n)||n*4>buffer.byteLength)throw Error("Truncated 2rr");
 const d=new DataView(buffer),little=Number(a.BYTORDP??0)===0,scale=2**Number(a.NC_proc??0);
 function axis(p,n){let sf=Number(p.SF),sw=Number(p.SW_p),off=Number(p.OFFSET);if(!(sf>0&&sw>0&&Number.isFinite(off)))throw Error("Invalid 2D axis");return Array.from({length:n},(_,i)=>off-i*sw/sf/n);}
 let z=Array.from({length:ny},(_,j)=>Array.from({length:nx},(_,i)=>d.getInt32(4*((Math.floor(j/ty)*bx+Math.floor(i/tx))*tx*ty+(j%ty)*tx+i%tx),little)*scale));
 return {x:axis(a,nx),y:axis(b,ny),z};
}
export function contours(m,level){
 const out=[],{x,y,z}=m;
 if(!Number.isFinite(level)||level===0)return out;
 for(let j=0;j<y.length-1;j++)for(let i=0;i<x.length-1;i++){
 let p=[[x[i],y[j],z[j][i]],[x[i+1],y[j],z[j][i+1]],[x[i+1],y[j+1],z[j+1][i+1]],[x[i],y[j+1],z[j+1][i]]],hits=[];
 for(let k=0;k<4;k++){let a=p[k],b=p[(k+1)%4];if((a[2]>=level)!==(b[2]>=level)){let t=(level-a[2])/(b[2]-a[2]);hits.push([k,[a[0]+t*(b[0]-a[0]),a[1]+t*(b[1]-a[1])]]);}}
 if(hits.length===2)out.push([hits[0][1],hits[1][1]]);
 else if(hits.length===4){let center=p.reduce((s,q)=>s+q[2],0)/4;let same=(center>=level)===(p[0][2]>=level);let pairs=same?[[0,1],[2,3]]:[[0,3],[1,2]];for(let [a,b] of pairs)out.push([hits[a][1],hits[b][1]]);}
 }return out;
}
export function pick2d(m,fraction=.1){let max=0;for(let row of m.z)for(let v of row)max=Math.max(max,Math.abs(v));let out=[];if(!max)return out;for(let j=1;j<m.y.length-1;j++)for(let i=1;i<m.x.length-1;i++){let v=m.z[j][i],a=Math.abs(v);if(a<max*fraction)continue;let peak=true;for(let dy=-1;dy<=1;dy++)for(let dx=-1;dx<=1;dx++)if((dx||dy)&&Math.abs(m.z[j+dy][i+dx])>=a)peak=false;if(peak)out.push({ppm:m.x[i],ppm2:m.y[j],height:v,assignment:""});}return out;}
export function projections(m){return {x:{x:m.x,y:m.x.map((_,i)=>m.z.reduce((s,r)=>s+r[i],0))},y:{x:m.y,y:m.z.map(r=>r.reduce((s,v)=>s+v,0))}};}
