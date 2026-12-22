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
    teams=json.teams; document.getElementById('updatedAt').textContent=`UPDATED · ${json.updated_at||'TIME UNKNOWN'}`;
  }catch(e){
    teams=demoTeams.map(x=>({...x}));
    document.getElementById('updatedAt').textContent='DATA STATUS · DEMO DATA';
  }
  render();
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
  // Transparent baseline: average each offense against opponent defense, scaled by average tempo.
  const tempo=(Number(a.adj_t)+Number(b.adj_t))/2;
  const ptsA=((Number(a.adj_o)+Number(b.adj_d))/2)*tempo/100;
  const ptsB=((Number(b.adj_o)+Number(a.adj_d))/2)*tempo/100;
  const total=ptsA+ptsB, margin=ptsA-ptsB;
  const spreadEdge=Number.isFinite(marketSpread)?margin+marketSpread:null; // marketSpread is Team 1's listed spread, e.g. -4.5
  const totalEdge=Number.isFinite(marketTotal)?total-marketTotal:null;
  const winProb=1/(1+Math.exp(-margin/11));
  const moneyline=winProb>=.5?`${a.team} ${(winProb*100).toFixed(1)}%`:`${b.team} ${((1-winProb)*100).toFixed(1)}%`;
  out.innerHTML=`<div class="projection-grid"><div class="projection-box"><span>PROJECTED SCORE</span><strong>${fmt(ptsA,0)}–${fmt(ptsB,0)}</strong><small>${esc(a.team)} vs ${esc(b.team)}</small></div><div class="projection-box"><span>PROJECTED TOTAL</span><strong>${fmt(total)}</strong><small>${totalEdge===null?'Enter market total for edge':`Total edge: ${totalEdge>0?'+':''}${fmt(totalEdge)}`}</small></div><div class="projection-box"><span>PROJECTED MARGIN</span><strong>${margin>0?'+':''}${fmt(margin)}</strong><small>${esc(a.team)} margin</small></div><div class="projection-box"><span>SPREAD EDGE</span><strong class="${spreadEdge===null?'':spreadEdge>0?'edge-positive':'edge-negative'}">${spreadEdge===null?'—':`${spreadEdge>0?'+':''}${fmt(spreadEdge)}`}</strong><small>${spreadEdge===null?'Enter Team 1 market spread':spreadEdge>0?'Model favors Team 1':'Model favors Team 2'}</small></div><div class="projection-box"><span>MONEYLINE LEAN</span><strong>${esc(moneyline)}</strong><small>Approx. win probability; no vig adjustment</small></div><div class="projection-box"><span>PACE ESTIMATE</span><strong>${fmt(tempo)}</strong><small>Average adjusted tempo</small></div><div class="projection-summary"><b>READ:</b> ${esc(a.team)} projected ${fmt(ptsA,1)}, ${esc(b.team)} projected ${fmt(ptsB,1)}. These are raw efficiency-based estimates and should be validated and calibrated before betting use.</div></div>`;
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
