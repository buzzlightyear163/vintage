import {keep,get,core,pump,solcUsd,mintOnSite,CORE,SOLC,DEV,quoteOf,clean,foul} from '../lib/feed.js';
const search=q=>keep('q:'+q,60,async()=>(await get('https://api.dexscreener.com/latest/dex/search?q='+encodeURIComponent(q))).pairs||[]);
const chunk=(a,n)=>a.length?[a.slice(0,n),...chunk(a.slice(n),n)]:[];
const byMint=ps=>{const m=new Map();for(const p of ps||[])if(p?.chainId==='solana'){const k=p.baseToken.address;m.has(k)?m.get(k).push(p):m.set(k,[p])}return m};
export default async function(req,res){
  const [c,ps,u,mint,...found]=await Promise.all([core(),pump(),solcUsd(),mintOnSite(),...CORE.map(async k=>[...((await search(k.t)).v||[]),...((await search(k.name)).v||[])])]);
  const list=(ps.v||[]).filter(e=>!foul(e.name,e.symbol)),usd=u.v||0;
  // SOLC-priced coins on Solana: DexScreener numbers for the busiest, the site's own for the rest
  const busy=[...list].sort((a,b)=>(b.volumeUsd||0)-(a.volumeUsd||0)).slice(0,30).map(e=>e.mint);
  const dx=await keep('busy',30,async()=>(await Promise.all(chunk(busy,30).map(m=>get('https://api.dexscreener.com/tokens/v1/solana/'+m.join(','))))).flat());
  const q=byMint(dx.v);
  // block time: two known points on Solana, the YOKAI launch and now
  const y=list.find(e=>e.mint===CORE[1].ca),rate=y&&y.observedSlot>y.slot?(y.updatedAt-1797858231)/(y.observedSlot-y.slot):.25;
  const rows=list.map(e=>{const d=q.has(e.mint)?quoteOf(q.get(e.mint)):null,site={p:e.price*usd||null,mc:e.marketCap*usd||null,liq:e.liquidity*usd||null,h24:e.change??null,v24:e.volumeUsd??null};
    return{...site,...Object.fromEntries(Object.entries(d||{}).filter(([k,v])=>v!=null&&!(k==='v24'&&!v))),ca:e.mint,t:clean(e.symbol,10)||'?',name:clean(e.name,24),n:e.tradeCount??null,hold:e.holders??null,born:Math.round(e.updatedAt-(e.observedSlot-e.slot)*rate)}});
  const seen=new Set(rows.map(r=>r.ca)),trend=[...(c.v||[]).filter(r=>!seen.has(r.ca)),...rows].filter(r=>(r.liq||0)>=2000&&r.v24>0);
  const pick=k=>[...trend].sort((a,b)=>(b[k]||0)-(a[k]||0)).slice(0,14).map(r=>r.ca);
  const use=new Set([...pick('v1'),...pick('v6'),...pick('v24')]);
  const copies=CORE.map((k,i)=>{
    const me=c.v?.find(x=>x.ca===k.ca),owner=list.find(e=>e.mint===k.ca)?.owner;
    let mark='UNVERIFIED',why='NO PROJECT SITE POINTS TO IT';
    if(k.ca===SOLC&&mint.v===SOLC){mark='OFFICIAL';why='NAMED BY SOLANACLASSIC.IO'}
    else if(owner===DEV){mark='OFFICIAL';why='CREATED BY THE SOLC WALLET'}
    else if(owner)why='CREATED BY ANOTHER WALLET THAN SOLC';
    else if(!me?.web){mark='NO SOURCE';why='NO SITE OR X LISTED'}
    const all=[...byMint(found[i])].filter(([ca,p])=>ca!==k.ca&&(clean(p[0].baseToken.symbol,20)===k.t||clean(p[0].baseToken.name,40)===k.name)).map(([,p])=>quoteOf(p)).sort((a,b)=>(b.v24||0)-(a.v24||0));
    const liar=me?.mc?all.filter(a=>a.mc>me.mc*20).sort((a,b)=>b.mc-a.mc)[0]:null;
    return{t:k.t,ca:k.ca,mark,why,count:all.length,dry:all.filter(a=>a.liq!=null&&a.liq<5).length,liar:liar?{ca:liar.ca,mc:liar.mc}:null,list:all.slice(0,14).map(a=>({ca:a.ca,t:a.t,mc:a.mc,liq:a.liq,born:a.born}))}});
  res.setHeader('Cache-Control','public, s-maxage=30, stale-while-revalidate=120');
  res.status(200).json({at:Date.now(),trend:trend.filter(r=>use.has(r.ca)),fresh:[...rows].sort((a,b)=>b.born-a.born).slice(0,14),copies});
}
