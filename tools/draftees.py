import re,json,sys
t=open(sys.argv[1]).read()
blocks=re.split(r'\n\s*Pick (\d+)\n',t)[1:]
out=[]
for i in range(0,len(blocks),2):
    pick=int(blocks[i]);b=blocks[i+1]
    lines=[l.strip() for l in b.split('\n')]
    nz=[l for l in lines if l]
    name,club,meta=nz[0],nz[1],nz[2]
    tags=next((l for l in nz if ' / ' in l and 'THE KEEPER' not in l),'')
    tags=[x.strip() for x in tags.split('/') if x.strip()]
    a=b.split('Player analysis',1)[1].split('Competition averages',1)[0] if 'Player analysis' in b else ''
    a=re.sub(r'\s+',' ',a).strip()
    sents=re.split(r'(?<=[.!?])\s+',a)
    comps=[]
    if 'Competition averages' in b:
        sec=b.split('Competition averages',1)[1].split('\n\n',2)
        for l in b.split('Competition averages',1)[1].split('\n')[2:]:
            if not l.strip(): break
            m=re.match(r'\s*(.+?)\s{2,}(.+?)\s{2,}(\d+)\s+.*?([\d.]+)\s*$',l)
            if m: comps.append([m.group(2).strip(),int(m.group(3)),float(m.group(4))])
    out.append({'dp':pick,'n':name,'club':club,'meta':meta,'tags':tags,'sum':' '.join(sents[:2]),'comps':comps})
json.dump(out,open(sys.argv[2],'w'),indent=0)
print(len(out));print(out[0]);print(out[30])
