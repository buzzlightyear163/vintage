import {ledger,ledgerTrades} from '../lib/feed.js';
export default async function(req,res){
  const p=(await ledger()).v?.pools.find(p=>p.ca===req.query.mint);if(!p)return res.status(404).json({error:'not on the Classic ledger'});
  const r=await ledgerTrades(p.pool,p.ca);
  res.setHeader('Cache-Control','public, s-maxage=12, stale-while-revalidate=30');
  res.status(200).json({at:r.at,down:!r.v,trades:r.v||[]});
}
