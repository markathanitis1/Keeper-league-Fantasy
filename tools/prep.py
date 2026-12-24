import csv,openpyxl,json,re,sys,collections,unicodedata
D=sys.argv[1]
def norm(n):
    n=unicodedata.normalize('NFKD',n).encode('ascii','ignore').decode().lower()
    n=n.replace('.', '').replace("'",'')
    return re.sub(r'[^a-z]+',' ',n).strip()
def short(n):
    w=norm(n).split()
    return (w[0][:1]+' '+' '.join(w[1:])) if len(w)>1 else norm(n)
def look(D,n):
    if norm(n) in D: return D[norm(n)]
    s=short(n);hits=[k for k in D if short(k)==s]
    return D[hits[0]] if len(hits)==1 else None
L=list(csv.DictReader(open(D+'/51348d49-The_Sippy_Cup_players_20261217_1103_1.csv',encoding='utf-8-sig')))
names=collections.Counter(norm(x['name']) for x in L)
print('dupes',[k for k,v in names.items() if v>1])
CL={'BRI':'BL','GCS':'GC','GEE':'GEE','NTH':'NM','BRL':'BL','PTA':'PA','WBD':'WB','COL':'COL','SYD':'SYD','STK':'STK','ADE':'ADE','CAR':'CAR','FRE':'FRE','GWS':'GWS','HAW':'HAW','MEL':'MEL','RIC':'RIC','WCE':'WCE','ESS':'ESS'}
print('league clubs',collections.Counter(x['team'] for x in L))
def f(v):
    try: return float(v)
    except: return None
# community
C={}
for r in csv.DictReader(open(D+'/c59b8432-community-rankings-keeper-dynasty.csv',encoding='utf-8-sig')):
    C.setdefault(norm(r['Player']),[]).append((int(r['Rank']),r['Club']))
# expert boards
def board(fn):
    ws=openpyxl.load_workbook(D+'/'+fn,data_only=True).active
    v=[r[0] for r in ws.iter_rows(values_only=True)][4:]
    out={};i=0
    while i+1<len(v):
        if isinstance(v[i],int) and isinstance(v[i+1],str):
            out.setdefault(norm(v[i+1]),v[i]);i+=6
        else:i+=1
    return out
E1=board('1c786fb6-keeper_leage_podcast_draft_rankings.xlsx');E2=board('1c60d685-Keeper_League_Draft_Board.xlsx')
print('expert',len(E1),len(E2))
# cba
CB={};rounds=None
with open(D+'/d2285cbc-keeper-cba-2026-rounds.csv',encoding='utf-8-sig') as fh:
    rd=csv.reader(fh);hdr=next(rd)
    rcols=[i for i,h in enumerate(hdr) if h.startswith('Round')]
    for r in rd:
        vals=[f(r[i]) for i in rcols]
        CB.setdefault(norm(r[0]),[]).append((r[1],f(r[2]),vals))
KI={}
with open(D+'/2c5ca6f4-kick-in-rounds-2026.csv',encoding='utf-8-sig') as fh:
    rd=csv.reader(fh);hdr=next(rd)
    for r in rd:
        vals=[f(x) for x in r[3:28]]
        KI.setdefault(norm(r[0]),[]).append((r[1],vals))
out=[];miss=collections.Counter()
for x in L:
    k=norm(x['name']);club=CL.get(x['team'],x['team'])
    p={'n':x['name'],'c':club,'p':x['position'],'o':'' if x['owner']=='Free Agent' else x['owner'],
       'a':f(x['age']),'cg':f(x['careerGames']),'s':f(x['seasons']),'pj':f(x['projAvg']),'av':f(x['avgPts']),
       'l5':f(x['L5']),'l3':f(x['L3']),'l1':f(x['L1']),'g':f(x['games']),'tog':f(x['TOG%'])}
    c=look(C,x['name'])
    if c:
        p['cr']=c[0][0] if len(c)==1 else min(c,key=lambda t:0 if t[1]==club else 1)[0]
    else: miss['comm']+=1
    e=[look(E,x['name']) for E in (E1,E2)];e=[v for v in e if v]
    if names[k]>1 and (f(x['avgPts']) or 0)<20: e=[]
    if e: p['er']=round(sum(e)/len(e),1)
    cands=look(CB,x['name'])
    if cands:
        c=cands[0] if len(cands)==1 else min(cands,key=lambda t:0 if CL.get(t[0],t[0])==club else 1)
        vals=[v for v in c[2] if v is not None]
        if vals:
            p['cba']=round(sum(vals)/len(vals),1); last=vals[-6:]; p['cba6']=round(sum(last)/len(last),1)
            first=vals[:6]; p['cbaE']=round(sum(first)/len(first),1); p['cbaR']=[None if v is None else round(v) for v in c[2]]
        p['old']=CL.get(c[0],c[0])
    else: miss['cba']+=1
    ks=look(KI,x['name'])
    if ks:
        k2=ks[0] if len(ks)==1 else min(ks,key=lambda t:0 if CL.get(t[0],t[0])==club else 1)
        vals=[v for v in k2[1] if v is not None]
        if vals:
            p['ki']=round(sum(vals)/len(vals),1);p['ki6']=round(sum(vals[-6:])/len(vals[-6:]),1)
        p['old']=p.get('old') or CL.get(k2[0],k2[0])
    if p.get('old')==club or p.get('old') is None or names[k]>1: p.pop('old',None)
    out.append({k2:v for k2,v in p.items() if v is not None and v!=''})
print(miss,len(out))
print('owned w/o cba',sum(1 for p in out if p.get('o') and 'cba' not in p))
json.dump(out,open(sys.argv[2],'w'),separators=(',',':'))
