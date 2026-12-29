import test from 'node:test';
import assert from 'node:assert/strict';
import {createWacaiClient, normalize} from '../lib/wacai.mjs';

const wrap = data => ({code:0,data});
const detail = wrap({
 basicInfo:{productCode:'SWJMJQ',productName:'基米进取'},
 baseInfo:{productCode:'SWJMJQ',ratioUpdateDate:'2026-06-29'},
 groupStructure:{list:[{prodCode:'000001',prodName:'测试基金',profitRatio:'100%'}]},
 pageInfo:{'11030108':{list:[{date:'2026-06-29',nav:1,ratio:'0%'}],navDesc:'测算净值'}},
});
const points = values => values.map(([date,value])=>({name:date,value:[date,value]}));
const trend = wrap({
 fundDataList:points([['2026-06-26',0],['2026-06-29',2]]),
 baseDataList:points([['2026-06-26',0],['2026-06-29',1]]),
 indexName:'测试基准',
});

test('incomplete transfer history does not replace or block Wacai return series', () => {
 const snapshot = normalize({detail,trend,history:wrap({data:[],totalCount:1})});
 assert.equal(snapshot.transferResponseComplete,false);
 assert.deepEqual(snapshot.transfers,[]);
 assert.equal(snapshot.series.at(-1).fundCumulativeReturn,0.02);
 assert.match(snapshot.warnings.join(' '),/不按当前持仓倒推/);
});

test('transfer endpoint authorization failure does not trigger a bypass or synthetic curve', async () => {
 const calls=[];
 const fetchImpl=async url=>{
  calls.push(url);
  if(url.includes('transferHistory'))return new Response(null,{status:403});
  const body=url.includes('ia-combine')?detail:trend;
  return new Response(JSON.stringify(body),{status:200,headers:{'content-type':'application/json'}});
 };
 const snapshot=await createWacaiClient({fetchImpl,ttlMs:0}).getSnapshot();
 assert.equal(calls.length,3);
 assert.equal(snapshot.series.at(-1).fundCumulativeReturn,0.02);
 assert.equal(snapshot.transferResponseComplete,false);
});

test('raw public endpoint metadata is logged before normalization and no-cache is requested', async()=>{
 const observations=[];
 const fetchImpl=async(url,opts)=>{
  assert.equal(opts.headers['Cache-Control'],'no-cache');
  const body=url.includes('ia-combine')?detail:url.includes('trendChart')?trend:wrap({data:[],totalCount:0});
  return new Response(JSON.stringify(body),{status:200,headers:{'content-type':'application/json',age:'8',date:'Mon, 29 Jun 2026 10:00:00 GMT'}});
 };
 await createWacaiClient({fetchImpl,ttlMs:0,onObservation:x=>observations.push(x)}).getSnapshot({force:true});
 assert.deepEqual(observations.map(x=>x.endpoint),['detail','trend','history']);
 assert.deepEqual(observations[0].dates,{holdings:'2026-06-29',nav:'2026-06-29'});
 assert.deepEqual(observations[1].dates,{fund:'2026-06-29',benchmark:'2026-06-29'});
 assert.equal(observations[0].headers.age,'8');
});
