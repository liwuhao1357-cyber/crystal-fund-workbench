// 2026 上海证券交易所休市安排：上证公告〔2025〕45号。
// https://www.sse.com.cn/disclosure/announcement/general/c/c_20251222_10802507.shtml
// 未录入下一年度官方休市安排时，调度器停止执行，避免把节假日误判为交易日。
export const CLOSED_2026 = Object.freeze([
  ['2026-01-01', '2026-01-03'],
  ['2026-02-15', '2026-02-23'],
  ['2026-04-04', '2026-04-06'],
  ['2026-05-01', '2026-05-05'],
  ['2026-06-19', '2026-06-21'],
  ['2026-09-25', '2026-09-27'],
  ['2026-10-01', '2026-10-07'],
]);
// 上交所上证函〔2026〕4229号，2026-12-23；深交所2027年交易日历交叉核验。
// https://www.sse.com.cn/disclosure/dealinstruc/closed/c/c_20261224_10842072.shtml
// https://www.szse.cn/English/services/trading/calendar/
export const CLOSED_2027 = Object.freeze([
  ['2027-01-01', '2027-01-03'],
  ['2027-02-05', '2027-02-13'],
  ['2027-04-03', '2027-04-05'],
  ['2027-05-01', '2027-05-05'],
  ['2027-06-09', '2027-06-09'],
  ['2027-09-15', '2027-09-15'],
  ['2027-10-01', '2027-10-07'],
]);
const CALENDARS = Object.freeze({'2026': CLOSED_2026, '2027': CLOSED_2027});
export const VERIFIED_TRADING_CALENDAR_THROUGH = '2027-12-31';

export function chinaTime(now = new Date()) {
  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Asia/Shanghai', year: 'numeric', month: '2-digit', day: '2-digit',
    hour: '2-digit', minute: '2-digit', hourCycle: 'h23',
  }).formatToParts(now);
  const p = Object.fromEntries(parts.map(x => [x.type, x.value]));
  return { date: `${p.year}-${p.month}-${p.day}`, hour: Number(p.hour), minute: Number(p.minute) };
}

export function isTradingDay(date) {
  if (typeof date!=='string'||!/^\d{4}-\d{2}-\d{2}$/.test(date)||!Object.hasOwn(CALENDARS,date.slice(0,4))) return null;
  const parsed = new Date(`${date}T12:00:00+08:00`);
  if (Number.isNaN(+parsed) || parsed.toLocaleDateString('en-CA', {timeZone:'Asia/Shanghai'}) !== date) return null;
  const weekday = parsed.getUTCDay();
  return weekday !== 0 && weekday !== 6 && !CALENDARS[date.slice(0,4)].some(([from, to]) => from <= date && date <= to);
}

export function dueTradingDay(now = new Date()) {
  const {date, hour, minute} = chinaTime(now);
  return hour === 22 && minute < 10 && isTradingDay(date) === true ? date : null;
}
