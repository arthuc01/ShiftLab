import test from "node:test";import assert from "node:assert/strict";import {predict,predicted1d,suggest} from "../src/prediction.mjs";
test("ethanol upstream prediction",()=>{let p=predict("CCO");assert.ok(p.proton.length>=2);assert.equal(p.carbon.length,2);assert.ok(p.hsqc.length>=2);assert.ok(predicted1d(p,"proton").y.every(Number.isFinite));});
test("candidate ranking and no forced match",()=>{let s=[{ppm:1,atomIds:[1]},{ppm:1.3,atomIds:[2]}];let r=suggest([{ppm:1.1},{ppm:9}],s,"1H");assert.deepEqual(r[0].candidates[0].atoms,[1]);assert.equal(r[1].candidates.length,0);});
