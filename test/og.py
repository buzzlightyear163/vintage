# Share image from real recorded answers: og.py board.json watch.json ohlc.csv
import json,sys,http.server,threading,functools
from playwright.sync_api import sync_playwright
L=lambda f:json.loads(json.load(open(f))['text']);board,watch=L(sys.argv[1]),L(sys.argv[2])
K=[[1797800000+float(r.split(',')[0])]+[float(x) for x in r.split(',')[1:]] for r in open(sys.argv[3]) if r.strip()]
now=board['at']
def api(r):
    u=r.request.url;d=board if 'board' in u else watch if 'watch' in u else dict(data=dict(attributes=dict(ohlcv_list=K))) if 'ohlcv' in u else []
    r.fulfill(json=d,headers={'access-control-allow-origin':'*'})
class Q(http.server.SimpleHTTPRequestHandler):
    def log_message(s,*a):pass
s=http.server.ThreadingHTTPServer(('127.0.0.1',4174),functools.partial(Q,directory='public'));threading.Thread(target=s.serve_forever,daemon=True).start()
with sync_playwright() as pw:
    b=pw.chromium.launch(executable_path='/usr/bin/google-chrome',args=['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader','--no-sandbox'])
    c=b.new_context(viewport=dict(width=1200,height=630),device_scale_factor=2,reduced_motion='reduce');pg=c.new_page();pg.add_init_script(f'const d0=Date.now();const n0=Date.now.bind(Date);Date.now=()=>n0()-d0+{now};const D=Date;Date=class extends D{{constructor(...a){{a.length?super(...a):super(D.now())}}}}')
    pg.on('pageerror',lambda e:print('ERR',e));pg.route('**/api/**',api);pg.goto('http://127.0.0.1:4174/');pg.wait_for_timeout(5000);pg.screenshot(path='public/og.png');b.close()
