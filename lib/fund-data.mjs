// Public read-only Eastmoney fund data. Parse JSON literals; never execute remote JS.
const day = n => new Date(n + 8*3600000).toISOString().slice(0,10);
function literal(text,key){const match=text.match(new RegExp('var\\s+'+key+'\\s*=\\s*([^;]+);'));return match?JSON.parse(match[1]):null;}
export function parseFund(text,code,begin,end){
 if(literal(text,'fS_code')!==code)throw Error('基金代码不一致');
 const ordinary=literal(text,'Data_netWorthTrend'),money=literal(text,'Data_millionCopiesIncome');
 const raw=ordinary||money;if(!Array.isArray(raw)||!raw.length)throw Error('缺少历史数据');
 const points=raw.map(p=>({date:day(ordinary?p.x:p[0]),r:ordinary?p.equityReturn:p[1],unitNav:ordinary?p.y:null})).sort((a,b)=>a.date.localeCompare(b.date));
 const selected=points.filter(p=>p.date>=begin&&p.date<=end);
 if(selected[0]?.date!==begin||selected.at(-1)?.date!==end)throw Error('历史数据未覆盖完整区间');
 if(new Set(selected.map(p=>p.date)).size!==selected.length)throw Error('日期重复');
 const historyFrom=String(Number(end.slice(0,4))-5)+end.slice(4);
 const history=points.filter(p=>p.date>=historyFrom&&p.date<=end);
 if(new Set(history.map(p=>p.date)).size!==history.length)throw Error('长期历史日期重复');
 if(history.some(p=>typeof p.r!=='number'||!Number.isFinite(p.r)||p.r<=(ordinary?-100:-10000)))throw Error('长期历史收益数据无效');
 let level=1;const rows=selected.map((p,i)=>{if(typeof p.r!=='number'||!Number.isFinite(p.r)||p.r<=(ordinary?-100:-10000))throw Error('收益数据无效');if(i)level*=1+p.r/(ordinary?100:10000);return {date:p.date,nav:level,unitNav:p.unitNav};});
 let historyLevel=1;const historyRows=history.map((p,i)=>{if(i)historyLevel*=1+p.r/(ordinary?100:10000);return {date:p.date,nav:historyLevel};});
 return {code,name:literal(text,'fS_name'),kind:ordinary?'fund':'money',begin,end,rows,historyBegin:historyRows[0]?.date,historyRows,returnPct:(level-1)*100,method:ordinary?'披露日增长率复利估算（原始涨幅存在舍入）':'每日万份收益复利估算',sourceUrl:`https://fund.eastmoney.com/pingzhongdata/${code}.js`,fetchedAt:new Date().toISOString()};
}
export async function fetchFundData(snapshot){
 const begin='2026-06-26',end=snapshot.seriesAsOf,codes=snapshot.holdings.map(h=>h.code),funds=[],errors=[];
 let cursor=0;
 async function worker(){while(cursor<codes.length){const code=codes[cursor++];try{
  if(!/^\d{6}$/.test(code))throw Error('代码无效');
  const response=await fetch(`https://fund.eastmoney.com/pingzhongdata/${code}.js`,{signal:AbortSignal.timeout(25000)});
  if(!response.ok)throw Error(`数据源返回 ${response.status}`);
  const text=await response.text();if(text.length>5000000)throw Error('响应过大');
  const f=parseFund(text,code,begin,end);
  // All portfolio trading dates must be covered. Money fund weekends are compounded into intervals.
  const dates=new Set(f.rows.map(r=>r.date));
  if(snapshot.series.filter(r=>r.date>=begin&&r.date<=end).some(r=>!dates.has(r.date)))throw Error('缺少组合对应交易日');
  funds.push(f);
 }catch(e){errors.push({code,message:e.name==='TimeoutError'?'请求超时':e.message});}}}
 await Promise.all([worker(),worker(),worker()]);
 return {source:'天天基金（东方财富）公开历史数据',begin,end,funds,errors,fetchedAt:new Date().toISOString()};
}

export function parseFundOption(text,code,begin,end,latestEnd=end){
 if(literal(text,'fS_code')!==code)throw Error('基金代码不一致');
 const ordinary=literal(text,'Data_netWorthTrend'),money=literal(text,'Data_millionCopiesIncome');
 const raw=ordinary||money;if(!Array.isArray(raw)||!raw.length)throw Error('未取得基金历史收益');
 const all=raw.map(p=>({date:day(ordinary?p.x:p[0]),r:ordinary?p.equityReturn:p[1]})).filter(p=>p.date<=latestEnd).sort((a,b)=>a.date.localeCompare(b.date));
 const points=all.filter(p=>p.date>=begin&&p.date<=end);
 if(points.length<30||new Set(points.map(p=>p.date)).size!==points.length)throw Error('共同历史区间不足或日期重复');
 if(points.some(p=>typeof p.r!=='number'||!Number.isFinite(p.r)||p.r<=(ordinary?-100:-10000)))throw Error('基金历史收益无效');
 let level=1;const rows=points.map((p,i)=>{if(i)level*=1+p.r/(ordinary?100:10000);return {date:p.date,nav:level};});
 const historyFrom=String(Number(latestEnd.slice(0,4))-5)+latestEnd.slice(4),history=all.filter(p=>p.date>=historyFrom);
 if(history.some(p=>typeof p.r!=='number'||!Number.isFinite(p.r)||p.r<=(ordinary?-100:-10000)))throw Error('长期历史收益数据无效');
 let historyLevel=1;const historyRows=history.map((p,i)=>{if(i)historyLevel*=1+p.r/(ordinary?100:10000);return {date:p.date,nav:historyLevel};});
 return {code,name:literal(text,'fS_name'),kind:ordinary?'fund':'money',begin:rows[0].date,end:rows.at(-1).date,rows,historyEnd:historyRows.at(-1)?.date||null,historyRows,sourceUrl:`https://fund.eastmoney.com/pingzhongdata/${code}.js`,fetchedAt:new Date().toISOString()};
}
