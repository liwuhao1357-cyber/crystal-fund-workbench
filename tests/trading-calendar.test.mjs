import test from 'node:test';
import assert from 'node:assert/strict';
import {isTradingDay, VERIFIED_TRADING_CALENDAR_THROUGH} from '../lib/trading-calendar.mjs';

test('official 2026 calendar is bounded; unknown 2027 dates are not guessed',()=>{
 assert.equal(VERIFIED_TRADING_CALENDAR_THROUGH,'2026-12-31');
 assert.equal(isTradingDay('2026-10-01'),false);
 assert.equal(isTradingDay('2026-12-01'),true);
 assert.equal(isTradingDay('2027-01-04'),null);
});
