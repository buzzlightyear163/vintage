import {keep,get,B58} from '../lib/feed.js';
const TF={'5M':['minute',5],'15M':['minute',15],'1H':['hour',1],'4H':['hour',4]};
// One shared read for every visitor. If GeckoTerminal turns us away, the browser asks it directly instead.
export default async function(req,res){
  const {pool,tf}=req.query,t=Object.hasOwn(TF,tf)?TF[tf]:null;if(!t||!B58.test(pool||''))return res.status(400).json({error:'bad request'});
  const r=await keep('k:'+pool+tf,30,async()=>(await get(`https://api.geckoterminal.com/api/v2/networks/solana/pools/${pool}/ohlcv/${t[0]}?aggregate=${t[1]}&limit=170`)).data.attributes.ohlcv_list.map(r=>r.map(Number)).reverse());
  if(!r.v){res.setHeader('Cache-Control','no-store');return res.status(503).json({error:'busy'})}
  res.setHeader('Cache-Control',r.stale?'public, s-maxage=10':'public, s-maxage=30, stale-while-revalidate=600');
  res.status(200).json({at:r.at,k:r.v});
}
