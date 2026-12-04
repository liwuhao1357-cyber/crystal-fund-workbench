import snapshot from '../netlify/functions/snapshot.mjs';
import products from '../netlify/functions/products.mjs';
import observations from '../netlify/functions/observations.mjs';
import updateStatus from '../netlify/functions/update-status.mjs';
import fundOption from '../netlify/functions/fund-option.mjs';
import etfHoldings from '../netlify/functions/etf-holdings.mjs';
import {collectPortfolio} from '../netlify/functions/refresh.mjs';
import {collectProducts} from '../lib/product-store.mjs';
import {collectObservations} from '../lib/observation-store.mjs';
import {fetchLatestEtfHoldings} from '../lib/etf-holdings.mjs';
import {chinaTime, isTradingDay} from '../lib/trading-calendar.mjs';
import {readJson, writeJson, withDatabase} from '../lib/store.mjs';

const routes = new Map([
  ['/api/snapshot', snapshot],
  ['/api/products', products],
  ['/api/observations', observations],
  ['/api/update-status', updateStatus],
  ['/api/fund-option', fundOption],
  ['/api/etf-holdings', etfHoldings],
]);

// Initial migration copies only previously saved, public responses. Subsequent
// scheduled runs collect directly from the original upstream sources.
async function seedSavedData() {
  if (await readJson('current')) return;
  const origin = 'https://jimi-risk-workbench.netlify.app';
  for (const [path, key, field] of [
    ['/api/snapshot', 'current', 'snapshot'],
    ['/api/products', 'products/current', 'snapshot'],
  ]) {
    try {
      const response = await fetch(origin + path, {signal:AbortSignal.timeout(15000)});
      if (!response.ok) continue;
      const body = await response.json();
      const data = field ? body[field] : body;
      if (data && typeof data === 'object') await writeJson(key, data, {onlyIfNew:true});
      if (path === '/api/snapshot' && body.status) await writeJson('status', body.status, {onlyIfNew:true});
      if (path === '/api/products' && body.status) await writeJson('products/status', body.status, {onlyIfNew:true});
    } catch (error) { console.warn('初始数据迁移未完成', path, String(error)); }
  }
}

async function runDaily() {
  const now = new Date(), {date} = chinaTime(now);
  if (isTradingDay(date) !== true) return;
  const startedAt = now.toISOString();
  if (!await writeJson(`schedule/${date}`, {date, startedAt, outcome:'running'}, {onlyIfNew:true})) return;
  const result = {date, startedAt, origin:'cloudflare-worker'};
  try { await collectPortfolio(); result.wacai = (await readJson('status'))?.outcome || 'unknown'; }
  catch (error) { result.wacai = String(error?.message || error).slice(0,180); }
  try { await collectProducts(now); result.products = 'success'; }
  catch (error) { result.productError = String(error?.message || error).slice(0,180); }
  try { await collectObservations(now); result.observations = 'success'; }
  catch (error) { result.observationError = String(error?.message || error).slice(0,180); }
  for (const code of ['512980','513750']) {
    try {
      const report = await fetchLatestEtfHoldings(code, now);
      const prior = await readJson(`etf-holdings/${code}`);
      if (!prior || report.date >= prior.date) {
        await writeJson(`etf-holdings/history/${code}/${report.date}`, report, {onlyIfNew:true});
        await writeJson(`etf-holdings/${code}`, report);
      }
      result[`holdings${code}`] = report.date;
    } catch (error) { result[`holdingsError${code}`] = String(error?.message || error).slice(0,120); }
  }
  result.finishedAt = new Date().toISOString();
  result.outcome = result.productError || !['success','partial'].includes(result.wacai) ? 'partial' : 'success';
  await writeJson(`schedule/${date}`, result);
  await writeJson('schedule/latest', result);
}

export default {
  async fetch(request, env) {
    const path = new URL(request.url).pathname;
    const handler = routes.get(path);
    if (!handler) return env.ASSETS.fetch(request);
    if (request.method !== 'GET') return new Response(null, {status:405});
    return withDatabase(env.DB, async () => {
      if (path === '/api/snapshot' || path === '/api/products') await seedSavedData();
      return handler(request);
    });
  },
  async scheduled(_event, env, ctx) {
    ctx.waitUntil(withDatabase(env.DB, runDaily));
  },
};
