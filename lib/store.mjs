import {AsyncLocalStorage} from 'node:async_hooks';

const context = new AsyncLocalStorage();
export const withDatabase = (database, callback) => context.run(database, callback);
const database = () => context.getStore();

export async function readJson(key) {
  const db = database();
  if (db) {
    const row = await db.prepare('SELECT value FROM records WHERE key = ?').bind(key).first();
    return row ? JSON.parse(row.value) : null;
  }
  const {getStore} = await import('@netlify/blobs');
  return getStore({name:'jimi-risk-data', consistency:'strong'}).get(key, {type:'json', consistency:'strong'});
}

export async function writeJson(key, value, options = {}) {
  const db = database();
  if (db) {
    const sql = options.onlyIfNew
      ? 'INSERT OR IGNORE INTO records (key, value, updated_at) VALUES (?, ?, ?)'
      : 'INSERT INTO records (key, value, updated_at) VALUES (?, ?, ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value, updated_at = excluded.updated_at';
    const result = await db.prepare(sql).bind(key, JSON.stringify(value), new Date().toISOString()).run();
    return (result.meta?.changes || 0) > 0;
  }
  const {getStore} = await import('@netlify/blobs');
  return getStore({name:'jimi-risk-data', consistency:'strong'}).setJSON(key, value, options);
}

export function publicError(error) {
  if (error?.kind === 'AUTH_REQUIRED') return '挖财数据源要求授权，本次核对已停止。';
  if (error?.kind === 'INVALID_DATA') return '组合数据格式变化，本次结果未采用。';
  return String(error?.message || '采集失败').slice(0, 180);
}
