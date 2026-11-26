const strip=s=>s.replace(/<[^>]*>/g,'').replace(/&nbsp;/g,' ').replace(/&amp;/g,'&').trim();
export async function fetchEtfHoldings(code,year=2026,month=9){
 if(!['512980','513750'].includes(code))throw Error('ETF代码不在监控范围');
 const url=`https://fundf10.eastmoney.com/FundArchivesDatas.aspx?type=jjcc&code=${code}&topline=10&year=${year}&month=${month}`;
 const response=await fetch(url,{signal:AbortSignal.timeout(12000),headers:{'User-Agent':'Mozilla/5.0','Referer':'https://fundf10.eastmoney.com/'}});
 if(!response.ok)throw Error(`ETF持仓源 ${response.status}`);
 const source=await response.text(),literal=source.match(/content:("(?:\\.|[^"\\])*")/);
 if(!literal)throw Error('ETF持仓响应格式变化');
 const html=JSON.parse(literal[1]),date=html.match(/截止至：<font[^>]*>(\d{4}-\d{2}-\d{2})<\/font>/)?.[1];
 const body=html.match(/<tbody>([\s\S]*?)<\/tbody>/)?.[1]||'';
 const rows=[...body.matchAll(/<tr[^>]*>([\s\S]*?)<\/tr>/g)].map(match=>{
  const cells=[...match[1].matchAll(/<td[^>]*>([\s\S]*?)<\/td>/g)].map(x=>strip(x[1]));
  return {code:cells[1],name:cells[2],weight:Number(cells[6]?.replace('%','')),sharesWan:Number(cells[7]?.replaceAll(',','')),valueWan:Number(cells[8]?.replaceAll(',',''))};
 }).filter(x=>/^\d{4,6}$/.test(x.code)&&x.name&&Number.isFinite(x.weight));
 if(!date||rows.length<8)throw Error('ETF持仓报告日期或披露条目不足');
 return {code,date,rows,scope:'季度报告实际披露股票；集中度取前十项',sourceUrl:url,fetchedAt:new Date().toISOString()};
}
export async function fetchLatestEtfHoldings(code,now=new Date()){
 const local=now.toLocaleDateString('sv-SE',{timeZone:'Asia/Shanghai'}),year=Number(local.slice(0,4)),month=Number(local.slice(5,7));
 const quarters=[];
 for(let y=year;y>=year-2;y--)for(const m of [12,9,6,3])if(y<year||m<=month)quarters.push([y,m]);
 for(const [y,m] of quarters){try{const report=await fetchEtfHoldings(code,y,m);if(report.date<=local)return report;}catch{}}
 throw Error(`${code} 未取得可核验的ETF持仓报告`);
}
