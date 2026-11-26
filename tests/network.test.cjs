const {test} = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const path = require('node:path');
test('network bridge replays startup data once, and clearing or disabling discards it', async()=>{
  const messages=[], listeners=[];
  const payload={data:{rest_id:'1',legacy:{full_text:'Public post text',created_at:'Sat Nov 07 12:00:00 +0000 2026'},core:{user_results:{result:{rest_id:'2',legacy:{screen_name:'example',name:'Example'}}}},views:{count:'100'}}};
  const location={origin:'https://x.com',pathname:'/home'};
  const window={fetch:async()=>({ok:true,headers:{get:()=>null},clone:()=>({text:async()=>JSON.stringify(payload)})}),
    addEventListener:(_,fn)=>listeners.push(fn),postMessage:m=>messages.push(m)};
  class XHR {send(){}}
  vm.runInNewContext(fs.readFileSync(path.join(__dirname,'../extension/network.js'),'utf8'),{window,location,URL,XMLHttpRequest:XHR});
  const control=(type, extra={})=>listeners.forEach(fn=>fn({source:window,origin:location.origin,data:{channel:'x-signal-radar:v1',type,...extra}}));
  const fetch=async()=>{await window.fetch('/i/api/graphql/test/HomeTimeline');await new Promise(r=>setImmediate(r));};
  await fetch(); assert.equal(messages.length,0); control('hello'); assert.equal(messages.length,1); assert.equal(messages[0].posts[0].id,'1');
  control('hello'); assert.equal(messages.length,1,'startup data is released, not retained for replay');
  await fetch(); assert.equal(messages.length,2);
  control('clear'); control('hello'); assert.equal(messages.length,2);
  control('control',{enabled:false}); await fetch(); assert.equal(messages.length,2);
  control('control',{enabled:true}); location.pathname='/messages'; await fetch(); assert.equal(messages.length,2);
});
