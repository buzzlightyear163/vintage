import {keep,get,SITE,B58} from '../lib/feed.js';
export default async function(req,res){
  const mint=String(req.query.mint||'');if(!B58.test(mint))return res.status(400).json({error:'mint'});
  const r=await keep('tr:'+mint,8,async()=>(await get(SITE+'/api/markets/trades',{mint},15000)).entries.map(e=>({b:e.side==='buy',n:Number(e.native)/1e9,k:Number(e.tokens)/1e6,w:e.trader,at:e.time})));
  res.setHeader('Cache-Control','public, s-maxage=8, stale-while-revalidate=30');
  res.status(r.v?200:502).json({at:r.at,trades:r.v||[]});
}
