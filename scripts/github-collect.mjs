import {readFile, appendFile, writeFile, mkdir} from 'node:fs/promises';
import {createWacaiClient} from '../lib/wacai.mjs';
import {shouldRefreshWacai} from '../lib/wacai-refresh.mjs';
import {wacaiFreshness,wacaiLagWarning,otherComponentsComplete,mergeWacaiSupplement,rawWacaiObservation} from '../lib/wacai-freshness.mjs';
import {extendOfficialSeries} from '../lib/wacai-history.mjs';
import {fetchFundData, parseFundOption} from '../lib/fund-data.mjs';
import {fetchHoldings as fetchDisclosedHoldings} from '../lib/holdings-data.mjs';
import {fetchProducts} from '../lib/product-data.mjs';
import {fetchObservations} from '../lib/observation-data.mjs';
import {fetchLatestEtfHoldings} from '../lib/etf-holdings.mjs';
import {chinaTime, isTradingDay, VERIFIED_TRADING_CALENDAR_THROUGH} from '../lib/trading-calendar.mjs';
import {collectionDate, nextCollectionAt, alreadyCollected, planFundOptionCollection, fundOptionFailure} from '../lib/collection-schedule.mjs';

const root=new URL('../pages-data/',import.meta.url);
const file=(name)=>new URL(name,root);
const now=new Date(),{date}=chinaTime(now);
const manual=process.argv.includes('--manual');
const bootstrap=process.argv.includes('--bootstrap-options');

async function read(name){try{return JSON.parse(await readFile(file(name),'utf8'));}catch(e){if(e.code==='ENOENT')return null;throw e;}}
async function save(name,data){const target=file(name);await mkdir(new URL('.',target),{recursive:true});await writeFile(target,JSON.stringify(data)+'\n');}
const previous=await read('snapshot.json');
const previousStatus=await read('status.json');
let morning=process.argv.includes('--wacai-only');
const conditional=process.argv.includes('--wacai-if-stale');
async function skipMorning(reason){
 console.log(reason);
 if(process.env.GITHUB_OUTPUT)await appendFile(process.env.GITHUB_OUTPUT,'skip=true\n');
 process.exit(0);
}
const scheduledDate=manual||morning||conditional?date:collectionDate(now);
if(conditional){
 if(isTradingDay(date)!==true)await skipMorning(date+' 非已核验交易日');
 if(!previous||!previousStatus)throw Error('缺少上次有效采集记录');
 if(!wacaiFreshness(previous,now).needsSupplement)await skipMorning('组合日期在容许披露滞后范围内，跳过条件补查');
 morning=true;
}
// Only retry the combination when the same-slot fund/ETF work is complete.
if(!morning&&!manual&&previous&&otherComponentsComplete(previousStatus,scheduledDate)&&wacaiFreshness(previous,now).needsSupplement){
 morning=true;
 console.log('全池等其他采集已完成，组合日期滞后，仅补查挖财');
}
if(morning){
 if(isTradingDay(date)===null)throw Error('交易日历未核验 '+date);
 if(!isTradingDay(date)&&!isTradingDay(scheduledDate))await skipMorning(date+' 休市');
 if(!previousStatus||!previous)throw Error('缺少夜间采集记录');
}
if(!manual&&isTradingDay(scheduledDate)!==true){await skipMorning(`${scheduledDate} 非已核验交易日，不进行计划采集`);}
if(!morning&&!manual&&alreadyCollected(previousStatus,scheduledDate)&&!wacaiFreshness(previous,now).needsSupplement){await skipMorning(`${scheduledDate} 已完成全池核验，组合日期符合时效，漏跑检查无需重复采集`);}
const startedAt=now.toISOString();
const status={date,lastScheduledSlot:manual?previousStatus?.lastScheduledSlot||null:scheduledDate,startedAt,finishedAt:null,outcome:'running',wacai:'running',products:'running',fundOptions:'running',tradingCalendar:isTradingDay(date)===null?'unverified':'verified',calendarVerifiedThrough:VERIFIED_TRADING_CALENDAR_THROUGH,errors:[]};
if(!morning)await save('status.json',status);

try{
 const raw=await createWacaiClient({ttlMs:0,timeoutMs:20000,onObservation:entry=>console.log(JSON.stringify({wacaiEndpoint:entry}))}).getSnapshot({force:true});
 const observed=rawWacaiObservation(raw,now);
 status.wacaiObservation=observed;
 console.log(JSON.stringify({wacaiSourceObservation:observed}));
 const next=extendOfficialSeries(previous,raw);
 if(previous&&next.seriesAsOf<previous.seriesAsOf)throw Error('官方收益日期早于上次有效记录');
 if(morning&&!shouldRefreshWacai(previous,next,date)){
  const warning=wacaiLagWarning(next,now);
  const update={seriesAsOf:previous.seriesAsOf,holdingsAsOf:previous.holdingsAsOf,wacaiObservation:observed,wacaiSourceLag:!!warning,errors:warning?[warning]:[]};
  const merged=mergeWacaiSupplement(previousStatus,update);
  if(merged.wacai===previousStatus.wacai&&merged.outcome===previousStatus.outcome&&merged.wacaiSourceLag===(previousStatus.wacaiSourceLag===true)&&JSON.stringify(merged.errors)===JSON.stringify(previousStatus.errors||[]))
   await skipMorning('挖财日期与状态未变化，跳过发布');
  // Source recovered or lag classification changed without a data rollover.
  // Preserve the prior verified snapshot and unrelated errors.
  await save('status.json',merged);
  await save('update-status.json',{...merged,nextPlannedAt:nextCollectionAt(now)||'待核验交易日历'});
  const priorResponse=await read('snapshot-response.json');
  await save('snapshot-response.json',{snapshot:previous,status:{...priorResponse?.status,outcome:merged.wacai,lastAttemptAt:startedAt,lastSuccessAt:previousStatus.lastWacaiSuccessAt,lastError:merged.wacai==='success'?null:merged.errors.filter(x=>x.startsWith('挖财')||x.startsWith('持仓基金历史净值')||x.startsWith('基金净值：')||x.startsWith('重仓证券')).join('；')||null},refreshRecommended:false});
  console.log(JSON.stringify({wacaiStatusReconciled:true,seriesAsOf:merged.seriesAsOf,holdingsAsOf:merged.holdingsAsOf,wacai:merged.wacai,errors:merged.errors}));
  process.exit(0);
 }
 const navByDate=new Map([...(previous?.measuredNavHistory||[previous?.measuredNav].filter(Boolean)),...(next.measuredNavHistory||[])].filter(Boolean).map(row=>[row.date,row]));
 next.measuredNavHistory=[...navByDate.values()].sort((a,b)=>a.date.localeCompare(b.date));
 const priorFundData=previous?.fundData;
 try{
  next.fundData=await fetchFundData(next);
  if(next.fundData.errors.length){status.errors.push(`持仓基金历史净值缺少 ${next.fundData.errors.map(x=>x.code).join('、')}`);next.warnings.push('部分基金历史净值未取得；对应关联和模拟指标暂停计算。');}
 }catch(e){next.fundData=priorFundData;status.errors.push(`基金净值：${e.message}`);next.warnings.push('基金历史净值采集失败；对应关联和模拟指标使用上次有效记录并标注日期。');}
 try{
  const sameCodes=previous?.holdings?.map(x=>x.code).sort().join()===next.holdings.map(x=>x.code).sort().join();
  next.holdingsData=morning&&sameCodes&&previous?.holdingsData&&!previous.holdingsData.errors?.length?previous.holdingsData:await fetchDisclosedHoldings(next);
  if(next.holdingsData.errors.length){status.errors.push(`重仓证券披露缺少 ${next.holdingsData.errors.map(x=>x.code).join('、')}`);next.warnings.push('部分重仓证券披露未取得；保留上次有效披露并标注原日期。');if(previous?.holdingsData)next.holdingsData=previous.holdingsData;}
 }catch(e){next.holdingsData=previous?.holdingsData;status.errors.push(`重仓证券：${e.message}`);next.warnings.push('重仓证券披露采集失败；保留上次有效披露并标注原日期。');}
 if(morning&&status.errors.length)throw Error(status.errors.join('；'));
 next.updatedAt=new Date().toISOString();
 const warning=wacaiLagWarning(next,now);
 status.wacaiSourceLag=!!warning;
 if(warning){status.errors.push(warning);next.warnings.push(warning);}
 await save('snapshot.json',next);
 await save(`history/portfolio/${scheduledDate}${morning?'-morning':''}.json`,{collectedAt:next.updatedAt,seriesAsOf:next.seriesAsOf,holdingsAsOf:next.holdingsAsOf,holdings:next.holdings,latest:next.series.at(-1),source:next.source});
 status.wacai=status.errors.length?'partial':'success';status.seriesAsOf=next.seriesAsOf;status.holdingsAsOf=next.holdingsAsOf;status.lastWacaiSuccessAt=next.updatedAt;
}catch(e){console.log(JSON.stringify({wacaiSourceError:String(e.message),checkedAt:now.toISOString()}));if(morning)throw e;status.wacai='failed';status.seriesAsOf=previous?.seriesAsOf??null;status.holdingsAsOf=previous?.holdingsAsOf??null;status.wacaiSourceLag=wacaiFreshness(previous,now).needsSupplement;status.errors.push(`挖财：${e.message}`);status.lastWacaiSuccessAt=previousStatus?.lastWacaiSuccessAt||null;}

const snapshot=await read('snapshot.json');
if(morning){
 // Keep completion and retry bookkeeping for the nightly pool independent.
 const update={seriesAsOf:snapshot.seriesAsOf,holdingsAsOf:snapshot.holdingsAsOf,lastWacaiSuccessAt:snapshot.updatedAt,lastWacaiSupplementAt:snapshot.updatedAt,wacaiObservation:status.wacaiObservation,wacaiSourceLag:status.wacaiSourceLag,errors:status.errors};
 const merged=mergeWacaiSupplement(previousStatus,update,{revalidatedAncillary:true});
 await save('status.json',merged);
 await save('update-status.json',{...merged,nextPlannedAt:nextCollectionAt(now)||'待核验交易日历'});
 await save('snapshot-response.json',{snapshot,status:{outcome:status.wacai,lastAttemptAt:startedAt,lastSuccessAt:snapshot.updatedAt,lastError:status.errors.join('；')||null},refreshRecommended:false});
 console.log(JSON.stringify({...update,wacai:merged.wacai,outcome:merged.outcome,errors:merged.errors}));
 process.exit(0);
}
if(!snapshot){status.products='skipped';status.fundOptions='skipped';status.outcome='failed';status.finishedAt=new Date().toISOString();await save('status.json',status);throw Error('没有可展示的官方组合收益记录');}
try{
 const result=await fetchProducts(date);
 if(result.errors.length||Object.keys(result.funds).length!==4)throw Error(`产品数据不齐：${result.errors.map(x=>x.code).join('、')}`);
 const prior=await read('products.json');
 for(const [code,fund] of Object.entries(result.funds))if(prior?.snapshot?.funds?.[code]?.rows?.at(-1)?.date>fund.rows.at(-1).date)throw Error(`${code} 日期倒退`);
 await save('products.json',{snapshot:result,status:{outcome:'success',lastAttemptAt:startedAt,lastSuccessAt:result.fetchedAt,lastError:null}});
 await save(`history/products/${manual?date:scheduledDate}.json`,{fetchedAt:result.fetchedAt,asOf:result.asOf,funds:Object.fromEntries(Object.entries(result.funds).map(([code,f])=>[code,f.rows.at(-1).date]))});
 status.products='success';status.lastProductsSuccessAt=result.fetchedAt;
}catch(e){status.products='failed';status.errors.push(`单基产品：${e.message}`);status.lastProductsSuccessAt=previousStatus?.lastProductsSuccessAt||null;}

try{
 const result=await fetchObservations(date),prior=await read('observations.json');
 for(const [code,fund] of Object.entries(result.funds))if(prior?.funds?.[code]?.rows?.at(-1)?.date>fund.rows.at(-1).date)throw Error(`${code} 净值日期倒退`);
 if(prior?.gold?.rows?.at(-1)?.date>result.gold.rows.at(-1).date)throw Error('黄金现货日期倒退');
 await save('observations.json',result);
 await save(`history/observations/${manual?date:scheduledDate}.json`,{fetchedAt:result.fetchedAt,funds:Object.fromEntries(Object.entries(result.funds).map(([code,fund])=>[code,fund.rows.at(-1).date])),gold:result.gold.rows.at(-1).date});
 status.observations='success';status.lastObservationsSuccessAt=result.fetchedAt;
}catch(e){status.observations='failed';status.errors.push(`观察产品：${e.message}`);status.lastObservationsSuccessAt=previousStatus?.lastObservationsSuccessAt||null;}

for(const code of ['512980','513750']){
 try{const report=await fetchLatestEtfHoldings(code,now),prior=await read(`etf-holdings/${code}.json`);if(!prior||report.date>=prior.date){await save(`etf-holdings/${code}.json`,report);await save(`history/etf-holdings/${code}-${report.date}.json`,report);}status[`holdings${code}`]=report.date;}
 catch(e){status.errors.push(`ETF ${code}：${e.message}`);}
}

const pool=JSON.parse(await readFile(new URL('../fund-pool.json',import.meta.url),'utf8'));
if(!Array.isArray(pool.funds)||pool.funds.length!==pool.intersectionCount)throw Error('基金池与交集数量不一致');
const allCodes=[...new Set(pool.funds.map(x=>x.code).filter(x=>/^\d{6}$/.test(x)))].sort();
const currentCodes=snapshot.holdings.map(x=>x.code);
const plan=planFundOptionCollection(allCodes,previousStatus,scheduledDate,snapshot.seriesAsOf,{manual});
const optionCodes=plan.codes;
const priorFailures=new Map((plan.retryOnly?previousStatus.optionFailureDetails:[]).map(x=>[x.code,x]));
const optionFailureDetails=[];
let optionSuccess=plan.reused,cursor=0;
async function optionWorker(){while(cursor<optionCodes.length){const code=optionCodes[cursor++];try{
 const url=`https://fund.eastmoney.com/pingzhongdata/${code}.js`;
 const response=await fetch(url,{headers:{'User-Agent':'Mozilla/5.0'},signal:AbortSignal.timeout(20000)});
 if(!response.ok)throw Error(`HTTP ${response.status}`);
 const source=await response.text();if(source.length>5_000_000)throw Error('响应过大');
 const data=parseFundOption(source,code,'2026-06-26',snapshot.seriesAsOf,date);
 const prior=await read(`fund-options/${code}.json`);
 if(!prior||data.end>=prior.end)await save(`fund-options/${code}.json`,data);
 optionSuccess++;
}catch(e){optionFailureDetails.push(fundOptionFailure(code,e,new Date().toISOString(),priorFailures.get(code)));if(currentCodes.includes(code))status.errors.push(`持仓基金档案 ${code}：${e.message}`);}}}
await Promise.all([optionWorker(),optionWorker()]);
optionFailureDetails.sort((a,b)=>a.code.localeCompare(b.code));
status.fundOptions=`${optionSuccess}/${allCodes.length}`;
status.optionFailures=optionFailureDetails.length;
status.optionFailureDetails=optionFailureDetails;
status.optionCollectionSlot=scheduledDate;
status.optionCollectionAsOf=snapshot.seriesAsOf;
status.optionCollectionComplete=optionSuccess+optionFailureDetails.length===allCodes.length;
status.optionAttempted=optionCodes.length;
status.optionReused=plan.reused;
if(optionFailureDetails.length)status.errors.push(`基金池档案 ${optionFailureDetails.length} 只读取失败；代码、时间和原因已记录`);
if(bootstrap)await save('bootstrap.json',{attempted:allCodes.length,succeeded:optionSuccess,failed:optionFailureDetails.length,finishedAt:new Date().toISOString(),source:'天天基金公开历史数据'});
status.finishedAt=new Date().toISOString();
status.outcome=status.wacai==='failed'&&status.products==='failed'?'failed':status.errors.length?'partial':'success';
const nextPlannedAt=nextCollectionAt(now);
await save('status.json',status);
await save('snapshot-response.json',{snapshot,status:{outcome:status.wacai,lastAttemptAt:startedAt,lastSuccessAt:status.lastWacaiSuccessAt,lastError:status.wacai==='failed'?status.errors.find(x=>x.startsWith('挖财')):status.wacai==='partial'?status.errors.filter(x=>x.startsWith('挖财')||x.startsWith('持仓基金')||x.startsWith('基金净值')||x.startsWith('重仓证券')).join('；'):null},refreshRecommended:false});
const products=await read('products.json');
if(products&&status.products==='failed'){products.status={...products.status,outcome:'failed',lastAttemptAt:startedAt,lastError:status.errors.find(x=>x.startsWith('单基产品'))};await save('products.json',products);}
await save('update-status.json',{...status,nextPlannedAt:nextPlannedAt||'待核验交易日历'});
console.log(JSON.stringify({date,outcome:status.outcome,seriesAsOf:status.seriesAsOf,products:status.products,fundOptions:status.fundOptions,optionFailures:status.optionFailures}));
