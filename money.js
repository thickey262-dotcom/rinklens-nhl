'use strict';
const $ = id => document.getElementById(id);
const PAGE_SIZE = 10; // Compact view: 10 rows per page by default, with optional larger pages.
const pageSize = () => { const n=Number($('pageSize')?.value);return [10,25,50].includes(n)?n:PAGE_SIZE; };
const state = {players:[],season:'20262027',selected:[],token:0,ready:false,page:1};
const safe = value => String(value ?? '').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const missing = value => typeof value !== 'number' || !Number.isFinite(value);
const show = (value,digits=0) => missing(value) ? '—' : Number(value).toFixed(digits);
const fields=[['gp','Games played',0],['g','Goals',0],['a','Assists',0],['p','Points',0],['p60','Points per 60 · all situations',2],['fiveToiMinutes','Total 5-on-5 minutes',1],['fivePlusMinus','5-on-5 +/- · on-ice goal differential (not official NHL +/-)',0],['xgfPct','Expected goals share · 5-on-5',1],['cfPct','Corsi share · 5-on-5',1],['ffPct','Fenwick share · 5-on-5',1],['ixG60','Individual expected goals per 60 · 5-on-5',2],['hdCfPct','High-danger shot share · 5-on-5',1]];
const label = p => p.name + ' (' + p.team + ', ' + p.pos + ')';
const get = id => state.players.find(p=>p.id===id);
// Public community averages and the current viewer's private Eye Test are distinct.
function eyeDisplay(id) { return window.RinkEye?.display(id) ?? null; }
// A score out of 100 is NOT itself a percentile rank. Rank each measure
// against all same-season skaters with that measure, within F/D cohorts.
// Use the midrank for ties, including one-player cohorts (50th percentile).
function percentileRanks(){
 const pools={F:{advanced:[],eye:[]},D:{advanced:[],eye:[]}};
 for(const p of state.players){
  const group=position(p),id=String(p.id);
  const advanced=RinkStats.anchor?.(p)?.score;
  const eye=eyeDisplay(p.id)?.value;
  if(Number.isFinite(advanced))pools[group].advanced.push({id,value:advanced});
  if(Number.isFinite(eye))pools[group].eye.push({id,value:eye});
 }
 const ranks={advanced:new Map(),eye:new Map()};
 for(const group of ['F','D'])for(const metric of ['advanced','eye']){
  const pool=pools[group][metric].sort((a,b)=>a.value-b.value||a.id.localeCompare(b.id));
  for(let first=0;first<pool.length;){
   let after=first+1;
   while(after<pool.length&&pool[after].value===pool[first].value)after++;
   const percentile=Math.round(100*(first+(after-first)/2)/pool.length);
   for(let i=first;i<after;i++)ranks[metric].set(pool[i].id,percentile);
   first=after;
  }
 }
 return ranks;
}
function ordinal(n){return n+(n%100>=11&&n%100<=13?'th':n%10===1?'st':n%10===2?'nd':n%10===3?'rd':'th');}
window.RinkPercentiles={get(p,metric){return percentileRanks()[metric]?.get(String(p?.id))??null;},ordinal};
function eyeCell(id,compact=false,ranks=percentileRanks()) {
 const entry=eyeDisplay(id);
 const rank=ranks.eye.get(String(id));
 if(!entry || !Number.isFinite(entry.value) || rank===undefined)return '—';
 const status=entry.isPrivate?'Private preview · includes your saved fan grade'
   :entry.community!==null?'Fan-informed · '+entry.reviewers+' actual reviews'
   :'Statistical estimate · no published fan reviews';
 const short=entry.isPrivate?'Your preview':entry.community!==null?'Fans ('+entry.reviewers+')':'Stat estimate';
 const small=compact?short:status;
 return '<strong title="Eye Test percentile in same-season '+(position(get(id)||{})==='D'?'defensemen':'forwards')+' · original score '+entry.value+'/100" aria-label="'+ordinal(rank)+' percentile, original Eye Test score '+entry.value+' out of 100">'+ordinal(rank)+'</strong>'
   +'<small title="'+safe(status)+'">'+safe(small)+'</small>'
   +(entry.provisional?'<small title="Provisional: limited five-on-five games and minutes">Provisional</small>':'');
}
function advancedCell(p,ranks=percentileRanks()){
 const reference=RinkStats.anchor?.(p);
 const rank=ranks.advanced.get(String(p.id));
 if(!reference||rank===undefined)return '—';
 const provisional=reference.provisional;
 return '<strong title="Advanced percentile among same-season '+(position(p)==='D'?'defensemen':'forwards')+' · original score '+reference.score+'/100" aria-label="'+ordinal(rank)+' percentile, original Advanced Stats Score '+reference.score+' out of 100">'+ordinal(rank)+'</strong>'
   +(provisional?'<small>Provisional · small sample</small>'
     :RinkStats.label(p)?'<small>'+safe(RinkStats.label(p))+'</small>':'');
}
// Difference is between displayed percentile ranks, NOT the original /100 scores.
// Positive means a higher Eye Test position than Advanced within positional peers.
function scoreDifference(p,ranks=percentileRanks()){
 const a=ranks.advanced.get(String(p.id)),e=ranks.eye.get(String(p.id));
 return a===undefined||e===undefined?null:e-a;
}
function differenceCell(p,ranks=percentileRanks()){
 const difference=scoreDifference(p,ranks);
 if(difference===null)return '<span class="score-diff is-unavailable" title="Both percentile rankings are required">—</span>';
 const direction=difference>0?'higher':difference<0?'lower':'equal';
 const signed=difference>0?'+'+difference:String(difference);
 const hint=difference===0?'Equal Eye Test and Advanced percentile ranks'
   :Math.abs(difference)+' percentile points '+direction+' on Eye Test';
 return '<span class="score-diff is-'+direction+'" title="'+safe(hint)+'">'+signed+'</span>'
   +(RinkStats.anchor(p)?.provisional?'<small>Provisional reference</small>':'');
}
function status(message,isError=false){$('status').textContent=message;$('status').classList.toggle('error',isError)}
function position(p){return p.pos==='D'?'D':'F'}
function seasonLabel(){return state.season.slice(0,4)+'–'+state.season.slice(6);}
async function loadNST(season){
 // A manifest prevents unnecessary requests and ensures no implied 2-source results.
 try{
   const listing=await fetch('data/nst-index.json',{cache:'no-store'});
   if(!listing.ok)return null;
   const index=await listing.json();
   if(index.source!=='naturalstattrick'||!Array.isArray(index.seasons)||!index.seasons.includes(season))return null;
   const response=await fetch('data/nst-'+season+'.json',{cache:'no-store'});
   if(!response.ok)return null;
   const snapshot=await response.json();
   if(snapshot.source!=='naturalstattrick'||snapshot.season!==season||
     snapshot.situation!=='5v5'||snapshot.seasonType!=='regular'||snapshot.adjustment!=='raw')return null;
   return snapshot;
 }catch{return null;}
}
function showMetricSources(p){
 const rows=p.nstComparison||{};
 const entries=RinkSources.COMPARABLE.filter(m=>rows[m.key]);
 if(!entries.length)return '<p class="source-note">Advanced-stat percentages currently use MoneyPuck only. No matched NST export has been imported for this player and season.</p>';
 return '<details class="source-comparison"><summary>See MoneyPuck vs. Natural Stat Trick numbers</summary>'
   +'<p>Each percentage averages the two sources equally when both provide a matching 5-on-5 value. Expected-goals models may differ. This is not a pooled event-based statistic.</p>'
   +'<div class="table-wrap"><table><thead><tr><th>Metric</th><th>MoneyPuck</th><th>Natural Stat Trick</th><th>Used by RinkLens</th></tr></thead><tbody>'
   +entries.map(m=>{const x=rows[m.key];return '<tr><th>'+safe(m.label)+'</th><td>'+show(x.moneypuck,2)+'</td><td>'+show(x.nst,2)+'</td><td>'+show(x.result,2)+' <small>'+safe(x.method)+'</small></td></tr>';}).join('')
   +'</tbody></table></div></details>';
}
function updateSeasonNotices(){
 const name=seasonLabel();
 $('seasonNotice').textContent=name+' regular season only. All player numbers and rankings reflect the selected season, not career totals. Choose another season above to view that season.';
 $('playersSeasonNotice').textContent='Showing '+name+' season only — not career totals. GP, goals, assists and points include all situations; advanced metrics use 5-on-5.';
 $('compareSeasonNotice').textContent='Comparisons use '+name+' season numbers only, not career statistics.';
}

async function load(){
 const season=$('season').value,token=++state.token;
 state.season=season;state.selected=[];state.players=[];state.ready=false;state.page=1;
 updateSeasonNotices();
 updatePagination(0);
 RinkStats.calculate([]);
 if(typeof RinkBase!=='undefined')RinkBase.calculate([]);
 if(typeof RinkLenses!=='undefined')RinkLenses.calculate([]);
 $('rows').innerHTML='';$('playerCount').textContent='—';$('updated').textContent='—';$('seasonSummary').textContent=season.slice(0,4)+'–'+season.slice(6);
 status('Loading MoneyPuck data for '+$('season').selectedOptions[0].text+'…');renderCompare();
 if(window.RinkEye) void RinkEye.reload(season);
 try{
  const response=await fetch('data/moneypuck-'+season+'.json',{cache:'no-store'});
  if(!response.ok)throw Error('Season data not published yet');
  const data=await response.json();
  if(token!==state.token)return;
  if(data.source!=='moneypuck'||data.season!==season||!Array.isArray(data.players)||!data.players.length)throw Error('Invalid MoneyPuck snapshot');
  const moneypuckPlayers=data.players.filter(p=>typeof p.name==='string'&&typeof p.id==='string'&&p.gp>0);
  const nst=await loadNST(season);
  if(token!==state.token)return;
  const sources=RinkSources.blend(moneypuckPlayers,nst,season,data.updatedAt);
  state.players=sources.players;
  $('nstCoverage').textContent=sources.imported
    ? 'Natural Stat Trick 5-on-5 snapshot (as of '+new Date(nst.updatedAt).toLocaleDateString()+'): '+sources.reason+' Other values remain from MoneyPuck. NST does not refresh automatically.'
    : 'Natural Stat Trick: '+sources.reason+' Currently showing MoneyPuck-only statistics for '+seasonLabel()+'.';
  RinkStats.calculate(state.players);
  if(typeof RinkBase!=='undefined')RinkBase.calculate(state.players);
  if(typeof RinkLenses!=='undefined')RinkLenses.calculate(state.players);
  state.ready=true;
  $('playerCount').textContent=state.players.length.toLocaleString();
  $('updated').textContent=data.updatedAt?new Date(data.updatedAt).toLocaleDateString():'Not recorded';
  const teams=[...new Set(state.players.map(p=>p.team))].sort();
  $('team').innerHTML='<option value="">All teams</option>'+teams.map(t=>'<option value="'+safe(t)+'">'+safe(t)+'</option>').join('');
  const ranked=state.players.filter(p=>eyeDisplay(p.id)?.anchored).length;
  const temporary=state.players.filter(p=>RinkStats.anchor?.(p)?.provisional).length;
  const top100=typeof RinkLenses!=='undefined'?RinkLenses.total():0;
  status(seasonLabel()+' season only. '+ranked+' of '+state.players.length+' skaters have an Eye Test score based on statistics (within ±5 of the advanced reference). '+top100+' top players use extra statistical calculations; '+temporary+' have provisional small-sample estimates. Published fan feedback requires three real reviewers.');
  render();
  if(window.RinkEye) void RinkEye.reload(season);
 }catch(err){if(token!==state.token)return;status('MoneyPuck statistics are currently unavailable for this season. No substitute or estimated data is shown. '+err.message,true);$('rows').innerHTML='<tr><td colspan="13">No verified MoneyPuck data available.</td></tr>';$('results').textContent='0 players';updatePagination(0);}
}
function filtered(ranks=percentileRanks()){
 const q=$('search').value.trim().toLowerCase(),t=$('team').value,pos=$('position').value,sort=$('sort').value;
 const sortValue=p=>sort==='eye'?(eyeDisplay(p.id)?.value??null)
   :sort==='advanced'?(RinkStats.anchor?.(p)?.score??null)
   :sort==='diffPositive'||sort==='diffNegative'||sort==='diffClosest'?scoreDifference(p,ranks):p[sort];
 const compare=(a,b)=>{
   if(sort==='name')return a.name.localeCompare(b.name);
   const x=sortValue(a),y=sortValue(b);
   // Unavailable scores always go last, regardless of requested direction.
   if(missing(x))return missing(y)?a.name.localeCompare(b.name):1;
   if(missing(y))return -1;
   if(sort==='diffNegative')return x-y||a.name.localeCompare(b.name);
   if(sort==='diffClosest')return Math.abs(x)-Math.abs(y)||x-y||a.name.localeCompare(b.name);
   return y-x||a.name.localeCompare(b.name);
 };
 return state.players.filter(p=>(!q||p.name.toLowerCase().includes(q)||p.team.toLowerCase().includes(q))&&(!t||p.team===t)&&(!pos||position(p)===pos)).sort(compare);
}
function updatePagination(total){
 const maxPages=Math.max(1,Math.ceil(total/pageSize()));
 state.page=Math.max(1,Math.min(state.page,maxPages));
 const start=(state.page-1)*pageSize();
 $('pagination').hidden=total===0;
 $('pageSummary').textContent=total ? 'Showing '+(start+1)+'–'+Math.min(start+pageSize(),total)+' of '+total+' players' : 'No matching players';
 $('pageNumber').textContent='Page '+state.page+' of '+maxPages;
 $('pagePrev').disabled=state.page===1;
 $('pageNext').disabled=state.page===maxPages;
}
function changePage(direction){
 if(!state.ready)return;
 const total=filtered().length;
 const last=Math.max(1,Math.ceil(total/pageSize()));
 const next=Math.max(1,Math.min(last,state.page+direction));
 if(next===state.page)return;
 state.page=next;
 render();
 document.querySelector('#players .table-wrap')?.scrollIntoView({behavior:'auto',block:'start'});
}
function render(){
 const ranks=percentileRanks();
 const allRows=filtered(ranks);
 updatePagination(allRows.length);
 $('results').textContent=allRows.length+' matching players · '+pageSize()+' per page';
 const rows=allRows.slice((state.page-1)*pageSize(),state.page*pageSize());
 $('rows').innerHTML=rows.length?rows.map(p=>'<tr><td><button type="button" class="player-name" data-open="'+safe(p.id)+'">'+safe(p.name)+'</button><small>'+safe(p.team)+' · '+safe(p.pos)+'</small></td>'+[['gp',0],['g',0],['a',0],['p',0],['p60',2],['xgfPct',1],['cfPct',1],['ixG60',2]].map(([k,d])=>'<td>'+show(p[k],d)+'</td>').join('')+'<td class="advanced-score-cell" title="'+safe(RinkStats.label(p)??RinkStats.reason(p)??'Score unavailable')+'">'+advancedCell(p,ranks)+'</td><td class="eye-table">'+eyeCell(p.id,true,ranks)
  +'<button type="button" class="mini eye-rate-link" data-eye-rate="'+safe(p.id)+'" aria-label="'+(window.RinkEye?.hasOwn(p.id)?'Update':'Rate')+' Eye Test for '+safe(p.name)+'">'+(window.RinkEye?.hasOwn(p.id)?'Edit rating':'Rate')+'</button></td><td class="score-difference-cell">'+differenceCell(p,ranks)+'</td><td><button type="button" class="mini" data-compare="'+safe(p.id)+'" aria-label="Compare '+safe(p.name)+'">'+(state.selected.includes(p.id)?'✓ Added':'+ Add')+'</button></td></tr>').join(''):'<tr><td colspan="13">No matching players found.</td></tr>';
}
function renderCompare(){
 const ranks=percentileRanks();
 if(!state.selected.length){$('comparison').textContent='Select up to two players from the table above.';return}
 const p=state.selected.map(get).filter(Boolean);
 $('comparison').innerHTML='<p class="season-detail-notice"><strong>'+seasonLabel()+' season only.</strong> These are not career numbers.</p><div class="comparison-head">'+p.map(x=>'<div><strong>'+safe(x.name)+'</strong><small>'+safe(x.team)+' · '+safe(x.pos)+'</small><button type="button" class="mini" data-remove="'+safe(x.id)+'">Remove</button></div>').join('')+'</div><div class="table-wrap"><table><thead><tr><th>Statistic</th>'+p.map(x=>'<th>'+safe(x.name)+'</th>').join('')+'</tr></thead><tbody>'+fields.map(([k,name,d])=>'<tr><th>'+name+'</th>'+p.map(x=>'<td>'+show(x[k],d)+'</td>').join('')+'</tr>').join('')+'<tr><th>Advanced Stats Score percentile (same-position, same-season; provisional labeled)</th>'+p.map(x=>'<td>'+advancedCell(x,ranks)+'</td>').join('')+'</tr>'+'<tr><th>Eye Test percentile · estimate plus eligible fan feedback</th>'+p.map(x=>'<td>'+eyeCell(x.id,false,ranks)+'</td>').join('')+'</tr>'
  +'<tr><th>Percentile difference (Eye Test − Advanced)</th>'+p.map(x=>'<td class="score-difference-cell">'+differenceCell(x,ranks)+'</td>').join('')+'</tr>'+'</tbody></table></div>';
}
function detail(id){
 const p=get(id);if(!p)return;
 const ranks=percentileRanks(),advanced=ranks.advanced.get(String(p.id));
 const eye=window.RinkEye?RinkEye.panel(p):'';
 // Put the rating controls first instead of hiding them beneath the long stat breakdown.
 $('detail').innerHTML='<div class="eyebrow">PLAYER PROFILE · '+safe(p.team)+'</div><h2 id="dialogTitle">'+safe(p.name)+'</h2>'
  +'<p>'+safe(p.team)+' · '+safe(p.pos)+' · '+seasonLabel()+'</p>'
  +'<p class="season-detail-notice"><strong>'+seasonLabel()+' regular season only.</strong> Not career totals. Goals, assists and points include all situations; advanced metrics are 5-on-5.</p>'
  +eye
  +'<details class="player-stat-details"><summary>See MoneyPuck statistics and Advanced Stats Score</summary>'
  +'<div class="detail-grid">'+fields.map(([k,name,d])=>'<div><span>'+name+'</span><strong>'+show(p[k],d)+'</strong></div>').join('')+'</div>'
  +(advanced!==undefined?'<p class="source-note"><strong>Advanced percentile: '+ordinal(advanced)+'</strong> among same-season '+(position(p)==='D'?'defensemen':'forwards')+'. The original composite score and metric breakdown follow.</p>':'')
  +RinkStats.panel(p)
  +showMetricSources(p)
  +'<p class="source-note">All-situations counting totals and 5-on-5 ice time come from MoneyPuck. Matching NST percentages, when supplied, are averaged equally with MoneyPuck. Individual xG/60 still comes only from MoneyPuck. Statistics are not scouting opinions.</p>'
  +'<a href="https://moneypuck.com/data.htm" target="_blank" rel="noopener noreferrer">View MoneyPuck source ↗</a></details>';
 $('modal').hidden=false;
 $('close').focus();
}
function close(){$('modal').hidden=true;}
document.addEventListener('click',event=>{
 const open=event.target.closest('[data-open]'),rate=event.target.closest('[data-eye-rate]'),comp=event.target.closest('[data-compare]'),remove=event.target.closest('[data-remove]');
 if(open)detail(open.dataset.open);
 if(rate)detail(rate.dataset.eyeRate);
 if(comp){const id=comp.dataset.compare;state.selected=state.selected.includes(id)?state.selected.filter(x=>x!==id):[...state.selected.slice(-1),id];render();renderCompare();}
 if(remove){state.selected=state.selected.filter(x=>x!==remove.dataset.remove);render();renderCompare();}
 if(event.target===$('modal'))close();
});
$('close').addEventListener('click',close);
document.addEventListener('keydown',event=>{if(event.key==='Escape')close()});
$('season').addEventListener('change',load);
['search','team','position','sort','pageSize'].forEach(id=>$(id).addEventListener(id==='search'?'input':'change',()=>{state.page=1;render();}));
$('pagePrev').addEventListener('click',()=>changePage(-1));
$('pageNext').addEventListener('click',()=>changePage(1));
load();
