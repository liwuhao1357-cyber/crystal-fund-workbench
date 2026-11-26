import {fetchProducts} from './product-data.mjs';
import {readJson,writeJson} from './store.mjs';
export async function collectProducts(now=new Date()){
 const date=now.toLocaleDateString('sv-SE',{timeZone:'Asia/Shanghai'}),at=now.toISOString(),prior=await readJson('products/current');
 await writeJson('products/status',{outcome:'running',lastAttemptAt:at,lastSuccessAt:prior?.fetchedAt||null,lastError:null});
 try{
  const next=await fetchProducts(date);
  if(next.errors.length||Object.keys(next.funds).length!==4)throw Error(`单基数据未齐：${next.errors.map(e=>e.code).join('、')}`);
  for(const [code,fund] of Object.entries(next.funds)){
   if(prior?.funds?.[code]?.rows?.at(-1)?.date>fund.rows.at(-1).date)throw Error(`${code} 数据日期倒退`);
  }
  const summary={fetchedAt:next.fetchedAt,asOf:next.asOf,funds:Object.fromEntries(Object.entries(next.funds).map(([code,f])=>[code,{date:f.rows.at(-1).date,unitNav:f.rows.at(-1).unitNav,scaleDate:f.scale.at(-1)?.date||null}]))};
  await writeJson(`products/history/${date}/${next.fetchedAt.replaceAll(':','-')}`,summary,{onlyIfNew:true});
  await writeJson('products/current',next);
  await writeJson('products/status',{outcome:'success',lastAttemptAt:at,lastSuccessAt:next.fetchedAt,lastError:null});
  return summary;
 }catch(error){await writeJson('products/status',{outcome:'failed',lastAttemptAt:at,lastSuccessAt:prior?.fetchedAt||null,lastError:String(error.message||error).slice(0,160)});throw error;}
}
