"""Byte-compare a random sample (plus the 5 biggest files) of the backup with the phone. Read only on both."""
import csv,glob,hashlib,os,random,subprocess,sys,tempfile
D=sys.argv[1]; R=list(csv.DictReader(open(D+'/manifest.csv'))); R.sort(key=lambda r:-int(r['bytes']))
S=R[:5]+random.sample(R[5:],int(sys.argv[2])); bad=0; tot=0
def h(ps):
    x=hashlib.sha1()
    for p in ps:
        with open(p,'rb') as f:
            while b:=f.read(1<<22): x.update(b)
    return x.hexdigest()
for r in S:
    with tempfile.TemporaryDirectory() as t:
        subprocess.run(['afcclient','get','/'+r['path'],t+'/x'],capture_output=True)
        p=D+'/'+r['path']; ps=[p] if os.path.exists(p) else sorted(glob.glob(p+'.part-*'))
        ok=os.path.exists(t+'/x') and h([t+'/x'])==h(ps); tot+=int(r['bytes'])
        if not ok: bad+=1; print('DIFFERENT',r['path'])
print(f'{len(S)} files, {tot/1e9:.1f} GB byte-compared, {bad} different')
