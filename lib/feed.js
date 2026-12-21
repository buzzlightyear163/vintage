export const SITE='https://solanaclassic.io';
export const SOLC='9Dhqtqn6CbMobNBcEZVDD6MUNJjsxdx4RNrtKWAUSoLC';
// The wallet that created SOLC on pump.fun. A coin it also created is marked official.
export const DEV='2w3zDW2e1KjYtM2pHTkgh78L8DjMrC6fuB9uhwKNigTs';
const VAULT_OWNER='HCdbsiFtA5ebqB1eDarEw9uvub9S3k4gjhCNeZtVTsLN';
const GENESIS='DnysGa3U88dFuyTKMS9JzoP1sWRpJATw5GvcBYunrGPd';
export const CORE=[
 {t:'SOLC',ca:SOLC,name:'SOLANA CLASSIC'},
 {t:'YOKAI',ca:'9MX6LvQ3QSc7e7k1jNGg7xVzmhjoqTWTVVVndUNjpump',name:'THE ASIAN BULL'},
 {t:'CCAT',ca:'5NXzbLD9bU61gjW7DLCsFcMWATRd93W4LS3vAUH17f7u',name:'CLASSIC CAT'},
 {t:'BTCC',ca:'EFdLfMdPF5kLhzTtn8kdcK5CHpwQidk6NXcK3fnWETCH',name:'BITCOIN CLASSIC'}];
export const B58=/^[1-9A-HJ-NP-Za-km-z]{32,44}$/;

const mem=new Map();
/** Fresh for ttl seconds, then reread. If a read fails, serve the last good answer for up to 15 minutes, with its age. */
export async function keep(key,ttl,fn){
  const h=mem.get(key),now=Date.now();
  if(h&&now-h.at<ttl*1e3)return{v:h.v,at:h.at};
  try{const v=await fn();mem.set(key,{v,at:now});return{v,at:now}}
  catch(e){console.warn('feed',key,String(e.message||e));if(h&&now-h.at<9e5)return{v:h.v,at:h.at,stale:true};return{v:null,at:0,stale:true}}
}
export async function get(url,body,ms=9000){
  const r=await fetch(url,{method:body?'POST':'GET',headers:{accept:'application/json',...(body?{'content-type':'application/json'}:{})},body:body&&JSON.stringify(body),signal:AbortSignal.timeout(ms)});
  if(!r.ok)throw new Error(r.status+' '+new URL(url).host);return r.json();
}
export const clean=(s,n)=>String(s||'').normalize('NFKD').replace(/[^\x20-\x7e]/g,'').replace(/\s+/g,' ').trim().toUpperCase().slice(0,n);
const num=x=>{const n=Number(x);return x==null||!Number.isFinite(n)?null:n};

export const basePairs=(ps,ca)=>(ps||[]).filter(p=>p.chainId==='solana'&&p.baseToken?.address===ca);
/** The pool a coin is quoted from: the one with the most 24h volume. */
export function quoteOf(ps){
  if(!ps.length)return null;
  const m=[...ps].sort((a,b)=>(b.volume?.h24||0)-(a.volume?.h24||0)||(b.liquidity?.usd||0)-(a.liquidity?.usd||0))[0];
  const sum=f=>ps.reduce((a,p)=>a+(f(p)||0),0),ch=m.priceChange||{};
  return{ca:m.baseToken.address,t:clean(m.baseToken.symbol,10),name:clean(m.baseToken.name,24),p:num(m.priceUsd),mc:num(m.marketCap??m.fdv),liq:sum(p=>p.liquidity?.usd),
   h1:num(ch.h1),h6:num(ch.h6),h24:num(ch.h24),v1:sum(p=>p.volume?.h1),v6:sum(p=>p.volume?.h6),v24:sum(p=>p.volume?.h24),
   pool:m.pairAddress,dex:clean(m.dexId,12),q:clean(m.quoteToken?.symbol,8),born:Math.min(...ps.map(p=>p.pairCreatedAt||9e15))/1e3|0,web:!!(m.info?.websites?.length||m.info?.socials?.length)};
}
export const core=()=>keep('core',10,async()=>{
  const r=await Promise.all(CORE.map(c=>get('https://api.dexscreener.com/token-pairs/v1/solana/'+c.ca).then(p=>({...quoteOf(basePairs(p,c.ca)),t:c.t,name:c.name,ca:c.ca})).catch(()=>null)));
  if(!r.some(Boolean))throw new Error('no quotes');return r.filter(Boolean)});
export const solcUsd=()=>keep('usd',10,async()=>{const j=await get(SITE+'/api/solc');if(!(j.usd>0))throw new Error('no usd');return j.usd});
export const ledger=()=>keep('ledger',8,async()=>{
  const j=await get(SITE+'/api/markets/snapshot');if(j.genesis!==GENESIS)throw new Error('wrong genesis');
  return{slot:j.slot,time:j.time,pools:j.pools.map(p=>{const n=Number(p.nativeReserve)/1e9,k=Number(p.tokenReserve)/1e6;
   return{ca:p.mint,pool:p.address,t:clean(p.symbol,10),name:clean(p.name,24),born:p.createdAt,p:k?n/k:null,liq:n,vol:Number(p.volume)/1e9,n:Number(p.trades),origin:p.origin||null,maker:p.creator}}).sort((a,b)=>b.born-a.born)}});
export const pump=()=>keep('pump',40,async()=>(await get(SITE+'/api/markets/pump-stats',null,14000)).entries||[]);
const locked=()=>keep('vault',60,async()=>{
  for(const u of [process.env.SOLANA_RPC_URL,'https://api.mainnet-beta.solana.com'].filter(Boolean))try{
   const j=await get(u,{jsonrpc:'2.0',id:1,method:'getTokenAccountsByOwner',params:[VAULT_OWNER,{mint:SOLC},{encoding:'jsonParsed'}]},6000);
   const a=j.result?.value;if(a?.length)return a.reduce((s,x)=>s+Number(x.account.data.parsed.info.tokenAmount.uiAmount||0),0);
  }catch{}
  throw new Error('vault unread')});
export const bridge=async()=>{const [s,l]=await Promise.all([keep('bridge',12,()=>get(SITE+'/api/bridge/status')),locked()]);const b=s.v;
  return{at:s.at,stale:s.stale,ready:b?b.state==='ready'&&b.depositsEnabled!==false:null,waiting:b?Number(b.availableNativeUnits)/1e9:null,maxIn:b?Number(b.maxAmount)/1e6:null,maxOut:b?Number(b.maxReturnAmount)/1e6:null,locked:l.v}};
export const gap=()=>keep('gap',20,async()=>(await get(SITE+'/api/arbitrage?size=1000')).pairs.filter(p=>p.active&&p.spot?.solana>0).map(p=>({t:clean(p.symbol,10),pct:(p.spot.classic/p.spot.solana-1)*100})));
export const mintOnSite=()=>keep('site',300,async()=>(await get(SITE+'/api/bridge/status')).mint);
