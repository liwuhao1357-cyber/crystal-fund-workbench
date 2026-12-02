import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import vm from 'node:vm';

const source=readFileSync(new URL('../public/workbench.js',import.meta.url),'utf8')
 .replace('return {S,render,load,exportRows};','return {S,render,load,exportRows,dateAt};');
const products=JSON.parse(readFileSync(new URL('../pages-data/products.json',import.meta.url),'utf8')).snapshot;
const snapshot=JSON.parse(readFileSync(new URL('../pages-data/snapshot.json',import.meta.url),'utf8'));
const context={window:{},document:{head:{insertAdjacentHTML(){}},addEventListener(){}},localStorage:{getItem(){return '[]';}}};
vm.runInNewContext(source,context);
const app=context.window.CrystalWorkbench;
app.S.data=products;
const D={begin:'2026-06-26',date:snapshot.seriesAsOf,curve:snapshot.series.filter(x=>x.date>='2026-06-26').map(x=>({date:x.date,fund:1+x.fundCumulativeReturn}))};
const draw=()=>'';
const stageRows=html=>html.match(/<h2>产品阶段业绩<\/h2>[\s\S]*?<\/table>/)?.[0];

test('stage returns use complete product histories regardless of chart range',()=>{
 app.S.range='all';const all=stageRows(app.render('global',D,draw));
 app.S.range='1m';const month=stageRows(app.render('global',D,draw));
 assert.equal(month,all);
 const media=products.funds['004753'].rows;
 const end=media.at(-1),monthStart=media.find(x=>x.date>=app.dateAt(end.date,1));
 const expected=((end.wealth/monthStart.wealth-1)*100).toFixed(2)+'%';
 assert.match(month,new RegExp(expected.replace(/[.*+?^${}()|[\]\\]/g,'\\$&')));
});

test('natural month subtraction clamps month end and leap day',()=>{
 assert.equal(app.dateAt('2026-03-31',1),'2026-02-28');
 assert.equal(app.dateAt('2024-03-31',1),'2024-02-29');
 assert.equal(app.dateAt('2026-12-01',1),'2026-11-01');
});

test('global and single fund date filters stay independent',()=>{
 app.S.range='1m';app.render('global',D,draw);
 app.render('media-overview',D,draw);assert.equal(app.S.range,'1y');
 app.S.range='3m';app.S.historyFrom='2025-01-01';app.render('media-overview',D,draw);
 app.render('nonbank-overview',D,draw);assert.equal(app.S.range,'1y');assert.equal(app.S.historyFrom,'');
 app.S.range='all';app.render('nonbank-overview',D,draw);
 app.render('media-overview',D,draw);assert.equal(app.S.range,'3m');assert.equal(app.S.historyFrom,'2025-01-01');
 app.render('global',D,draw);assert.equal(app.S.range,'1m');
});
