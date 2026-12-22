import {tube} from './tube.js';
import {CA,X} from './coin.js';
const cv=document.getElementById('crt'),inp=document.getElementById('cmd'),mirror=document.getElementById('mirror');
const still=matchMedia('(prefers-reduced-motion:reduce)').matches;
const tx=document.createElement('canvas'),g=tx.getContext('2d',{alpha:false}),T=tube(cv,tx);
const mem={get(k,d){try{return JSON.parse(localStorage.getItem('vintage.'+k))??d}catch{return d}},set(k,v){try{localStorage.setItem('vintage.'+k,JSON.stringify(v))}catch{}}};

// ---------- state ----------
const D=.68,N=.87,B=1,TICKS=['SOLC','YOKAI','CCAT','BTCC'],WIN=['h1','h6','h24'],VOL={h1:'v1',h6:'v6',h24:'v24'},WN={h1:'1H',h6:'6H',h24:'24H'};
const TF={'5M':['minute',5,300],'15M':['minute',15,900],'1H':['hour',1,3600],'4H':['hour',4,14400]};
let board=null,watch=null,boardOk=true,view='home',id='SOLC',tf='15M',panel=1,sub=0,win=2,net=0;
let live={},alerts=[],msg='',msgT=0,green=mem.get('green',0),greenNow=green,sound=0,sharp=mem.get('sharp',0),booting=true,tapeX=0,blink=true,bootN=0;
const FK=()=>[['F1','NEW'],['F2','TREND'],['F3','BRIDGE'],['F4','COPY'],['F5','ALERT']],PAGES=['new','trend','bridge','copy','alert'];
const ABOUT=['COINS THAT JUST LAUNCHED. CLICK ONE TO OPEN IT.','WHAT PEOPLE TRADE RIGHT NOW, BUSIEST FIRST.','SOLC MOVING TO CLASSIC AND BACK AGAIN.','MANY COINS SHARE A NAME. THIS MARKS THE REAL ONE.','NEW COINS AND TRADES ON CLASSIC, AS THEY HAPPEN.'];

// ---------- the screen: a grid of character cells ----------
let over=null,touch=null,pick=0,cg=null,zones=[],scroll={};
let C,R,cw,ch,W,H,dpr,wide,pad,bez,curve,cells=[],shown=[],hits=[],dirty=true;
const put=(x,y,s,a=N,inv=0)=>{s=String(s);for(let i=0;i<s.length;i++){const q=x+i;if(q>=0&&q<C&&y>=0&&y<R)cells[y*C+q]={c:s[i],a,inv}}};
const right=(x,y,s,a,inv)=>put(x-String(s).length+1,y,s,a,inv);
const big=(x,y,s,a=B)=>{for(let i=0;i<s.length;i++){const q=x+i*2;if(q+1>=C)break;cells[y*C+q]={c:s[i],a,big:1};for(const k of [[1,0],[0,1],[1,1]])cells[(y+k[1])*C+q+k[0]]={skip:1}}};
const line=(x,y,w,a=D)=>w>0&&put(x,y,'─'.repeat(w),a);
const hit=(x,y,w,h,f)=>hits.unshift([x,y,w,h,f]);
const row=(x,y,w,h,f)=>hits.unshift([x,y,w,h,f,1]);
/** A list that scrolls with the wheel, a finger or its arrows when it is longer than its panel. */
function list(key,x,y,w,h,rows,draw,lines=1){
  const fit=Math.max(1,Math.floor(h/lines)),max=Math.max(0,rows.length-fit),o=scroll[key]=Math.min(max,Math.max(0,scroll[key]||0));
  rows.slice(o,o+fit).forEach((r,i)=>draw(r,y+i*lines));if(!max)return;
  zones.push([x,y,w,h,key]);const step=d=>()=>{scroll[key]=o+d*fit;upd()};
  if(o>0){put(x+w-1,y,'▲',B);hit(x+w-2,y,2,1,step(-1))}if(o<max){put(x+w-1,y+fit*lines-1,'▼',B);hit(x+w-2,y+fit*lines-1,2,1,step(1))}
}
const button=(x,y,s,f,on=1)=>{put(x,y,s,on?B:D+.1,on);hit(x,y,s.length,1,f)};
const usd=v=>v==null?'--':v>=1e12?(v/1e12).toFixed(1)+'T':v>=1e9?(v/1e9).toFixed(1)+'B':v>=1e6?(v/1e6).toFixed(2)+'M':v>=1e3?(v/1e3).toFixed(1)+'K':v.toFixed(2);
const px=v=>v==null?'--':v>=1?v.toFixed(4):v>=.001?v.toFixed(6):v>=1e-6?v.toFixed(7):v>0?v.toExponential(1).toUpperCase():'0';
const pc=v=>v==null?'--':(v<0?'▼':'▲')+(Math.abs(v)>=1e6?'>1M':Math.abs(v)>=100?Math.round(Math.abs(v)):Math.abs(v).toFixed(1))+'%';
const age=t=>{if(!t||t>4e9)return'--';const m=Math.max(0,(Date.now()/1e3-t)/60|0);return m<60?m+'M':m<1440?(m/60|0)+'H'+String(m%60).padStart(2,'0')+'M':(m/1440|0)+'D'+(m/60%24|0)+'H'};
const cut=a=>a?a.slice(0,4)+'..'+a.slice(-4):'';
const whole=v=>v==null?'--':Math.round(v).toLocaleString('en-US');
const utc=()=>new Date().toISOString().slice(11,19);

// ---------- which coin is on screen ----------
const coreOf=k=>board?.coins.find(c=>c.t===k||c.ca===k);
const poolOf=k=>board?.ledger?.pools.find(p=>p.ca===k);
const anyOf=k=>coreOf(k)||watch?.trend.find(c=>c.ca===k)||watch?.fresh.find(c=>c.ca===k);
function subject(){
  const k=view==='coin'?id:'SOLC',p=poolOf(k);
  if(p){const u=board.usd;return{ledger:true,ca:p.ca,t:p.t,name:p.name,p:p.p&&u?p.p*u:null,mc:p.p&&u?p.p*1e9*u:null,liq:u?p.liq*2*u:null,vol:u?p.vol*u:null,born:p.born,n:p.n,pool:p.pool}}
  return{...(anyOf(k)||{t:TICKS.includes(k)?k:'',name:'',ca:TICKS.includes(k)?'':k}),...(live.quote&&live.key===k?live.quote:{})};
}
function title(x,y,w,key,name,on){put(x,y,' '.repeat(w),N,on);put(x+1,y,key,on?B:D,on);put(x+2+key.length,y,name,B,on);if(!on)line(x+3+key.length+name.length,y,w-3-key.length-name.length)}
const wait=(x,y,w,s)=>put(x+Math.max(1,(w-s.length)>>1),y,s,D);

// a coin that carries the name of a coin on the watch list, at another address
const twinOf=r=>{const c=watch?.copies.find(c=>c.t===r.t||coreOf(c.t)?.name===r.name);return!c||c.ca===r.ca||(r.origin&&r.origin===c.ca)?'':c.mark==='OFFICIAL'?' COPY ':' SAME NAME '};
const PANELS=[
 function(x,y,w,h,on){
  title(x,y,w,'F1','NEW',on);put(x+7,y,'      ',N,on);
  button(x+w-18,y,' CLASSIC ',()=>{net=0;upd()},net?0:1);button(x+w-9,y,' SOLANA ',()=>{net=1;upd()},net?1:0);
  const rows=net?watch?.fresh:board?.ledger?.pools,nm=w>58;
  put(x+1,y+1,'TICKER',D);if(nm)put(x+12,y+1,'NAME',D);right(x+w-26,y+1,'AGE',D);right(x+w-13,y+1,'MCAP',D);right(x+w-2,y+1,'TRADES',D);
  if(!rows)return wait(x,y+4,w,net||boardOk?'READING THE LINE':'NO REPLY FROM THE CLASSIC LEDGER');
  const lastNote=!net&&h>9&&board.gap[0];
  list('new'+net,x,y+2,w,h-2-(lastNote?1:0),rows,(r,q)=>{const v=net?r.mc:r.p*1e9*(board.usd||0);put(x+1,q,r.t,B);const d=twinOf(r);if(d){put(x+(nm?12:Math.min(2+r.t.length,9)),q,nm?d:' = ',B,1)}if(nm)put(x+12+(d?d.length+1:0),q,r.name.slice(0,Math.max(4,Math.min(22,w-46-(d?d.length+1:0)))));right(x+w-26,q,age(r.born));right(x+w-13,q,usd(v||null),v>1e4?B:N);right(x+w-2,q,r.n??'--');row(x,q,w,1,()=>open(r.ca))});
  if(lastNote){const k=board.gap[0],p=Math.abs(k.pct).toFixed(0);put(x+1,y+h-1,`${k.t} ON CLASSIC: ${p}% ${k.pct>0?'OVER':'UNDER'} SOLANA`,N)}
 },
 function(x,y,w,h,on){
  title(x,y,w,'F2','TREND',on);const k=WIN[win];
  WIN.forEach((n,i)=>button(x+w-15+i*5,y,(' '+WN[n]).padEnd(5),()=>{win=i;upd()},i===win?1:0));
  const e=x+w-3,m=w>=52,lo=w<44;put(x+1,y+1,'TICKER',D);if(!lo)right(x+(m?26:20),y+1,'PRICE',D);right(x+(m?40:lo?20:29),y+1,'MCAP',D);right(e-(m?9:0),y+1,'CHANGE',D);if(m)right(e,y+1,'VOLUME',D);
  if(!watch)return wait(x,y+4,w,'READING THE LINE');
  list('trend'+k,x,y+2,w,h-2,watch.trend.filter(r=>r[VOL[k]]>0).sort((a,b)=>(b[VOL[k]]||0)-(a[VOL[k]]||0)),(r,q)=>{const c=coreOf(r.ca)||r;
   put(x+1,q,c.t,B);if(!lo)right(x+(m?26:20),q,px(c.p));right(x+(m?40:lo?20:29),q,usd(c.mc));right(e-(m?9:0),q,pc(c[k]),c[k]<0?D:B);if(m)right(e,q,usd(r[VOL[k]]));row(x,q,w,1,()=>open(TICKS.includes(c.t)&&coreOf(c.t)?.ca===c.ca?c.t:c.ca))});
 },
 function(x,y,w,h,on){
  title(x,y,w,'F3','BRIDGE',on);const b=board?.bridge,m=x+w-10,un=' SOLC';
  put(x+1,y+2,' SOLANA ',B,1);put(m,y+2,' CLASSIC ',B,1);line(x+10,y+2,m-x-11,N);put(x+((w-10)>>1),y+2,' 1:1 SOLC ',B);put(m-1,y+2,'►',B);
  if(!b||b.ready==null)return wait(x,y+5,w,board?'NO REPLY FROM THE BRIDGE':'READING THE LINE');
  const s=[['STATE',b.ready?'READY':'CLOSED',B]];if(b.locked!=null)s.push(['LOCKED ON SOLANA',whole(b.locked)+un,B]);
  if(b.locked!=null&&board.usd)s.push(['WORTH','$'+usd(b.locked*board.usd),N]);s.push(['RUN BY','ONE OPERATOR',N]);for(const f of b.flows||[])s.push([new Date(f.at*1e3).toISOString().slice(11,16)+(f.n>0?' ►TO CLASSIC':' ▼BACK TO SOLANA'),(Math.abs(f.n)<1?Math.abs(f.n).toFixed(2):whole(Math.abs(f.n)))+un,f.n>0?B:N]);
  if(b.flows&&!b.flows.length&&h>9)put(x+1,y+9,'NO TRANSFERS OVER 0.01 SOLC JUST NOW.',D);
  s.slice(0,h-4).forEach((r,i)=>{const q=y+4+i,l=x+w-2-r[1].length;put(x+1,q,r[0],D+.08);for(let k=x+3+r[0].length;k<l;k++)if(k%2)put(k,q,'.',.34);right(x+w-2,q,r[1],r[2])});
 },
 function(x,y,w,h,on){
  title(x,y,w,'F4','COPY WATCH',on);right(x+w-2,y+1,'SAME NAME',D);if(!watch)return wait(x,y+4,w,'READING THE LINE');
  watch.copies.forEach((r,i)=>{const q=y+2+i*2;if(q+1>=y+h)return;const ok=r.mark==='OFFICIAL';put(x+1,q,r.t,B);put(x+8,q,ok?' OFFICIAL ':r.mark,ok?B:N,ok?1:0);put(x+20,q,cut(r.ca));right(x+w-2,q,r.count>=30?r.count+'+':r.count,B);put(x+8,q+1,r.why,D);row(x,q,w,2,()=>{open(r.t);sub=2;upd()})});
  const l=watch.copies.find(r=>r.liar);if(h>=12&&l)put(x+1,y+11,`${cut(l.liar.ca)} CLAIMS $${usd(l.liar.mc)}. NOT ${l.t}.`,N);
 },
 function(x,y,w,h,on){
  title(x,y,w,'F5','ALERTS',on);button(x+w-12,y,sound?' SOUND ON  ':' SOUND OFF ',flipSound,sound);
  if(!alerts.length){put(x+1,y+2,'WATCHING THE CLASSIC LEDGER.',N);put(x+1,y+3,'NEW COINS AND TRADES PRINT HERE.',D);return}
  alerts.slice(0,h-2).forEach((a,i)=>{const q=y+2+i;put(x+1,q,a.at,D);put(x+10,q,a.s.slice(0,w-12),i?N:B);row(x,q,w,1,()=>open(a.ca))});
 }];

// ---------- coin page panels ----------
const FILE=['TRADES','COIN','COPIES'];
function trades(x,y,w,h){
  put(x+1,y,'UTC',D);const m=w>50,lo=w<44;put(x+(m?11:10),y,'SIDE',D);right(x+(m?28:lo?Math.min(25,w-10):22),y,'USD',D);if(!lo)right(x+w-(m?12:13),y,'PRICE',D);right(x+w-2,y,'WALLET',D);
  if(!live.trades)return wait(x,y+3,w,live.err?'NO REPLY FROM THE TRADE FEED':'READING THE LINE');if(!live.trades.length)return wait(x,y+3,w,subject().ledger?'NEW TRADES PRINT HERE AS THEY HAPPEN':subject().v24>0?'NO TRADE FEED FOR THIS POOL YET':'NO TRADES YET');
  list('trades',x,y+1,w,h-1,live.trades,(t,q)=>{put(x+1,q,t.at,D);put(x+(m?11:10),q,t.b?'▲BUY':'▼SELL',t.b?B:D+.08);right(x+(m?28:lo?Math.min(25,w-10):22),q,usd(t.usd),t.usd>=1e3?B:N);if(!lo)right(x+w-(m?12:13),q,px(t.p));right(x+w-2,q,(t.w||'').slice(0,6),D)});
}
function file(x,y,w,h){
  const s=subject(),f=live.info,row=(i,a,b,k=N)=>{if(i<h){put(x+1,y+i,a,D+.05);right(x+w-2,y+i,b,k)}};
  row(0,'LEDGER',s.ledger?'CLASSIC':'SOLANA',B);row(1,'HOLDERS',f?.n!=null?whole(f.n):s.hold!=null?whole(s.hold):s.ledger?'NOT PUBLISHED':'--',B);row(2,'TOP 10 WALLETS HOLD',f?.top!=null?f.top.toFixed(1)+'%':'--');
  if(f?.top!=null&&h>3){const n=w-3,k=Math.round(n*Math.min(1,f.top/100));for(let i=0;i<n;i++)cells[(y+3)*C+x+1+i]={c:' ',a:i<k?B:.34,vol:.6}}
  row(4,'AGE',age(s.born));row(5,'POOL',s.ledger?'CLASSIC AMM':s.dex?s.dex+' / '+s.q:'--');
  if(h>7&&s.ca){button(x+1,y+7,' COPY ADDRESS ',()=>copy(s.ca));const u=s.ledger?'https://solanaclassic.io/markets?pool='+s.pool:s.pool?'https://dexscreener.com/solana/'+s.pool:'';if(u)button(x+16,y+7,' OPEN POOL ',()=>window.open(u,'_blank','noopener'));button(w<42?x+1:x+28,y+(w<42?9:7),' COPY LINK ',()=>copy(location.href,'LINK COPIED'))}
}
function twins(x,y,w,h){
  const s=subject(),r=watch?.copies.find(c=>c.ca===s.ca),of=watch?.copies.find(c=>c.t===s.t);
  if(!watch)return wait(x,y+2,w,'READING THE LINE');
  if(!r){if(of&&!s.ledger){put(x+1,y,' COPY ',B,1);put(x+8,y,`NOT THE REAL ${of.t}.`,N);button(x+1,y+2,` OPEN ${of.t} `,()=>open(of.t))}
   else if(of){put(x+1,y,'CLASSIC LEDGER COIN.',N);put(x+1,y+1,poolOf(s.ca)?.origin?'BACKED 1:1 BY '+cut(poolOf(s.ca).origin):'NOT BACKED BY THE SOLANA COIN.',D)}
   else{put(x+1,y,'NOT ON THE COPY WATCH LIST.',N);put(x+1,y+1,'CHECK THE ADDRESS BEFORE YOU TRADE.',D)}return}
  const ok=r.mark==='OFFICIAL';put(x+1,y,ok?' OFFICIAL ':r.mark,B,ok?1:0);put(x+1,y+1,r.why.slice(0,w-2),D+.05);
  put(x+1,y+3,`${r.count} MORE WITH THIS NAME, ${r.dry} EMPTY`.slice(0,w-2),N);
  put(x+1,y+4,'ADDRESS',D);right(x+20,y+4,'MCAP',D);right(x+28,y+4,'LIQ',D);right(x+w-3,y+4,'AGE',D);
  list('twins',x,y+5,w,h-5,r.list,(c,q)=>{put(x+1,q,cut(c.ca));right(x+20,q,usd(c.mc));right(x+28,q,usd(c.liq),c.liq!=null&&c.liq<5?D:N);right(x+w-3,q,age(c.born),D);row(x,q,w,1,()=>open(c.ca))});
}
const tradeUrl=c=>c.ledger?'https://solanaclassic.io/markets?pool='+c.pool:c.ca?'https://jup.ag/tokens/'+c.ca:'';
function quote(x,y,w){
  const c=subject();put(x+1,y,' '+(c.t||'----')+' ',B,1);put(x+4+(c.t||'----').length,y,(c.name||'').slice(0,w-26),N);if(c.ca){right(x+w-2,y,cut(c.ca),D+.08);hit(x+w-11,y,11,1,()=>copy(c.ca))}
  const p='$'+px(c.p);big(x+1,y+1,p);const q=x+4+p.length*2;
  if(c.ledger){put(q,y+1,'ON CLASSIC',B);put(q,y+2,whole(c.n)+' TRADES',N)}else{put(q,y+1,pc(c.h24),B);put(q+9,y+1,'24H',D);put(q,y+2,pc(c.h1),c.h1<0?D+.08:N);put(q+9,y+2,'1H',D)}
  if(!c.ledger&&c.liq!=null&&c.liq<5&&c.mc)put(x+1,y+3,' NO LIQUIDITY. THIS PRICE IS NOT REAL. ',B,1);
  const url=tradeUrl(c);if(url)button(x+w-9,y+1,' TRADE ',()=>window.open(url,'_blank','noopener'));if(c.ca)button(x+w-9,y+2,' COPY  ',()=>copy(c.ca),0);
  let k=x+1;for(const s of [['MCAP',usd(c.mc)],['LIQ',usd(c.liq)],c.ledger?['VOL',usd(c.vol)]:['VOL 24H',usd(c.v24)]]){put(k,y+4,s[0],D);put(k+s[0].length+1,y+4,s[1],B);k+=s[0].length+s[1].length+4}
  if(!c.ledger)Object.keys(TF).forEach((n,i)=>button(x+w-22+i*5,y+5,(' '+n).padEnd(5),()=>{tf=n;live.k=null;pull(true);upd()},n===tf?1:0));
}
function ticks(lo,hi,log){
  const o=[];if(log){for(let e=Math.floor(Math.log10(lo));e<=Math.log10(hi)+1;e++)for(const m of [1,3])o.push(m*10**e)}
  else{const s=(hi-lo)/4,p=10**Math.floor(Math.log10(s)),st=[1,2,5,10].map(m=>m*p).find(v=>v>=s);for(let v=Math.ceil(lo/st)*st;v<=hi;v+=st)o.push(v)}
  return o.filter(v=>v>=lo&&v<=hi);
}
function chart(x,y,w,h){
  if(h<6)return;const ax=10,cwid=w-ax-1,vh=h>15?3:2,ph=h-vh-1,s=subject();
  if(!live.k?.length){for(let r=y;r<y+h;r++)for(let c=x+1;c<x+w-1;c+=4)put(c+(r%2)*2,r,'.',.28);const t=live.k?(s.ledger?' CHART STARTS WITH THE NEXT TRADE ':s.v24>0?' NO CHART DATA FOR THIS POOL YET ':' NO TRADES TO CHART YET '):live.kerr?' CHART LINE BUSY. TRYING AGAIN ':' DRAWING CHART ';put(x+((w-t.length)>>1),y+(h>>1),t,B,1);if(live.k&&!s.ledger&&s.v24>0&&s.pool){const b=' OPEN ON DEXSCREENER ';button(x+((w-b.length)>>1),y+(h>>1)+2,b,()=>window.open('https://dexscreener.com/solana/'+s.pool,'_blank','noopener'))}return}
  const K=live.k.slice(-cwid),n=K.length,off=cwid-n;let mn=Math.min(...K.map(v=>v[3])),mx=Math.max(...K.map(v=>v[2]));if(mx/mn<1.02){mn*=.98;mx*=1.02}
  const log=mx/mn>6,f=log?Math.log:v=>v,a=f(mn),b=f(mx),m=(b-a)*.04,lo=a-m,hi=b+m,Y=v=>(hi-f(v))/(hi-lo)*ph,mv=Math.max(...K.map(v=>v[5]),1e-9),used=new Set();
  const last=K.at(-1)[4],lr=Math.min(ph-1,Math.max(0,Math.floor(Y(last))));used.add(lr);
  for(const v of ticks(mn,mx,log)){const r=Math.floor(Y(v));if(r<0||r>=ph)continue;for(let c=x+1;c<x+1+cwid;c+=2)put(c,y+r,'·',.36);if(!used.has(r)){used.add(r);put(x+cwid+2,y+r,px(v),D+.05)}}
  K.forEach((v,i)=>{const c=x+1+off+i,up=v[4]>=v[1],t=Y(Math.max(v[1],v[4])),bt=Math.max(Y(Math.min(v[1],v[4])),t+.28),wt=Y(v[2]),wb=Y(v[3]);
   for(let r=Math.max(0,Math.floor(wt));r<ph;r++){const cl=q=>Math.min(1,Math.max(0,q-r));cells[(y+r)*C+c]={c:' ',a:N,bar:[cl(t),cl(bt),cl(wt),cl(wb),up]}}
   for(let r=0;r<vh;r++){const q=Math.sqrt(v[5]/mv)*vh-(vh-1-r);if(q>0)cells[(y+ph+r)*C+c]={c:' ',a:D,vol:Math.min(1,q)}}});
  put(x+cwid+1,y+lr,(' '+px(last)).padEnd(ax),B,1);put(x+cwid+2,y+ph+vh-1,'VOLUME',D);
  cg={x:x+1+off,y,w:n,h:ph+vh};const at=over&&over[0]>=cg.x&&over[0]<cg.x+n&&over[1]>=y&&over[1]<y+ph+vh?Math.floor(over[0]-cg.x):-1;
  if(at>=0){const v=K[at],c=cg.x+at;for(let r=y;r<y+ph+vh;r++){const i=r*C+c;if(!cells[i]?.bar&&!cells[i]?.vol)put(c,r,'│',.6)}
   const t=new Date(v[0]*1e3).toISOString().slice(5,16).replace('-','/').replace('T',' ');put(x+1,y-1,(w>=84?`${t}  O ${px(v[1])}  H ${px(v[2])}  L ${px(v[3])}  C ${px(v[4])}  VOL ${usd(v[5])}`:`${t.slice(6)} ${px(v[4])} VOL ${usd(v[5])}`).slice(0,w-(s.ledger?2:25)),B)}
  const lab=Math.min(cwid>60?5:3,Math.floor(n/7));for(let i=0;i<lab;i++){const j=lab>1?Math.round(i*(n-1)/(lab-1)):0,d=new Date(K[j][0]*1e3).toISOString(),t=tf==='4H'&&!s.ledger?d.slice(5,10).replace('-','/'):d.slice(11,16);put(Math.min(x+1+off+j-(i?2:0),x+cwid-4),y+h-1,t,D)}
  put(x+cwid+2,y+h-1,'UTC',D);
}
function tape(){
  const all=[],add=(s,a,k)=>[...s].forEach(z=>all.push([z,a,k]));
  for(const k of TICKS){const c=coreOf(k);add(k,B,k);add(' '+px(c?.p)+' ',N,k);add(pc(c?.h1)+' 1H',c?.h1<0?D+.08:N,k);add('     ',N,k)}
  for(let i=0;i<C;i++){const q=all[(i+tapeX)%all.length];put(i,0,q[0],q[1])}
  hits.unshift([0,0,C,1,x=>open(all[(Math.floor(x)+tapeX)%all.length][2])]);
}
// VINTAGE's own coin and X account, once they are set in coin.js
function own(){
  if(!CA&&!X)return;put(0,2,' '.repeat(C),N);let x=1;
  if(CA){put(x,2,'$VINTAGE',B);put(x+9,2,wide?CA:cut(CA),N);x+=10+(wide?CA.length:10);button(x,2,' COPY ',()=>copy(CA));x+=8}
  if(X)button(x,2,wide?' X @'+X.toUpperCase()+' ':' OPEN X ',()=>window.open('https://x.com/'+X,'_blank','noopener'),0);
}
const HELP=[['START HERE',1],['CLICK ANY COIN: CHART, TRADES AND HOLDERS.'],['OR SEARCH: TYPE A NAME OR PASTE AN ADDRESS.'],['POINT AT THE CHART TO READ ANY CANDLE.'],['TRADE OPENS THE COIN WHERE YOU CAN BUY IT.'],[''],
 ['F1 NEW     COINS THAT JUST LAUNCHED'],['F2 TREND   WHAT IS TRADED MOST RIGHT NOW'],['F3 BRIDGE  SOLC MOVING TO CLASSIC AND BACK'],['F4 COPY    WHICH COIN IS THE REAL ONE'],['F5 ALERT   NEW COINS AND TRADES, LIVE'],[''],
 ['IS THIS COIN REAL?',1],['OFFICIAL    NAMED BY SOLANA CLASSIC, OR MADE'],['            BY THE WALLET THAT CREATED SOLC'],['UNVERIFIED  WE FOUND NO SUCH PROOF'],['NO SOURCE   IT LISTS NO SITE OR X AT ALL'],['']];
function help(){
  const w=50,x=wide?(C-w)>>1:Math.max(0,(C-46)>>1),y=7;
  HELP.forEach(([t,h],i)=>{t=wide?t:t.replace(/^(F\d \w+) +/,(m,a)=>a.padEnd(10));put(x+1,y+i,h===1?' '+t+' ':t,h===1?B:N,h===1?1:0)});
  const q=y+HELP.length;button(x+1,q,green?' GREEN ':' AMBER ',()=>key('F9'));button(x+10,q,sharp?' FLAT SCREEN ':' CURVED SCREEN ',()=>key('F6'));button(x+27,q,sound?' SOUND ON ':' SOUND OFF ',flipSound);
}
const everyCoin=()=>{const m=new Map();for(const c of board?.coins||[])m.set(c.ca,{...c,k:c.t});for(const c of [...(watch?.trend||[]),...(watch?.fresh||[])])if(!m.has(c.ca))m.set(c.ca,{...c,k:c.ca});for(const p of board?.ledger?.pools||[])m.set(p.ca,{...p,mc:p.p*1e9*(board.usd||0),k:p.ca,ledger:1});return[...m.values()]};
function matches(){
  const v=inp.value.trim().toUpperCase();if(!v||v.length>20)return[];
  return everyCoin().map(c=>[c.t===v?0:c.t.startsWith(v)?1:c.name.includes(v)?2:9,c]).filter(m=>m[0]<9).sort((a,b)=>a[0]-b[0]||(b[1].mc||0)-(a[1].mc||0)).slice(0,6).map(m=>m[1]);
}
function suggest(y){
  const m=matches();if(!m.length)return;pick=Math.min(pick,m.length-1);const w=Math.min(C,60);
  m.forEach((c,i)=>{const q=y+1+i,on=i===pick?1:0;put(0,q,' '.repeat(w),on?B:.36,1);const t=(x,s,a=B)=>{for(let k=0;k<s.length;k++)if(x+k<w)cells[q*C+x+k]={c:s[k],a:on?B:a,inv:on}};
   if(!on)for(let k=0;k<w;k++)cells[q*C+k]=undefined;t(1,on?'►':' ');t(3,c.t);if(w>50)t(15,c.name.slice(0,20),N);t(w-20,c.ledger?'CLASSIC':'SOLANA',N);const s=usd(c.mc);t(w-1-s.length,s);hits.unshift([0,q,w,1,()=>open(c.k),1])});
  put(0,y+1+m.length,'─'.repeat(w),D);
}
function command(y){
  const v=inp.value.toUpperCase(),room=C-(view!=='home'?20:13);line(0,y-1,C);line(0,y+1,C);put(1,y,'►',B);put(4,y,v.slice(-room),B);
  if(!v)put(6,y,(msg||(wide?'SEARCH A COIN, OR PASTE AN ADDRESS':'SEARCH A COIN')).slice(0,room),msg?B:N);
  if(blink)put(4+Math.min(v.length,room),y,' ',B,1);
  put(C-7,y,'  GO  ',B,1);hit(C-9,y-1,9,3,run);if(view!=='home'){put(C-14,y,' HOME ',B,1);hit(C-15,y-1,7,3,home)}
}
function tabs(x,y,w,h){line(x,y,w);let q=x+1;FILE.forEach((n,i)=>{button(q,y,' '+n+' ',()=>{sub=i;upd()},i===sub?1:0);q+=n.length+3});[trades,file,twins][sub](x,y+1,w,h-1)}
function fkeys(y,h){
  const K=FK(),w=C/K.length;K.forEach((f,i)=>{const a=Math.round(i*w),b=Math.round((i+1)*w)-1,on=view==='page'&&i===panel;
   for(let r=0;r<h;r++)put(a,y+r,' '.repeat(b-a),on?B:D+.08,1);
   if(h>1){put(a+1,y,f[0],on?B:D+.08,1);put(a+1,y+1,f[1],on?B:D+.08,1)}else put(a+1,y,f[0]+' '+f[1],on?B:D+.08,1);
   hit(a,y-(h>1?0:1),b-a+1,h+1,()=>key(f[0]))});
}
const BOOT=()=>['VINTAGE TERMINAL V1.0','',`SCREEN ${C} X ${R} ........ OK`,'KEYBOARD ............ OK','','CONNECTING TO CLASSIC LEDGER',board?.ledger?`SLOT ${whole(board.ledger.slot)} ........ OK`:board?'LEDGER .............. NO REPLY':'DIALING .............',board?.coins.length?'QUOTES .............. OK':'QUOTES ..............','','INDEPENDENT TERMINAL.','NOT RUN BY YOKAICAPITAL,','SOLANA CLASSIC OR SOLANA.','','READY'];
function compose(){
  cells=new Array(C*R);hits=[];zones=[];cg=null;
  if(booting){let n=bootN,y=Math.max(2,(R>>1)-9),x=wide?(C>>1)-16:3;for(const [i,l] of BOOT().entries()){if(n<=0)break;put(x,y+i,l.slice(0,n),i?N:B);const k=n;n-=l.length+3;if(n<=0)put(x+Math.min(l.length,k),y+i,' ',B,1)}hit(0,0,C,R,endBoot);return}
  tape();
  put(0,1,' '.repeat(C),N,1);put(1,1,'VINTAGE',B,1);hit(0,1,9,1,home);put(10,1,C>=112?'SOLANA CLASSIC ON A 1985 TERMINAL':'SOLANA CLASSIC',N,1);button(C-6,1,' HELP ',()=>{if(location.hash==='#help')home();else location.hash='help'});
  const late=!boardOk||(board&&Date.now()-Math.max(board.coinsAt,board.ledgerAt)>12e4),slot=wide&&board?.ledger?'CLASSIC SLOT '+whole(board.ledger.slot)+'    ':'';right(C-8,1,slot+(late?'LINE DOWN  ':wide?'LIVE  ':'')+utc()+(wide?' UTC':''),N,1);if(view==='help'){help();own();command(4);suggest(4);fkeys(wide?R-1:R-2,wide?1:2);return}
  const ky=wide?R-1:R-2,end=wide?R-3:R-3,top=7;
  if(view==='page'){const w=Math.min(C-(wide?8:0),84),x=(C-w)>>1;put(x+1,top,ABOUT[panel].slice(0,w-2),N);PANELS[panel](x,top+2,w,end-top-2,1)}
  else if(wide){
   const L=Math.round(C*.6),x2=L+2,w2=C-x2-1;quote(0,top,L);chart(0,top+6,L,end-top-6);for(let q=top;q<end;q++)put(L,q,'│',D);
   if(view==='home')PANELS[1](x2,top,w2,end-top,0);else tabs(x2,top,w2,end-top);
  }else{const ph=view==='home'?12:14,py=end-ph;quote(0,top,C);chart(0,top+6,C,py-top-7);if(view==='home')PANELS[1](0,py,C,ph,0);else tabs(0,py,C,ph)}
  if(wide)put(1,R-2,'INDEPENDENT. NOT RUN BY YOKAICAPITAL, SOLANA CLASSIC OR SOLANA.',D);
  own();command(4);suggest(4);fkeys(ky,wide?1:2);
}
// ---------- cell painter ----------
const ink=a=>{const v=Math.round(a*255);return`rgb(${v},${v},${v})`};
function cell(i){
  const q=cells[i],x=pad+(i%C)*cw,y=pad+Math.floor(i/C)*ch;if(q?.skip)return;
  const x0=Math.round(x),y0=Math.round(y),w=Math.round(x+cw*(q?.big?2:1))-x0,h=Math.round(y+ch*(q?.big?2:1))-y0;
  g.fillStyle=q?.inv?ink(q.a*.82):'#000';g.fillRect(x0,y0,w,h);if(!q)return;g.fillStyle=q.inv?'#000':ink(q.a);
  if(q.bar){const [t,b,wt,wb,up]=q.bar,u=Math.max(1,Math.round(cw/4)),m=x0+Math.round(w/2-u/2);
   g.fillStyle=ink(.27);for(let r=Math.floor(wb*h);r<h;r+=u*2)for(let c=(Math.round(r/u/2)%2)*u;c<w;c+=u*2)g.fillRect(x0+c,y0+r,Math.min(u,w-c),Math.min(u,h-r));
   g.fillStyle=ink(up?.8:.5);if(wb>wt)g.fillRect(m,y0+wt*h,u,(wb-wt)*h);if(b>t){g.fillStyle=ink(up?1:.55);g.fillRect(x0,y0+t*h,w-Math.max(1,u>>1),(b-t)*h)}return}
  if(q.vol){g.fillRect(x0,y0+h*(1-q.vol),w-Math.max(1,Math.round(cw/8)),h*q.vol);return}
  const t=Math.max(1,Math.round(cw/7));
  if(q.c==='─'){g.fillRect(x0,y0+(h>>1),w,t);return}if(q.c==='│'){g.fillRect(x0+(w>>1),y0,t,h);return}
  if('▲▼►'.includes(q.c)){const s=Math.floor(w*.42),mx=x0+w/2,my=y0+h*.53;g.beginPath();if(q.c==='►'){g.moveTo(x0+1,my-s);g.lineTo(x0+w-1,my);g.lineTo(x0+1,my+s)}else{const d=q.c==='▲'?1:-1;g.moveTo(mx,my-s*d);g.lineTo(mx+s,my+s*d*.8);g.lineTo(mx-s,my+s*d*.8)}g.fill();return}
  if(q.c===' ')return;const k=q.big?2:1;g.save();g.translate(x0,y0+h*.77);g.scale(k,k);g.fillText(q.c,0,0);g.restore();
}
const same=(a,b)=>a===b||(a&&b&&a.c===b.c&&a.a===b.a&&!a.inv===!b.inv&&!a.big===!b.big&&!a.skip===!b.skip&&a.vol===b.vol&&String(a.bar)===String(b.bar));
function lift(){
  const h=over&&!over[2]&&find(over[0],over[1]);if(!h||booting)return;const [x,y,w,k]=h;if(w*k>C*4)return;
  for(let r=Math.ceil(y);r<y+k;r++)for(let c=Math.max(0,x);c<Math.min(C,x+w);c++){const i=r*C+c,q=cells[i];if(r<0||r>=R)continue;if(h[5])cells[i]=q?{...q,a:B,inv:1}:{c:' ',a:B,inv:1};else if(q&&q.a>.3)cells[i]={...q,a:B}}
}
function paint(all){compose();lift();let n=0;for(let i=0;i<C*R;i++)if(all||!same(cells[i],shown[i])){cell(i);n++}if(n)for(let i=0;i<C*R;i++)if(cells[i]?.big)cell(i);shown=cells;if(n)dirty=true}
function read(){let s='';for(let y=1;y<R;y++){for(let x=0;x<C;x++)s+=cells[y*C+x]?.c||' ';s+='\n'}mirror.textContent=s.replace(/ +\n/g,'\n')}
const upd=()=>{paint();read()};
function size(){
  const w=innerWidth,h=innerHeight;if(!w||!h)return;dpr=w<600?Math.min(devicePixelRatio||1,3):Math.min(devicePixelRatio||1,2,2400/w);
  wide=w>=980&&h>=560;W=cv.width=tx.width=Math.round(w*dpr);H=cv.height=tx.height=Math.round(h*dpr);bez=w<600?5:12;pad=(w<600?7:20)*dpr;const iw=W-2*pad,ih=H-2*pad;
  if(wide){R=h<780?29:31;ch=ih/R;C=Math.max(90,Math.min(132,Math.round(iw/(ch/2.08))));cw=iw/C}
  else{C=w<560?46:Math.max(56,Math.min(84,Math.round(w/9.6)));cw=iw/C;R=Math.max(34,Math.min(56,Math.floor(ih/(cw*2.12))));ch=ih/R}
  curve=sharp?0:wide?.03:.016;g.fillStyle='#000';g.fillRect(0,0,W,H);g.font=`${Math.min(cw/.4,ch*1.22)}px VT`;g.textBaseline='alphabetic';T.size(W,H);
  shown=[];paint(true);read();const y=(pad+4*ch)/dpr;Object.assign(inp.style,{left:pad/dpr+'px',top:y-10+'px',width:(C-16)*cw/dpr+'px',height:ch/dpr+20+'px'});
}

// ---------- lines out ----------
const json=async(u,ms=12000)=>{const r=await fetch(u,{signal:AbortSignal.timeout(ms)});if(!r.ok)throw new Error(r.status);return r.json()};
const GT='https://api.geckoterminal.com/api/v2/networks/solana/';
function news(old,now){
  if(!old||!now)return;const was=new Map(old.pools.map(p=>[p.ca,p]));
  for(const p of now.pools){const o=was.get(p.ca);if(!o)alert_(p.t+' IS NEW ON CLASSIC',p.ca);else if(p.n>o.n){const v=(p.vol-o.vol)*(board.usd||0);alert_(`${p.t} ${p.n-o.n} NEW TRADE${p.n-o.n>1?'S':''}, $${usd(v)}`,p.ca);const u=board.usd||0,r=printed[p.ca]??=[];r.unshift({at:Date.now()/1e3|0,b:p.liq>=o.liq,n:p.vol-o.vol,k:p.p?(p.vol-o.vol)/p.p:0,w:''});r.length=Math.min(r.length,60);mem.set('printed',printed)}}
}
function alert_(s,ca){alerts.unshift({s,ca,at:utc()});alerts.length=Math.min(alerts.length,30);say(s);beep(880,.09);beep(1320,.09,.12)}
async function pullBoard(){try{const b=await json('/api/board'),old=board?.ledger;const last=board;board=b;if(!b.coins.length&&last)board.coins=last.coins;if(!b.ledger&&last)board.ledger=last.ledger;boardOk=true;news(old,b.ledger)}catch{boardOk=false}upd()}
async function pullWatch(){try{watch=await json('/api/watch',25000)}catch{}upd()}
let turn=0,infoAt=0;const printed=mem.get('printed',{});
async function pull(fresh){
  if(document.hidden&&!fresh)return;const k=view==='coin'?id:'SOLC',me=fresh?++turn:turn,ok=()=>me===turn;
  if(fresh&&live.key!==k){live={key:k};infoAt=0}
  if(!board)return;const p=poolOf(k);
  if(p){try{const j=await json('/api/trades?mint='+p.ca,25000),r=j.down?(printed[p.ca]||[]):j.trades;if(!ok())return;const u=board.usd||0;live.trades=r.map(t=>({at:new Date(t.at*1e3).toISOString().slice(11,19),b:t.b,usd:t.n*u,p:t.k?t.n/t.k*u:null,w:t.w}));let prev=null;live.k=[...r].reverse().filter(t=>t.k).map(t=>{const v=t.n/t.k*u,o=prev??v;prev=v;return[t.at,o,Math.max(o,v),Math.min(o,v),v,t.n*u]});live.err=false}catch{live.err=true;live.kerr=true}return ok()&&upd()}
  const c=anyOf(k),ca=c?.ca||(TICKS.includes(k)?null:k);let pool=c?.pool;
  if(!ca)return;
  if(!coreOf(k)||!pool)try{const ps=(await json('https://api.dexscreener.com/token-pairs/v1/solana/'+ca)).filter(q=>q.baseToken.address===ca);if(!ok())return;
   if(!ps.length&&!pool){live.k=[];live.trades=[];say('NO POOL FOUND FOR THAT ADDRESS');return upd()}
   if(ps.length){const m=[...ps].sort((a,b)=>(b.volume?.h24||0)-(a.volume?.h24||0))[0],sum=f=>ps.reduce((a,q)=>a+(f(q)||0),0),A=(s,n)=>String(s||'').replace(/[^\x20-\x7e]/g,'').trim().toUpperCase().slice(0,n);pool=m.pairAddress;
    live.quote={ca,t:A(m.baseToken.symbol,10)||'?',name:A(m.baseToken.name,24),p:+m.priceUsd||null,mc:m.marketCap??m.fdv??null,liq:sum(q=>q.liquidity?.usd),v24:sum(q=>q.volume?.h24),h1:m.priceChange?.h1??null,h24:m.priceChange?.h24??null,pool,dex:A(m.dexId,12),q:A(m.quoteToken.symbol,8),born:Math.min(...ps.map(q=>q.pairCreatedAt||9e15))/1e3|0}}}catch{}
  if(!pool||!ok())return upd();upd();
  const t=TF[tf],jobs=[json(`/api/chart?pool=${pool}&tf=${tf}`).then(j=>j.k).catch(()=>json(`${GT}pools/${pool}/ohlcv/${t[0]}?aggregate=${t[1]}&limit=170`).then(j=>j.data.attributes.ohlcv_list.map(r=>r.map(Number)).reverse())).then(k=>{if(ok()){live.k=k;live.kerr=false}}).catch(()=>{if(ok())live.kerr=true})];
  if(view==='coin'){jobs.push(json(`${GT}pools/${pool}/trades`).then(j=>{if(ok()){live.trades=j.data.map(({attributes:a})=>{const b=a.to_token_address===ca;return{at:a.block_timestamp.slice(11,19),b,usd:+a.volume_in_usd,p:+(b?a.price_to_in_usd:a.price_from_in_usd),w:a.tx_from_address}});live.err=false}}).catch(()=>{if(ok())live.err=true}));
   if(Date.now()-infoAt>12e4){jobs.push(json(`${GT}tokens/${ca}/info`).then(j=>{const h=j.data.attributes.holders;if(ok())infoAt=Date.now();if(ok()&&h)live.info={n:h.count??null,top:h.distribution_percentage?.top_10!=null?+h.distribution_percentage.top_10:null}}).catch(()=>{}))}}
  await Promise.all(jobs);if(ok())upd();
}

// ---------- operator ----------
const say=s=>{msg=s;msgT=performance.now()+3600};
let ac;const beep=(f,d=.05,w=0)=>{if(!sound||!ac)return;const o=ac.createOscillator(),v=ac.createGain(),t=ac.currentTime+w;o.type='square';o.frequency.value=f;v.gain.setValueAtTime(.035,t);v.gain.exponentialRampToValueAtTime(.0001,t+d);o.connect(v).connect(ac.destination);o.start(t);o.stop(t+d)};
function flipSound(){sound=sound?0:1;if(sound){ac??=new(window.AudioContext||window.webkitAudioContext)();ac.resume();beep(660,.08)}say(sound?'SOUND ON':'SOUND OFF');upd()}
const copy=async(s,t='ADDRESS COPIED')=>{try{await navigator.clipboard.writeText(s);say(t)}catch{say(s)}upd()};
function endBoot(){if(!booting)return;booting=false;try{sessionStorage.setItem('booted',1)}catch{}if(!mem.get('been',0)){mem.set('been',1);}paint(true);read()}
const route=()=>{const h=decodeURIComponent(location.hash.slice(1));if(h&&(TICKS.includes(h.toUpperCase())||/^[1-9A-HJ-NP-Za-km-z]{32,44}$/.test(h))){const n=TICKS.includes(h.toUpperCase())?h.toUpperCase():h;if(n!==id||view!=='coin')sub=0;view='coin';id=n}else if(PAGES.includes(h)){view='page';panel=PAGES.indexOf(h)}else view=h==='help'?'help':'home';scroll={};pull(true);upd()};
function open(k){inp.value='';const c=TICKS.find(t=>coreOf(t)?.ca===k);if(location.hash==='#'+(c||k))route();else location.hash=c||k}
function home(){inp.value='';if(location.hash)history.pushState(null,'',location.pathname);route()}
function key(f){beep(520,.03);const i=['F1','F2','F3','F4','F5'].indexOf(f);if(f==='F9'){green=1-green;mem.set('green',green);say(green?'GREEN PHOSPHOR':'AMBER PHOSPHOR')}else if(f==='F8')return flipSound();else if(i>=0){if(view==='page'&&panel===i){if(i===0)net=1-net;if(i===1)win=(win+1)%3}else{location.hash=PAGES[i];return}}else if(f==='F6'){sharp=1-sharp;mem.set('sharp',sharp);say(sharp?'SHARP SCREEN':'CURVED SCREEN');size()}upd()}
function run(){
  const m=matches(),chosen=pick||(m[0]&&m[0].t!==inp.value.trim().toUpperCase())?m[pick]:null;
  const raw=inp.value.trim().replace(/\s*<?\bGO\b>?$/i,'').trim(),v=raw.toUpperCase();inp.value='';beep(780,.05);const p0=pick;pick=0;
  const f={NEW:'F1',TREND:'F2',BRIDGE:'F3',COPY:'F4',ALERT:'F5',SHARP:'F6',SOUND:'F8',COLOR:'F9'}[v];
  if(!v)say('TYPE A COIN FIRST');else if(f&&!p0)return key(f);else if(v==='HOME')return home();else if(v==='HELP'||v==='?'){location.hash='help';return}
  else if(chosen)return open(chosen.k);else if(TICKS.includes(v))return open(v);else if(/^[1-9A-HJ-NP-Za-km-z]{32,44}$/.test(raw))return open(raw);
  else{const c=[...(board?.ledger?.pools||[]),...(watch?.trend||[]),...(watch?.fresh||[])].find(r=>r.t===v);if(c)return open(c.ca);say(v.slice(0,14)+' NOT FOUND. PASTE ITS ADDRESS')}
  upd();
}
inp.addEventListener('input',()=>{pick=0;beep(300+Math.random()*60,.015);upd()});
addEventListener('keydown',e=>{
  if(e.metaKey||e.ctrlKey||e.altKey){if(e.key.toLowerCase()==='v')inp.focus();return}
  if(booting){endBoot();if(e.key.length>1)return}
  if(/^F([1-689])$/.test(e.key)){e.preventDefault();return key(e.key)}if(e.target.closest?.('nav'))return;
  if(e.key==='Escape'){if(inp.value){inp.value='';pick=0;return upd()}return home()}
  const n=matches().length;if(n&&(e.key==='ArrowDown'||e.key==='ArrowUp'||e.key==='Tab')){e.preventDefault();pick=(pick+(e.key==='ArrowUp'?n-1:1))%n;return upd()}
  if(e.key==='?'&&!inp.value){e.preventDefault();location.hash='help';return}if(e.key==='Enter'){e.preventDefault();run()}else if(e.key.length===1&&document.activeElement!==inp)inp.focus();
});
addEventListener('popstate',route);
const at=e=>{let x=e.clientX*dpr/W,y=e.clientY*dpr/H;if(T.gl){const a=(x-.5)/(.5-bez*dpr/W),b=(y-.5)/(.5-bez*dpr/H);x=a*(1+curve*b*b)*.5+.5;y=b*(1+curve*a*a)*.5+.5}return[(x*W-pad)/cw,(y*H-pad)/ch]};
const find=(x,y)=>hits.find(h=>x>=h[0]&&x<h[0]+h[2]&&y>=h[1]&&y<h[1]+h[3]);
// a finger is wider than a letter: a near miss counts for the closest button
const target=(e,loose)=>{const [x,y]=at(e);let h=find(x,y);if(!h&&loose){let b=1.6;for(const q of hits){const d=Math.max(q[0]-x,x-q[0]-q[2],0)*.5+Math.max(q[1]-y,y-q[1]-q[3],0);if(d<b){b=d;h=q}}}return h&&[h,x]};
cv.addEventListener('click',e=>{if(touch?.moved)return;const h=target(e,e.pointerType==='touch');if(h)h[0][4](h[1])});
const inside=p=>zones.find(z=>p[0]>=z[0]&&p[0]<z[0]+z[2]&&p[1]>=z[1]&&p[1]<z[1]+z[3]);
cv.addEventListener('wheel',e=>{const z=inside(at(e));if(!z)return;scroll[z[4]]=(scroll[z[4]]||0)+Math.sign(e.deltaY);upd()},{passive:true});
cv.addEventListener('pointerdown',e=>{const p=at(e);touch=null;if(e.pointerType==='mouse')return;const z=inside(p);touch={y:p[1],key:z?.[4],o:z?scroll[z[4]]||0:0,moved:false};over=[p[0],p[1],1];paint()});
cv.addEventListener('pointerleave',()=>{over=null;paint()});
cv.addEventListener('pointermove',e=>{
  const p=at(e);if(e.pointerType!=='mouse'){if(!touch)return;const d=Math.round(touch.y-p[1]);if(touch.key&&d){touch.moved=true;scroll[touch.key]=touch.o+d}over=[p[0],p[1],1];return paint()}
  cv.style.cursor=target(e)?'pointer':cg&&p[0]>=cg.x&&p[0]<cg.x+cg.w&&p[1]>=cg.y&&p[1]<cg.y+cg.h?'crosshair':'default';
  if(!over||Math.floor(over[0])!==Math.floor(p[0])||Math.floor(over[1])!==Math.floor(p[1])){over=p;paint()}
});
const nav=document.getElementById('keys');[...FK(),['F6','SHARP'],['F8','SOUND'],['F9','COLOR']].forEach(f=>{const b=document.createElement('button');b.textContent=f.join(' ');b.onclick=()=>{endBoot();key(f[0])};nav.append(b)});
let last=0,tick=0,bl=0,settle=0;
function frame(t){
  requestAnimationFrame(frame);if(t-last<30)return;last=t;let go=false;
  if(booting){bootN+=still?999:4;go=true;if(bootN>BOOT().reduce((a,l)=>a+l.length+3,0)+(board?40:260))endBoot()}
  else{if(!still&&t-tick>170){tick=t;tapeX++;go=true}if(t-bl>530){bl=t;blink=still||!blink;go=true}if(msg&&t>msgT){msg='';go=true}}
  if(go)paint();const mv=Math.abs(green-greenNow)>.004;if(mv)greenNow+=(green-greenNow)*(still?1:.22);
  if(dirty)settle=30;if(mv||settle-->0){T.show({dirty,green:greenNow,top:1-(pad+ch)/H,curve,scan:sharp?.05:.16,bez:bez*dpr,lines:R*Math.max(4,Math.min(10,Math.round(ch/3.4)))});dirty=false}
}
const every=(s,f)=>setInterval(()=>{if(!document.hidden)f()},s*1e3);
document.fonts.load('40px VT').finally(()=>{
  try{if(sessionStorage.getItem('booted'))booting=false}catch{}
  size();if(location.hash)route();addEventListener('resize',size);requestAnimationFrame(frame);
  if(booting)setTimeout(endBoot,4500);
  pullBoard().then(()=>pull(true));pullWatch().then(()=>{if(view==='coin'&&!live.k)pull(true)});
  every(12,pullBoard);every(45,pullWatch);every(20,()=>pull());
  document.addEventListener('visibilitychange',()=>{if(!document.hidden){pullBoard();pull()}});
});
