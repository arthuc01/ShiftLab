import test from "node:test";
import assert from "node:assert/strict";
import {matchSignals,checkCorrelations,minimumAssignment} from "../src/structure-evidence.mjs";
const s=(signalId,ppm,integration=1)=>({signalId,ppm,integration,atomIds:[signalId]});
test("global match resolves competition instead of duplicating signal",()=>{
 const r=matchSignals([{ppm:1.1},{ppm:.9},{ppm:9}],[s("A",1),s("B",1.4)],{tolerance:.5});
 assert.equal(r.rows[0].match.signalId,"B");assert.equal(r.rows[1].match.signalId,"A");assert.equal(r.rows[2].match,null);
});
test("integrals are optional and calibrated counts can resolve competing shifts",()=>{
 const o=[{ppm:3,h:3}],p=[s("A",3.01,1),s("B",3.04,3)];
 assert.equal(matchSignals(o,p,{tolerance:.5}).rows[0].match.signalId,"A");
 assert.equal(matchSignals(o,p,{tolerance:.5,integrals:true}).rows[0].match.signalId,"B");
});
test("missing, duplicate, and ambiguous groups",()=>{
 assert.equal(matchSignals([{ppm:1}],[],{tolerance:1}).matched,0);
 assert.equal(matchSignals([],[s("A",1)],{tolerance:1}).unmatchedPredicted.length,1);
 assert.equal(matchSignals([{ppm:1},{ppm:1}],[s("A",1)],{tolerance:1}).matched,1);
 assert.equal(matchSignals([{ppm:1}],[s("A",.99),s("B",1.01)],{tolerance:1}).rows[0].nearAlternative,true);
 assert.throws(()=>matchSignals([{ppm:1}],[s("A",1),s("A",2)],{tolerance:1}));
 assert.throws(()=>matchSignals([{ppm:1}],[],{tolerance:0}));
});
test("HSQC uses observed coordinates and retains unmapped peaks",()=>{
 const h=matchSignals([{ppm:1.3}],[s("H",1)],{tolerance:.5}),c=matchSignals([{ppm:45}],[s("C",40)],{tolerance:12});
 const r=checkCorrelations([{ppm:1.3,ppm2:45},{ppm:1.3,ppm2:50}],h,c,[{protonSignalId:"H",carbonSignalId:"C"}]);
 assert.equal(r.rows[0].status,"consistent");assert.equal(r.rows[1].status,"unmapped");
 assert.equal(checkCorrelations([{ppm:1.3,ppm2:45}],h,c,[]).rows[0].status,"not predicted");
});
test("COSY is symmetric and excludes diagonal",()=>{
 const h=matchSignals([{ppm:1},{ppm:3}],[s("A",1),s("B",3)],{tolerance:.5});
 const r=checkCorrelations([{ppm:3,ppm2:1},{ppm:1,ppm2:1}],h,h,[{signalAId:"A",signalBId:"B"}],{kind:"COSY"});
 assert.equal(r.rows[0].status,"consistent");assert.equal(r.rows[1].status,"diagonal excluded");
});
test("ambiguous 2D coordinates do not become positive evidence",()=>{
 const h=matchSignals([{ppm:1},{ppm:1.04}],[s("A",1),s("B",1.04)],{tolerance:.5});
 const c=matchSignals([{ppm:40}],[s("C",40)],{tolerance:12});
 assert.equal(checkCorrelations([{ppm:1.02,ppm2:40}],h,c,[{protonSignalId:"A",carbonSignalId:"C"}]).rows[0].status,"ambiguous");
});
test("rectangular minimum assignment agrees with brute force small cases",()=>{
 function brute(a,i=0,used=new Set()){if(i===a.length)return 0;let best=Infinity;for(let j=0;j<a[i].length;j++)if(!used.has(j)){used.add(j);best=Math.min(best,a[i][j]+brute(a,i+1,used));used.delete(j);}return best;}
 for(let k=0;k<30;k++){let a=Array.from({length:3},(_,i)=>Array.from({length:5},(_,j)=>(i*17+j*11+k*13+i*j*7)%19));let m=minimumAssignment(a);assert.equal(new Set(m).size,3);assert.equal(m.reduce((v,j,i)=>v+a[i][j],0),brute(a));}
});
