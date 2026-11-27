import {createWacaiClient} from '../../lib/wacai.mjs';
import {fetchFundData} from '../../lib/fund-data.mjs';
import {fetchHoldings} from '../../lib/holdings-data.mjs';
import {readJson, writeJson, publicError} from '../../lib/store.mjs';

const client = createWacaiClient({ttlMs:0});

export default async function handler(req) {
  if (req.method !== 'POST') return new Response(null,{status:405});
  const secret=process.env.JIMI_REFRESH_SECRET;
  if(!secret||req.headers.get('x-jimi-refresh')!==secret)return new Response(null,{status:403});
  return collectPortfolio();
}

export async function collectPortfolio() {
  const now = new Date().toISOString();
  const last = await readJson('status');
  if (last?.lastAttemptAt && Date.now()-Date.parse(last.lastAttemptAt) < 10*60_000) {
    await writeJson('status',{...last,outcome:'cooldown',lastSkipAt:now,lastError:null});
    return;
  }
  const runId = crypto.randomUUID();
  await writeJson('status',{outcome:'running',connected:false,lastAttemptAt:now,lastSuccessAt:last?.lastSuccessAt||null,lastError:null,runId});
  try {
    const next = await client.getSnapshot({force:true});
    const prior = await readJson('current');
    if (prior && next.seriesAsOf < prior.seriesAsOf) throw Error('数据源日期早于上次有效数据，本次结果未采用。');
    let auxiliaryError = false;
    try {
      next.fundData = await fetchFundData(next);
      if (next.fundData.errors.length || next.fundData.funds.length !== next.holdings.length) {
        auxiliaryError = true;
        next.warnings.push('部分基金历史净值未取得；对应关联和模拟指标暂停计算。');
      }
    } catch (error) {
      auxiliaryError = true;
      next.fundData = {begin:'2026-06-26',end:next.seriesAsOf,funds:[],errors:[{code:'基金历史净值',message:publicError(error)}]};
      next.warnings.push('基金历史净值采集失败；对应关联和模拟指标暂停计算。');
    }
    try {
      const holdingsData = await fetchHoldings(next);
      if (holdingsData.errors.length) {
        auxiliaryError = true;
        next.warnings.push('部分基金重仓证券披露未取得；保留上次有效披露日期。');
        next.holdingsData = prior?.holdingsData || holdingsData;
      } else next.holdingsData = holdingsData;
    } catch (error) {
      auxiliaryError = true;
      next.warnings.push('重仓证券披露采集失败；保留上次有效披露日期。');
      if (prior?.holdingsData) next.holdingsData = prior.holdingsData;
    }
    next.updatedAt = new Date().toISOString();
    await writeJson(`history/${next.seriesAsOf}/${next.updatedAt.replaceAll(':','-')}`, next, {onlyIfNew:true});
    await writeJson('current', next);
    await writeJson('status',{outcome:auxiliaryError?'partial':'success',connected:true,lastAttemptAt:now,lastSuccessAt:next.updatedAt,lastError:auxiliaryError?next.warnings.join('；'):null,runId});
  } catch (error) {
    const message = publicError(error);
    console.error('手动采集失败',message);
    await writeJson('status',{outcome:'failed',connected:false,lastAttemptAt:now,lastSuccessAt:last?.lastSuccessAt||null,lastError:message,runId});
  }
}

export const config = {path:'/api/refresh',background:true};
