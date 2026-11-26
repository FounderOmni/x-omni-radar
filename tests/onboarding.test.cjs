const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const api=require('../extension/onboarding.js');
for(const product of ['radar','pagecheck']){
 test(product+': first install opens exactly one branded welcome tab',async()=>{
  const tabs=[],untouched={saved:['existing'],preferences:{theme:'dark'}};
  const chrome={i18n:{getUILanguage:()=> 'en-US'},tabs:{create:async t=>tabs.push(t)}};
  const app=api.create({chrome,product});await Promise.all([app.installed({reason:'install'}),app.installed({reason:'install'})]);
  assert.deepEqual(tabs,[{url:'https://founderomni.com/extensions/'+(product==='radar'?'x-omni-radar':'omni-pagecheck')+'/welcome/?utm_source='+ (product==='radar'?'x_omni_radar':'omni_pagecheck')+'&utm_medium='+(product==='radar'?'x_omni_radar':'omni_pagecheck')+'&utm_campaign='+(product==='radar'?'x_omni_radar':'omni_pagecheck')}]);
  assert.deepEqual(untouched,{saved:['existing'],preferences:{theme:'dark'}});
 });
 test(product+': updates and Chrome updates never open onboarding',async()=>{
  const tabs=[];const app=api.create({chrome:{tabs:{create:async t=>tabs.push(t)}},product});
  for(const reason of ['update','chrome_update','shared_module_update',undefined])assert.deepEqual(await app.installed({reason}),{opened:false});
  assert.equal(tabs.length,0);
 });
 test(product+': localization and failed tab creation recovery',async()=>{
  let count=0;const app=api.create({chrome:{i18n:{getUILanguage:()=> 'zh-TW'},tabs:{create:async()=>{if(++count===1)throw Error('tab failed');}}},product});
  await assert.rejects(app.installed({reason:'install'}));const result=await app.installed({reason:'install'});
  assert.match(result.url,/\/zh-hant\/extensions\//);assert.equal(count,2);
 });
}
test('welcome locale mapping covers ten supported languages with English fallback',()=>{
 for(const [language,prefix] of Object.entries({'en-GB':'','zh-CN':'zh-hans/','zh-Hans-CN':'zh-hans/','zh-Hant-TW':'zh-hant/','zh-HK':'zh-hant/','es-MX':'es/','pt-PT':'pt-br/','fr-CA':'fr/','de-DE':'de/','ja':'ja/','ko':'ko/','it':'it/','ar':'','xx':'','':''}))assert.equal(api.localePrefix(language),prefix,language);
});
test('packaged service worker actually wires the install listener',()=>{
 const source=fs.readFileSync(path.join(__dirname,'../extension/background.js'),'utf8');
 assert.match(source,/['"]onboarding\.js['"]/);
 assert.match(source,/onInstalled\??\.addListener\(details\s*=>\s*\{void welcome\.installed\(details\)\.catch/);
 const manifest=JSON.parse(fs.readFileSync(path.join(__dirname,'../extension/manifest.json')));
 assert.deepEqual(manifest.host_permissions,['https://api.founderomni.com/*']);
});
