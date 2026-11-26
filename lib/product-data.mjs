// Public Eastmoney/Tiantian data. Remote JavaScript is parsed as literals, never executed.
export const PRODUCTS = [
 {id:'media', label:'传媒基金',code:'004753',etf:'512980',name:'广发中证传媒ETF联接C'},
 {id:'nonbank',label:'港股非银基金',code:'020501',etf:'513750',name:'广发中证港股通非银ETF发起式联接C'},
];
const dateFromMs = ms => new Date(ms+8*3600000).toISOString().slice(0,10);
const literal=(text,key)=>{const match=text.match(new RegExp('var\\s+'+key+'\\s*=\\s*([^;]+);'));return match?JSON.parse(match[1]):null;};
const number=x=>typeof x==='number'&&Number.isFinite(x)?x:null;
function scaleRows(source){const d=literal(source,'Data_fluctuationScale');if(!d||!Array.isArray(d.categories)||!Array.isArray(d.series))return [];return d.categories.map((date,i)=>({date,value:number(d.series[i]?.y)})).filter(r=>/^\d{4}-\d{2}-\d{2}$/.test(r.date)&&r.value!==null);}
function allocationRows(source){const d=literal(source,'Data_assetAllocation');if(!d||!Array.isArray(d.categories)||!Array.isArray(d.series))return [];return d.categories.map((date,i)=>({date,items:d.series.filter(s=>s.type!=='line').map(s=>({name:s.name,value:number(s.data?.[i])})).filter(x=>x.value!==null),netAssets:number(d.series.find(s=>s.name==='净资产')?.data?.[i])})).filter(r=>/^\d{4}-\d{2}-\d{2}$/.test(r.date));}
function flowRows(source){const d=literal(source,'Data_buySedemption');if(!d||!Array.isArray(d.categories)||!Array.isArray(d.series))return [];return d.categories.map((date,i)=>({date,subscriptions:number(d.series.find(s=>s.name==='期间申购')?.data?.[i]),redemptions:number(d.series.find(s=>s.name==='期间赎回')?.data?.[i]),shares:number(d.series.find(s=>s.name==='总份额')?.data?.[i])})).filter(r=>/^\d{4}-\d{2}-\d{2}$/.test(r.date));}
export function parseProductScript(text,code,asOf){
 if(literal(text,'fS_code')!==code)throw Error('基金代码与数据源不一致');
 const raw=literal(text,'Data_netWorthTrend');if(!Array.isArray(raw)||raw.length<30)throw Error('历史净值样本不足');
 let rows=raw.map(p=>({date:dateFromMs(p.x),unitNav:number(p.y),dailyPct:number(p.equityReturn)})).filter(r=>r.date<=asOf&&r.unitNav>0).sort((a,b)=>a.date.localeCompare(b.date));
 if(rows.length<30||new Set(rows.map(r=>r.date)).size!==rows.length||rows.some(r=>r.dailyPct===null||r.dailyPct<=-100))throw Error('历史净值日期或收益数据异常');
 let wealth=1;rows=rows.map((r,i)=>({...r,wealth:(wealth*=i?1+r.dailyPct/100:1)}));
 const manager=literal(text,'Data_currentFundManager')?.map(x=>x.name).filter(Boolean).join('、')||null;
 return {code,name:literal(text,'fS_name'),manager,rows,scale:scaleRows(text).filter(x=>x.date<=asOf),allocation:allocationRows(text).filter(x=>x.date<=asOf),flows:flowRows(text).filter(x=>x.date<=asOf),sourceUrl:`https://fund.eastmoney.com/${code}.html`,historyUrl:`https://fund.eastmoney.com/pingzhongdata/${code}.js`,fetchedAt:new Date().toISOString()};
}
async function fetchOne(code,asOf){const response=await fetch(`https://fund.eastmoney.com/pingzhongdata/${code}.js`,{signal:AbortSignal.timeout(16000),headers:{'User-Agent':'Mozilla/5.0'}});if(!response.ok)throw Error(`${code} 净值源 ${response.status}`);const text=await response.text();if(text.length>5_000_000)throw Error(`${code} 净值响应过大`);return parseProductScript(text,code,asOf);}
export async function fetchProducts(asOf){const codes=[...new Set(PRODUCTS.flatMap(p=>[p.code,p.etf]))],settled=await Promise.allSettled(codes.map(code=>fetchOne(code,asOf)));const funds={},errors=[];settled.forEach((r,i)=>{if(r.status==='fulfilled')funds[codes[i]]=r.value;else errors.push({code:codes[i],message:String(r.reason?.message||r.reason)});});return {asOf,products:PRODUCTS,funds,errors,fetchedAt:new Date().toISOString(),source:'天天基金公开基金历史数据'};}
