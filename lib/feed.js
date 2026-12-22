export const SITE='https://solanaclassic.io';
export const SOLC='9Dhqtqn6CbMobNBcEZVDD6MUNJjsxdx4RNrtKWAUSoLC';
// The wallet that created SOLC on pump.fun. A coin it also created is marked official.
export const DEV='2w3zDW2e1KjYtM2pHTkgh78L8DjMrC6fuB9uhwKNigTs';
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

const FOUL=/NAZI|SWASTIK|HITLER|NIGG|FAGG|RAPE|KIKE|PEDO/;
/** Names we don't put on our own screen. */
export const foul=(...s)=>s.some(x=>FOUL.test(clean(x,60).replace(/[^A-Z]/g,'')));
export const basePairs=(ps,ca)=>(ps||[]).filter(p=>p.chainId==='solana'&&p.baseToken?.address===ca);
/** The pool a coin is quoted from: the one with the most 24h volume. */
export function quoteOf(ps){
  if(!ps.length)return null;
  const m=[...ps].sort((a,b)=>(b.volume?.h24||0)-(a.volume?.h24||0)||(b.liquidity?.usd||0)-(a.liquidity?.usd||0))[0];
  const sum=f=>ps.reduce((a,p)=>a+(f(p)||0),0),ch=m.priceChange||{};
  return{ca:m.baseToken.address,t:clean(m.baseToken.symbol,10),name:clean(m.baseToken.name,24),p:num(m.priceUsd),mc:num(m.marketCap??m.fdv),liq:ps.some(p=>p.liquidity?.usd!=null)?sum(p=>p.liquidity?.usd):null,
   h1:num(ch.h1),h6:num(ch.h6),h24:num(ch.h24),v1:sum(p=>p.volume?.h1),v6:sum(p=>p.volume?.h6),v24:sum(p=>p.volume?.h24),
   pool:m.pairAddress,dex:clean(m.dexId,12),q:clean(m.quoteToken?.symbol,8),born:Math.floor(Math.min(...ps.map(p=>p.pairCreatedAt||Infinity))/1e3)||null,web:!!(m.info?.websites?.length||m.info?.socials?.length)};
}
export const core=()=>keep('core',10,async()=>{
  const r=await Promise.all(CORE.map(c=>get('https://api.dexscreener.com/token-pairs/v1/solana/'+c.ca).then(p=>({...quoteOf(basePairs(p,c.ca)),t:c.t,name:c.name,ca:c.ca})).catch(()=>null)));
  if(!r.some(Boolean))throw new Error('no quotes');return r.filter(Boolean)});
export const solcUsd=()=>keep('usd',10,async()=>{const j=await get(SITE+'/api/solc');if(!(j.usd>0))throw new Error('no usd');return j.usd});
export const ledger=()=>keep('ledger',8,async()=>{
  const j=await get(SITE+'/api/markets/snapshot');if(j.genesis!==GENESIS)throw new Error('wrong genesis');
  return{slot:j.slot,time:j.time,pools:j.pools.filter(p=>!foul(p.name,p.symbol)).map(p=>{const n=Number(p.nativeReserve)/1e9,k=Number(p.tokenReserve)/1e6;
   return{ca:p.mint,pool:p.address,t:clean(p.symbol,10),name:clean(p.name,24),born:p.createdAt,p:k?n/k:null,liq:n,vol:Number(p.volume)/1e9,n:Number(p.trades),origin:p.origin||null,maker:p.creator}}).sort((a,b)=>b.born-a.born)}});
export const pump=()=>keep('pump',40,async()=>(await get(SITE+'/api/markets/pump-stats',null,14000)).entries||[]);
// The bridge's escrow account on Solana (postTokenBalances of the deposit in solanaclassic.io/bridge-programs.json).
const VAULT='444B7tG9imKxW6EQaip3s5xx6yGqPEfoi4wbuCkpSykt';
const solana=async(method,params)=>{let err;for(const u of [process.env.SOLANA_RPC_URL,'https://solana-rpc.publicnode.com'].filter(Boolean))try{const j=await get(u,{jsonrpc:'2.0',id:1,method,params},7000);if(j.error)throw new Error(j.error.message);return j.result}catch(e){err=e}throw err};
const locked=()=>keep('vault',20,async()=>{const a=await solana('getAccountInfo',[VAULT,{encoding:'base64'}]);return Number(Buffer.from(a.value.data[0],'base64').readBigUInt64LE(64))/1e6});
const move=new Map();
const flows=()=>keep('flows',25,async()=>{
  const s=(await solana('getSignaturesForAddress',[VAULT,{limit:60}])).filter(x=>!x.err),out=[];
  // Someone sends the vault a stream of 0.0001 SOLC. Look past it for real transfers.
  for(let i=0;i<s.length&&out.length<8;i+=12){
  const r=await Promise.all(s.slice(i,i+12).map(async x=>{if(move.has(x.signature))return move.get(x.signature);try{
   const t=await solana('getTransaction',[x.signature,{encoding:'jsonParsed',maxSupportedTransactionVersion:1}]),k=t.transaction.message.accountKeys.findIndex(a=>a.pubkey===VAULT),v=l=>Number(l.find(b=>b.accountIndex===k)?.uiTokenAmount.uiAmountString||0);
   const m={at:x.blockTime,n:v(t.meta.postTokenBalances)-v(t.meta.preTokenBalances)};if(move.size>400)move.clear();move.set(x.signature,m);return m}catch{return null}}));
  if(!r.some(Boolean)){if(!i)throw new Error('no flows');break}out.push(...r.filter(m=>m&&Math.abs(m.n)>=.01))}return out.slice(0,8)});
// Trades from the public Classic RPC: what one swap changed in the pool's own balances.
const seenTx=new Map();
const classic=async(method,params)=>{const j=await get(SITE+'/rpc',{jsonrpc:'2.0',id:1,method,params},8000);if(j.error)throw new Error(j.error.message);return j.result};
export const ledgerTrades=(pool,mint)=>keep('tr:'+pool,15,async()=>{
  const out=[];for(const x of await classic('getSignaturesForAddress',[pool,{limit:6,commitment:'finalized'}])){if(x.err)continue;
   if(!seenTx.has(x.signature)){const t=await classic('getTransaction',[x.signature,{encoding:'json',commitment:'finalized',maxSupportedTransactionVersion:0}]);if(!t)continue;
    const keys=t.transaction.message.accountKeys,i=keys.indexOf(pool),sum=l=>(l||[]).filter(b=>b.mint===mint&&b.owner===pool).reduce((a,b)=>a+Number(b.uiTokenAmount.uiAmountString||0),0);
    const n=i<0?0:(t.meta.postBalances[i]-t.meta.preBalances[i])/1e9,k=sum(t.meta.postTokenBalances)-sum(t.meta.preTokenBalances);
    if(seenTx.size>600)seenTx.clear();seenTx.set(x.signature,n*k<0?{b:n>0,n:Math.abs(n),k:Math.abs(k),w:keys[0],at:x.blockTime||t.blockTime}:null)}
   const m=seenTx.get(x.signature);if(m)out.push(m)}
  return out});
export const bridge=async()=>{const [s,l,f]=await Promise.all([keep('bridge',12,()=>get(SITE+'/api/bridge/status')),locked(),flows()]);const b=s.v;
  return{at:s.at,stale:s.stale,ready:b?b.state==='ready'&&b.depositsEnabled!==false:null,waiting:b?Number(b.availableNativeUnits)/1e9:null,maxIn:b?Number(b.maxAmount)/1e6:null,maxOut:b?Number(b.maxReturnAmount)/1e6:null,locked:l.v,flows:f.v||[]}};
export const gap=()=>keep('gap',20,async()=>(await get(SITE+'/api/arbitrage?size=1000')).pairs.filter(p=>p.active&&p.spot?.solana>0).map(p=>({t:clean(p.symbol,10),pct:(p.spot.classic/p.spot.solana-1)*100})));
export const mintOnSite=()=>keep('site',300,async()=>(await get(SITE+'/api/bridge/status')).mint);
