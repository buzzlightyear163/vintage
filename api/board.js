import {core,solcUsd,ledger,bridge,gap} from '../lib/feed.js';
export default async function(req,res){
  const [c,u,l,b,g]=await Promise.all([core(),solcUsd(),ledger(),bridge(),gap()]);
  const usd=u.v||c.v?.find(x=>x.t==='SOLC')?.p||null;
  res.setHeader('Cache-Control','public, s-maxage=8, stale-while-revalidate=30');
  res.status(200).json({at:Date.now(),usd,coins:c.v||[],coinsAt:c.at,ledger:l.v,ledgerAt:l.at,bridge:b,gap:g.v||[]});
}
