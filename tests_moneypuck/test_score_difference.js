'use strict';
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const vm=require('node:vm');
const root=path.resolve(__dirname,'..');
const money=fs.readFileSync(path.join(root,'money.js'),'utf8');
const html=fs.readFileSync(path.join(root,'index.html'),'utf8');
const scores={
 '8000001':85,'8000002':74,'8000003':50,'8000004':77,
 '8000005':22,'8000006':63,'8000007':null,'8000008':75
};
const players=[
 {id:'8000001',name:'Alpha',team:'BUF',pos:'C',advanced:80},
 {id:'8000002',name:'Bravo',team:'NYR',pos:'D',advanced:77},
 {id:'8000003',name:'Charlie',team:'BUF',pos:'C',advanced:50},
 {id:'8000004',name:'Delta',team:'NYR',pos:'D',advanced:73},
 {id:'8000005',name:'Echo',team:'BUF',pos:'C',advanced:20,provisional:true},
 {id:'8000006',name:'Foxtrot',team:'BUF',pos:'C',advanced:60},
 {id:'8000007',name:'Golf',team:'BUF',pos:'D',advanced:76},
 {id:'8000008',name:'Hotel',team:'NYR',pos:'D',advanced:null}
].map(p=>({...p,gp:10,p:5,g:1,a:4,p60:2,xgfPct:48,cfPct:49,ixG60:.2}));
const elements=new Map(),handlers={};
function el(id){
 if(!elements.has(id))elements.set(id,{
  value:id==='season'?'20262027':id==='sort'?'eye':'',
  textContent:'',innerHTML:'',hidden:false,disabled:false,
  selectedOptions:[{text:'2026–27'}],dataset:{},
  classList:{toggle(){}},
  addEventListener(type,fn){handlers[id+':'+type]=fn;},
  focus(){}
 });
 return elements.get(id);
}
const community={
 display(id){
  const score=scores[id];
  return score===null?null:{value:score,community:null,isPrivate:false,provisional:false,reviewers:0};
 },
 hasOwn(){return false},
 panel(){return ''}
};
const ctx={
 document:{getElementById:el,addEventListener(){},
  querySelector(){return {scrollIntoView(){}}}},
 window:{RinkEye:community},RinkEye:{...community,reload:async()=>{}},
 RinkStats:{
  anchor:p=>Number.isFinite(p?.advanced)?{score:p.advanced,provisional:!!p.provisional}:null,
  score:p=>p?.provisional?null:(p?.advanced??null),
  calculate(){},label(){return null},reason(){return null},panel(){return ''}
 },
 RinkSources:{COMPARABLE:[],blend:p=>({players:p,imported:false,reason:'No NST import'})},
 RinkBase:{calculate(){}},
 RinkLenses:{calculate(){},total(){return 0}},
 fetch:async url=>url==='data/nst-index.json'
  ? {ok:true,json:async()=>({source:'naturalstattrick',seasons:[]})}
  :{ok:true,json:async()=>({source:'moneypuck',season:'20262027',updatedAt:'2026-11-01T12:00:00Z',players})},
 console
};
const ui=vm.runInNewContext(money+'\n({state,load,filtered,render,renderCompare,scoreDifference,differenceCell,percentileRanks,ordinal})',ctx);
const ids=()=>Array.from(ui.filtered(),p=>p.id).join(',');
(async()=>{
 await ui.load();
 const byId=Object.fromEntries(players.map(p=>[p.id,p]));
 // Each percentile is the tie-aware empirical rank within this season's F/D group.
 const ranks=ui.percentileRanks();
 assert.equal(ranks.advanced.get('8000001'),88);
 assert.equal(ranks.eye.get('8000001'),88);
 assert.equal(ranks.advanced.get('8000002'),83);
 assert.equal(ranks.eye.get('8000002'),17);
 assert.equal(ranks.advanced.get('8000004'),17);
 assert.equal(ranks.eye.get('8000004'),83);
 assert.equal(ui.scoreDifference(byId['8000001']),0);
 assert.equal(ui.scoreDifference(byId['8000002']),-66);
 assert.equal(ui.scoreDifference(byId['8000003']),0);
 assert.equal(ui.scoreDifference(byId['8000004']),66);
 assert.equal(ui.scoreDifference(byId['8000005']),0,'provisional reference remains part of the positional percentile cohort');
 assert.equal(ui.scoreDifference(byId['8000007']),null,'missing Eye Test rank is not zero');
 assert.equal(ui.scoreDifference(byId['8000008']),null,'missing advanced reference is not zero');
 assert.equal(ui.ordinal(1),'1st');
 assert.equal(ui.ordinal(2),'2nd');
 assert.equal(ui.ordinal(3),'3rd');
 assert.equal(ui.ordinal(11),'11th');
 assert.equal(ui.ordinal(12),'12th');
 assert.equal(ui.ordinal(13),'13th');
 assert.match(ui.differenceCell(byId['8000002']),/is-lower[^>]*>-66/);
 assert.match(ui.differenceCell(byId['8000004']),/is-higher[^>]*>\\+66/);
 assert.match(ui.differenceCell(byId['8000001']),/is-equal[^>]*>0/);
 assert.match(ui.differenceCell(byId['8000005']),/Provisional reference/);
 assert.match(ui.differenceCell(byId['8000007']),/is-unavailable[^>]*>—/);
 assert.match(html,/value="diffPositive"/);
 assert.match(html,/value="diffNegative"/);
 assert.match(html,/value="diffClosest"/);
 assert.match(html,/Advanced %ile/);
 assert.match(html,/Eye Test %ile/);
 assert.match(html,/percentile points/);
 assert.match(el('rows').innerHTML,/score-difference-cell/);
 assert.match(el('rows').innerHTML,/88th/);
 assert.match(el('rows').innerHTML,/>-66</);
 assert.match(el('rows').innerHTML,/Provisional reference/);
 assert.equal((el('rows').innerHTML.match(/<tr>/g)||[]).length,8);
 el('sort').value='diffPositive';handlers['sort:change']();
 assert.equal(ui.state.page,1);
 assert.equal(ids(),'8000004,8000001,8000003,8000005,8000006,8000002,8000007,8000008',
  'largest positive percentile gap first; missing data last');
 el('sort').value='diffNegative';handlers['sort:change']();
 assert.equal(ids(),'8000002,8000001,8000003,8000005,8000006,8000004,8000007,8000008',
  'largest negative percentile gap first; missing data last');
 el('sort').value='diffClosest';handlers['sort:change']();
 assert.equal(ids(),'8000001,8000003,8000005,8000006,8000002,8000004,8000007,8000008',
  'closest percentile ranks first; equal magnitude ties favor negative values');
 el('team').value='BUF';handlers['team:change']();
 assert.equal(ids(),'8000001,8000003,8000005,8000006,8000007');
 assert.equal(ui.percentileRanks().advanced.get('8000001'),88,
  'team filtering does not change the league-wide percentile cohort');
 el('team').value='';handlers['team:change']();
 ui.state.selected=['8000002','8000005'];ui.renderCompare();
 assert.match(el('comparison').innerHTML,/Percentile difference \\(Eye Test − Advanced\\)/);
 assert.match(el('comparison').innerHTML,/>-66</);
 assert.match(el('comparison').innerHTML,/Provisional reference/);
 scores['8000001']=10;
 assert.equal(ui.scoreDifference(byId['8000001']),-75,
  'relative percentile reacts to a changed Eye Test score');
 el('sort').value='diffClosest';handlers['sort:change']();
 assert.equal(ids().split(',')[0],'8000003','sort recalculates from current Eye Test percentile');
 delete scores['8000001'];
 assert.equal(ui.scoreDifference(byId['8000001']),null);
 // Exact ties share the same midpoint percentile rather than arbitrary ranks.
 scores['8000001']=85;
 scores['8000006']=50;
 const tied=ui.percentileRanks();
 assert.equal(tied.eye.get('8000003'),50);
 assert.equal(tied.eye.get('8000006'),50);
 scores['8000006']=63;
 console.log('PASS: true position/season percentiles and ordinal labels; signed percentile gaps, all sort modes, provisional and missing values, filtering and dynamic changes.');
})().catch(e=>{console.error(e);process.exitCode=1;});
