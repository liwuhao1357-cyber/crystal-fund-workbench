import test from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
const require=createRequire(import.meta.url);
const {evaluate}=require('../public/addition-cost.js');

test('加仓日加后两个交易日，周末不计入',()=>{
 const dates=['2026-11-26','2026-11-27','2026-11-30','2026-12-01','2026-12-02'];
 const nav=dates.map((date,i)=>({date,value:[1,1.1,1.2,1.3,1.4][i]}));
 const result=evaluate([{date:dates[0],units:2},{date:dates[2],units:3}],nav,dates);
 assert.deepEqual(result.rows[0].windowDates,dates.slice(0,3));
 assert.deepEqual(result.rows[1].windowDates,dates.slice(2,5));
 assert.ok(Math.abs(result.rows[0].price-1.1)<1e-12);
 assert.ok(Math.abs(result.rows[1].price-1.3)<1e-12);
 assert.ok(Math.abs(result.cost-5/(2/1.1+3/1.3))<1e-12);
});

test('缺任一交易日净值时不计入成本',()=>{
 const dates=['2026-11-26','2026-11-27','2026-11-30'];
 const result=evaluate([{date:dates[0],units:2}],[{date:dates[0],value:1},{date:dates[2],value:1.2}],dates);
 assert.equal(result.rows[0].price,null);
 assert.equal(result.cost,null);
});
