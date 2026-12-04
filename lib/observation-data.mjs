import {parseProductScript} from './product-data.mjs';

export const OBSERVATION_PRODUCTS = [
  {id:'semi',code:'008888',etf:'159995',label:'半导体',indexCode:'980017'},
  {id:'gold',code:'002611',etf:'159937',label:'黄金',indexCode:'Au99.99'},
];

async function fetchFund(code,asOf){
  const response=await fetch(`https://fund.eastmoney.com/pingzhongdata/${code}.js`,{headers:{'User-Agent':'Mozilla/5.0'},signal:AbortSignal.timeout(20000)});
  if(!response.ok)throw Error(`${code} 净值源 HTTP ${response.status}`);
  const source=await response.text();
  if(source.length>5_000_000)throw Error(`${code} 净值响应过大`);
  return parseProductScript(source,code,asOf);
}

async function fetchGold(asOf){
  const response=await fetch('https://www.sge.com.cn/graph/Dailyhq',{method:'POST',headers:{'User-Agent':'Mozilla/5.0','Referer':'https://www.sge.com.cn/','Content-Type':'application/x-www-form-urlencoded'},body:'instid=Au99.99',signal:AbortSignal.timeout(20000)});
  if(!response.ok)throw Error(`上金所 Au99.99 HTTP ${response.status}`);
  const body=await response.json();
  const rows=(body.time||[]).filter(x=>Array.isArray(x)&&/^\d{4}-\d{2}-\d{2}$/.test(x[0])&&x[0]<=asOf&&Number.isFinite(x[2])&&x[2]>0).map(x=>({date:x[0],close:x[2]}));
  rows.sort((a,b)=>a.date.localeCompare(b.date));
  if(rows.length<30||new Set(rows.map(x=>x.date)).size!==rows.length)throw Error('上金所黄金日线日期校验未通过');
  return {rows,sourceUrl:'https://www.sge.com.cn/sjzx/quotation_daily_new',fetchedAt:new Date().toISOString()};
}

export async function fetchObservations(asOf){
  const codes=[...new Set(OBSERVATION_PRODUCTS.flatMap(p=>[p.code,p.etf]))];
  const [fundResults,goldResult]=await Promise.all([Promise.allSettled(codes.map(code=>fetchFund(code,asOf))),fetchGold(asOf)]);
  const funds={},errors=[];
  fundResults.forEach((result,i)=>{if(result.status==='fulfilled')funds[codes[i]]=result.value;else errors.push({code:codes[i],message:String(result.reason?.message||result.reason)});});
  if(errors.length)throw Error(`观察产品基金净值未齐：${errors.map(x=>x.code).join('、')}`);
  return {asOf,products:OBSERVATION_PRODUCTS,funds,gold:goldResult,fetchedAt:new Date().toISOString(),source:'天天基金基金净值；上海黄金交易所 Au99.99 日行情'};
}
