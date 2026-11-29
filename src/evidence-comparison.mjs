import {matchSignals,checkCorrelations} from "./structure-evidence.mjs";
// Experimental comparison objective; weights are heuristic, not calibrated.
function compareEvidence(input,prediction,opts={}){
  const {h,c,hsqc,cosy}=input;
  const hTolerance=opts.hTolerance??.65,cTolerance=opts.cTolerance??12,h2=opts.h2??.08,c2=opts.c2??1;
  if(![hTolerance,cTolerance,h2,c2].every(x=>Number.isFinite(x)&&x>0))throw Error("Positive tolerances required");
  if(!h&&!c)throw Error("At least one 1D spectrum required");
  if(hsqc&&(!h||!c)||cosy&&!h)throw Error("Selected 2D experiment requires its 1D spectra");
  const data={};
  if(h)data.h={result:matchSignals(h,prediction.proton,{tolerance:hTolerance,integrals:!!opts.integrals}),pred:prediction.proton};
  if(c)data.c={result:matchSignals(c,prediction.carbon,{tolerance:cTolerance}),pred:prediction.carbon};
  const byId={};
  for(const [k,d] of Object.entries(data)){
    byId[k]=d.result.rows.map(row=>new Map([row.match,...row.alternatives].filter(Boolean).map(e=>[e.signalId,e])));
  }
  const start=Object.fromEntries(Object.entries(data).map(([k,d])=>[k,d.result.rows.map(row=>row.match?.signalId??null)]));
  const constraints=[],seen=new Set(),excluded={ambiguous:0,unmapped:0,diagonal:0,duplicates:0};
  const locate=(k,ppm,t)=>data[k].result.rows.flatMap((r,i)=>Math.abs(r.observed.ppm-ppm)<=t?[i]:[]);
  const pair=(a,b,kind)=>kind==="COSY"?[a,b].sort().join("|"):a+"|"+b;
  for(const [kind,peaks,expected,k2,t2] of [["HSQC",hsqc,prediction.hsqc,"c",c2],["COSY",cosy,prediction.cosy,"h",h2]]){
    if(!peaks)continue;
    if(peaks.length>400||!peaks.every(p=>Number.isFinite(p.ppm)&&Number.isFinite(p.ppm2)))throw Error("Invalid or excessive 2D peak list");
    const keys=new Set((expected||[]).filter(p=>!p.diagonal).map(p=>kind==="HSQC"?pair(p.protonSignalId,p.carbonSignalId,kind):pair(p.signalAId,p.signalBId,kind)));
    for(const p of peaks){
      if(kind==="COSY"&&Math.abs(p.ppm-p.ppm2)<=h2){excluded.diagonal++;continue;}
      const a=locate("h",p.ppm,h2),b=locate(k2,p.ppm2,t2);
      if(!a.length||!b.length){excluded.unmapped++;continue;}
      if(a.length!==1||b.length!==1){excluded.ambiguous++;continue;}
      const id=kind+":"+pair(String(a[0]),String(b[0]),kind);
      if(seen.has(id)){excluded.duplicates++;continue;}seen.add(id);
      constraints.push({kind,i:a[0],j:b[0],k2,keys});
    }
  }
  function score(state){
    let shifts=0,integrals=0,missingObserved=0,missingPredicted=0,consistent=0,notPredicted=0,unassigned2D=0;
    for(const [k,arr] of Object.entries(state)){
      for(let i=0;i<arr.length;i++){
        const e=byId[k][i].get(arr[i]);
        if(!e){missingObserved++;continue;}
        shifts+=e.shiftCost;integrals+=e.integralCost;
      }
      missingPredicted+=data[k].pred.length-arr.filter(Boolean).length;
    }
    for(const q of constraints){
      const a=state.h[q.i],b=state[q.k2][q.j];
      if(!a||!b)unassigned2D++;else if(q.keys.has(pair(a,b,q.kind)))consistent++;else notPredicted++;
    }
    const total=shifts+integrals+1.1*missingObserved+.55*missingPredicted+.8*(notPredicted+unassigned2D);
    return {total,shifts,integrals,missingObserved,missingPredicted,consistent,notPredicted,unassigned2D};
  }
  let state=Object.fromEntries(Object.entries(start).map(([k,a])=>[k,[...a]])),current=score(state),steps=0;
  const baseline=current,groupCount=Object.values(state).reduce((n,a)=>n+a.length,0);
  const refine=opts.refine!==false&&constraints.length>0&&groupCount<=60;
  if(refine)for(let pass=0;pass<8;pass++){
    let best=null,bestScore=current;
    for(const [k,a] of Object.entries(state))for(let i=0;i<a.length;i++){
      for(const id of [null,...byId[k][i].keys()]){
        if(id===a[i])continue;
        const j=id===null?-1:a.indexOf(id);
        if(j>=0&&a[i]!==null&&!byId[k][j].has(a[i]))continue;
        const next=[...a];next[i]=id;if(j>=0)next[j]=a[i];
        const proposal={...state,[k]:next},s=score(proposal);
        if(s.total<bestScore.total-1e-9){best=proposal;bestScore=s;}
      }
    }
    if(!best)break;
    state=best;current=bestScore;steps++;
  }
  const matches={};
  for(const [k,d] of Object.entries(data)){
    const used=new Set(state[k].filter(Boolean));
    const rows=d.result.rows.map((row,i)=>{
      const match=byId[k][i].get(state[k][i])??null;
      const alternatives=[...byId[k][i].values()].filter(e=>e.signalId!==match?.signalId).sort((a,b)=>a.cost-b.cost);
      return {...row,match,alternatives:alternatives.slice(0,5),nearAlternative:!!match&&alternatives.some(a=>a.cost<=match.cost+.15),changed:state[k][i]!==start[k][i]};
    });
    matches[k]={...d.result,rows,matched:used.size,unmatchedPredicted:d.pred.filter(p=>!used.has(p.signalId)),method:"1D minimum cost with optional bounded correlation-aware local refinement"};
  }
  const cross=[];
  if(hsqc)cross.push(checkCorrelations(hsqc,matches.h,matches.c,prediction.hsqc||[],{kind:"HSQC",hTolerance:h2,cTolerance:c2}));
  if(cosy)cross.push(checkCorrelations(cosy,matches.h,matches.h,prediction.cosy||[],{kind:"COSY",hTolerance:h2,cTolerance:c2}));
  return {matches,cross,score:current,baseline,steps,refinement:refine?"bounded local search":opts.refine===false?"disabled":groupCount>60?"skipped: over 60 groups":"skipped: no uniquely mapped 2D links",constraints:constraints.length,excluded,weights:{missingObserved:1.1,missingPredicted:.55,unsupported2D:.8},warnings:["Lower cost is better only within the same observed data and settings; not a probability or identity proof.","Local search uses at most five alternatives per group and eight moves; not a globally optimal joint solution.","One-to-one assignments assume resolved groups; missing or exchangeable peaks can affect the ranking.","2D scoring deduplicates links and excludes ambiguous coordinates, diagonal and peaks without unique 1D mapping. Missing predicted links are not scored."]};
}
export {compareEvidence};
