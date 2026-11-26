const {test}=require('node:test');
const assert=require('node:assert/strict');
const I=require('../extension/i18n.js'),C=require('../extension/core.js');
test('language preference is validated and automatic mode uses the browser primary language',()=>{
 assert.equal(C.DEFAULTS.language,'auto');assert.equal(C.sanitizeSettings({language:'xx'}).language,'auto');
 for(const language of ['en','zh-CN','zh-TW','es','pt-BR','fr','de','ja','ko','it','auto'])assert.equal(C.sanitizeSettings({language}).language,language);
 assert.equal(I.resolve('auto',['zh-TW','en']),'zh-TW');assert.equal(I.resolve('auto',['en-US','zh-CN']),'en');assert.equal(I.resolve('auto',['fr']),'fr');assert.equal(I.resolve('zh-CN',['en']),'zh-CN');
});
test('UI translations and dynamic templates have readable English and safe text interpolation',()=>{
 for(const key of I.keys){assert.doesNotMatch(I.t('en',key),/[\u3400-\u9fff]/,key);assert.equal(I.t('zh-CN',key),key);}
 assert.equal(I.t('en','filtersActive',{count:3}),'3 active');
 assert.equal(I.t('en','removeKeyword',{term:'<img>'}),'Remove keyword <img>');
 assert.equal(I.t('en','unrecognized text'),'unrecognized text');
});
test('filter and backup messages have readable labels and interpolate user text without markup changes',()=>{
 assert.equal(I.t('en','filtersActive',{count:3}),'3 active');assert.equal(I.t('zh-CN','filtersActive',{count:3}),'3 项生效');assert.equal(I.t('en','removeKeyword',{term:'<img>'}),'Remove keyword <img>');assert.match(I.t('en','backupRestored',{added:2,duplicates:1}),/Restored 2/);assert.match(I.t('en','本页浏览过'),/Browsed on this page/);
});

test('browser UI language wins over content preferences, with regional matching and an English fallback',()=>{
 const fs=require('node:fs'),vm=require('node:vm'),path=require('node:path'),context=vm.createContext({navigator:{language:'zh-CN',languages:['zh-CN']},chrome:{i18n:{getUILanguage:()=> 'fr-CA'}}});for(const name of ['locale-packs.js','i18n.js'])vm.runInContext(fs.readFileSync(path.join(__dirname,'../extension',name),'utf8'),context);assert.equal(context.XSignalI18n.resolve('auto'),'fr');for(const [tag,out]of [['es-MX','es'],['de-AT','de'],['ja-JP','ja'],['zh-Hans-SG','zh-CN'],['ar-SA','en'],['ko-KR','ko'],['zh-Hant-HK','zh-TW'],['pt-PT','pt-BR'],['it-IT','it']])assert.equal(I.resolve('auto',[tag]),out);assert.equal(I.resolve('de'),'de');
});
test('every shipped locale covers all UI messages and preserves interpolation placeholders',()=>{
 const packs=require('../extension/locale-packs.js');for(const locale of ['es','fr','de','ja','zh-TW','pt-BR','ko','it']){assert.equal(Object.keys(packs[locale]).length,I.keysAll.length);for(const key of I.keysAll){const en=I.t('en',key),value=I.t(locale,key);assert.ok(value.trim(),locale+':'+key);assert.equal(packs[locale][key],value);const fields=s=>[...s.matchAll(/\{(\w+)\}/g)].map(m=>m[1]).sort();assert.deepEqual(fields(value),fields(en),locale+':'+key);}}assert.equal(I.t('es','筛选预设'),'Preajustes de filtro');assert.equal(I.t('auto','筛选预设'),'Filter presets');
});
