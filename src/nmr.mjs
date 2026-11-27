// Pure numerical routines; frequency convention: FID exp(+i 2pi f t).
export function fft(re,im,inverse=false){
 const n=re.length;if(n!==im.length||n<2||(n&(n-1)))throw Error("FFT requires equal power-of-two arrays");
 const a=Float64Array.from(re),b=Float64Array.from(im);
 for(let i=1,j=0;i<n;i++){let k=n>>1;for(;j&k;k>>=1)j^=k;j^=k;if(i<j){[a[i],a[j]]=[a[j],a[i]];[b[i],b[j]]=[b[j],b[i]];}}
 for(let len=2;len<=n;len*=2){for(let j=0;j<len/2;j++){const t=(inverse?2:-2)*Math.PI*j/len,c=Math.cos(t),s=Math.sin(t);for(let i=j;i<n;i+=len){const k=i+len/2,u=a[k]*c-b[k]*s,v=a[k]*s+b[k]*c;a[k]=a[i]-u;b[k]=b[i]-v;a[i]+=u;b[i]+=v;}}}
 if(inverse)for(let i=0;i<n;i++){a[i]/=n;b[i]/=n;}return [a,b];
}
export function process(fid,p={}){
 const n=2**Math.ceil(Math.log2(Math.max(2,fid.re.length,p.size||0)));if(n>2**20)throw Error("Transform exceeds 1M points");
 const a=new Float64Array(n),b=new Float64Array(n),sw=fid.sw,mhz=fid.mhz,delay=p.delay??0;
 if(!(sw>0&&mhz>0&&delay>=0&&delay<fid.re.length&&fid.re.length===fid.im.length&&Number.isFinite(fid.center??0)))throw Error("Invalid acquisition parameters");
 // Integer delay only; fractional Bruker group delay requires validation.
 if(!Number.isInteger(delay))throw Error("Fractional digital filter delay is not supported; use processed vendor data for reliable results");
 for(let i=0;i<fid.re.length-delay;i++){let w=Math.exp(-Math.PI*(p.lb||0)*i/sw);a[i]=fid.re[i+delay]*w;b[i]=fid.im[i+delay]*w;}
 let [r,q]=fft(a,b);let x=[],y=[],imag=[];
 for(let i=0;i<n;i++){let k=(i+n/2)%n,t=((p.ph0||0)+(p.ph1||0)*(i/n-.5))*Math.PI/180;
 x.push((fid.center||0)+(i-n/2)*sw/n/mhz+(p.ref||0));y.push(r[k]*Math.cos(t)-q[k]*Math.sin(t));imag.push(r[k]*Math.sin(t)+q[k]*Math.cos(t));}
 return {x,y,imag};
}
export function baseline(y){let n=Math.max(1,Math.floor(y.length*.03)),a=y.slice(0,n).reduce((s,v)=>s+v,0)/n,b=y.slice(-n).reduce((s,v)=>s+v,0)/n;return y.map((v,i)=>v-a-(b-a)*i/(y.length-1));}
export function peaks(x,y,threshold=.05){let max=y.reduce((a,b)=>Math.max(a,Math.abs(b)),0),out=[];for(let i=1;i<y.length-1;i++)if(y[i]>max*threshold&&y[i]>y[i-1]&&y[i]>=y[i+1]){let d=.5*(y[i-1]-y[i+1])/(y[i-1]-2*y[i]+y[i+1]);out.push({ppm:x[i]+d*(x[i+1]-x[i]),height:y[i],assignment:""});}return out;}
export function integrate(x,y,lo,hi){let s=0;for(let i=1;i<x.length;i++){let a=Math.max(lo,Math.min(x[i-1],x[i])),b=Math.min(hi,Math.max(x[i-1],x[i]));if(b>a){let f=t=>y[i-1]+(y[i]-y[i-1])*(t-x[i-1])/(x[i]-x[i-1]);s+=(b-a)*(f(a)+f(b))/2;}}return s;}
export function demo(){let sw=4000,mhz=400,center=4.5,n=4096,re=[],im=[];let lines=[[2.05,3],[4.10,2],[1.26,3]].flatMap(([p,a],i)=>i===0?[[p,a]]:(i===1?[1,3,3,1]:[1,2,1]).map((v,j,arr)=>[p+(j-(arr.length-1)/2)*7.2/mhz,a*v/(i===1?8:4)]));for(let i=0;i<n;i++){let t=i/sw,r=0,q=0;for(let [p,a] of lines){let z=2*Math.PI*(p-center)*mhz*t,w=a*Math.exp(-Math.PI*1.2*t);r+=w*Math.cos(z);q+=w*Math.sin(z);}re.push(r);im.push(q);}return {re,im,sw,mhz,center};}
