import test from 'node:test';
import assert from 'node:assert/strict';
import {collectionDate,nextCollectionAt,alreadyCollected,tradingDaysAfter} from '../lib/collection-schedule.mjs';

test('23:00 run and later checks belong to the same China calendar day',()=>{
 assert.equal(collectionDate(new Date('2026-12-01T15:00:00Z')),'2026-12-01');
 assert.equal(collectionDate(new Date('2026-12-01T15:40:00Z')),'2026-12-01');
 assert.equal(collectionDate(new Date('2026-12-01T16:20:00Z')),'2026-12-01');
 assert.equal(nextCollectionAt(new Date('2026-12-01T16:20:00Z')),'2026-12-02 23:00');
});

test('one trading day of source disclosure lag is normal',()=>{
 assert.equal(tradingDaysAfter('2026-11-30','2026-12-01'),1);
 assert.equal(tradingDaysAfter('2026-11-27','2026-11-30'),1);
 assert.equal(tradingDaysAfter('2026-11-27','2026-12-01'),2);
 assert.equal(tradingDaysAfter('2026-11-30','2026-11-30'),0);
});

test('next planned collection skips weekends and verified holidays',()=>{
 assert.equal(nextCollectionAt(new Date('2026-12-04T15:01:00Z')),'2026-12-07 23:00');
 assert.equal(nextCollectionAt(new Date('2026-10-01T10:00:00Z')),'2026-10-08 23:00');
 assert.equal(nextCollectionAt(new Date('2026-12-31T15:01:00Z')),null);
});

test('backup skips a complete run but retries an incomplete run',()=>{
 const done={lastScheduledSlot:'2026-12-01',outcome:'success',wacai:'success',products:'success',optionFailures:0};
 assert.equal(alreadyCollected(done,'2026-12-01'),true);
 assert.equal(alreadyCollected({...done,outcome:'partial'},'2026-12-01'),false);
 assert.equal(alreadyCollected({...done,wacai:'partial',outcome:'partial'},'2026-12-01'),false);
 assert.equal(alreadyCollected({...done,wacai:'failed'},'2026-12-01'),false);
 assert.equal(alreadyCollected({...done,products:'failed'},'2026-12-01'),false);
 assert.equal(alreadyCollected({...done,optionFailures:1},'2026-12-01'),false);
 assert.equal(alreadyCollected(done,'2026-12-02'),false);
});
