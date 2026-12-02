import test from 'node:test';
import assert from 'node:assert/strict';
import {checkRecovery} from '../cloudflare/github-backup-worker.mjs';

const checkAt = new Date('2026-12-02T17:00:00Z'); // 北京时间 12 月 3 日 01:00
const token = {GITHUB_ACTIONS_TOKEN: 'test-token'};
const response = (body, status = 200) => new Response(JSON.stringify(body), {status});

test('published trading-day data skips GitHub even when Wacai discloses a day later', async () => {
  const requests = [];
  const fetcher = async url => {
    requests.push(url);
    return response({lastScheduledSlot: '2026-12-02', outcome: 'success', wacai: 'success',
      products: 'success', optionFailures: 0, seriesAsOf: '2026-12-01'});
  };
  assert.deepEqual(await checkRecovery(checkAt, token, fetcher),
    {action: 'skip', date: '2026-12-02', reason: '已采集并发布'});
  assert.equal(requests.length, 1);
});

test('an active GitHub collection prevents a duplicate dispatch', async () => {
  const requests = [];
  const fetcher = async url => {
    requests.push(url);
    if (url.includes('update-status.json')) return response({lastScheduledSlot: '2026-12-01'});
    return response({workflow_runs: [{event: 'schedule', status: 'in_progress',
      created_at: '2026-12-02T16:55:00Z'}]});
  };
  assert.deepEqual(await checkRecovery(checkAt, token, fetcher),
    {action: 'skip', date: '2026-12-02', reason: 'GitHub 任务正在运行'});
  assert.equal(requests.length, 2);
});

test('missing published result and no active run dispatches scheduled recovery', async () => {
  const requests = [];
  const fetcher = async (url, options) => {
    requests.push({url, options});
    if (url.includes('update-status.json')) return response({lastScheduledSlot: '2026-12-01'});
    if (url.includes('/runs?')) return response({workflow_runs: []});
    return new Response(null, {status: 204});
  };
  assert.deepEqual(await checkRecovery(checkAt, token, fetcher),
    {action: 'dispatched', date: '2026-12-02'});
  assert.equal(requests.length, 3);
  assert.equal(requests[2].options.method, 'POST');
  assert.deepEqual(JSON.parse(requests[2].options.body),
    {ref: 'main', inputs: {scheduled_recovery: true}});
});

test('non-trading day skips without a token or network call', async () => {
  const fetcher = async () => { throw new Error('unexpected network call'); };
  assert.deepEqual(await checkRecovery(new Date('2026-12-05T17:00:00Z'), {}, fetcher),
    {action: 'skip', date: '2026-12-05', reason: '非交易日'});
});
