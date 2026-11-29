import {compareEvidence} from "./evidence-comparison.mjs";
import {predict} from "./prediction.mjs";
import {spectrumInfo} from "./inspector.mjs";
const el=(tag,t)=>{const e=document.createElement(tag);if(t!==undefined)e.textContent=t;return e;};
export function evidencePanel(root,getProject){
  let report=null;const choices={};
  const desc=el("p","Test a proposed SMILES against curated experimental resonance groups and cross-peaks. Select records from the same sample; confirm experiment types and axes.");
  const form=el("div"),output=el("div"),msg=el("p"),run=el("button","Compare structures"),save=el("button","Export evidence JSON");
  for(const [key,name] of [["h","1H (integral regions required)"],["c","13C (one peak per resonance)"],["hsqc","HSQC (F2 H, F1 C)"],["cosy","COSY (F2 H, F1 H)"]]){
    const label=el("label",name),select=el("select");choices[key]=select;label.append(select);form.append(label);
    select.onchange=()=>invalidate();
  }
  const alternatives=el("textarea");alternatives.rows=3;alternatives.placeholder="One alternative SMILES per line (up to 7)";alternatives.oninput=()=>invalidate();const altLabel=el("label","Competing structures (optional)");altLabel.append(alternatives);form.append(altLabel);
  const refine=el("input");refine.type="checkbox";refine.checked=true;refine.onchange=()=>invalidate();const refineLabel=el("label"," Use 2D correlations to refine assignments");refineLabel.prepend(refine);form.append(refineLabel);
  const calibrated=el("input");calibrated.type="checkbox";const label=el("label"," Use calibrated proton counts in matching");label.prepend(calibrated);form.append(label);
  const confirm=el("input");confirm.type="checkbox";const conf=el("label"," I confirm these records are experimental, from the same sample, and axes are correct.");conf.prepend(confirm);form.append(conf);
  const tolerances={};
  for(const [k,name,value] of [["h","1H prediction tolerance / ppm",.65],["c","13C prediction tolerance / ppm",12],["h2","2D-to-1D H tolerance / ppm",.08],["c2","2D-to-1D C tolerance / ppm",1]]){
    const l=el("label",name),i=el("input");i.type="number";i.min=".001";i.step=".01";i.value=value;i.oninput=()=>invalidate();tolerances[k]=i;l.append(i);form.append(l);
  }
  root.append(desc,form,run,save,msg,output);
  function invalidate(){report=null;save.disabled=true;output.replaceChildren();msg.textContent="Evaluate again after changing inputs or spectra.";}
  calibrated.onchange=confirm.onchange=invalidate;
  document.getElementById("predictSmiles").addEventListener("input",invalidate);
  document.getElementById("predictSolvent").addEventListener("change",invalidate);
  function refresh(){
    for(const [k,s] of Object.entries(choices)){
      const old=s.selectedOptions[0]?._record;
      s.replaceChildren(new Option("Not selected",""));
      for(const [i,p] of getProject().entries()){
        if(p.reference|| (["h","c"].includes(k)?!p.x?.length||p.matrix:!p.matrix))continue;
        const info=spectrumInfo(p);
        const option=new Option(p.name+(info.nucleus?" · "+info.nucleus:""),String(i));option._record=p;s.append(option);if(p===old)s.value=String(i);
      }
    }
    confirm.checked=false;invalidate();
  }
  function table(headers,rows){const t=el("table"),head=el("thead"),r=el("tr");for(const h of headers)r.append(el("th",h));head.append(r);t.append(head);const body=el("tbody");for(const row of rows){const tr=el("tr");for(const c of row)tr.append(el("td",String(c)));body.append(tr);}t.append(body);return t;}
  const fmt=(v,n=3)=>Number.isFinite(v)?v.toFixed(n):"—";
  run.onclick=()=>{
    invalidate();
    try{
      if(!confirm.checked)throw Error("Confirm experimental provenance, sample and axes first.");
      const selected=Object.fromEntries(Object.entries(choices).map(([k,v])=>[k,v.selectedOptions[0]?._record||null]));
      const {h,c,hsqc,cosy}=selected;if(!h&&!c)throw Error("Select a 1D experimental spectrum");
      if(h&&h===c)throw Error("Select distinct proton and carbon records.");
      if(hsqc&&(!h||!c))throw Error("HSQC comparison requires both 1D spectra.");
      if(cosy&&!h)throw Error("COSY comparison requires proton spectrum.");
      if(hsqc&&hsqc===cosy)throw Error("Select distinct HSQC and COSY spectra.");
      const readTol=k=>{const x=Number(tolerances[k].value);if(!Number.isFinite(x)||x<=0)throw Error("All tolerances must be positive");return x;};
      const primary=document.getElementById("predictSmiles").value.trim(),solvent=document.getElementById("predictSolvent").value;
      if(!primary)throw Error("Enter a primary SMILES in Predict & assign.");
      const smiles=[...new Set([primary,...alternatives.value.split(/\r?\n/).map(s=>s.trim()).filter(Boolean)])];
      if(smiles.length>8)throw Error("Compare up to eight candidate structures.");
      const input={};
      if(h){
        const regions=h.integrals||[];if(!regions.length)throw Error("Integrate individual proton resonance groups before evaluating.");
        let factor=null;
        if(calibrated.checked){const ref=regions[h.integralRef];if(!ref||!(ref.area>0)||!(h.integralTarget>0))throw Error("Calibrate an integral using Set H first.");factor=h.integralTarget/ref.area;}
        input.h=regions.map(q=>({ppm:(q.lo+q.hi)/2,h:factor!==null&&q.area>0?q.area*factor:null,lo:q.lo,hi:q.hi}));
      }
      if(c){if(!c.peaks?.length)throw Error("Pick carbon resonances first.");input.c=c.peaks.map(q=>({ppm:q.ppm}));}
      if(hsqc){if(!hsqc.peaks?.length)throw Error("Pick HSQC cross-peaks first.");input.hsqc=hsqc.peaks.map(q=>({ppm:q.ppm,ppm2:q.ppm2}));}
      if(cosy){if(!cosy.peaks?.length)throw Error("Pick COSY cross-peaks first.");input.cosy=cosy.peaks.map(q=>({ppm:q.ppm,ppm2:q.ppm2}));}
      const opts={hTolerance:readTol("h"),cTolerance:readTol("c"),h2:readTol("h2"),c2:readTol("c2"),integrals:calibrated.checked,refine:refine.checked};
      const results=smiles.map(smiles=>{try{return {smiles,...compareEvidence(input,predict(smiles,solvent),opts)};}catch(e){return {smiles,error:e.message};}});
      const valid=results.filter(r=>!r.error).sort((a,b)=>a.score.total-b.score.total);
      report={version:2,solvent,primary,records:Object.fromEntries(Object.entries(selected).filter(([,v])=>v).map(([k,v])=>[k,spectrumInfo(v)])),input,settings:opts,results};
      output.append(el("h4","Candidate comparison · lower heuristic cost is better"),table(["SMILES","Cost","1D shift cost","Integral cost","Unmatched obs / pred","2D supported / eligible","2D unresolved / unpredicted"],valid.map(r=>[r.smiles,fmt(r.score.total,2),fmt(r.score.shifts,2),fmt(r.score.integrals,2),r.score.missingObserved+" / "+r.score.missingPredicted,r.score.consistent+" / "+r.constraints,r.score.unassigned2D+" / "+r.score.notPredicted])));
      for(const r of results.filter(r=>r.error))output.append(el("p",r.smiles+": "+r.error));
      if(!valid.length){msg.textContent="No candidates could be evaluated.";return;}
      output.append(el("p","Cost = normalized shift residuals + integral penalty + 1.1 × unmatched observed + 0.55 × unmatched predicted + 0.8 × unsupported eligible 2D links. Weights are not calibrated. Compare only against the same input data."));
      for(const candidate of valid){
        const detail=el("details"),title=el("summary",candidate.smiles+" · cost "+fmt(candidate.score.total,2));detail.append(title);detail.open=candidate===valid[0];output.append(detail);
        const {matches,cross}=candidate;
        detail.append(el("p","1D baseline "+fmt(candidate.baseline.total,2)+" → "+fmt(candidate.score.total,2)+" · "+candidate.refinement+" · "+candidate.steps+" accepted moves"));
        detail.append(el("p","Unique eligible 2D links: "+candidate.constraints+"; excluded "+Object.entries(candidate.excluded).map(([k,v])=>k+": "+v).join(", ")));
      for(const [k,r] of Object.entries(matches)){
        detail.append(el("h4",(k==="h"?"1H":"13C")+" · "+r.matched+"/"+r.rows.length+" observed groups matched"),table(["Observed δ","Predicted δ","Δ ppm","Atom IDs","H error","Other candidates"],r.rows.map(q=>[fmt(q.observed.ppm),fmt(q.match?.expectedPpm),fmt(q.match?.delta),(q.match?.atoms.join(", ")||"Unmatched")+(q.changed?" (refined)":""),fmt(q.match?.hError,2),q.alternatives.map(a=>a.atoms.join(",")+(q.match&&a.cost<=q.match.cost+.15?"*":"")).join("; ")||"—"])));
        detail.append(el("p","Unmatched predicted groups: "+(r.unmatchedPredicted.map(q=>q.atomIds.join(",")+" ("+fmt(q.ppm)+")").join("; ")||"none")));
      }
      for(const r of cross)detail.append(el("h4",r.kind),el("p",Object.entries(r.counts).map(([k,v])=>k+": "+v).join(" · ")),table(["F2 ppm","F1 ppm","Evidence"],r.rows.map(q=>[fmt(q.ppm),fmt(q.ppm2),q.status])));
      detail.append(el("p","* Nearby alternatives are heuristic local cost comparisons, not global uncertainty estimates."),...candidate.warnings.map(w=>el("p",w)));
      }
      save.disabled=false;msg.textContent="Compared "+valid.length+" candidate(s). No assignments changed.";
    }catch(e){invalidate();msg.textContent=e.message;}
  };
  save.onclick=()=>{if(!report)return;const a=el("a"),u=URL.createObjectURL(new Blob([JSON.stringify(report,null,2)],{type:"application/json"}));a.href=u;a.download="shiftlab-structure-evidence.json";a.click();setTimeout(()=>URL.revokeObjectURL(u),1000);};
  refresh();return refresh;
}
