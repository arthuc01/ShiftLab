export function classify(lines,mhz){
 if(!(mhz>0)||!lines.length)throw Error("Select peaks and a positive frequency");
 let p=lines.slice().sort((a,b)=>a.ppm-b.ppm),n=p.length,center=p.reduce((s,q)=>s+q.ppm,0)/n;
 if(n===1)return {center,type:"s",j:[],reason:"One resolved line"};
 let gaps=p.slice(1).map((q,i)=>(q.ppm-p[i].ppm)*mhz),mean=gaps.reduce((a,b)=>a+b,0)/gaps.length;
 let equal=gaps.every(v=>Math.abs(v-mean)<=Math.max(.25,mean*.08));
 let patterns={2:[1,1],3:[1,2,1],4:[1,3,3,1],5:[1,4,6,4,1]};
 let pat=patterns[n],scale=pat?Math.max(...p.map(q=>q.height))/Math.max(...pat):0;
 let match=pat&&scale>0&&p.every((q,i)=>Math.abs(q.height/scale-pat[i])<=Math.max(...pat)*.22);
 if(equal&&match)return {center,type:({2:"d",3:"t",4:"q",5:"quint"})[n],j:[mean],reason:"Approximate first-order spacing and intensity match"};
 if(n===4&&Math.abs(gaps[0]-gaps[2])<Math.max(.25,gaps[0]*.08)&&p.every(q=>Math.abs(q.height/p[0].height-1)<.25))return {center,type:"dd",j:[gaps[0]+gaps[1],(gaps[0]+gaps[2])/2],reason:"Approximate four-line first-order pattern"};
 return {center,type:"m",j:[],reason:"Unresolved or non-first-order pattern"};
}
export function autoPhase(real,imag){if(real.length!==imag.length||!real.length)throw Error("Complex spectrum required");let best={score:Infinity,phase:0};for(let p=-180;p<180;p+=2){let t=p*Math.PI/180,c=Math.cos(t),s=Math.sin(t),score=0;for(let i=0;i<real.length;i++){let v=real[i]*c-imag[i]*s;if(v<0)score+=2*v*v;score-=v*v*0.000001;}if(score<best.score)best={score,phase:p};}return best.phase;}
