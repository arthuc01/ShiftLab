// Heuristic evidence, not structure identification or confidence probabilities.
function minimumAssignment(cost) {
  const n=cost.length;if(!n)return [];
  const m=cost[0].length;
  const u=Array(n+1).fill(0),v=Array(m+1).fill(0),p=Array(m+1).fill(0),way=Array(m+1).fill(0);
  for(let i=1;i<=n;i++){
    p[0]=i;let j0=0;const min=Array(m+1).fill(Infinity),used=Array(m+1).fill(false);
    do{used[j0]=true;let i0=p[j0],delta=Infinity,j1=0;
      for(let j=1;j<=m;j++)if(!used[j]){let c=cost[i0-1][j-1]-u[i0]-v[j];if(c<min[j]){min[j]=c;way[j]=j0;}if(min[j]<delta){delta=min[j];j1=j;}}
      for(let j=0;j<=m;j++)if(used[j]){u[p[j]]+=delta;v[j]-=delta;}else min[j]-=delta;
      j0=j1;
    }while(p[j0]!==0);
    do{let j1=way[j0];p[j0]=p[j1];j0=j1;}while(j0!==0);
  }
  const result=Array(n).fill(-1);for(let j=1;j<=m;j++)if(p[j])result[p[j]-1]=j-1;return result;
}

function matchSignals(observed,predicted,{tolerance,integrals=false}={}){
  if(!Number.isFinite(tolerance)||tolerance<=0)throw Error("Positive shift tolerance required");
  if(observed.length>160||predicted.length>160)throw Error("Maximum 160 resonance groups per nucleus; curate peak lists first");
  if(!observed.every(o=>Number.isFinite(o.ppm))||!predicted.every(p=>Number.isFinite(p.ppm)&&typeof p.signalId==="string"&&Array.isArray(p.atomIds))||new Set(predicted.map(p=>p.signalId)).size!==predicted.length)throw Error("Invalid or duplicate resonance records");
  const missingCost=1.1,blocked=10000;
  function edge(o,p){
    const delta=o.ppm-p.ppm,shiftCost=Math.abs(delta)/tolerance;
    let hError=null,integralCost=0;
    if(integrals&&Number.isFinite(o.h)&&o.h>0&&Number.isFinite(p.integration)&&p.integration>0){hError=o.h-p.integration;integralCost=.4*Math.abs(hError)/Math.max(o.h,p.integration);}
    return {signalId:p.signalId,atoms:p.atomIds,expectedPpm:p.ppm,delta,expectedH:integrals?p.integration:null,hError,shiftCost,integralCost,cost:shiftCost>1?blocked:shiftCost+integralCost};
  }
  const edges=observed.map(o=>predicted.map(p=>edge(o,p)));
  const costs=edges.map(row=>[...row.map(e=>e.cost),...observed.map(()=>missingCost)]);
  const chosen=minimumAssignment(costs),used=new Set();
  const rows=observed.map((o,i)=>{
    const j=chosen[i],match=j>=0&&j<predicted.length&&edges[i][j].cost<missingCost?edges[i][j]:null;
    if(match)used.add(match.signalId);
    const alternatives=edges[i].filter(e=>e.cost<missingCost&&e.signalId!==match?.signalId).sort((a,b)=>a.cost-b.cost);
    return {observed:o,match,alternatives:alternatives.slice(0,5),nearAlternative:!!match&&alternatives.some(a=>a.cost<=match.cost+.15)};
  });
  return {rows,unmatchedPredicted:predicted.filter(p=>!used.has(p.signalId)),matched:used.size,tolerance,integrals,method:"minimum-cost one-to-one matching; optional integral penalty; unmatched cost 1.1"};
}

function checkCorrelations(peaks,first,second,expected,{kind="HSQC",hTolerance=.08,cTolerance=1.0}={}){
  if(peaks.length>400)throw Error("Maximum 400 curated 2D peaks");
  if(!(hTolerance>0&&cTolerance>0&&Number.isFinite(hTolerance)&&Number.isFinite(cTolerance)))throw Error("Invalid 2D tolerances");
  if(!peaks.every(p=>Number.isFinite(p.ppm)&&Number.isFinite(p.ppm2)))throw Error("Invalid 2D peak coordinates");
  const candidates=(r,x,t)=>r.rows.filter(q=>Math.abs(q.observed.ppm-x)<=t);
  const key=(a,b)=>kind==="COSY"?[a,b].sort().join("|"):a+"|"+b;
  const expectedKeys=new Set(expected.filter(p=>!p.diagonal).map(p=>kind==="COSY"?key(p.signalAId,p.signalBId):key(p.protonSignalId,p.carbonSignalId)));
  const rows=peaks.map(p=>{
    if(kind==="COSY"&&Math.abs(p.ppm-p.ppm2)<=hTolerance)return {ppm:p.ppm,ppm2:p.ppm2,status:"diagonal excluded",pairs:[]};
    const a=candidates(first,p.ppm,hTolerance),b=candidates(second,p.ppm2,kind==="COSY"?hTolerance:cTolerance);
    const pairs=a.filter(q=>q.match).flatMap(x=>b.filter(q=>q.match).map(y=>({first:x.match.signalId,second:y.match.signalId,expected:expectedKeys.has(key(x.match.signalId,y.match.signalId))})));
    const status=!a.length||!b.length?"unmapped":a.length>1||b.length>1?"ambiguous":!pairs.length?"unassigned":pairs[0].expected?"consistent":"not predicted";
    return {ppm:p.ppm,ppm2:p.ppm2,status,pairs};
  });
  const counts={};for(const r of rows)counts[r.status]=(counts[r.status]||0)+1;
  return {kind,rows,counts,hTolerance,cTolerance,method:"observed-coordinate check after 1D matching; not a joint fit"};
}
export {minimumAssignment,matchSignals,checkCorrelations};
