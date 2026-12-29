import test from 'node:test';
import assert from 'node:assert/strict';
import {expectedWacaiDate,wacaiFreshness,wacaiLagWarning,otherComponentsComplete,mergeWacaiSupplement,rawWacaiObservation} from '../lib/wacai-freshness.mjs';
const at=new Date('2026-12-29T03:57:43Z'), dates=d=>({seriesAsOf:d,holdingsAsOf:d});
const stale='挖财组合收益仅披露至 2026-12-23，最近已完成交易日为 2026-12-28；继续展示已核实数据。';
const prior={...dates('2026-12-23'),date:'2026-12-29',lastScheduledSlot:'2026-12-28',products:'success',observations:'success',optionCollectionComplete:true,optionFailures:0,optionReused:1182,outcome:'partial',wacai:'partial',wacaiSourceLag:true,errors:[stale]};
test('clock and trading calendar are independent of last task completion',()=>{
 assert.equal(expectedWacaiDate(at),'2026-12-28');
 assert.equal(expectedWacaiDate(new Date('2026-12-29T15:00:00Z')),'2026-12-29');
 assert.equal(expectedWacaiDate(new Date('2026-12-28T03:00:00Z')),'2026-12-25');
 assert.equal(expectedWacaiDate(new Date('2026-10-08T03:00:00Z')),'2026-09-30');
});
test('Dec 23 is three trading days stale, Dec 25 is normal T+1 lag',()=>{
 assert.deepEqual(wacaiFreshness(dates('2026-12-23'),at),{expected:'2026-12-28',seriesLag:3,holdingsLag:3,known:true,needsSupplement:true});
 assert.equal(wacaiFreshness(dates('2026-12-25'),at).needsSupplement,false);
 assert.equal(wacaiFreshness({...dates('2026-12-25'),holdingsAsOf:'2026-12-23'},at).needsSupplement,true);
 assert.equal(wacaiFreshness({},at).needsSupplement,true);
 assert.match(wacaiLagWarning(dates('2026-12-23'),at),/2026-12-23/);
 assert.equal(wacaiLagWarning(dates('2026-12-25'),at),null);
});
test('same-slot complete unrelated collection allows targeted retry only',()=>{
 assert.equal(otherComponentsComplete(prior,'2026-12-28'),true);
 assert.equal(otherComponentsComplete({...prior,errors:[stale,'单基产品：超时']},'2026-12-28'),false);
 assert.equal(otherComponentsComplete({...prior,optionFailures:1},'2026-12-28'),false);
 assert.equal(otherComponentsComplete(prior,'2026-12-29'),false);
});
test('successful supplement removes old Wacai error, preserves nightly pool bookkeeping',()=>{
 const merged=mergeWacaiSupplement(prior,{...dates('2026-12-25'),wacaiSourceLag:false,errors:[],lastWacaiSupplementAt:at.toISOString()},{revalidatedAncillary:true});
 assert.equal(merged.wacai,'success');assert.equal(merged.outcome,'success');assert.deepEqual(merged.errors,[]);
 assert.equal(merged.lastScheduledSlot,prior.lastScheduledSlot);assert.equal(merged.optionReused,1182);
});
test('supplement does not erase unrelated or un-revalidated component errors',()=>{
 const e='单基产品：超时', f='持仓基金历史净值缺少 000001';
 const p={...prior,products:'failed',errors:[stale,e,f]};
 const update={...dates('2026-12-25'),wacaiSourceLag:false,errors:[]};
 const a=mergeWacaiSupplement(p,update);
 assert.deepEqual(a.errors,[e,f]);assert.equal(a.wacai,'partial');assert.equal(a.outcome,'partial');
 const b=mergeWacaiSupplement(p,update,{revalidatedAncillary:true});
 assert.deepEqual(b.errors,[e]);assert.equal(b.wacai,'success');assert.equal(b.outcome,'partial');
});
test('late but still stale series retains current-date warning rather than stale old message',()=>{
 const next=dates('2026-12-24'),warning=wacaiLagWarning(next,at);
 const merged=mergeWacaiSupplement(prior,{...next,wacaiSourceLag:true,errors:[warning]},{revalidatedAncillary:true});
 assert.deepEqual(merged.errors,[warning]); assert.equal(merged.wacai,'partial'); assert.notEqual(warning,stale);
});
test('raw source observation preserves distinct NAV, series, and holding dates',()=>{
 const raw={...dates('2026-12-25'),measuredNav:{date:'2026-12-24'},fetchedAt:at.toISOString()};
 const x=rawWacaiObservation(raw,at);
 assert.equal(x.seriesAsOf,'2026-12-25');assert.equal(x.measuredNavAsOf,'2026-12-24');assert.equal(x.expected,'2026-12-28');
});

test('year transition and Spring Festival preserve only verified trading days',()=>{
 const jan4morning=new Date('2027-01-04T03:00:00Z'),jan4night=new Date('2027-01-04T15:00:00Z');
 assert.equal(expectedWacaiDate(jan4morning),'2026-12-31');
 assert.equal(expectedWacaiDate(jan4night),'2027-01-04');
 assert.equal(wacaiFreshness(dates('2026-12-31'),jan4night).needsSupplement,false);
 assert.equal(expectedWacaiDate(new Date('2027-02-15T03:00:00Z')),'2027-02-04');
 assert.equal(wacaiFreshness(dates('2027-02-04'),new Date('2027-02-15T15:00:00Z')).needsSupplement,false);
});
