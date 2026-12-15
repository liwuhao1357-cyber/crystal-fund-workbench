export function shouldRefreshWacai(previous,next,today){
 for(const key of ['seriesAsOf','holdingsAsOf']){
  if(!/^\d{4}-\d{2}-\d{2}$/.test(next[key])||next[key]>today||next[key]<previous[key])
   throw Error('挖财日期异常或倒退 '+key);
 }
 if(next.series.at(-1)?.date!==next.seriesAsOf||!next.holdings?.length)throw Error('挖财组合数据不完整');
 return next.seriesAsOf>previous.seriesAsOf||next.holdingsAsOf>previous.holdingsAsOf;
}
