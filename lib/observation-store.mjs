import {fetchObservations} from './observation-data.mjs';
import {readJson,writeJson} from './store.mjs';

export async function collectObservations(now=new Date()){
  const date=now.toLocaleDateString('sv-SE',{timeZone:'Asia/Shanghai'});
  const prior=await readJson('observations/current');
  try{
    const next=await fetchObservations(date);
    for(const [code,fund] of Object.entries(next.funds)){
      if(prior?.funds?.[code]?.rows?.at(-1)?.date>fund.rows.at(-1).date)throw Error(`${code} 净值日期倒退`);
    }
    if(prior?.gold?.rows?.at(-1)?.date>next.gold.rows.at(-1).date)throw Error('黄金现货日期倒退');
    await writeJson(`observations/history/${date}`,{fetchedAt:next.fetchedAt,funds:Object.fromEntries(Object.entries(next.funds).map(([code,fund])=>[code,fund.rows.at(-1).date])),gold:next.gold.rows.at(-1).date});
    await writeJson('observations/current',next);
    return next;
  }catch(error){
    await writeJson('observations/status',{outcome:'failed',lastAttemptAt:now.toISOString(),lastSuccessAt:prior?.fetchedAt||null,lastError:String(error.message||error).slice(0,180)});
    throw error;
  }
}
