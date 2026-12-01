/* Internal instruction records only. No customer identity or account data. */
((root, factory) => {
  const api = factory();
  if (typeof module === 'object' && module.exports) module.exports = api;
  root.AdditionCost = api;
})(typeof window === 'undefined' ? globalThis : window, () => {
  const validDate = value => /^\d{4}-\d{2}-\d{2}$/.test(value || '') && !Number.isNaN(Date.parse(value + 'T00:00:00Z'));
  function evaluate(events, navRows, tradingDates) {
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
    return { rows, cost: shares > 0 ? amount / shares : null, pricedUnits: amount, totalUnits: rows.reduce((sum, row) => sum + +row.units, 0) };
  }
  return { evaluate };
});
