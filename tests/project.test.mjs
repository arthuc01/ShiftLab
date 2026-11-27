import test from "node:test";import assert from "node:assert/strict";import {pack,unpack} from "../src/project.mjs";import {classify,autoPhase} from "../src/analysis.mjs";import {jcamp} from "../src/formats.mjs";
test("binary archive roundtrip",()=>{let p=[{name:"A β",x:[2,1],y:[1.2,-3],fid:{re:[1,2],im:[0,1],sw:100},peaks:[{ppm:2,assignment:"H 1"}],matrix:{x:[1,2],y:[3,4],z:[[1,2],[3,4]]}}];assert.deepEqual(unpack(pack(p)),p);});
test("truncated archive rejected",()=>{let b=pack([{x:[1],y:[2]}]);assert.throws(()=>unpack(b.slice(0,-1)));});
test("triplet",()=>{let m=classify([{ppm:1,height:1},{ppm:1.02,height:2},{ppm:1.04,height:1}],400);assert.equal(m.type,"t");assert.ok(Math.abs(m.j[0]-8)<1e-8);});
test("doublet of doublets",()=>{let m=classify([1,1.01,1.03,1.04].map(ppm=>({ppm,height:1})),400);assert.equal(m.type,"dd");assert.ok(Math.abs(m.j[0]-12)<1e-8);});
test("phase sign",()=>{assert.ok(Math.cos(autoPhase([-1,-2],[0,0])*Math.PI/180)<-.99);});
test("JCAMP multiline",()=>assert.deepEqual(jcamp("##XUNITS=PPM\n##XYPOINTS=(XY..XY)\n1,2\n3,4\n5,6\n##END="),{x:[1,3,5],y:[2,4,6]}));
