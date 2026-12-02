import {collectionDate} from '../lib/collection-schedule.mjs';
import {isTradingDay} from '../lib/trading-calendar.mjs';

const repo = 'liwuhao1357-cyber/crystal-fund-workbench';
const workflow = 'publish-pages.yml';
const siteStatusUrl = `https://liwuhao1357-cyber.github.io/crystal-fund-workbench/data/update-status.json`;
const runsUrl = `https://api.github.com/repos/${repo}/actions/workflows/${workflow}/runs?per_page=20`;
const dispatchUrl = `https://api.github.com/repos/${repo}/actions/workflows/${workflow}/dispatches`;

function completedAndPublished(status, date) {
  return status?.lastScheduledSlot === date
    && status.outcome === 'success'
    && status.wacai === 'success'
    && status.products === 'success'
    && status.optionFailures === 0;
}

async function readPublishedStatus(fetcher, now) {
  const response = await fetcher(`${siteStatusUrl}?check=${now.getTime()}`, {
    headers: {'Cache-Control': 'no-cache'},
    signal: AbortSignal.timeout(15000),
  });
  if (!response.ok) throw new Error(`Pages 状态 HTTP ${response.status}`);
  return response.json();
}

async function hasActiveCollection(fetcher, token, date) {
  const response = await fetcher(runsUrl, {
    headers: {
      Accept: 'application/vnd.github+json',
      Authorization: `Bearer ${token}`,
      'User-Agent': 'crystal-fund-github-backup',
    },
    signal: AbortSignal.timeout(15000),
  });
  if (!response.ok) throw new Error(`GitHub 运行记录 HTTP ${response.status}`);
  const body = await response.json();
  const after = Date.parse(`${date}T23:00:00+08:00`);
  return (body.workflow_runs || []).some(run =>
    ['schedule', 'workflow_dispatch'].includes(run.event)
    && run.status !== 'completed'
    && Date.parse(run.created_at) >= after);
}

export async function checkRecovery(now, env, fetcher = fetch) {
  const date = collectionDate(now);
  const trading = isTradingDay(date);
  if (trading === false) return {action: 'skip', date, reason: '非交易日'};
  if (trading === null) throw new Error(`${date} 的交易日历尚未核验`);
  if (!env.GITHUB_ACTIONS_TOKEN) throw new Error('缺少 GITHUB_ACTIONS_TOKEN');

  try {
    const status = await readPublishedStatus(fetcher, now);
    if (completedAndPublished(status, date))
      return {action: 'skip', date, reason: '已采集并发布'};
  } catch (error) {
    console.warn('网页状态检查失败，继续核查 GitHub 任务', String(error));
  }

  try {
    if (await hasActiveCollection(fetcher, env.GITHUB_ACTIONS_TOKEN, date))
      return {action: 'skip', date, reason: 'GitHub 任务正在运行'};
  } catch (error) {
    console.warn('GitHub 运行状态检查失败，尝试受并发锁保护的补跑', String(error));
  }

  const response = await fetcher(dispatchUrl, {
    method: 'POST',
    headers: {
      Accept: 'application/vnd.github+json',
      Authorization: `Bearer ${env.GITHUB_ACTIONS_TOKEN}`,
      'Content-Type': 'application/json',
      'User-Agent': 'crystal-fund-github-backup',
    },
    body: JSON.stringify({ref: 'main', inputs: {scheduled_recovery: true}}),
    signal: AbortSignal.timeout(15000),
  });
  if (!response.ok) throw new Error(`GitHub 补跑启动失败 HTTP ${response.status}`);
  return {action: 'dispatched', date};
}

export default {
  async fetch() { return new Response('Not found', {status: 404}); },
  async scheduled(_event, env) {
    const result = await checkRecovery(new Date(), env);
    console.log(JSON.stringify(result));
  },
};
