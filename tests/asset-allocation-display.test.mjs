import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import vm from 'node:vm';

const source=readFileSync(new URL('../public/workbench.js',import.meta.url),'utf8');
const saved=JSON.parse(readFileSync(new URL('../pages-data/products.json',import.meta.url),'utf8')).snapshot;
const context={window:{},document:{head:{insertAdjacentHTML(){}},addEventListener(){}},localStorage:{getItem(){return '[]';}}};
vm.runInNewContext(source,context);
context.window.CrystalWorkbench.S.data=saved;
const draw=()=>'';

test('港股非银联接基金显示季报目标 ETF 和一致的总资产口径',()=>{
 const html=context.window.CrystalWorkbench.render('nonbank-assets',null,draw);
 assert.match(html,/目标ETF投资<\/span><strong>94\.24%/);
 assert.match(html,/债券<\/span><strong>0\.40%/);
 assert.match(html,/银行存款及结算备付金<\/span><strong>5\.18%/);
 assert.match(html,/其他资产<\/span><strong>0\.19%/);
 assert.match(html,/P020261027329992779665\.pdf/);
 assert.match(html,/股票<\/span><strong>94\.54%/);
 assert.doesNotMatch(html,/不强制凑至100%/);
});

test('新的报告期没有核验前不沿用旧季度配置',()=>{
 const old=context.window.CrystalWorkbench.S.data;
 const copy=structuredClone(old);
 copy.funds['020501'].allocation.at(-1).date='2026-12-31';
 context.window.CrystalWorkbench.S.data=copy;
 const html=context.window.CrystalWorkbench.render('nonbank-assets',null,draw);
 assert.match(html,/未包含目标ETF投资/);
 assert.doesNotMatch(html,/目标ETF投资<\/span><strong>94\.24%/);
 context.window.CrystalWorkbench.S.data=old;
});
