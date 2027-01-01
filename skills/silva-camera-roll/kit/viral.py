"""Fast-cut 9:16 reels with one native-looking text block. viral.py <batch.json> <work dir> <out dir>
Photo moves: "photo.jpg~in" (default), ~out, ~left, ~right, ~up, ~hold, ~punch (fast zoom that settles).
Text "anim": "pop" (springs in), "type" (typed out), default is none, which is what most winners use.
work dir holds sdr/<clip>.mov and ph/<photo>.jpg. Shot = "clip@start", or "photo.jpg" (slow push-in).
A wide clip is cropped from its middle; "clip@start~x70" moves the crop to 70% across, for a face near the edge.
"real_sound": true keeps the sound of the clips (YouTube: a voice, a street). Default is silent, the song goes on in Edits.
Timing copied from measured winners: 0.5s cuts (2M views) or 0.8s cuts (1.3M), about 11s, no fades so it loops."""
import json,os,re,shutil,subprocess,sys,tempfile,time
from concurrent.futures import ThreadPoolExecutor
CH='/Applications/Google Chrome.app/Contents/MacOS/Google Chrome'
J,W,O=sys.argv[1:4]; W=os.path.abspath(W); os.makedirs(O,exist_ok=True); tmp=W+'/tmp'; os.makedirs(tmp,exist_ok=True)
def move(m,fr):
    p=f'(on/{fr})'; c=("(iw-iw/zoom)/2","(ih-ih/zoom)/2"); z=lambda e,x=c[0],y=c[1]:(e,x,y)
    return {'in':z(f'1+0.05*{p}'),'out':z(f'1.06-0.05*{p}'),'hold':z('1'),'punch':z(f'1+0.12*pow(1-min(on/6,1),2)'),
    'left':z('1.1',f'(iw-iw/zoom)*{p}'),'right':z('1.1',f'(iw-iw/zoom)*(1-{p})'),'up':z('1.1',c[0],f'(ih-ih/zoom)*(1-{p})')}[m]
STY={'plain':'font:600 {s}px/1.22 SF;color:#fff;text-shadow:0 0 3px rgba(0,0,0,.65),0 2px 12px rgba(0,0,0,.55)',
'black':'font:600 {s}px/1.22 SF;color:#111',
'yellow':'font:600 {s}px/1.2 SF;color:#ffe04a;text-shadow:0 0 3px rgba(0,0,0,.65),0 2px 12px rgba(0,0,0,.55)',
'stroke':'font:700 {s}px/1.2 SF;color:#fff;-webkit-text-stroke:10px #000;paint-order:stroke fill;stroke-linejoin:round'}
def text(t,style,size,top,out,scale=1):
    h=f'''<meta charset=utf8><style>@font-face{{font-family:SF;src:url(file:///System/Library/Fonts/SFNS.ttf);font-weight:100 900}}*{{margin:0}}body{{width:1080px;height:1920px;position:relative}}div{{position:absolute;left:90px;right:90px;top:{top}px;text-align:center;white-space:pre-line;text-wrap:balance;transform:scale({scale});{STY[style].replace("{s}",str(size))}}}</style><div>{t}</div>'''
    p=out+'.html'; open(p,'w').write(h)
    for _ in range(2):  # Chrome can save the picture and then hang while closing, so take the picture and close it ourselves
        if os.path.exists(out): os.remove(out)
        prof=tempfile.mkdtemp(prefix='roll-chrome-')
        c=subprocess.Popen([CH,'--headless=new','--user-data-dir='+prof,'--no-first-run','--allow-file-access-from-files','--virtual-time-budget=3000','--hide-scrollbars','--default-background-color=00000000','--force-device-scale-factor=1','--window-size=1080,1920','--screenshot='+out,'file://'+p],stdout=subprocess.DEVNULL,stderr=subprocess.DEVNULL)
        try:
            end=time.time()+60
            while time.time()<end:
                if os.path.exists(out) and open(out,'rb').read()[-8:-4]==b'IEND': return  # a finished PNG always ends in IEND
                if c.poll() is not None and not os.path.exists(out): break
                time.sleep(.1)
        finally:
            c.kill(); c.wait(); shutil.rmtree(prof,ignore_errors=True)
    sys.exit(f'Chrome could not draw the text for {out}')
for r in json.load(open(J)):
    a=['ffmpeg','-y','-v','error']; f=[]; n=0; m=len(r['shots']); lab=''
    for i,s in enumerate(r['shots']):
        d=s[1] if isinstance(s,list) else r['cut']; nm=s[0] if isinstance(s,list) else s; fr=round(d*30); nm,mv=(nm.split('~')+['in'])[:2]; X=re.fullmatch(r'x(\d+)',mv); z,zx,zy=move('in' if X else mv,fr); snd=f'anullsrc=r=48000:cl=stereo,atrim=duration={fr/30}'
        if nm.endswith('.jpg'):
            a+=['-i',f'{W}/ph/{nm}']
            f.append(f"[{i}:v]scale=1620:2880:force_original_aspect_ratio=increase,crop=1620:2880,zoompan=z='{z}':x='{zx}':y='{zy}':d={fr}:s=1080x1920:fps=30,setsar=1,format=yuv420p[v{i}]")
        else:
            c,st=nm.split('@'); a+=['-ss',st,'-t',str(d+.2),'-i',f'{W}/sdr/{c}.mov']
            f.append(f'[{i}:v]scale=1080:1920:force_original_aspect_ratio=increase,crop=1080:1920:(iw-1080)*{int(X[1])/100 if X else .5},fps=30,setsar=1,format=yuv420p,trim=end_frame={fr},setpts=PTS-STARTPTS[v{i}]')
            snd=f'[{i}:a]aresample=48000,aformat=channel_layouts=stereo,apad,atrim=duration={fr/30},afade=t=in:d=0.04,afade=t=out:st={fr/30-.04}:d=0.04'
        if r.get('real_sound'): f.append(f'{snd}[s{i}]')
        lab+=f'[v{i}]'
    f.append(f'{lab}concat=n={m}:v=1:a=0[b0]'); cur='b0'
    if (lk:=r.get('look')) and lk.get('lut'): f.append(f"[b0]split[la][lb];[lb]lut3d=file='{lk['lut']}':interp=tetrahedral[lc];[la][lc]blend=all_mode=normal:all_opacity={lk.get('strength',.5)}[bl]"); cur='bl'
    D=sum(round((s[1] if isinstance(s,list) else r["cut"])*30) for s in r['shots'])/30
    T=[]
    for t in r['text']:
        b,e,w=t.get('from',0),t.get('to',D),t['t']
        if t.get('anim')=='type':  # the full text is laid out from the start, so lines never jump
            n_=len(w); st_=min(.05,(e-b)*.5/n_); g_=max(1,round(1/30/st_)); cuts=list(range(g_,n_,g_))+[n_]
            T+=[dict(t,t=w[:c]+(f'<span style="opacity:0">{w[c:]}</span>' if c<n_ else ''),**{'from':round(b+i*g_*st_,3),'to':round(b+(i+1)*g_*st_,3) if c<n_ else e}) for i,c in enumerate(cuts)]
        elif t.get('anim')=='pop': T+=[dict(t,scale=x,**{'from':round(b+i/30,3),'to':round(b+(i+1)/30,3)}) for i,x in enumerate((.6,.85,1.06,1.03))]+[dict(t,**{'from':round(b+4/30,3)})]
        else: T.append(t)
    pic=lambda k:f"{tmp}/{r['name']}-{k}.png"
    with ThreadPoolExecutor(4) as ex: list(ex.map(lambda k:text(T[k]['t'],T[k].get('style','plain'),T[k].get('size',54),T[k].get('top',780),pic(k),T[k].get('scale',1)),range(len(T))))
    for k,t in enumerate(T):
        a+=['-i',pic(k)]
        f.append(f"[{cur}][{m+k}:v]overlay=0:0:enable='between(t,{t.get('from',0)},{t.get('to',D)}-0.001)'[o{k}]"); cur=f'o{k}'
    ai=m+len(T); a+=['-ss','0.5','-t',str(D),'-i',f"{W}/sdr/{r['sound']}.mov"] if r.get('sound') else ['-f','lavfi','-t',str(D),'-i','anullsrc=r=48000:cl=stereo']
    f.append(f"{''.join(f'[s{i}]' for i in range(m))}concat=n={m}:v=0:a=1,highpass=f=90,loudnorm=I=-16:TP=-1.5:LRA=11,aresample=48000[aa]" if r.get('real_sound') else f'[{ai}:a]aresample=48000,apad,atrim=duration={D}[aa]')
    subprocess.run(a+['-filter_complex',';'.join(f),'-map',f'[{cur}]','-map','[aa]','-t',str(D),'-c:v','libx264','-crf','17','-preset','medium','-pix_fmt','yuv420p','-colorspace','bt709','-color_primaries','bt709','-color_trc','bt709','-c:a','aac','-b:a','160k','-map_metadata','-1','-movflags','+faststart',f"{O}/{r['name']}.mp4"],check=True); print(r['name'],round(D,1),'s',m,'shots')
