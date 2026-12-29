import test from 'node:test';
import assert from 'node:assert/strict';
import {collectionDate,nextCollectionAt,alreadyCollected,tradingDaysAfter,planFundOptionCollection,fundOptionFailure} from '../lib/collection-schedule.mjs';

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
 assert.equal(nextCollectionAt(new Date('2026-12-31T15:01:00Z')),'2027-01-04 23:00');
 assert.equal(nextCollectionAt(new Date('2027-02-04T15:01:00Z')),'2027-02-15 23:00');
 assert.equal(nextCollectionAt(new Date('2027-12-31T15:01:00Z')),null);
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

test('same-day backup retries failed fund files without rescanning successful files',()=>{
 const all=['000001','000002','000003'];
 const failed=fundOptionFailure('000002',new Error('HTTP 503'),'2026-12-02T15:03:00.000Z');
 assert.deepEqual(failed,{code:'000002',failedAt:'2026-12-02T15:03:00.000Z',reason:'HTTP 503',attempts:1});
 const prior={optionCollectionComplete:true,optionCollectionSlot:'2026-12-02',optionCollectionAsOf:'2026-12-01',optionFailures:1,optionFailureDetails:[failed],fundOptions:'2/3'};
 assert.deepEqual(planFundOptionCollection(all,prior,'2026-12-02','2026-12-01'),{codes:['000002'],reused:2,retryOnly:true});
 assert.deepEqual(fundOptionFailure('000002',new Error('timeout'),'2026-12-02T15:42:00.000Z',failed),{code:'000002',failedAt:'2026-12-02T15:42:00.000Z',reason:'timeout',attempts:2});
 const done={...prior,optionFailures:0,optionFailureDetails:[],fundOptions:'3/3'};
 assert.deepEqual(planFundOptionCollection(all,done,'2026-12-02','2026-12-01'),{codes:[],reused:3,retryOnly:true});
});

test('new data date, manual run or incomplete failure log triggers a full fund check',()=>{
 const all=['000001','000002'];
 const prior={optionCollectionComplete:true,optionCollectionSlot:'2026-12-02',optionCollectionAsOf:'2026-12-01',optionFailures:1,optionFailureDetails:[{code:'000002',failedAt:'2026-12-02T15:00:00.000Z',reason:'HTTP 503',attempts:1}],fundOptions:'1/2'};
 const full={codes:all,reused:0,retryOnly:false};
 assert.deepEqual(planFundOptionCollection(all,prior,'2026-12-03','2026-12-01'),full);
 assert.deepEqual(planFundOptionCollection(all,prior,'2026-12-02','2026-12-02'),full);
 assert.deepEqual(planFundOptionCollection(all,prior,'2026-12-02','2026-12-01',{manual:true}),full);
 assert.deepEqual(planFundOptionCollection(all,{...prior,optionFailureDetails:[]},'2026-12-02','2026-12-01'),full);
 assert.deepEqual(planFundOptionCollection(all,{...prior,optionFailureDetails:[{code:'999999'}]},'2026-12-02','2026-12-01'),full);
});

test('cross-year disclosure lag counts actual market days only',()=>{
 assert.equal(tradingDaysAfter('2026-12-31','2027-01-04'),1);
 assert.equal(tradingDaysAfter('2026-12-31','2027-01-05'),2);
 assert.equal(tradingDaysAfter('2027-02-04','2027-02-15'),1);
});
