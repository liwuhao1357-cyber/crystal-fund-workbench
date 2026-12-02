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
 return `${hour<23?date:shiftChinaDate(date,1)} 23:00`;
}

export function alreadyCollected(status,date){
 return status?.lastScheduledSlot===date
  && status.outcome==='success'
  && status.wacai==='success'
  && status.products==='success'
  && status.optionFailures===0;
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
