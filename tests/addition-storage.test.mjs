import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import vm from 'node:vm';

test('a failed browser write does not show an unsaved addition as recorded',()=>{
 const handlers={},messages=[];
 const document={
  head:{insertAdjacentHTML(){}},
  addEventListener(name,handler){handlers[name]=handler;},
  querySelector(){return {click(){}};},
 };
 const localStorage={getItem(){return '[]';},setItem(){throw Error('storage blocked');}};
 const form={id:'wb-addition-form',values:{product:'portfolio',date:'2026-12-01',units:'1'}};
 class FormDataStub{constructor(target){this.values=target.values;}get(name){return this.values[name];}}
 const window={};
 vm.runInNewContext(readFileSync(new URL('../public/workbench.js',import.meta.url),'utf8'),
  {window,document,localStorage,FormData:FormDataStub,crypto:{randomUUID(){return 'test-id';}},alert(message){messages.push(message);}});
 handlers.submit({target:form,preventDefault(){}});
 assert.equal(window.CrystalWorkbench.S.additions.length,0);
 assert.match(messages[0],/未能保存/);
});
