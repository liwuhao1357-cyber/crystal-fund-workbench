const clean=s=>s.replace(/<[^>]*>/g,'').replace(/&nbsp;/g,' ').replace(/&amp;/g,'&').trim();
export function parseHoldings(html,code){
 const title=clean(html.match(/<title[^>]*>([\s\S]*?)<\/title>/i)?.[1]||'');
 if(!title.includes(code))throw Error('页面基金代码不一致');
 const section=html.match(/<li\b[^>]*id=['"]position_shares['"][^>]*>([\s\S]*?)<\/li>/i)?.[1];
 if(!section)throw Error('未披露可解析的股票持仓');
 const asof=section.match(/持仓截止日期\s*[:：]\s*(\d{4}-\d{2}-\d{2})/)?.[1];
 if(!asof)throw Error('未取得持仓日期');
 const items=[];
 for(const row of section.matchAll(/<tr\b[^>]*>([\s\S]*?)<\/tr>/gi)){
  const cells=[...row[1].matchAll(/<td\b[^>]*>([\s\S]*?)<\/td>/gi)].map(x=>x[1]);
  if(!cells.length)continue;
  const id=cells[0].match(/quote\.eastmoney\.com\/unify\/r\/([\d]+\.[\d]+)/)?.[1];
  if(!id)throw Error('证券代码格式变化');
  const weightText=clean(cells[1]||'');if(!/^\d+(\.\d+)?%$/.test(weightText))throw Error('持仓权重缺失');
  const weight=Number(weightText.slice(0,-1));if(weight<0||weight>100)throw Error('持仓权重异常');
  items.push({security:id,name:clean(cells[0]),weight});
 }
 if(!items.length||new Set(items.map(i=>i.security)).size!==items.length)throw Error('股票持仓为空或重复');
 const coverage=items.reduce((a,i)=>a+i.weight,0);if(coverage>100.1)throw Error('持仓合计异常');
 return {code,asof,items,coverage,scope:'披露重仓股票',sourceUrl:`https://fund.eastmoney.com/${code}.html`,fetchedAt:new Date().toISOString()};
}
export async function fetchHoldings(snapshot){
 const funds=[],errors=[],notApplicable=[];let cursor=0;
 async function worker(){while(cursor<snapshot.holdings.length){const h=snapshot.holdings[cursor++];
  if(h.name.includes('货币')){notApplicable.push({code:h.code,message:'货币基金：股票持仓重合不适用，不能代表债券重合'});continue;}
  try{const r=await fetch(`https://fund.eastmoney.com/${h.code}.html`,{signal:AbortSignal.timeout(15000)});if(!r.ok)throw Error('数据源返回 '+r.status);const html=await r.text();const x=parseHoldings(html,h.code);if(x.asof>snapshot.holdingsAsOf)throw Error('披露日期晚于组合日期');x.isFeeder=h.name.includes('联接');x.scope=x.isFeeder?'联接基金页面披露股票（未穿透目标ETF）':'披露重仓股票';funds.push(x);}catch(e){errors.push({code:h.code,message:e.name==='TimeoutError'?'公开持仓页面请求超时':e.message});}
 }}
 await Promise.all([worker(),worker(),worker()]);return {funds,errors,notApplicable,fetchedAt:new Date().toISOString(),source:'天天基金公开披露持仓页面'};
}
