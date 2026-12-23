const DATA_URL = 'data/teams.json';
let teams = [];
let picks = JSON.parse(localStorage.getItem('bucketBetsPicks') || '[]');

const demoTeams = [
  {team:'Houston',conf:'Big 12',adj_o:124.8,adj_d:89.7,adj_t:65.1,barthag:.982},
  {team:'Duke',conf:'ACC',adj_o:127.1,adj_d:94.2,adj_t:69.0,barthag:.975},
  {team:'Auburn',conf:'SEC',adj_o:126.0,adj_d:96.0,adj_t:70.1,barthag:.970},
  {team:'Iowa State',conf:'Big 12',adj_o:119.2,adj_d:88.9,adj_t:66.8,barthag:.968},
  {team:'Tennessee',conf:'SEC',adj_o:117.4,adj_d:91.2,adj_t:64.7,barthag:.956},
  {team:'Kansas',conf:'Big 12',adj_o:121.0,adj_d:96.8,adj_t:68.2,barthag:.950},
  {team:'Purdue',conf:'Big Ten',adj_o:125.2,adj_d:99.3,adj_t:67.1,barthag:.948},
  {team:'Gonzaga',conf:'WCC',adj_o:124.0,adj_d:98.1,adj_t:72.0,barthag:.945},
  {team:'Michigan State',conf:'Big Ten',adj_o:119.7,adj_d:94.0,adj_t:67.0,barthag:.940},
  {team:'Baylor',conf:'Big 12',adj_o:123.2,adj_d:101.1,adj_t:70.5,barthag:.931}
];

function esc(s){return String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));}
function fmt(n,d=1){return Number.isFinite(Number(n))?Number(n).toFixed(d):'—';}
function sortedTeams(){return [...teams].sort((a,b)=>Number(b.barthag||0)-Number(a.barthag||0));}
async function loadData(){
  try{
    const res=await fetch(`${DATA_URL}?v=${Date.now()}`,{cache:'no-store'});
    if(!res.ok) throw new Error('No published data');
    const json=await res.json();
    if(!Array.isArray(json.teams)||!json.teams.length) throw new Error('Empty data');
    teams=json.teams; bbBuildPercentiles(); document.getElementById('updatedAt').textContent=`UPDATED · ${json.updated_at||'TIME UNKNOWN'}`;
  }catch(e){
    teams=demoTeams.map(x=>({...x})); bbBuildPercentiles();
    document.getElementById('updatedAt').textContent='DATA STATUS · DEMO DATA';
  }
  render();
  if(typeof bbRender==='function'){bbRender();bbDatabase();}
}
function render(){
  const ranked=sortedTeams();
  document.getElementById('teamCount').textContent=teams.length;
  document.getElementById('topOffense').textContent=ranked.slice().sort((a,b)=>b.adj_o-a.adj_o)[0]?.team||'—';
  document.getElementById('topDefense').textContent=ranked.slice().sort((a,b)=>a.adj_d-b.adj_d)[0]?.team||'—';
  const a=document.getElementById('teamA'),b=document.getElementById('teamB');
  const oldA=a.value,oldB=b.value;
  const options=ranked.map(t=>`<option value="${esc(t.team)}">${esc(t.team)}</option>`).join('');
  a.innerHTML=options;b.innerHTML=options;
  if([...a.options].some(o=>o.value===oldA))a.value=oldA;
  if([...b.options].some(o=>o.value===oldB))b.value=oldB;else if(b.options.length>1)b.selectedIndex=1;
  renderRankings();renderPicks();renderStats();
}
function renderRankings(){
  const q=document.getElementById('teamSearch').value.toLowerCase();
  const rows=sortedTeams().filter(t=>t.team.toLowerCase().includes(q)||String(t.conf||'').toLowerCase().includes(q));
  document.getElementById('rankingsBody').innerHTML=rows.map((t,i)=>`<tr><td class="rank">${i+1}</td><td class="team-name">${esc(t.team)}</td><td>${esc(t.conf||'—')}</td><td>${fmt(t.adj_o)}</td><td>${fmt(t.adj_d)}</td><td>${fmt(t.adj_t)}</td><td>${fmt(t.barthag,3)}</td></tr>`).join('')||'<tr><td colspan="7" class="muted-cell">No teams match your search.</td></tr>';
  document.getElementById('rankCount').textContent=`${rows.length} teams shown`;
}
function project(){
  const a=teams.find(t=>t.team===document.getElementById('teamA').value),b=teams.find(t=>t.team===document.getElementById('teamB').value);
  const marketSpread=parseFloat(document.getElementById('marketSpread').value),marketTotal=parseFloat(document.getElementById('marketTotal').value);
  const out=document.getElementById('projectionResults');
  if(!a||!b||a.team===b.team){out.innerHTML='<div class="empty-state"><b>CHOOSE TWO DIFFERENT TEAMS</b></div>';return;}
  const m=bbModel(a,b),spreadEdge=Number.isFinite(marketSpread)?m.margin+marketSpread:null,totalEdge=Number.isFinite(marketTotal)?m.total-marketTotal:null;
  const winProb=1/(1+Math.exp(-m.margin/11));
  const moneyline=winProb>=.5? a.team+' '+(winProb*100).toFixed(1)+'%':b.team+' '+((1-winProb)*100).toFixed(1)+'%';
  out.innerHTML='<div class="projection-grid"><div class="projection-box"><span>PROJECTED SCORE</span><strong>'+fmt(m.ptsA,0)+'–'+fmt(m.ptsB,0)+'</strong><small>'+esc(a.team)+' vs '+esc(b.team)+'</small></div><div class="projection-box"><span>PROJECTED TOTAL</span><strong>'+fmt(m.total)+'</strong><small>'+(totalEdge===null?'Enter market total for edge':'Total edge: '+(totalEdge>0?'+':'')+fmt(totalEdge))+'</small></div><div class="projection-box"><span>PROJECTED MARGIN</span><strong>'+(m.margin>0?'+':'')+fmt(m.margin)+'</strong><small>'+esc(a.team)+' margin</small></div><div class="projection-box"><span>SPREAD EDGE</span><strong class="'+(spreadEdge===null?'':spreadEdge>0?'edge-positive':'edge-negative')+'">'+(spreadEdge===null?'—':(spreadEdge>0?'+':'')+fmt(spreadEdge))+'</strong><small>'+(spreadEdge===null?'Enter Team 1 market spread':spreadEdge>0?'Model favors Team 1':'Model favors Team 2')+'</small></div><div class="projection-box"><span>MONEYLINE LEAN</span><strong>'+esc(moneyline)+'</strong><small>Approx. win probability; not calibrated</small></div><div class="projection-box"><span>PACE ESTIMATE</span><strong>'+fmt(m.tempo)+'</strong><small>Average adjusted tempo</small></div><div class="projection-summary"><b>FIVE-CATEGORY MATCHUP</b><br>'+(m.complete?esc(a.team)+' '+fmt(m.ratingA)+' · '+esc(b.team)+' '+fmt(m.ratingB):'Category rating incomplete — required team data unavailable.')+'<br><small>Each category contributes 20%. Percentile-based matchup ratings are descriptive, not calibrated win probabilities.</small></div><div class="category-analysis-full">'+bbRatingMarkup(m,a,b)+'</div></div>';
}
function renderPicks(){
  const body=document.getElementById('picksBody');
  if(!picks.length){body.innerHTML='<tr><td colspan="4" class="muted-cell">No picks logged yet.</td></tr>';return;}
  body.innerHTML=picks.slice().reverse().map(p=>`<tr><td>${esc(p.date)}</td><td class="team-name">${esc(p.play)}</td><td>${esc(p.market)}</td><td><select aria-label="Pick result" data-pick="${p.id}" class="result-select">${['Open','Win','Loss','Push'].map(x=>`<option ${p.result===x?'selected':''}>${x}</option>`).join('')}</select></td></tr>`).join('');
  body.querySelectorAll('.result-select').forEach(el=>el.addEventListener('change',()=>{const p=picks.find(x=>x.id===el.dataset.pick);if(p){p.result=el.value;savePicks();renderStats();}}));
}
function renderStats(){
  const settled=picks.filter(p=>['Win','Loss','Push'].includes(p.result)),wins=settled.filter(p=>p.result==='Win').length,losses=settled.filter(p=>p.result==='Loss').length;
  document.getElementById('record').textContent=`${wins}-${losses}`;
  document.getElementById('winRate').textContent= wins+losses?`${(wins/(wins+losses)*100).toFixed(1)}%`:'—';
  document.getElementById('units').textContent=(wins-losses).toFixed(1);
  document.getElementById('openPlays').textContent=picks.filter(p=>p.result==='Open').length;
}
function savePicks(){localStorage.setItem('bucketBetsPicks',JSON.stringify(picks));renderPicks();renderStats();}
document.getElementById('analyzeBtn').addEventListener('click',project);
document.getElementById('teamSearch').addEventListener('input',renderRankings);
document.getElementById('addPickBtn').addEventListener('click',()=>document.getElementById('pickDialog').showModal());
document.getElementById('pickForm').addEventListener('submit',e=>{e.preventDefault();picks.push({id:crypto.randomUUID(),date:new Date().toLocaleDateString(),play:document.getElementById('pickText').value,market:document.getElementById('pickMarket').value,result:document.getElementById('pickResult').value});savePicks();document.getElementById('pickDialog').close();e.target.reset();});
document.getElementById('year').textContent=new Date().getFullYear();
loadData();

/* ESPN game board and archive */
let bbGames=[];
const bbNorm=s=>String(s||'').toLowerCase().replace(/[^a-z0-9]/g,'');
function bbRating(name){let n=bbNorm(name);return teams.find(t=>bbNorm(t.team)===n)||teams.find(t=>n.includes(bbNorm(t.team))||bbNorm(t.team).includes(n));}

let bbPercentiles = new Map();
function bbBuildPercentiles(){
  bbPercentiles = new Map();
  const fields = ['adj_o','adj_d','orb_pct','drb_pct','tov_pct','tov_pct_def','ftr','ftr_def'];
  for(const field of fields){
    const values = teams.filter(t=>t[field]!==null&&t[field]!==undefined&&Number.isFinite(Number(t[field]))).slice().sort((a,b)=>Number(a[field])-Number(b[field]));
    const ranks = new Map();
    for(let i=0;i<values.length;){
      let j=i+1; while(j<values.length&&Number(values[j][field])===Number(values[i][field]))j++;
      const pct=values.length<=1?50:((i+j-1)/2)/(values.length-1)*100;
      for(let k=i;k<j;k++)ranks.set(values[k],pct);
      i=j;
    }
    for(const t of teams){
      if(!bbPercentiles.has(t))bbPercentiles.set(t,{});
      bbPercentiles.get(t)[field]=ranks.has(t)?ranks.get(t):null;
    }
  }
}
function bbPct(team,field,higherIsBetter=true){
  const v=bbPercentiles.get(team)?.[field];
  return v==null?null:(higherIsBetter?v:100-v);
}
function bbMean(values){
  return values.every(v=>v!==null&&Number.isFinite(v))?values.reduce((a,b)=>a+b,0)/values.length:null;
}
function bbModel(a,b){
  if(!a||!b)return null;
  const categories=[
    {key:'offense',label:'Offensive efficiency',detail:'Adjusted offensive efficiency · higher is better',a:bbPct(a,'adj_o'),b:bbPct(b,'adj_o')},
    {key:'defense',label:'Defensive efficiency',detail:'Adjusted defensive efficiency · lower points allowed per 100 is better',a:bbPct(a,'adj_d',false),b:bbPct(b,'adj_d',false)},
    {key:'orb',label:'Offensive rebounding',detail:'Own OR% combined with opponent DR% · stronger offensive rebounding and weaker opponent defensive rebounding rate better',a:bbMean([bbPct(a,'orb_pct'),bbPct(b,'drb_pct',false)]),b:bbMean([bbPct(b,'orb_pct'),bbPct(a,'drb_pct',false)])},
    {key:'turnovers',label:'Turnover matchup',detail:'Own turnover rate and opponent turnover-forcing rate · lower rates are better for the offense',a:bbMean([bbPct(a,'tov_pct',false),bbPct(b,'tov_pct_def',false)]),b:bbMean([bbPct(b,'tov_pct',false),bbPct(a,'tov_pct_def',false)])},
    {key:'ftr',label:'Free-throw rate',detail:'Own free-throw rate combined with opponent FTR allowed · higher own rate and lower opponent allowed rate better',a:bbMean([bbPct(a,'ftr'),bbPct(b,'ftr_def',false)]),b:bbMean([bbPct(b,'ftr'),bbPct(a,'ftr_def',false)])}
  ];
  categories.forEach(x=>x.winner=x.a==null||x.b==null?'N/A':Math.abs(x.a-x.b)<0.01?'EVEN':x.a>x.b?a.team:b.team);
  const complete=categories.every(x=>x.a!==null&&x.b!==null);
  const ratingA=complete?categories.reduce((s,x)=>s+x.a,0)/5:null;
  const ratingB=complete?categories.reduce((s,x)=>s+x.b,0)/5:null;
  const tempo=(Number(a.adj_t)+Number(b.adj_t))/2;
  const ptsA=((Number(a.adj_o)+Number(b.adj_d))/2)*tempo/100;
  const ptsB=((Number(b.adj_o)+Number(a.adj_d))/2)*tempo/100;
  return {categories,complete,ratingA,ratingB,tempo,ptsA,ptsB,total:ptsA+ptsB,margin:ptsA-ptsB};
}
function bbRatingMarkup(model,a,b){
  if(!model)return '<div class="model-unavailable">Team ratings unavailable for this matchup.</div>';
  const score=(v)=>v==null?'—':v.toFixed(1);
  const rows=model.categories.map(x=>'<div class="category-row"><div class="category-name"><b>'+esc(x.label)+'</b><small>'+esc(x.detail)+'</small></div><div class="category-team-score"><span>'+score(x.a)+'</span><span>'+score(x.b)+'</span></div><div class="category-winner '+(x.winner===a.team?'winner-a':x.winner===b.team?'winner-b':'')+'">'+(x.winner==='EVEN'?'EVEN':x.winner==='N/A'?'N/A':esc(x.winner))+'</div></div>').join('');
  return '<div class="category-model"><div class="category-model-head"><span>'+esc(a.team)+'</span><span>CATEGORY RATINGS · 20% EACH</span><span>'+esc(b.team)+'</span></div>'+rows+'<div class="category-model-total"><b>OVERALL MATCHUP RATING</b><strong>'+(model.complete?score(model.ratingA)+' / '+score(model.ratingB):'INCOMPLETE DATA')+'</strong><small>'+(model.complete?'Equal-weight average of all five category ratings.':'One or more required Torvik statistics are unavailable.')+'</small></div></div>';
}
function bbProj(g){let a=bbRating(g.away?.name),h=bbRating(g.home?.name);if(!a||!h)return null;let m=bbModel(a,h);return {away:m.ptsA,home:m.ptsB,total:m.total,model:m,teamA:a,teamB:h};}
function bbDate(d=new Date()){let p=new Intl.DateTimeFormat('en-CA',{timeZone:'America/Indiana/Indianapolis',year:'numeric',month:'2-digit',day:'2-digit'}).formatToParts(d),v=Object.fromEntries(p.map(x=>[x.type,x.value]));return `${v.year}-${v.month}-${v.day}`;}
function bbLocalDate(s){if(!s)return '';let d=new Date(s);return isNaN(d)?String(s).slice(0,10):bbDate(d);}
function bbTime(s){if(!s)return 'TBD';let d=new Date(s);return isNaN(d)?'TBD':new Intl.DateTimeFormat('en-US',{timeZone:'America/Indiana/Indianapolis',hour:'numeric',minute:'2-digit'}).format(d);}
function bbRender(){
 let date=document.getElementById('boardDate').value,list=bbGames.filter(g=>bbLocalDate(g.date)===date).sort((a,b)=>(a.date||'').localeCompare(b.date||'')),host=document.getElementById('dailyGames');
 document.getElementById('gamesStatus').textContent=list.length+' games listed · '+date;
 document.getElementById('oddsStatus').textContent='DraftKings lines available for '+list.filter(g=>g.odds?.available).length+' of '+list.length;
 if(!list.length){host.innerHTML='<div class="empty-state board-empty"><b>NO ESPN GAMES FOUND FOR THIS DATE</b><p>Choose another date or wait for the next refresh.</p></div>';return;}
 host.innerHTML=list.map(g=>{let p=bbProj(g),o=g.odds||{},a=g.away||{},h=g.home||{},s=g.status?.state||'pre',status=s==='post'?'FINAL':s==='in'?(g.status?.detail||'LIVE'):(g.status?.detail||bbTime(g.date)),logo=t=>t.logo?'<img class="team-logo" src="'+esc(t.logo)+'" alt="" loading="lazy">':'';
 return '<article class="game-card"><div class="game-card-top"><span>'+esc(g.short_name||g.name||'College Basketball')+'</span><span class="game-state '+(s==='in'?'is-live':'')+'">'+esc(status)+'</span></div><div class="game-card-main"><div class="game-team">'+logo(a)+'<b>'+esc(a.name)+'</b><strong>'+esc(a.score??'')+'</strong></div><div class="game-team">'+logo(h)+'<b>'+esc(h.name)+'</b><strong>'+esc(h.score??'')+'</strong></div></div><div class="game-card-bottom"><div><small>TIP · '+esc(bbTime(g.date))+'</small><small>MODEL SCORE · '+(p?Math.round(p.away)+' – '+Math.round(p.home):'Ratings n/a')+'</small><small>5-CATEGORY · '+(p&&p.model.complete?fmt(p.model.ratingA)+' / '+fmt(p.model.ratingB):'DATA N/A')+'</small></div><div class="market-lines"><span><small>SPREAD</small><b>'+esc(o.available?(o.spread_details||o.home_spread):'—')+'</b></span><span><small>TOTAL</small><b>'+esc(o.available?(o.total??'—'):'—')+'</b></span><span><small>ML A/H</small><b>'+esc(o.available?((o.away_moneyline||'')+' / '+(o.home_moneyline||'')):'—')+'</b></span></div></div><details class="game-model-details"><summary>EXPAND CATEGORY BREAKDOWN <span>5 CATEGORIES · 20% EACH</span></summary>'+(p?bbRatingMarkup(p.model,p.teamA,p.teamB):'<div class="model-unavailable">Torvik team ratings unavailable for one or both teams.</div>')+'</details></article>';}).join('');
}
function bbDatabase(){
 let q=document.getElementById('gameSearch').value.toLowerCase(),list=bbGames.filter(g=>((g.away?.name||'')+' '+(g.home?.name||'')).toLowerCase().includes(q)).sort((a,b)=>(b.date||'').localeCompare(a.date||''));
 document.getElementById('databaseCount').textContent=list.length+' games shown · '+bbGames.length+' total archived';
 document.getElementById('gamesDatabaseBody').innerHTML=list.slice(0,500).map(g=>{let p=bbProj(g),o=g.odds||{},s=g.status?.state||'pre';return '<tr><td>'+esc(bbLocalDate(g.date))+'</td><td class="team-name">'+esc(g.away?.name)+'</td><td class="team-name">'+esc(g.home?.name)+'</td><td>'+esc(bbTime(g.date))+'</td><td>'+(s==='post'?'Final':s==='in'?'Live':'Scheduled')+'</td><td>'+(o.available?esc(o.spread_details||o.home_spread):'—')+'</td><td>'+(o.available&&o.total!=null?esc(o.total):'—')+'</td><td>'+(p?p.total.toFixed(1):'—')+'</td><td>'+(s==='post'?esc((g.away?.score??'—')+' – '+(g.home?.score??'—')):'—')+'</td></tr>';}).join('')||'<tr><td colspan="9" class="muted-cell">No games match your search.</td></tr>';
}
async function bbLoad(){
 try{let r=await fetch('data/games.json?v='+Date.now(),{cache:'no-store'});if(!r.ok)throw Error('missing');let j=await r.json();bbGames=Array.isArray(j.games)?j.games:[];document.getElementById('gamesStatus').textContent='ESPN feed updated '+(j.updated_at||'recently');}
 catch(e){bbGames=[];document.getElementById('gamesStatus').textContent='ESPN feed has not published yet';}
 bbRender();bbDatabase();
}
document.getElementById('boardDate').value=bbDate();
document.getElementById('boardDate').addEventListener('change',bbRender);
document.getElementById('prevDay').addEventListener('click',()=>{let d=new Date(document.getElementById('boardDate').value+'T12:00:00');d.setDate(d.getDate()-1);document.getElementById('boardDate').value=bbDate(d);bbRender();});
document.getElementById('nextDay').addEventListener('click',()=>{let d=new Date(document.getElementById('boardDate').value+'T12:00:00');d.setDate(d.getDate()+1);document.getElementById('boardDate').value=bbDate(d);bbRender();});
document.getElementById('gameSearch').addEventListener('input',bbDatabase);
bbLoad();
