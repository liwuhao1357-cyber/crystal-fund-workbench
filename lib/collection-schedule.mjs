import {chinaTime,isTradingDay} from './trading-calendar.mjs';

function shiftChinaDate(date,days){
 return new Date(Date.parse(`${date}T00:00:00+08:00`)+days*86400000).toLocaleDateString('sv-SE',{timeZone:'Asia/Shanghai'});
}

export function collectionDate(now=new Date()){
 const {date,hour}=chinaTime(now);
 return hour<12?shiftChinaDate(date,-1):date;
}

export function nextCollectionAt(now=new Date()){
 const {date,hour}=chinaTime(now);
 let candidate=hour<23?date:shiftChinaDate(date,1);
 for(let i=0;i<370;i++,candidate=shiftChinaDate(candidate,1)){
  const trading=isTradingDay(candidate);
  if(trading===null)return null;
  if(trading)return `${candidate} 23:00`;
 }
 return null;
}

export function alreadyCollected(status,date){
 return status?.lastScheduledSlot===date
  && status.outcome==='success'
  && status.wacai==='success'
  && status.products==='success'
  && status.optionFailures===0;
}

// A scheduled backup revisits only the codes that failed for the same
// collection slot and the same portfolio data date. Older status formats,
// manual runs and a newly disclosed portfolio date require a full check.
export function planFundOptionCollection(allCodes,previous,slot,asOf,{manual=false}={}){
 const failures=previous?.optionFailureDetails;
 const known=new Set(allCodes);
 const reusable=!manual
  && previous?.optionCollectionComplete===true
  && previous.optionCollectionSlot===slot
  && previous.optionCollectionAsOf===asOf
  && Array.isArray(failures)
  && previous.optionFailures===failures.length
  && previous.fundOptions===`${allCodes.length-failures.length}/${allCodes.length}`
  && new Set(failures.map(x=>x.code)).size===failures.length
  && failures.every(x=>known.has(x.code));
 return reusable
  ?{codes:failures.map(x=>x.code),reused:allCodes.length-failures.length,retryOnly:true}
  :{codes:allCodes,reused:0,retryOnly:false};
}

export function fundOptionFailure(code,error,failedAt,previous){
 return {code,failedAt,reason:String(error?.message||error).slice(0,400),attempts:(previous?.attempts||0)+1};
}

export function tradingDaysAfter(sourceDate,latestDate){
 let count=0;
 for(let date=shiftChinaDate(sourceDate,1);date<=latestDate;date=shiftChinaDate(date,1)){
  const trading=isTradingDay(date);
  if(trading===null)return null;
  if(trading)count++;
  if(count>12)return count;
 }
 return count;
}
