/* Internal instruction records only. No customer identity or account data. */
((root, factory) => {
  const api = factory();
  if (typeof module === 'object' && module.exports) module.exports = api;
  root.AdditionCost = api;
})(typeof window === 'undefined' ? globalThis : window, () => {
  const validDate = value => { if (!/^\d{4}-\d{2}-\d{2}$/.test(value || '')) return false; const d = new Date(value + 'T00:00:00Z'); return Number.isFinite(d.valueOf()) && d.toISOString().slice(0, 10) === value; };
  function derivedPortfolioNav(snapshot) {
    const series = snapshot?.series || [], latest = snapshot?.measuredNav;
    if (series.length < 2 || !latest || !Number.isFinite(+latest.value) || +latest.value <= 0) return null;
    const current = series.find(row => row.date === latest.date);
    const index = series.indexOf(current), previous = series[index - 1];
    if (!current || !previous || !Number.isFinite(+current.fundCumulativeReturn) || !Number.isFinite(+previous.fundCumulativeReturn)) return null;
    const daily = (1 + current.fundCumulativeReturn) / (1 + previous.fundCumulativeReturn) - 1;
    if (Math.abs(daily - latest.dailyReturn) > 0.0005) return null;
    const anchor = 1 + current.fundCumulativeReturn;
    return series.filter(row => row.date <= latest.date && 1 + row.fundCumulativeReturn > 0).map(row => ({ date: row.date, value: +latest.value * (1 + row.fundCumulativeReturn) / anchor }));
  }
  function evaluate(events, navRows, tradingDates, { parts = 1, latest = null } = {}) {
    const nav = new Map((navRows || []).filter(row => validDate(row.date) && Number.isFinite(+row.value) && +row.value > 0).map(row => [row.date, +row.value]));
    const dates = [...new Set((tradingDates || [...nav.keys()]).filter(validDate))].sort();
    const rows = (events || []).filter(e => validDate(e.date) && Number.isFinite(+e.units) && +e.units > 0).sort((a, b) => a.date.localeCompare(b.date)).map(e => {
      const at = dates.indexOf(e.date);
      const windowDates = at < 0 ? [] : dates.slice(at, at + 3);
      const values = windowDates.map(date => nav.get(date));
      const complete = windowDates.length === 3 && values.every(value => Number.isFinite(value));
      return { ...e, windowDates, price: complete ? values.reduce((a, b) => a + b, 0) / 3 : null };
    });
    const priced = rows.filter(row => row.price !== null);
    const amount = priced.reduce((sum, row) => sum + +row.units, 0);
    const shares = priced.reduce((sum, row) => sum + +row.units / row.price, 0);
    const allPriced = priced.length === rows.length;
    const current = latest && Number.isFinite(nav.get(latest.date)) && Math.abs(nav.get(latest.date) - +latest.value) < 1e-8 ? latest : null;
    const cost = shares > 0 && allPriced ? amount / shares : null;
    const investedReturn = cost !== null && current ? (current.value / cost - 1) * 100 : null;
    const totalReturn = investedReturn !== null && parts >= amount ? investedReturn * amount / parts : null;
    return { rows: rows.map(row => ({ ...row, returnPct: row.price !== null && current ? (current.value / row.price - 1) * 100 : null })), cost, investedReturn, totalReturn, pricedUnits: amount, totalUnits: rows.reduce((sum, row) => sum + +row.units, 0), asOf: current?.date || null };
  }
  return { evaluate, derivedPortfolioNav };
});
