import test from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
const require=createRequire(import.meta.url);
const {evaluate,derivedPortfolioNav}=require('../public/addition-cost.js');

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

test('九份组合与三份单基金分别计算已投入收益和全部资金变化',()=>{
 const dates=['2026-11-26','2026-11-27','2026-11-30','2026-12-01'];
 const nav=dates.map((date,i)=>({date,value:[1,1.1,1.2,1.3][i]}));
 const event=[{date:dates[0],units:2}];
 const portfolio=evaluate(event,nav,dates,{parts:9,latest:nav[3]});
 assert.ok(Math.abs(portfolio.investedReturn-(1.3/1.1-1)*100)<1e-10);
 assert.ok(Math.abs(portfolio.totalReturn-portfolio.investedReturn*2/9)<1e-10);
 const fund=evaluate([{...event[0],units:1}],nav,dates,{parts:3,latest:nav[3]});
 assert.ok(Math.abs(fund.totalReturn-fund.investedReturn/3)<1e-10);
 assert.ok(Math.abs(fund.rows[0].returnPct-fund.investedReturn)<1e-10);
});

test('挖财组合收益序列只在最新净值和日收益对得上时折算',()=>{
 const data={measuredNav:{date:'2026-11-30',value:0.9,dailyReturn:0.1},series:[{date:'2026-11-26',fundCumulativeReturn:0},{date:'2026-11-27',fundCumulativeReturn:0.1},{date:'2026-11-30',fundCumulativeReturn:0.21}]};
 const nav=derivedPortfolioNav(data);
 assert.ok(Math.abs(nav[0].value-0.9/1.21)<1e-12);
 assert.equal(nav[2].value,0.9);
 assert.equal(derivedPortfolioNav({...data,measuredNav:{...data.measuredNav,dailyReturn:0.2}}),null);
});

test('缺任一交易日净值时不计入成本',()=>{
 const dates=['2026-11-26','2026-11-27','2026-11-30'];
 const result=evaluate([{date:dates[0],units:2}],[{date:dates[0],value:1},{date:dates[2],value:1.2}],dates);
 assert.equal(result.rows[0].price,null);
 assert.equal(result.cost,null);
});
