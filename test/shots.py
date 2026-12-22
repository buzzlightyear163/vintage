# Screens with recorded-style data, so layout can be checked without the live feeds.
import json,random,time,http.server,threading,functools,sys
from playwright.sync_api import sync_playwright
now=int(time.time());random.seed(4)
C=dict(SOLC='9Dhqtqn6CbMobNBcEZVDD6MUNJjsxdx4RNrtKWAUSoLC',YOKAI='9MX6LvQ3QSc7e7k1jNGg7xVzmhjoqTWTVVVndUNjpump',CCAT='5NXzbLD9bU61gjW7DLCsFcMWATRd93W4LS3vAUH17f7u',BTCC='EFdLfMdPF5kLhzTtn8kdcK5CHpwQidk6NXcK3fnWETCH')
def coin(t,n,p,mc,h1,h6,h24,liq,v):return dict(t=t,ca=C.get(t,'GymTazm3UBy1nCUdSotzeAzY1m7cYwyiopANVNnRpump'),name=n,p=p,mc=mc,h1=h1,h6=h6,h24=h24,liq=liq,v1=v/9,v6=v/3,v24=v,pool='P'+t,dex='PUMPSWAP',q='SOLC',born=now-60000)
coins=[coin('SOLC','SOLANA CLASSIC',.003573,3461600,-13.48,378,14901,652096,10.5e6),coin('YOKAI','THE ASIAN BULL',.000341,341040,47.92,1694,997,79304,367820),coin('CCAT','CLASSIC CAT',.0001554,155450,-40.85,238,432,76057,234680),coin('BTCC','BITCOIN CLASSIC',.0000647,64644,47.11,47.11,47.11,20812,126610)]
def pool(t,n,a,p,liq,vol,tr,i):return dict(ca='2R6dzgCBC2LgC6cmFcqMTtvX9s6VUJe4GgLRFSbfS1t'+i,pool='Q'+t,t=t,name=n,born=now-a,p=p,liq=liq,vol=vol,n=tr,origin=C['CCAT'] if t=='CCAT' else None,maker='x')
pools=[pool('CLOS','CLASSIC SOLANA',1900,3.3e-6,182,174,3,'a'),pool('BSOLC','BABY SOLANA CLASSIC',20200,2.7e-5,20950,5180,4,'b'),pool('CIO','CHIVO',35200,3.1e-6,216,1812,5,'c'),pool('CCAT','CLASSIC CAT',59900,.05036,753592,599030,46,'m'),pool('CD','CLASSIC DOG',67000,1.7e-8,17.5,9711,5,'d'),pool('CC','CLASSIC CAT',69000,5.4e-7,97,378596,8,'e')]
board=dict(at=now*1000,usd=.003573,coins=coins,coinsAt=now*1000,ledgerAt=now*1000,ledger=dict(slot=200932,time=now,pools=pools),bridge=dict(ready=True,waiting=87186678,maxIn=2e7,maxOut=1e6,locked=2816363.9,flows=[dict(at=now-900*i,n=v) for i,v in enumerate([2000,-150.5,12000,40000,-.01])]),gap=[dict(t='CCAT',pct=17.05)])
cp=[dict(ca='CUWZXxej61pUdpoas2zRdLgSXJgmwvVcLikWqq6Hqrd6',t='SOLC',mc=9.8e12,liq=497000,born=now-3000),dict(ca='B6JZKgbXEmrJE7acupdFiSj1Q2wzzCmVD6bz4mk1mFk4',t='CCAT',mc=48754,liq=44075,born=now-4000)]*4
watch=dict(at=now,trend=coins+[coin('PERC','PERC',.0000786,65080,5,60,204,33856,182864),coin('PSC','PSC',.0000597,59770,-3,20,175,22000,90000)],fresh=[dict(coins[1],t='TRUMPC',name='OFFICAL TRUMP CLASSIC',mc=1560,n=3,born=now-300)]*9,copies=[dict(t=t,ca=C[t],mark=m,why=w,count=n,dry=d,liar=dict(ca=cp[0]['ca'],mc=9.8e12) if t=='SOLC' else None,list=cp) for t,m,w,n,d in [('SOLC','OFFICIAL','NAMED BY SOLANACLASSIC.IO',6,1),('YOKAI','UNVERIFIED','CREATED BY ANOTHER WALLET THAN SOLC',4,2),('CCAT','OFFICIAL','CREATED BY THE SOLC WALLET',21,17),('BTCC','NO SOURCE','NO SITE OR X LISTED',16,3)]])
p=.0008;K=[]
for i in range(170):
    o=p;p*=1+random.gauss(.008,.06);K.append([now//900*900-(169-i)*900,o,max(o,p)*1.03,min(o,p)*.97,p,random.random()**3*9e5])
def api(r):
    u=r.request.url
    if '/api/chart' in u:return r.fulfill(status=503,body='{}')
    if '/api/board' in u:d=board
    elif '/api/watch' in u:d=watch
    elif '/api/trades' in u:d=dict(at=now,down=False,trades=[dict(b=random.random()>.5,n=random.random()*9000,k=random.random()*1000+90000,w='2UciazCM',at=now-i*400) for i in range(30)])
    elif 'ohlcv' in u:d=dict(data=dict(attributes=dict(ohlcv_list=K[::-1])))
    elif u.endswith('/trades'):d=dict(data=[dict(attributes=dict(block_timestamp='2026-12-21T22:0%d:16Z'%(i%6),to_token_address=C['SOLC'] if i%3 else 'x',volume_in_usd=str(random.random()**4*4000),price_to_in_usd='.003586',price_from_in_usd='.003577',tx_from_address='AgmLx9Qw')) for i in range(60)])
    elif u.endswith('/info'):d=dict(data=dict(attributes=dict(holders=dict(count=9396,distribution_percentage=dict(top_10='22.2619')))))
    else:d=[]
    r.fulfill(json=d,headers={'access-control-allow-origin':'*'})
h=functools.partial(http.server.SimpleHTTPRequestHandler,directory='public');h.log_message=lambda *a:None
s=http.server.ThreadingHTTPServer(('127.0.0.1',4173),h);threading.Thread(target=s.serve_forever,daemon=True).start()
with sync_playwright() as pw:
    b=pw.chromium.launch(executable_path='/usr/bin/google-chrome',args=['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader','--no-sandbox'])
    def page(w,hh,d,hash=''):
        c=b.new_context(viewport=dict(width=w,height=hh),device_scale_factor=d,reduced_motion='reduce');pg=c.new_page();pg.on('pageerror',lambda e:print('ERR',e));pg.on('console',lambda m:m.type in('error','warning') and 'GPU' not in m.text and print(m.text))
        pg.route('**/api/**',api);pg.goto('http://127.0.0.1:4173/'+hash);pg.wait_for_timeout(3500);return pg
    o=sys.argv[1]
    pg=page(1440,900,1);pg.screenshot(path=o+'/home.png')
    pg.keyboard.type('solc');pg.keyboard.press('Enter');pg.wait_for_timeout(2500);pg.screenshot(path=o+'/coin.png');[(pg.evaluate(f"dispatchEvent(new CustomEvent('tab',{{detail:{i}}}))"),pg.mouse.click(x,235),pg.wait_for_timeout(1500),pg.screenshot(path=o+f'/coin{i}.png')) for i,x in ((1,1050),(2,1155))];print('hash',pg.evaluate('location.hash'))
    pg.keyboard.press('Escape');pg.keyboard.press('F5');pg.wait_for_timeout(1500);print('F5 ok','WATCHING THE CLASSIC' in pg.inner_text('#mirror') or 'WATCHING THE CLASSIC' in pg.text_content('#mirror'))
    pg=page(1200,630,1);pg.screenshot(path=o+'/og.png')
    pg=page(390,720,2,'#CCAT');pg.screenshot(path=o+'/pcoin.png')
    pg=page(390,720,2,'#'+pools[3]['ca']);pg.screenshot(path=o+'/pledger.png')
    pg=page(390,720,2);pg.wait_for_timeout(1500);pg.screenshot(path=o+'/phome.png')
    pg.close()
    pg=page(1440,900,1);pg.keyboard.type('cl');pg.wait_for_timeout(1500);pg.mouse.move(400,350);pg.wait_for_timeout(1500);pg.screenshot(path=o+'/search.png');pg.keyboard.press('ArrowDown');pg.keyboard.press('Enter');pg.wait_for_timeout(1500);print('picked',pg.evaluate('location.hash'))
    pg.keyboard.press('Escape');pg.wait_for_timeout(600);pg.mouse.move(1000,330);pg.wait_for_timeout(1500);pg.screenshot(path=o+'/hover.png');pg.mouse.click(1000,330);pg.wait_for_timeout(800);print('row click',pg.evaluate('location.hash'))
    pg.goto('http://127.0.0.1:4173/#help');pg.wait_for_timeout(2500);pg.screenshot(path=o+'/help.png')
    for n in ['new','trend','bridge','copy']:
        pg.evaluate(f"location.hash='{n}'");pg.wait_for_timeout(2500);pg.screenshot(path=o+f'/p-{n}.png')
    pg=page(1024,768,1);pg.screenshot(path=o+'/small.png')
    pg=page(390,720,2,'#help');pg.screenshot(path=o+'/phelp.png')
    b.close()
