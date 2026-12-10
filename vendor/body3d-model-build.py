import json,struct,gzip,os,sys
D='/tmp/mh/repo/makehuman/data/'
V=[];G=None;faces={}
for l in open(D+'3dobjs/base.obj'):
    if l.startswith('v '): V.append(tuple(map(float,l.split()[1:4])))
    elif l.startswith('g '): G=l.split()[1]
    elif l.startswith('f '): faces.setdefault(G,[]).append([int(x.split('/')[0])-1 for x in l.split()[1:]])
groups=['body','helper-l-eye','helper-r-eye']
_ys=[V[i][1] for f in faces['body'] for i in f]; _y0=min(_ys); _H=max(_ys)-_y0
def _cls(f):
    cx=sum(V[i][0] for i in f)/len(f); cy=(sum(V[i][1] for i in f)/len(f)-_y0)/_H; cz=sum(V[i][2] for i in f)/len(f)
    ax=abs(cx)
    if .39<cy<.552 and ax<1.9: return 'shorts'
    if .665<cy<.735 and ax<1.75: return 'top'
    if cy>.925 and cz<0.55 and ax<1.0: return 'scalp'
    return 'skin'
_b=faces.pop('body')
for k in ('skin','shorts','top','scalp'): faces[k]=[f for f in _b if _cls(f)==k]
groups=['body','helper-l-eye','helper-r-eye']; faces['body']=_b
import json as _j
SK=_j.load(open(D+'rigs/default.mhskel')); WT=_j.load(open(D+'rigs/default_weights.mhw'))['weights']
JN=[f'{b}.{sd}____head' for b in ('upperarm01','lowerarm01','wrist','clavicle','shoulder01') for sd in 'LR']+['head____head','head____tail','neck01____head']
JN=[n for n in JN if n in SK['joints']]
used=sorted(set(i for g in groups for f in faces[g] for i in f)|set(i for n in JN for i in SK['joints'][n]))
remap={o:n for n,o in enumerate(used)}
tri={}
for g in groups:
    t=[]
    for f in faces[g]:
        f=[remap[i] for i in f]
        t+= [f[0],f[1],f[2]] + ([f[0],f[2],f[3]] if len(f)==4 else [])
    tri[g]=t
def readt(p):
    d={}
    for l in open(D+'targets/'+p):
        if l[0]=='#' or not l.strip(): continue
        a=l.split(); i=int(a[0])
        if i in remap: d[remap[i]]=tuple(map(float,a[1:4]))
    return d
T=[]  # (name, dict)
def add(name,*paths):
    d={}
    for p in paths:
        for k,v in readt(p).items(): d[k]=v
    T.append((name,d))
MU=['minmuscle','averagemuscle','maxmuscle'];WE=['minweight','averageweight','maxweight']
for r in ['african','asian','caucasian']:
    for g in ['male','female']: add(f'race-{r}-{g}',f'macrodetails/{r}-{g}-young.target')
for g in ['male','female']:
    for m in MU:
        for w in WE: add(f'u-{g}-{m}-{w}',f'macrodetails/universal-{g}-young-{m}-{w}.target')
    for w in WE:
        for h in ['minheight','maxheight']: add(f'h-{g}-{w}-{h}',f'macrodetails/height/{g}-young-averagemuscle-{w}-{h}.target')
for m in MU:
    for w in WE:
        for c in ['mincup','maxcup']: add(f'b-{m}-{w}-{c}',f'breast/female-young-{m}-{w}-{c}-averagefirmness.target')
pairs={'belly':'stomach/stomach-pregnant','navel':'stomach/stomach-navel','pecs':'torso/torso-muscle-pectoral','lats':'torso/torso-muscle-dorsi','vshape':'torso/torso-vshape',
 'torsow':'torso/torso-scale-horiz','torsod':'torso/torso-scale-depth','waist':'measure/measure-waist-circ','hips':'measure/measure-hips-circ','bust':'measure/measure-bust-circ',
 'shoulders':'measure/measure-shoulder-dist','neck':'measure/measure-neck-circ','arm':'measure/measure-upperarm-circ','thigh':'measure/measure-thigh-circ','calf':'measure/measure-calf-circ',
 'butt':'buttocks/buttocks-volume','dneck':'neck/neck-double','hipw':'hip/hip-scale-horiz','legs':'armslegs/upperlegs-height'}
for k,p in pairs.items():
    suf=('incr','decr') if k not in('navel',) else ('out','in')
    for s in suf: add(f'{k}-{s}',f'{p}-{s}.target')
lr={'armfat':'upperarm-fat','armmus':'upperarm-muscle','delt':'upperarm-shoulder-muscle','legfat':'upperleg-fat','legmus':'upperleg-muscle','calffat':'lowerleg-fat','calfmus':'lowerleg-muscle','forefat':'lowerarm-fat','foremus':'lowerarm-muscle'}
for k,p in lr.items():
    for s in ('incr','decr'): add(f'{k}-{s}',f'armslegs/l-{p}-{s}.target',f'armslegs/r-{p}-{s}.target')
hdr={'nv':len(used),'groups':{},'targets':[]}
hdr['joints']={n:[remap[i] for i in SK['joints'][n]] for n in JN}
BG={'sh':['shoulder01'],'up':['upperarm01','upperarm02'],'fo':['lowerarm01','lowerarm02','wrist'],'ha':[k[:-2] for k in WT if k.endswith('.L') and (k.startswith('finger') or k.startswith('metacarpal'))]}
wb=b''
hdr['wgroups']=list(BG)
for g,bones in BG.items():
    arr=[0.0]*len(used)
    for bn in bones:
        for sd in 'LR':
            for i,w in WT.get(f'{bn}.{sd}',[]):
                if i in remap: arr[remap[i]]+=w
    wb+=bytes(min(255,round(x*255)) for x in arr)
body=b''.join(struct.pack('<3f',*V[o]) for o in used)
off=0;ib=b''
for g in groups:
    hdr['groups'][g]=[len(ib)//2,len(tri[g])]; ib+=struct.pack(f'<{len(tri[g])}H',*tri[g])
tb=b''
for name,d in T:
    items=[(k,v) for k,v in sorted(d.items()) if max(map(abs,v))>4e-4]
    mx=max([max(map(abs,v)) for k,v in items] or [1])
    sc=mx/32767
    hdr['targets'].append({'name':name,'n':len(items),'s':sc})
    tb+=struct.pack(f'<{len(items)}H',*[k for k,v in items])
    if len(items)%2: tb+=b'\0\0'
    tb+=b''.join(struct.pack('<3h',*[round(c/sc) for c in v]) for k,v in items)
h=json.dumps(hdr,separators=(',',':')).encode(); h+=b' '*((4-len(h)%4)%4)
raw=struct.pack('<I',len(h))+h+body+ib+(b'\0\0' if len(ib)%4 else b'')+tb+wb
out=sys.argv[1]
open(out,'wb').write(gzip.compress(raw,9))
print(len(raw),os.path.getsize(out),len(T),len(used))
