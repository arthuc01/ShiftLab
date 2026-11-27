import test from "node:test";import assert from "node:assert/strict";import {fft,process,demo,peaks,integrate} from "../src/nmr.mjs";import {xy,jcamp,brukerProcessed} from "../src/formats.mjs";
test("FFT roundtrip",()=>{let a=[1,2,3,4],b=[0,0,0,0];let [r,i]=fft(a,b),[x,y]=fft(r,i,true);assert.ok(x.every((v,j)=>Math.abs(v-a[j])<1e-10));assert.ok(y.every(v=>Math.abs(v)<1e-10));});
test("known positive frequency",()=>{let n=128,re=[],im=[];for(let i=0;i<n;i++){re.push(Math.cos(2*Math.PI*12*i/n));im.push(Math.sin(2*Math.PI*12*i/n));}let s=process({re,im,sw:128,mhz:1,center:0});assert.equal(s.x[s.y.indexOf(Math.max(...s.y))],12);});
test("demo resonances",()=>{let s=process(demo(),{size:16384}),p=peaks(s.x,s.y,.1);for(let v of [1.26,2.05,4.10])assert.ok(p.some(q=>Math.abs(q.ppm-v)<.04));});
test("partial integration",()=>{assert.equal(integrate([0,1,2],[1,1,1],.5,1.5),1);assert.equal(integrate([2,1,0],[1,1,1],.5,1.5),1);});
test("CSV",()=>assert.deepEqual(xy("ppm,intensity\n2,4\n1,3"),{x:[1,2],y:[3,4]}));
test("JCAMP pairs",()=>assert.deepEqual(jcamp("##XUNITS=PPM\n##XYPOINTS=(XY..XY)\n1,2\n3,4\n##END="),{x:[1,3],y:[2,4]}));
test("Bruker processed scale",()=>{let b=new ArrayBuffer(8),d=new DataView(b);d.setInt32(0,3,true);d.setInt32(4,5,true);let s=brukerProcessed(b,"##$SI= 2\n##$SF= 400\n##$SW_p= 4000\n##$OFFSET= 10\n##$NC_proc= 1");assert.deepEqual(s.x,[10,5]);assert.deepEqual(s.y,[6,10]);});
