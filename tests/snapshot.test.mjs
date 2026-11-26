import test from 'node:test';
import assert from 'node:assert/strict';
import {mostRecentCompletedTradingDay, shouldRefreshOnOpen} from '../netlify/functions/snapshot.mjs';

const snapshot = {seriesAsOf:'2026-11-24'};

test('opening before 22:00 keeps the previous completed trading day', () => {
  const now = new Date('2026-11-25T13:59:00Z');
  assert.equal(mostRecentCompletedTradingDay(now),'2026-11-24');
  assert.equal(shouldRefreshOnOpen(snapshot,{},now),false);
});

test('first opening after 22:00 checks one new trading day', () => {
  const now = new Date('2026-11-25T14:01:00Z');
  assert.equal(mostRecentCompletedTradingDay(now),'2026-11-25');
  assert.equal(shouldRefreshOnOpen(snapshot,{},now),true);
  assert.equal(shouldRefreshOnOpen(snapshot,{lastAttemptAt:'2026-11-25T14:00:10Z'},now),false);
});

test('weekend opening uses Friday and does not repeat an existing check', () => {
  const now = new Date('2026-11-28T04:00:00Z');
  assert.equal(mostRecentCompletedTradingDay(now),'2026-11-27');
  assert.equal(shouldRefreshOnOpen({seriesAsOf:'2026-11-27'},{},now),false);
});
