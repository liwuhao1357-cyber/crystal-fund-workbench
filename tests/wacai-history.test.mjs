import test from 'node:test';
import assert from 'node:assert/strict';
import {extendOfficialSeries} from '../lib/wacai-history.mjs';

test('rolling official windows retain the fixed start and extend from verified overlap',()=>{
 const previous={series:[
  {date:'2026-06-26',fundCumulativeReturn:0,benchmarkCumulativeReturn:0},
  {date:'2026-06-29',fundCumulativeReturn:0.1,benchmarkCumulativeReturn:0.05},
  {date:'2026-06-30',fundCumulativeReturn:0.21,benchmarkCumulativeReturn:0.1025},
 ]};
 const current={series:[
  {date:'2026-06-29',fundCumulativeReturn:0,benchmarkCumulativeReturn:0},
  {date:'2026-06-30',fundCumulativeReturn:0.1,benchmarkCumulativeReturn:0.05},
  {date:'2026-07-01',fundCumulativeReturn:0.21,benchmarkCumulativeReturn:0.1025},
 ]};
 const merged=extendOfficialSeries(previous,current);
 assert.equal(merged.series[0].date,'2026-06-26');
 assert.ok(Math.abs(merged.series.at(-1).fundCumulativeReturn-0.331)<1e-12);
 assert.ok(Math.abs(merged.series.at(-1).benchmarkCumulativeReturn-0.157625)<1e-12);
});

test('disconnected or conflicting windows never fabricate a bridge',()=>{
 const old={series:[{date:'2026-06-26',fundCumulativeReturn:0,benchmarkCumulativeReturn:0},{date:'2026-06-29',fundCumulativeReturn:0.1,benchmarkCumulativeReturn:0.1},{date:'2026-06-30',fundCumulativeReturn:0.21,benchmarkCumulativeReturn:0.21}]};
 assert.throws(()=>extendOfficialSeries(old,{series:[{date:'2026-07-01',fundCumulativeReturn:0,benchmarkCumulativeReturn:0}]}),/没有共同日期/);
 assert.throws(()=>extendOfficialSeries(old,{series:[{date:'2026-06-29',fundCumulativeReturn:0,benchmarkCumulativeReturn:0},{date:'2026-06-30',fundCumulativeReturn:0.2,benchmarkCumulativeReturn:0.1}]}),/不一致/);
});
