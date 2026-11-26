import {parseFundOption} from '../../lib/fund-data.mjs';
import {readJson, writeJson} from '../../lib/store.mjs';

export default async function handler(req) {
  if (req.method !== 'GET') return new Response(null,{status:405});
  const code = new URL(req.url).searchParams.get('code') || '';
  const end = new URL(req.url).searchParams.get('end') || '';
  if (!/^\d{6}$/.test(code)) return Response.json({error:'基金代码无效'},{status:400});
  if (!/^\d{4}-\d{2}-\d{2}$/.test(end) || end > new Date().toLocaleDateString('sv-SE',{timeZone:'Asia/Shanghai'})) return Response.json({error:'数据日期无效'},{status:400});
  const cacheKey = `fund-option-${code}-${end}`;
  try {
    const cached = await readJson(cacheKey);
    if (cached?.code === code && cached?.end === end && cached.historyRows?.length >= 30)
      return Response.json(cached,{headers:{'Cache-Control':'public, max-age=300'}});
  } catch { /* A cache outage must not hide an available upstream response. */ }
  try {
    let result, lastError;
    for (let attempt = 0; attempt < 2 && !result; attempt++) {
      try {
        const response = await fetch(`https://fund.eastmoney.com/pingzhongdata/${code}.js`, {signal:AbortSignal.timeout(12000)});
        if (!response.ok) throw Error(`基金历史数据源返回 ${response.status}`);
        const text = await response.text();
        if (text.length > 5_000_000) throw Error('基金历史数据响应异常');
        result = parseFundOption(text,code,'2026-06-26',end);
      } catch (error) { lastError = error; }
    }
    if (!result) throw lastError;
    try { await writeJson(cacheKey,result); } catch { /* The verified response remains usable. */ }
    return Response.json(result,{headers:{'Cache-Control':'public, max-age=300'}});
  } catch (error) {
    return Response.json({error:String(error.message || '基金数据获取失败').slice(0,180)},{status:503});
  }
}

export const config = {path:'/api/fund-option'};
