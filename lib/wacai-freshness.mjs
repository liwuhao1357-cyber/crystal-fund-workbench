import {chinaTime,isTradingDay} from './trading-calendar.mjs';
import {tradingDaysAfter} from './collection-schedule.mjs';

// Existing nightly convention: after 23:00 use the current trading day;
// before then use the previous completed/publishable trading day.
export function expectedWacaiDate(now=new Date()){
 const {date,hour}=chinaTime(now);
 let candidate=new Date(date+'T12:00:00+08:00');
 if(hour<23||isTradingDay(date)!==true)candidate=new Date(+candidate-86400000);
 for(let i=0;i<12;i++,candidate=new Date(+candidate-86400000)){
  const day=candidate.toLocaleDateString('sv-SE',{timeZone:'Asia/Shanghai'});
  const valid=isTradingDay(day);
  if(valid===null)return null;
  if(valid)return day;
 }
 return null;
}
export function wacaiFreshness(dates,now=new Date()){
 const expected=expectedWacaiDate(now);
 const today=chinaTime(now).date;
 const valid=d=>typeof d==='string'&&d<=today&&/^\d{4}-\d{2}-\d{2}$/.test(d)&&isTradingDay(d)===true;
 const lag=d=>expected&&valid(d)?Math.max(0,tradingDaysAfter(d,expected)??NaN):null;
 const seriesLag=lag(dates?.seriesAsOf),holdingsLag=lag(dates?.holdingsAsOf);
 const known=Number.isFinite(seriesLag)&&Number.isFinite(holdingsLag);
 return {expected,seriesLag,holdingsLag,known,needsSupplement:!known||seriesLag>1||holdingsLag>1};
}
export function wacaiLagWarning(dates,now=new Date()){
 const f=wacaiFreshness(dates,now);
 if(!f.known)return '挖财：组合数据日期或交易日历未核验，无法确认时效';
 if(!f.needsSupplement)return null;
 return `挖财组合仅披露至收益 ${dates.seriesAsOf}、持仓 ${dates.holdingsAsOf}，最近已完成交易日 ${f.expected}；继续展示已核实数据。`;
}
const sourceError=s=>typeof s==='string'&&(s.startsWith('挖财：')||s.startsWith('挖财组合收益仅披露至')||s.startsWith('挖财组合仅披露至'));
const relatedError=s=>sourceError(s)||typeof s==='string'&&(s.startsWith('持仓基金历史净值缺少')||s.startsWith('基金净值：')||s.startsWith('重仓证券'));
export function otherComponentsComplete(status,slot){
 return status?.lastScheduledSlot===slot&&status.products==='success'&&status.observations==='success'
  &&status.optionCollectionComplete===true&&status.optionFailures===0
  &&Array.isArray(status.errors)&&status.errors.every(relatedError);
}
export function mergeWacaiSupplement(previous, current, {revalidatedAncillary=false}={}){
 const priorErrors=(previous.errors||[]).filter(s=>!(revalidatedAncillary?relatedError:sourceError)(s));
 const errors=[...new Set([...priorErrors,...(current.errors||[])])];
 const wacaiErrors=errors.filter(relatedError);
 const wacai=wacaiErrors.length?'partial':'success';
 const outcome=errors.length||previous.products!=='success'||previous.observations!=='success'||previous.optionFailures!==0?'partial':'success';
 const {errors:_,...update}=current;
 return {...previous,...update,errors,wacai,outcome,wacaiSourceLag:current.wacaiSourceLag===true};
}
export function rawWacaiObservation(raw,now=new Date()){
 return {checkedAt:now.toISOString(),seriesAsOf:raw.seriesAsOf,holdingsAsOf:raw.holdingsAsOf,measuredNavAsOf:raw.measuredNav?.date??null,
  sourceFetchedAt:raw.fetchedAt,...wacaiFreshness(raw,now)};
}
