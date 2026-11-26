import {readJson} from '../../lib/store.mjs';
import {chinaTime, isTradingDay} from '../../lib/trading-calendar.mjs';

export function mostRecentCompletedTradingDay(now = new Date()) {
  const {date, hour} = chinaTime(now);
  let cursor = new Date(`${date}T12:00:00+08:00`);
  if (hour < 22 || isTradingDay(date) !== true) cursor.setUTCDate(cursor.getUTCDate() - 1);
  for (let n = 0; n < 12; n++, cursor.setUTCDate(cursor.getUTCDate() - 1)) {
    const candidate = cursor.toLocaleDateString('en-CA', {timeZone:'Asia/Shanghai'});
    if (isTradingDay(candidate) === true) return candidate;
  }
  return null;
}

export function shouldRefreshOnOpen(snapshot, status, now = new Date()) {
  const target = mostRecentCompletedTradingDay(now);
  if (!target || !snapshot || snapshot.seriesAsOf >= target || status?.outcome === 'running') return false;
  const cutoff = Date.parse(`${target}T22:00:00+08:00`);
  return !status?.lastAttemptAt || Date.parse(status.lastAttemptAt) < cutoff;
}

export default async function handler(req) {
  if (req.method !== 'GET') return new Response(null, {status:405});
  try {
    const [snapshot, status] = await Promise.all([readJson('current'), readJson('status')]);
    return Response.json({snapshot, status:status || {outcome:'seed',connected:false,lastError:null,lastAttemptAt:null,lastSuccessAt:null}, refreshRecommended:shouldRefreshOnOpen(snapshot,status)}, {headers:{'Cache-Control':'no-store'}});
  } catch (error) {
    console.error('读取已存数据失败', error);
    return Response.json({error:'保存数据暂不可读取'}, {status:503,headers:{'Cache-Control':'no-store'}});
  }
}

export const config = {path:'/api/snapshot'};
