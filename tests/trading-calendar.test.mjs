import test from 'node:test';
import assert from 'node:assert/strict';
import {isTradingDay, VERIFIED_TRADING_CALENDAR_THROUGH} from '../lib/trading-calendar.mjs';

test('official 2026 and 2027 calendars are bounded, unknown 2028 is not guessed',()=>{
 assert.equal(VERIFIED_TRADING_CALENDAR_THROUGH,'2027-12-31');
 assert.equal(isTradingDay('2026-10-01'),false);
 assert.equal(isTradingDay('2026-12-01'),true);
 assert.equal(isTradingDay('2027-01-04'),true);
 assert.equal(isTradingDay('2028-01-03'),null);
 assert.equal(isTradingDay('2027-02-30'),null);
 assert.equal(isTradingDay('2025-12-31'),null);
});
test('2027 SSE and SZSE holiday boundaries and weekend make-up days',()=>{
 for(const day of ['2027-01-01','2027-01-02','2027-01-03','2027-02-05','2027-02-12','2027-02-13','2027-02-14','2027-01-31','2027-04-05','2027-05-03','2027-05-05','2027-05-08','2027-06-09','2027-09-15','2027-09-26','2027-10-01','2027-10-07','2027-10-09']) assert.equal(isTradingDay(day),false,day);
 for(const day of ['2027-01-04','2027-02-04','2027-02-15','2027-04-06','2027-05-06','2027-06-10','2027-09-16','2027-10-08','2027-12-31']) assert.equal(isTradingDay(day),true,day);
});
