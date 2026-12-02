// Preserve the official return series across rolling source windows. Values are
// compounded from a date present in both windows; no missing dates are inferred.
export function extendOfficialSeries(previous,current){
 if(!previous?.series?.length||!current?.series?.length)return current;
 const old=previous.series,next=current.series;
 if(old[0].date>=next[0].date)return current;
 const priorByDate=new Map(old.map(row=>[row.date,row]));
 const anchor=next.find(row=>priorByDate.has(row.date));
 if(!anchor)throw Error('挖财收益窗口与已保存历史没有共同日期，无法接续');
 const priorAnchor=priorByDate.get(anchor.date);
 const fields=['fundCumulativeReturn','benchmarkCumulativeReturn'];
 for(const field of fields){
  const lastCommon=next.findLast(row=>priorByDate.has(row.date));
  const oldGrowth=(1+priorByDate.get(lastCommon.date)[field])/(1+priorAnchor[field]);
  const newGrowth=(1+lastCommon[field])/(1+anchor[field]);
  if(Math.abs(oldGrowth-newGrowth)>0.0002)throw Error(`挖财${field}历史重叠区间不一致，停止接续`);
 }
 const additions=next.filter(row=>row.date>old.at(-1).date).map(row=>({
  date:row.date,
  ...Object.fromEntries(fields.map(field=>[field,(1+priorAnchor[field])*(1+row[field])/(1+anchor[field])-1])),
 }));
 return {...current,series:[...old,...additions]};
}
