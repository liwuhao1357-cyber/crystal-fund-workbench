import {getStore} from '@netlify/blobs';

export const store = () => getStore({name:'jimi-risk-data', consistency:'strong'});
export const readJson = (key) => store().get(key, {type:'json', consistency:'strong'});
export const writeJson = (key, value, options) => store().setJSON(key, value, options);

export function publicError(error) {
  if (error?.kind === 'AUTH_REQUIRED') return '挖财数据源要求授权，本次核对已停止。';
  if (error?.kind === 'INVALID_DATA') return '组合数据格式变化，本次结果未采用。';
  return String(error?.message || '采集失败').slice(0, 180);
}
