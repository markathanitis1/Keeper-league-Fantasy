import csv,json,sys,re,unicodedata,collections
sys.path.insert(0,'build')
def norm(n):
    n=unicodedata.normalize('NFKD',n).encode('ascii','ignore').decode().lower().replace('.','').replace("'",'')
    return re.sub(r'[^a-z]+',' ',n).strip()
def short(n):
    w=norm(n).split();return (w[0][:1]+' '+' '.join(w[1:])) if len(w)>1 else norm(n)
CL={'BRI':'BL','GCS':'GC','NTH':'NM','BRL':'BL','PTA':'PA','WBD':'WB'}
L=json.load(open('league.json'))
P=L['players']
byN=collections.defaultdict(list);byS=collections.defaultdict(list)
for p in P: byN[norm(p['n'])].append(p);byS[short(p['n'])].append(p)
f=lambda v:(float(v) if v not in ('',None) else None)
miss=[];hit=0
rows=list(csv.DictReader(open(sys.argv[1],encoding='utf-8-sig')))
for p in P:
    for k in ('kb','kc','kx','ks','a25','a24','l10','h1','h2','adj','kpos'): p.pop(k,None)
for r in rows:
    c=CL.get(r['Club'],r['Club'])
    h=byN.get(norm(r['Player'])) or (byS.get(short(r['Player'])) if len(byS.get(short(r['Player']),[]))==1 else None)
    if h and len(h)>1: h=[x for x in h if x['c']==c] or None
    if not h: miss.append((r['Player'],c,r['Balanced rank']));continue
    p=h[0];hit+=1
    p['kb']=int(r['Balanced rank']);p['kc']=int(r['Contending rank']);p['kx']=int(r['Rebuilding rank']);p['ks']=int(r['Single-season rank'])
    for k,col in (('a25','2025 avg'),('a24','2024 avg'),('l10','L10'),('h1','First half'),('h2','Second half'),('adj','Adjusted avg')):
        v=f(r[col])
        if v is not None: p[k]=v
    if r['Position']!=p['p']: p['kpos']=r['Position']
    if c!=p['c']: p['kclub']=c
print('rows',len(rows),'matched',hit,'missing',len(miss));print(miss[:40])
nok=[p['n'] for p in P if 'kb' not in p and not p.get('o')]
print('league FA without rank',len(nok),nok[:20])
print('pos diffs',sum(1 for p in P if 'kpos' in p),[ (p['n'],p['p'],p['kpos']) for p in P if 'kpos' in p][:15])
print('club diffs',[(p['n'],p['c'],p['kclub']) for p in P if 'kclub' in p][:20])
json.dump(L,open('league.json','w'),separators=(',',':'))
