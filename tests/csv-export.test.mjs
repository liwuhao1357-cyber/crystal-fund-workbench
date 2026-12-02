import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import vm from 'node:vm';

test('CSV export keeps normal names and prevents formula execution',async()=>{
 const html=readFileSync(new URL('../public/index.html',import.meta.url),'utf8');
 const source=html.split('\n').find(line=>line.startsWith('function exportCSV('));
 assert.ok(source);
 const context={Blob,URL:{createObjectURL(blob){context.blob=blob;return 'blob:test';},revokeObjectURL(){}},document:{createElement(){return {click(){},remove(){}};},body:{append(){}}},setTimeout(){}};
 vm.runInNewContext(source,context);
 context.exportCSV('test.csv',[['005443','国金量化多策略A'],['000001','=HYPERLINK("https://example.com")']]);
 const csv=await context.blob.text();
 assert.match(csv,/"005443","国金量化多策略A"/);
 assert.match(csv,/"000001","'=HYPERLINK\(""https:\/\/example\.com""\)"/);
});
