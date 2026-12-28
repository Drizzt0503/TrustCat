#!/usr/bin/env python3
"""Re-audit TrustCat's 2012 roster; run from TrustCat-source-pr or pass --repo.
Uses public factual tables, no images, copied flavour text, or code changes.
pip install lxml if necessary.  Downloads 2 source pages to temp if absent.
Outputs exact numerical patch and report in output prefix."""
import argparse, collections, json, re, pathlib, subprocess, tempfile, urllib.request
from lxml import html
P=argparse.ArgumentParser()
P.add_argument('--repo',type=pathlib.Path,default=pathlib.Path.cwd())
P.add_argument('--source-dir',type=pathlib.Path,default=pathlib.Path('/tmp/trustcat-card-audit'))
P.add_argument('--out-prefix',default='trustcat-card-audit')
p=P.parse_args()
p.source_dir.mkdir(exist_ok=True)
urls={'cards':'https://dude531.pixnet.net/blog/posts/5044965331','skills':'https://dude531.pixnet.net/blog/posts/5044989547',**{f'material-{i}':f'https://xm-game.yeyou.com/news/05032013/114330631_{i}.shtml' for i in range(1,6)}}
for key,u in urls.items():
 f=p.source_dir/(key+'.html')
 if not f.exists(): subprocess.run(['curl','-fsSL','--max-time','30',u,'-o',str(f)],check=True)
d=json.loads(subprocess.check_output(['node','--input-type=module','-e',"import { EARLY_ROSTER } from './data/roster-2012.mjs';import {MAX_STATS,GROWTH_CURVE,AFFINITY} from './data/growth-v1.mjs';console.log(JSON.stringify({roster:EARLY_ROSTER,max:MAX_STATS,curves:GROWTH_CURVE,affinity:AFFINITY}));"],cwd=p.repo,text=True))
base={x[0]:x for x in d['roster']}; src=html.fromstring((p.source_dir/'cards.html').read_bytes())
def table(i):
 return [[' '.join(c.text_content().split()) for c in z.xpath('td|th')] for z in src.xpath('//table')[i].xpath('.//tr') if z.xpath('td|th') and z.xpath('td|th')[0].text_content().strip().isdigit()]
tm={'騎':'cavalry','騎馬':'cavalry','砲':'ranged','鉄砲':'ranged','足':'infantry','足軽':'infantry'}
jm={'武':'武士','武士':'武士','姫':'姬','傾':'傾奇','傾奇':'傾奇','剣':'劍豪','劍':'劍豪','剣豪':'劍豪','劍豪':'劍豪','師':'軍師','軍師':'軍師','忍':'忍者','忍者':'忍者','茶':'茶人','茶人':'茶人','僧':'僧侶','僧侶':'僧侶'}
hist=collections.defaultdict(list);diff=[]
for i in range(10):
 rar=['極','稀','珍','普','寶'][i%5]
 for r in table(i):
  if len(r)!=11: continue
  id,n,e,j,t,c,*stats=r
  expected=[rar,e,tm.get(t,t),float(c),list(map(int,stats)),jm.get(j,j)]
  hist[id].append((i,expected))
  if id not in base:diff.append((id,i,'missing',expected));continue
  b=base[id]; actual=[b[2],b[3],b[4],b[5],b[6],b[7]]
  if actual!=expected:diff.append((id,i,actual,expected))
report={'baseline':{'source':urls['cards'],'entries':sum(map(len,hist.values())),'cards':len(hist),'duplicate_card_rows':dict(collections.Counter(map(len,hist.values()))),'differences':diff,'missing_card_ids':sorted(set(base)-set(hist)),'comparison_by_id':{id:{'sourceTableIndices':[x[0] for x in hist[id]],'match':all([base[id][2],base[id][3],base[id][4],base[id][5],base[id][6],base[id][7]]==x[1] for x in hist[id])} for id in base}}}
sm=['attack','defense','speed','virtue','strategy']
patch=collections.defaultdict(dict); new=[];match=[];conflict=[];invalid=[];metadata=[]
for r in table(10):
 id,n,e,j,t,c,*vs=r
 if id not in base:continue
 b=base[id]
 exp=[e,tm.get(t,t),float(c),jm.get(j,j)]
 actual=[b[3],b[4],b[5],b[7]]
 if exp!=actual: metadata.append({'id':id,'existing':actual,'source':exp})
 for k,v in enumerate(vs):
  if not v:continue
  v=int(v);gain=v-b[6][k]
  if gain not in range(35,101,5):
   invalid.append((id,sm[k],v,b[6][k],gain));continue
  curr=d['max'].get(id,{}).get(sm[k])
  item=(id,sm[k],v,curr)
  if curr is None:new.append(item)
  elif curr[0]==v:match.append(item)
  else:conflict.append(item);continue
  patch[id][sm[k]]=[v,'pixnet2012-lv20']
report['lv20']={'source':urls['cards'],'tableIndex':10,'new':new,'confirmed':match,'conflicting':conflict,'invalid':invalid,'metadata_differences':metadata,'cards':len(patch),'fields':sum(map(len,patch.values()))}
# Names mapped to established Taiwan aliases; translated names not copied prose.
alias={'おあずけ':'緩兵','ねこじゃらし':'逗貓','ねこまんま':'貓餌','マタタビ':'木天蓼','一騎駆け':'一騎驅','三段撃ち':'三段射擊','与一の弓':'與一之弓','両兵衛の采配':'兩兵衛的采配','伝令':'傳令','内助の功':'內助之功','刀狩り':'刀狩','剣術指南':'劍術指南','劍将軍':'劍豪將軍','反撃':'反擊','大ふへん者':'大無雙','大一大万大吉':'大一大萬大吉','天下の大泥棒':'天下大盜','地黄八幡':'地黃八幡','女丈夫':'女英傑','姉川の結束':'姊川之結束','威嚇発砲':'威嚇射擊','威圧':'威壓','威圧・改':'威壓・改','小荷駄':'小荷馱','川中島の激突':'川中島之激戰','師の智謀':'軍師的智謀','徳の心':'德之心','慈愛の心':'慈愛之心','手練':'熟練','抜刀術':'拔刀術','援護射撃':'援護射擊','本能寺の変':'本能寺之變','横槍':'橫槍','海道一の弓取':'海道一弓取','爪とぎ':'爪磨','狙撃':'狙擊','猫足':'貓足','瓶割り':'破瓶','直江状':'直江狀','空蝉の術':'空蟬之術','突撃':'突擊','肥前の熊':'肥前之熊','茶の湯':'茶之湯','薬学知識':'藥學知識','蜻蛉切':'蜻蜓切','足止め':'足止','連撃':'連擊','陣中見舞':'陣中見舞','雨火縄':'雨火繩','馬廻衆':'馬迴眾','鬼半蔵':'鬼半藏'}
skillhtml=html.fromstring((p.source_dir/'skills.html').read_bytes())
para=next(z for z in skillhtml.xpath('//p') if '1001上杉' in z.text_content())
for br in para.xpath('.//br'):br.tail='\n'+(br.tail or '')
skills={};parse_fail=[]
for l in [x.strip() for x in para.text_content().splitlines() if x.strip()]:
 m=re.match(r'^(\d{4})[^：:、]*[：:、](.+)$',l)
 if not m:continue
 id,rest=m.groups();ss=[]
 for x in rest.split('、'):
  m=re.fullmatch(r'(.+?)\s*[(（]([火地風水空])\s*([0-9]+|\?|？)?\s*[)）]',x)
  if not m:parse_fail.append((id,x));continue
  n,e,k=m.groups();n=n.strip()
  ss.append((alias.get(n,n),e+(k or '?'),n))
 skills[id]=ss
skilldiff=[];normalized=0;same=0;book_sources=collections.Counter()
for id,row in skills.items():
 if id not in base:skilldiff.append({'id':id,'reason':'missing_card'});continue
 ours=[(n,t) for n,t,s in base[id][-1] if s=='skills2012']
 if len(ours)!=len(row):skilldiff.append({'id':id,'reason':'count','source':row,'ours':ours});continue
 for (j,t,n),(a,b) in zip(row,ours):
  if t in ('空?','風?') and b in ('空','風?',None):normalized+=1
  elif (j,t)==(a,b):same+=1
  else:skilldiff.append({'id':id,'source':(j,t,n),'current':(a,b)})
book_sources.update(x[2] for b in base.values() for x in b[-1])
report['skills2012']={'source':urls['skills'],'card_count':len(skills),'requirements':sum(map(len,skills.values())),'exact':same,'unknown_normalized':normalized,'different':skilldiff,'parse_failures':parse_fail,'all_roster_skill_sources':dict(book_sources)}
pathlib.Path(p.out_prefix+'-max-stats-patch.json').write_text(json.dumps(dict(patch),ensure_ascii=False,indent=2)+'\n')
pathlib.Path(p.out_prefix+'-report.json').write_text(json.dumps(report,ensure_ascii=False,indent=2)+'\n')
print(json.dumps({'baseline':{k:v for k,v in report['baseline'].items() if k!='comparison_by_id'},'lv20':{k:v for k,v in report['lv20'].items() if k not in ('new','confirmed')},'new_fields':len(new),'confirmed_fields':len(match),'skills2012':report['skills2012']},ensure_ascii=False,indent=2))
