// Server-side, read-only adapter. Node.js 22+. No cookies, tokens or trade methods.
export const PRODUCT_CODE = 'SWJMJQ';
export const ENDPOINTS = Object.freeze({
  detail: 'https://fund.wacaijijin.com/portfolio/api/detail/ia-combine?productCode=SWJMJQ&locationId=60001',
  trend: 'https://fund.wacaijijin.com/portfolio/api/detail/trendChart?productCode=SWJMJQ',
  history: 'https://fund.wacaijijin.com/portfolio/api/detail/transferHistory?productCode=SWJMJQ',
  estimate: 'https://fund.wacaijijin.com/portfolio/api/detail/estimateNav?productCode=SWJMJQ',
  estimateTrend: 'https://fund.wacaijijin.com/portfolio/api/detail/estimateNavTrend?productCode=SWJMJQ',
});

export class WacaiError extends Error {
  constructor(kind, message) { super(message); this.name = 'WacaiError'; this.kind = kind; }
}
function requireValue(ok, message) {
  if (!ok) throw new WacaiError('INVALID_DATA', message);
}
function number(value, label) {
  requireValue(typeof value === 'number' || (typeof value === 'string' && /^[-+]?\d+(?:\.\d+)?$/.test(value)), `${label}: not a number`);
  const result = Number(value);
  requireValue(Number.isFinite(result), `${label}: not finite`);
  return result;
}
function date(value, label) {
  requireValue(typeof value === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(value), `${label}: invalid date`);
  const parsed = new Date(`${value}T00:00:00Z`);
  requireValue(Number.isFinite(parsed.valueOf()) && parsed.toISOString().slice(0, 10) === value, `${label}: invalid date`);
  return value;
}
function percent(value, label) {
  requireValue(typeof value === 'string' && value.endsWith('%'), `${label}: missing percent unit`);
  return number(value.slice(0, -1), label) / 100;
}
function unwrap(body, label) {
  requireValue(body && body.code === 0 && body.data && typeof body.data === 'object', `${label}: unsuccessful response`);
  return body.data;
}
function series(rows, label) {
  requireValue(Array.isArray(rows) && rows.length > 1, `${label}: missing series`);
  const result = rows.map(row => {
    requireValue(Array.isArray(row.value) && row.value.length === 2, `${label}: invalid point`);
    const day = date(row.value[0], label);
    requireValue(row.name === day, `${label}: conflicting date`);
    const cumulativeReturn = number(row.value[1], label) / 100;
    requireValue(cumulativeReturn > -1, `${label}: invalid growth factor`);
    return { date: day, cumulativeReturn };
  }).sort((a, b) => a.date.localeCompare(b.date));
  requireValue(new Set(result.map(row => row.date)).size === result.length, `${label}: duplicate dates`);
  return result;
}

export function normalize({ detail, trend, history }, fetchedAt = new Date().toISOString()) {
  const d = unwrap(detail, 'detail'), t = unwrap(trend, 'trend');
  requireValue(d.basicInfo?.productCode === PRODUCT_CODE && d.baseInfo?.productCode === PRODUCT_CODE, 'wrong product');
  requireValue(Array.isArray(d.groupStructure?.list) && d.groupStructure.list.length > 0, 'holdings missing');
  const holdings = d.groupStructure.list.map(row => {
    requireValue(/^\d{6}$/.test(row.prodCode) && typeof row.prodName === 'string', 'invalid fund');
    const weight = percent(row.profitRatio, 'holding weight');
    requireValue(weight >= 0 && weight <= 1, 'weight out of bounds');
    return { code: row.prodCode, name: row.prodName, weight };
  });
  requireValue(new Set(holdings.map(row => row.code)).size === holdings.length, 'duplicate holdings');
  const sum = holdings.reduce((total, row) => total + row.weight, 0);
  // Each displayed weight is rounded to 0.01 percentage point. Never silently renormalize.
  requireValue(Math.abs(sum - 1) <= holdings.length * 0.00005 + 1e-9, 'holding weights do not sum to 100%');
  const fund = series(t.fundDataList, 'fund'), benchmark = series(t.baseDataList, 'benchmark');
  requireValue(fund.length === benchmark.length && fund.every((row, i) => row.date === benchmark[i].date), 'fund/benchmark dates do not align');
  let transfers = [], transferResponseComplete = false;
  try {
   const h = unwrap(history, 'history');
   requireValue(Array.isArray(h.data) && Number.isInteger(h.totalCount) && h.totalCount === h.data.length, 'history incomplete or malformed');
   transfers = h.data.map(row => {
    const transferDate = date(row.transferDate, 'transfer date');
    // Unsupported modes are explicit errors; they must not look like no rebalancing.
    requireValue(row.transferMode === 0 && Array.isArray(row.ratioTransferDetail?.transferDetail), 'unsupported transfer structure');
    return {
      date: transferDate, reason: row.transferReason ?? '',
      changes: row.ratioTransferDetail.transferDetail.map(item => {
        requireValue(/^\d{6}$/.test(item.fundCode), 'invalid transfer fund code');
        const previousWeight = number(item.originRatio, 'previous weight');
        const targetWeight = number(item.targetRatio, 'target weight');
        requireValue(previousWeight >= 0 && previousWeight <= 1 && targetWeight >= 0 && targetWeight <= 1, 'transfer weight out of bounds');
        return { code: item.fundCode, name: item.fundName, previousWeight, targetWeight };
      }),
    };
   }).sort((a, b) => b.date.localeCompare(a.date));
   transferResponseComplete = true;
  } catch {
   // A missing or partial transfer response must not replace the official return series.
   transfers = [];
  }
  const holdingsAsOf = date(d.baseInfo.ratioUpdateDate, 'holdings as of');
  const seriesAsOf = fund.at(-1).date;
  const navSection = d.pageInfo?.['11030108'];
  requireValue(Array.isArray(navSection?.list) && navSection.list.length > 0, 'NAV list missing');
  const navRows = navSection.list.map(row => ({ date: date(row.date, 'NAV date'), value: number(row.nav, 'NAV'), dailyReturn: percent(row.ratio, 'daily return') })).sort((a,b) => b.date.localeCompare(a.date));
  requireValue(navRows.every(row => row.value > 0), 'invalid NAV');
  requireValue(new Set(navRows.map(row => row.date)).size === navRows.length, 'duplicate NAV dates');
  const warnings = [];
  if (!transferResponseComplete) warnings.push('历史调仓记录未完整取得；组合业绩仍取挖财披露收益走势，不按当前持仓倒推。');
  if (holdingsAsOf !== seriesAsOf || navRows[0].date !== seriesAsOf) warnings.push('持仓、走势或测算净值的日期不一致，请按各自日期展示。');
  return {
    productCode: PRODUCT_CODE, productName: d.basicInfo.productName,
    fetchedAt, holdingsAsOf, seriesAsOf,
    source: { name: '挖财组合详情页实际数据接口', endpoints: { detail: ENDPOINTS.detail, trend: ENDPOINTS.trend, history: ENDPOINTS.history } },
    units: 'All weights and returns are fractions: 0.01 = 1%.',
    benchmarkName: t.indexName,
    window: { from: fund[0].date, to: seriesAsOf, points: fund.length, rankInterval: t.rankInterval },
    measuredNav: { ...navRows[0], label: navSection.navDesc },
    measuredNavHistory: navRows.map(row => ({ ...row, label: navSection.navDesc })),
    holdings, holdingsWeightSum: sum, series: fund.map((row, i) => ({ date: row.date, fundCumulativeReturn: row.cumulativeReturn, benchmarkCumulativeReturn: benchmark[i].cumulativeReturn })),
    transfers, transferResponseComplete, warnings,
  };
}

// Exact start-date rebase. Never substitute the first available date silently.
export function rebase(snapshot, startDate) {
  date(startDate, 'start date');
  const index = snapshot.series.findIndex(row => row.date === startDate);
  requireValue(index >= 0, `start date ${startDate} is absent from the returned window`);
  const start = snapshot.series[index];
  return snapshot.series.slice(index).map(row => ({
    date: row.date,
    fundReturn: (1 + row.fundCumulativeReturn) / (1 + start.fundCumulativeReturn) - 1,
    benchmarkReturn: (1 + row.benchmarkCumulativeReturn) / (1 + start.benchmarkCumulativeReturn) - 1,
  }));
}

export function createWacaiClient({ fetchImpl = globalThis.fetch, ttlMs = 300000, timeoutMs = 15000, now = () => Date.now(), onObservation = () => {} } = {}) {
  requireValue(Number.isFinite(ttlMs) && ttlMs >= 0 && Number.isFinite(timeoutMs) && timeoutMs > 0, 'invalid client limits');
  let cached, expires = 0, inFlight;
  async function read(endpoint) {
    let response;
    try {
      response = await fetchImpl(ENDPOINTS[endpoint], { method: 'GET', redirect: 'error', credentials: 'omit', headers: { Accept: 'application/json', 'Cache-Control': 'no-cache' }, signal: AbortSignal.timeout(timeoutMs) });
    } catch { throw new WacaiError('NETWORK_ERROR', `Cannot read ${endpoint}; no retry or credentials fallback performed`); }
    if ([401,403].includes(response.status)) throw new WacaiError('AUTH_REQUIRED', `${endpoint} requires authorization; stopped`);
    if (!response.ok) throw new WacaiError('HTTP_ERROR', `${endpoint}: HTTP ${response.status}`);
    if (!(response.headers.get('content-type') || '').includes('application/json')) throw new WacaiError('INVALID_DATA', `${endpoint}: expected JSON`);
    let body;
    try { body = await response.json(); } catch { throw new WacaiError('INVALID_DATA', `${endpoint}: invalid JSON`); }
    const dates = endpoint === 'detail' ? {holdings:body?.data?.baseInfo?.ratioUpdateDate??null,nav:body?.data?.pageInfo?.['11030108']?.list?.[0]?.date??null}
      : endpoint === 'trend' ? {fund:body?.data?.fundDataList?.at(-1)?.value?.[0]??null,benchmark:body?.data?.baseDataList?.at(-1)?.value?.[0]??null} : {};
    const headers = Object.fromEntries(['date','age','cache-control','last-modified','etag','via'].map(k=>[k,response.headers.get(k)]).filter(([,v])=>v!==null));
    onObservation({endpoint,checkedAt:new Date(now()).toISOString(),httpStatus:response.status,bodyCode:body?.code??null,dates,headers});
    unwrap(body, endpoint);
    return body;
  }
  return {
    // Fixed set of public read endpoints. No arbitrary URL or header passthrough.
    async getSnapshot({ force = false } = {}) {
      if (!force && cached && now() < expires) return structuredClone(cached);
      if (!inFlight) inFlight = (async () => {
        // Stop immediately on auth errors instead of trying other endpoints.
        const detail = await read('detail');
        const trend = await read('trend');
        const history = await read('history').catch(() => null);
        const result = normalize({ detail, trend, history }, new Date(now()).toISOString());
        cached = result; expires = now() + ttlMs;
        return result;
      })().finally(() => { inFlight = undefined; });
      // Errors are surfaced, never replaced with stale data labelled as current.
      return structuredClone(await inFlight);
    },
  };
}
