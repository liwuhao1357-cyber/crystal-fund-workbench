import test from 'node:test';
import assert from 'node:assert/strict';
import {shouldRefreshWacai} from '../lib/wacai-refresh.mjs';
const old='2026-12-11',latest='2026-12-14';
const snapshot=(seriesAsOf,holdingsAsOf)=>({seriesAsOf,holdingsAsOf,series:[{date:seriesAsOf}],holdings:[{}]});
const check=next=>shouldRefreshWacai(snapshot(old,old),next,'2026-12-15');
test('supplement only on newer official dates',()=>{
 assert.equal(check(snapshot(old,old)),false);
 for(const dates of [[old,latest],[latest,old],[latest,latest]])assert.equal(check(snapshot(...dates)),true);
});
test('reject stale, future or incomplete supplements',()=>{
 for(const data of [snapshot(latest,'2026-12-10'),snapshot('2026-12-16',old),{...snapshot(latest,old),series:[]},snapshot(old,null)])assert.throws(()=>check(data));
});
