import {matchSignals,checkCorrelations} from "./structure-evidence.mjs";
import {predict} from "./prediction.mjs";
import {spectrumInfo} from "./inspector.mjs";
const el=(tag,t)=>{const e=document.createElement(tag);if(t!==undefined)e.textContent=t;return e;};
export function evidencePanel(root,getProject){
  let report=null;const choices={};
  const desc=el("p","Test a proposed SMILES against curated experimental resonance groups and cross-peaks. Select records from the same sample; confirm experiment types and axes.");
  const form=el("div"),output=el("div"),msg=el("p"),run=el("button","Evaluate structure"),save=el("button","Export evidence JSON");
  for(const [key,name] of [["h","1H (integral regions required)"],["c","13C (one peak per resonance)"],["hsqc","HSQC (F2 H, F1 C)"],["cosy","COSY (F2 H, F1 H)"]]){
    const label=el("label",name),select=el("select");choices[key]=select;label.append(select);form.append(label);
    select.onchange=()=>invalidate();
  }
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
      const p=predict(document.getElementById("predictSmiles").value,document.getElementById("predictSolvent").value);
      const matches={},cross=[];
      if(h){
        const regions=h.integrals||[];if(!regions.length)throw Error("Integrate individual proton resonance groups before evaluating.");
        let factor=null;
        if(calibrated.checked){const ref=regions[h.integralRef];if(!ref||!(ref.area>0)||!(h.integralTarget>0))throw Error("Calibrate an integral using Set H first.");factor=h.integralTarget/ref.area;}
        matches.h=matchSignals(regions.map(q=>({ppm:(q.lo+q.hi)/2,h:factor!==null&&q.area>0?q.area*factor:null,lo:q.lo,hi:q.hi})),p.proton,{tolerance:readTol("h"),integrals:calibrated.checked});
      }
      if(c){if(!c.peaks?.length)throw Error("Pick carbon resonances first.");matches.c=matchSignals(c.peaks.map(q=>({ppm:q.ppm})),p.carbon,{tolerance:readTol("c")});}
      const crossOpts={hTolerance:readTol("h2"),cTolerance:readTol("c2")};
      if(hsqc){if(!hsqc.peaks?.length)throw Error("Pick HSQC cross-peaks first.");cross.push(checkCorrelations(hsqc.peaks,matches.h,matches.c,p.hsqc,{kind:"HSQC",...crossOpts}));}
      if(cosy){if(!cosy.peaks?.length)throw Error("Pick COSY cross-peaks first.");cross.push(checkCorrelations(cosy.peaks,matches.h,matches.h,p.cosy,{kind:"COSY",...crossOpts}));}
      report={version:1,smiles:p.smiles,solvent:p.solvent,records:Object.fromEntries(Object.entries(selected).filter(([,v])=>v).map(([k,v])=>[k,spectrumInfo(v)])),matches,cross,warnings:["Heuristic topology predictions, not probabilities or proof of identity.","One-to-one model assumes resolved groups; overlapping groups and missing/exchangeable signals may be unmatched.","Integral midpoint approximates chemical shift.","2D evidence is checked after 1D matching; not jointly optimized. Missing predicted correlations are not scored.","Not predicted does not establish a forbidden correlation."]};
      for(const [k,r] of Object.entries(matches)){
        output.append(el("h4",(k==="h"?"1H":"13C")+" · "+r.matched+"/"+r.rows.length+" observed groups matched"),table(["Observed δ","Predicted δ","Δ ppm","Atom IDs","H error","Other candidates"],r.rows.map(q=>[fmt(q.observed.ppm),fmt(q.match?.expectedPpm),fmt(q.match?.delta),q.match?.atoms.join(", ")||"Unmatched",fmt(q.match?.hError,2),q.alternatives.map(a=>a.atoms.join(",")+(q.match&&a.cost<=q.match.cost+.15?"*":"")).join("; ")||"—"])));
        output.append(el("p","Unmatched predicted groups: "+(r.unmatchedPredicted.map(q=>q.atomIds.join(",")+" ("+fmt(q.ppm)+")").join("; ")||"none")));
      }
      for(const r of cross)output.append(el("h4",r.kind),el("p",Object.entries(r.counts).map(([k,v])=>k+": "+v).join(" · ")),table(["F2 ppm","F1 ppm","Evidence"],r.rows.map(q=>[fmt(q.ppm),fmt(q.ppm2),q.status])));
      output.append(el("p","* Nearby alternatives are heuristic local cost comparisons, not global uncertainty estimates."),...report.warnings.map(w=>el("small",w)));
      save.disabled=false;msg.textContent="Evidence snapshot created. No assignments changed.";
    }catch(e){invalidate();msg.textContent=e.message;}
  };
  save.onclick=()=>{if(!report)return;const a=el("a"),u=URL.createObjectURL(new Blob([JSON.stringify(report,null,2)],{type:"application/json"}));a.href=u;a.download="shiftlab-structure-evidence.json";a.click();setTimeout(()=>URL.revokeObjectURL(u),1000);};
  refresh();return refresh;
}
