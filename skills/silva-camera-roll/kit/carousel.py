"""Lo-fi 1080x1350 carousels in plain iPhone text. carousel.py <spec.json> <work dir> <out dir>
spec: {"folder": [{"ph":"kg20","text":"..","top":110,"pos":"50% 70%"} | {"ph":..,"note":"title","body":"..","top":..}]}"""
import json,os,subprocess,sys
CH='/Applications/Google Chrome.app/Contents/MacOS/Google Chrome'
J,W,O=sys.argv[1],os.path.abspath(sys.argv[2]),os.path.abspath(sys.argv[3])
CSS='''@font-face{font-family:SF;src:url(file:///System/Library/Fonts/SFNS.ttf);font-weight:100 900}*{margin:0;box-sizing:border-box}
body{width:1080px;height:1350px;position:relative;overflow:hidden;font-family:SF}img{width:1080px;height:1350px;object-fit:cover}
.t{position:absolute;left:80px;right:80px;text-align:center;white-space:pre-line;font-weight:700;font-size:54px;line-height:1.22;color:#fff;-webkit-text-stroke:9px #000;paint-order:stroke fill;stroke-linejoin:round}
.n{position:absolute;left:70px;right:70px;background:#fff;border-radius:30px;padding:26px 40px 38px;color:#1c1c1e;box-shadow:0 8px 30px rgba(0,0,0,.18)}.bar{display:flex;justify-content:space-between;color:#e0a500;font-size:32px;font-weight:500;margin-bottom:18px}
.n b{display:block;font-size:50px;line-height:1.16}.n p{font-size:38px;line-height:1.34;margin-top:10px}'''
for d,sl in json.load(open(J)).items():
    os.makedirs(f'{O}/{d}',exist_ok=True)
    for i,s in enumerate(sl,1):
        b=''
        if s.get('text'): b=f'<div class=t style="top:{s.get("top",110)}px">{s["text"]}</div>'
        if s.get('note'): b=f'<div class=n style="top:{s.get("top",70)}px"><div class=bar><span>‹ Notas</span><span>OK</span></div><b>{s["note"]}</b>'+(f'<p>{s["body"]}</p>' if s.get('body') else '')+'</div>'
        p,q=f'{W}/t.html',f'{W}/s.png'
        open(p,'w').write(f'<meta charset=utf8><style>{CSS}</style><img style="object-position:{s.get("pos","50% 50%")}" src="file://{W}/ph/{s["ph"]}.jpg">{b}')
        subprocess.run([CH,'--headless=new','--hide-scrollbars','--allow-file-access-from-files','--force-device-scale-factor=1','--virtual-time-budget=3000','--window-size=1080,1350','--screenshot='+q,'file://'+p],capture_output=True,timeout=60,check=True)
        subprocess.run(['sips','-s','format','jpeg','-s','formatOptions','93',q,'--out',f'{O}/{d}/{i:02d}.jpg'],capture_output=True,check=True)
    print(d,len(sl))
