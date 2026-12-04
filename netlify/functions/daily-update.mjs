import {chinaTime,isTradingDay} from '../../lib/trading-calendar.mjs';
import {readJson,writeJson} from '../../lib/store.mjs';
import {collectProducts} from '../../lib/product-store.mjs';
import {collectObservations} from '../../lib/observation-store.mjs';
import {fetchLatestEtfHoldings} from '../../lib/etf-holdings.mjs';

// 14:00 UTC = 22:00 Beijing. The exchange calendar decides whether to run.
export default async function handler(request){
 const now=new Date(),{date}=chinaTime(now);
 if(isTradingDay(date)!==true)return;
 const previous=await readJson(`schedule/${date}`);
 if(previous)return;
 await writeJson(`schedule/${date}`,{startedAt:now.toISOString(),outcome:'running'},{onlyIfNew:true});
 const results={date,startedAt:now.toISOString()};
 try{
  const url=new URL('/api/refresh',request.url);
  const secret=process.env.JIMI_REFRESH_SECRET;
  if(!secret)throw Error('组合采集密钥未配置');
  const response=await fetch(url,{method:'POST',headers:{'x-jimi-refresh':secret},signal:AbortSignal.timeout(10000)});
  results.wacai=response.ok?'started':`HTTP ${response.status}`;
 }catch(error){results.wacai=String(error.message||error).slice(0,120);}
 try{results.products=await collectProducts(now);}
 catch(error){results.productError=String(error.message||error).slice(0,180);}
 try{await collectObservations(now);results.observations='success';}
 catch(error){results.observationError=String(error.message||error).slice(0,180);}
 for(const code of ['512980','513750']){
  try{const report=await fetchLatestEtfHoldings(code,now);const prior=await readJson(`etf-holdings/${code}`);if(!prior||report.date>=prior.date){await writeJson(`etf-holdings/history/${code}/${report.date}`,report,{onlyIfNew:true});await writeJson(`etf-holdings/${code}`,report);results[`holdings${code}`]=report.date;}}
  catch(error){results[`holdingsError${code}`]=String(error.message||error).slice(0,120);}
 }
 results.finishedAt=new Date().toISOString();
 results.outcome=results.productError||results.wacai!=='started'?'partial':'dispatched';
 await writeJson(`schedule/${date}`,results);
 await writeJson('schedule/latest',results);
}
export const config={schedule:'0 14 * * *'};
