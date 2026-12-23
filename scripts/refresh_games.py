#!/usr/bin/env python3
"""Archive ESPN men's college basketball schedules, scores and DraftKings odds."""
import json,os,unicodedata
from datetime import datetime,timedelta,timezone
from urllib.parse import urlencode
from urllib.request import Request,urlopen
from zoneinfo import ZoneInfo
BASE="https://site.api.espn.com/apis/site/v2/sports/basketball/mens-college-basketball/scoreboard"
ODDS="https://sports.core.api.espn.com/v2/sports/basketball/leagues/mens-college-basketball/events/{}/competitions/{}/odds"
OUT="data/games.json"; ET=ZoneInfo("America/Indiana/Indianapolis")
HEAD={"User-Agent":"Mozilla/5.0 (compatible; BucketBets/1.0)","Accept":"application/json"}
def get(url):
 r=Request(url,headers=HEAD)
 with urlopen(r,timeout=25) as x:return json.loads(x.read().decode("utf-8"))
def val(x):
 try:return float(x) if x not in (None,"") else None
 except (ValueError,TypeError):return None
def ref(x):return (x.get("$ref") or x.get("href")) if isinstance(x,dict) else x if isinstance(x,str) else None
def pname(x):
 p=x.get("provider") or x.get("sportsbook") or {}
 return str(p.get("name") or p.get("displayName") or "") if isinstance(p,dict) else str(p)
def ml(x):
 if not isinstance(x,dict):return None
 v=x.get("moneyLine") or x.get("moneyline")
 if isinstance(v,dict):v=v.get("close",{}).get("odds") or v.get("current",{}).get("odds") or v.get("displayValue")
 return str(v) if v is not None else None
def parse(x):
 if not isinstance(x,dict):return None
 n=pname(x)
 if "draftkings" not in n.lower().replace(" ",""):return None
 h=x.get("homeTeamOdds") or x.get("home_team_odds") or {};a=x.get("awayTeamOdds") or x.get("away_team_odds") or {}
 return {"provider":"DraftKings","available":True,"spread_details":x.get("details") or x.get("spreadDetails"),"home_spread":val(x.get("spread")),"total":val(x.get("overUnder",x.get("over_under"))),"over_odds":x.get("overOdds",x.get("over_odds")),"under_odds":x.get("underOdds",x.get("under_odds")),"home_moneyline":ml(h),"away_moneyline":ml(a)}
def getodds(eid,cid,embedded):
 for x in embedded if isinstance(embedded,list) else []:
  if "draftkings" in pname(x).lower().replace(" ",""):
   z=parse(x)
   if z:return z
 try:p=get(ODDS.format(eid,cid))
 except Exception:return {"provider":"DraftKings","available":False}
 items=p.get("items",[]) if isinstance(p,dict) else [];candidates=[]
 for x in items:
  u=ref(x)
  if u:
   try:candidates.append(get(u))
   except Exception:pass
  elif isinstance(x,dict):candidates.append(x)
 if not candidates and isinstance(p,dict):candidates=[p]
 for x in candidates:
  z=parse(x)
  if z:return z
 return {"provider":"DraftKings","available":False}
def team(c,side):
 for x in c.get("competitors",[]):
  if x.get("homeAway")==side:
   t=x.get("team") or {};logos=t.get("logos") or []
   return {"id":str(t.get("id","")),"name":t.get("displayName") or t.get("name") or "Unknown","abbreviation":t.get("abbreviation"),"logo":t.get("logo") or (logos[0].get("href") if logos else None),"score":x.get("score")}
 return {"name":"Unknown","score":None}
def main():
 os.makedirs("data",exist_ok=True);today=datetime.now(ET).date()
 dates=[(today+timedelta(days=i)).strftime("%Y%m%d") for i in (-1,0,1,2)];events={}
 for d in dates:
  data=get(BASE+"?"+urlencode({"dates":d,"groups":50,"limit":500}));rows=data.get("events")
  if not isinstance(rows,list):raise RuntimeError("Unexpected ESPN scoreboard response: "+d)
  for e in rows:
   if e.get("id"):events[str(e["id"])]=e
  print("ESPN",d,len(rows),"games")
 if not events:raise RuntimeError("ESPN returned zero games; refusing to overwrite archive")
 old=json.load(open(OUT,encoding="utf-8")) if os.path.exists(OUT) else {"games":[]}
 prior={str(g["id"]):g for g in old.get("games",[]) if g.get("id")}
 try:
  rating_rows=json.load(open("data/teams.json",encoding="utf-8")).get("teams",[])
 except Exception:rating_rows=[]
 def norm(s):return "".join(ch.lower() for ch in unicodedata.normalize("NFKD",str(s or "")) if ch.isalnum() and not unicodedata.combining(ch))
 aliases={
  "miamihurricanes":"Miami FL",
  "miamiohredhawks":"Miami OH",
  "lsuneworleansprivateers":"New Orleans",
  "appstatemountaineers":"Appalachian St.",
  "gramblingtigers":"Grambling St.",
  "floridainternationalpanthers":"FIU",
  "kansascityroos":"UMKC",
  "loyolamarylandgreyhounds":"Loyola MD",
  "omahamavericks":"Nebraska Omaha",
  "selouisianalions":"Southeastern Louisiana",
  "mcneesecowboys":"McNeese St.",
  "southcarolinaupspartans":"USC Upstate",
  "calstatefullertontitans":"Cal St. Fullerton",
  "calstatebakersfieldroadrunners":"Cal St. Bakersfield",
  "longislanduniversitysharks":"LIU",
  "san josestate spartans":"San Jose St.",
  "uconnhuskies":"Connecticut",
  "boisestatebroncos":"Boise St.",
  "oregonstatebeavers":"Oregon St.",
  "iowastatecyclones":"Iowa St.",
  "utahstateaggies":"Utah St.",
  "newmexicostateaggies":"New Mexico St.",
  "texasamcorpuschristiislanders":"Texas A&M Corpus Chris",
  "floridastateseminoles":"Florida St.",
  "indianastatesycamores":"Indiana St.",
  "georgiastatepanthers":"Georgia St.",
  "northdakotastatebison":"North Dakota St.",
  "washingtonstatecougars":"Washington St.",
  "michiganstatespartans":"Michigan St.",
  "ohiostatebuckeyes":"Ohio St.",
  "pennstatenittanylions":"Penn St.",
  "jacksonvillestategamecocks":"Jacksonville St.",
  "wichitastateshockers":"Wichita St.",
  "kansasstatewildcats":"Kansas St.",
  "southdakotastatejackrabbits":"South Dakota St.",
  "illinoisstateredbirds":"Illinois St.",
  "mississippivalleystatedeltadevils":"Mississippi Valley St.",
  "longbeachstatebeach":"Long Beach St.",
  "sacramentostatehornets":"Sacramento St.",
  "alabamastatehornets":"Alabama St.",
  "arizonastatesundevils":"Arizona St.",
  "utmartinskyhawks":"Tennessee Martin",
  "olemissrebels":"Mississippi",
  "lsutigers":"LSU",
  "texasamaggies":"Texas A&M",
  "ucfknights":"UCF",
  "byucougars":"BYU",
  "smumustangs":"SMU",
  "tcuhornedfrogs":"TCU",
  "vcurams":"VCU",
  "iuindianapolisjaguars":"IU Indy",
  "sanjosestatespartans":"San Jose St.",
  "usctrojans":"USC",
  "calstatenorthridgematadors":"Cal St. Northridge",
 }
 def rating(name):
  n=norm(aliases.get(norm(name),name))
  exact=next((t for t in rating_rows if norm(t.get("team"))==n),None)
  if exact:return exact
  # ESPN commonly appends mascots; choose the longest matching Torvik team prefix.
  matches=[t for t in rating_rows if len(norm(t.get("team")))>=4 and n.startswith(norm(t.get("team")))]
  return max(matches,key=lambda t:len(norm(t.get("team"))),default=None)
 def projection(a,h):
  ra,rh=rating(a.get("name")),rating(h.get("name"))
  if not ra or not rh:return None
  pace=(float(ra.get("adj_t",0))+float(rh.get("adj_t",0)))/2
  pa=((float(ra.get("adj_o",0))+float(rh.get("adj_d",0)))/2)*pace/100
  ph=((float(rh.get("adj_o",0))+float(ra.get("adj_d",0)))/2)*pace/100
  return {"away_points":round(pa,2),"home_points":round(ph,2),"projected_total":round(pa+ph,2),"home_margin":round(ph-pa,2),"source":"Torvik adjusted efficiency baseline"}
 games=[]
 for eid,e in events.items():
  cs=e.get("competitions") or []
  if not cs:continue
  c=cs[0];cid=str(c.get("id") or eid);a=team(c,"away");h=team(c,"home")
  if a["name"]=="Unknown" or h["name"]=="Unknown":continue
  st=e.get("status") or {};typ=st.get("type") or {};state=typ.get("state") or "pre";o=getodds(eid,cid,c.get("odds",[]));oldg=prior.get(eid,{});now=datetime.now(timezone.utc).isoformat()
  model=projection(a,h)
  first=oldg.get("first_snapshot") or {"captured_at":now,"is_pregame":state=="pre","odds":o,"model_projection":model,"away":a,"home":h}
  snaps=oldg.get("snapshots",[])
  if not snaps or snaps[-1].get("status")!=state or snaps[-1].get("odds")!=o:snaps.append({"captured_at":now,"status":state,"odds":o,"model_projection":model})
  games.append({"id":eid,"date":e.get("date"),"name":e.get("name"),"short_name":e.get("shortName"),"season":(e.get("season") or {}).get("year"),"venue":(c.get("venue") or {}).get("fullName"),"status":{"state":state,"name":typ.get("name"),"detail":typ.get("shortDetail") or typ.get("detail")},"away":a,"home":h,"odds":o,"model_projection":model,"has_qualifying_pick":oldg.get("has_qualifying_pick",False),"first_snapshot":first,"snapshots":snaps[-100:],"updated_at":now})
 ids={g["id"] for g in games};active_dates=set(dates);games.extend(g for k,g in prior.items() if k not in ids and (g.get("date") or "")[:10].replace("-","") not in active_dates);games.sort(key=lambda g:(g.get("date") or "",g.get("id") or ""))
 out={"source":"ESPN scoreboard + ESPN odds API (DraftKings only)","updated_at":datetime.now(ET).isoformat(),"date_window":dates,"game_count":len(games),"games":games}
 tmp=OUT+".tmp"
 with open(tmp,"w",encoding="utf-8") as f:json.dump(out,f,ensure_ascii=False,separators=(",",":"))
 os.replace(tmp,OUT);print("Archived",len(games),"games")
if __name__=="__main__":main()
