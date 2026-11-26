const {test}=require('node:test'),assert=require('node:assert/strict');
const C=require('../extension/core.js'),NOW=Date.now(),H=C.HOUR;
const p=(id='1',patch={})=>({id,author:{handle:'builder'},text:'Public post',createdAt:NOW-H,metrics:{views:2000,replies:2},source:'network',...patch});
test('settings validate filter enums and bounds and retire all AI toggles from old preferences',()=>{
 const s=C.sanitizeSettings({showSignals:true,quickMode:true,hideHighRisk:true,quickFilter:'ai-like',language:'bad',scope:'bad',sort:'bad',opportunityReplies:-1,opportunityHours:100,opportunityRate:Infinity});assert.equal(s.showSignals,false);assert.equal(s.quickMode,false);assert.equal(s.hideHighRisk,false);assert.equal(s.quickFilter,'all');assert.equal(s.language,'auto');assert.equal(s.scope,'page');assert.equal(s.sort,'average');assert.equal(s.opportunityReplies,0);assert.equal(s.opportunityHours,24);assert.equal(s.opportunityRate,100);
});
test('full and abbreviated multilingual counts retain zero and leave missing values unknown',()=>{
 for(const [raw,n]of [['1,234 views',1234],['1.2K',1200],['2 万',20000],['0 Replies',0]])assert.equal(C.parseCount(raw),n);assert.equal(C.parseCount(''),null);assert.equal(C.parseCount('views'),null);assert.equal(C.formatNumber(null),'—');assert.equal(C.formatNumber(0),'0');
});
test('normalization rejects invalid identity and keeps unknown metrics and metadata unknown',()=>{
 assert.equal(C.normalizePost(p('bad')),null);assert.equal(C.normalizePost(p('1',{author:{handle:'bad/name'}})),null);const v=C.normalizePost(p('1',{metrics:{views:null,replies:0}}));assert.equal(v.metrics.views,null);assert.equal(v.metrics.replies,0);assert.equal(v.language,null);assert.equal(v.media.image,null);assert.equal(v.kind,'unknown');
});
test('network parsing supplies known reply identity, exact views, language and media without guessing a type',()=>{
 const rows=C.extractTweets({data:{rest_id:'12',legacy:{full_text:'short',created_at:new Date(NOW-H).toUTCString(),lang:'en',in_reply_to_status_id_str:'11',reply_count:0,entities:{urls:[{expanded_url:'https://example.com'}],media:[{type:'photo'}]}},note_tweet:{note_tweet_results:{result:{text:'Long loaded note text'}}},core:{user_results:{result:{rest_id:'3',core:{screen_name:'builder',name:'Builder'}}}},views:{count:'12345'}}});assert.equal(rows.length,1);assert.equal(rows[0].text,'Long loaded note text');assert.equal(rows[0].kind,'reply');assert.equal(rows[0].metrics.views,12345);assert.equal(rows[0].language,'en');assert.deepEqual(rows[0].media,{image:true,video:false,link:true});
});
test('average speed requires a known age of at least two minutes and known views',()=>{
 assert.equal(C.viralMetrics(C.normalizePost(p()),NOW).average,2000);for(const patch of [{createdAt:NOW-30000},{createdAt:NOW+H},{createdAt:null},{metrics:{views:null}}])assert.equal(C.viralMetrics(C.normalizePost(p('1',patch)),NOW).average,null);
});
test('exact observations require a real interval, remain distinct from average and expire honestly',()=>{
 const v=C.normalizePost(p());v.samples=[{at:NOW-120000,views:100},{at:NOW,views:150}];const m=C.viralMetrics(v,NOW);assert.equal(m.observed,1500);assert.equal(m.average,2000);assert.equal(m.intervalMinutes,2);assert.equal(C.viralMetrics(v,NOW+6*60000).observed,null);v.samples=[{at:NOW+10000,views:999}];assert.equal(C.viralMetrics(v,NOW).observed,null);
});
test('network metrics and metadata survive rounded DOM rereads, while changed exact views can add a point',()=>{
 const store=new C.RadarStore();store.upsert(p('1',{language:'en',media:{image:true,video:false,link:true},metrics:{views:12345,replies:3}}),NOW-120000);store.upsert(p('1',{source:'dom',language:null,media:{image:false},metrics:{views:12000,replies:2}}),NOW-60000);assert.equal(store.get('1').metrics.views,12345);assert.equal(store.get('1').metrics.replies,3);assert.equal(store.get('1').media.image,true);assert.equal(store.get('1').samples.length,1);store.upsert(p('1',{source:'dom',viewsExact:true,metrics:{views:12400}}),NOW);assert.equal(store.get('1').samples.length,2);assert.equal(C.viralMetrics(store.get('1'),NOW).observed,1650);
});
test('unchanged DOM text and decreased counts do not manufacture growth',()=>{
 const s=new C.RadarStore();s.upsert(p('1',{source:'dom',viewsExact:true,metrics:{views:100}}),NOW-120000);s.upsert(p('1',{source:'dom',viewsExact:true,metrics:{views:100}}),NOW-60000);assert.equal(s.get('1').samples.length,1);s.upsert(p('1',{source:'network',metrics:{views:10}}),NOW);assert.equal(s.get('1').samples.length,1);assert.equal(C.viralMetrics(s.get('1'),NOW).observed,null);
});
test('ranking respects page IDs, post age and unknown velocities without any account analysis',()=>{
 const s=new C.RadarStore();for(const row of [p('1'),p('2',{createdAt:NOW-2*H,metrics:{views:10000}}),p('3',{createdAt:NOW-100*H}),p('4',{metrics:{views:null}})])s.upsert(row,NOW);assert.deepEqual(s.rank(['1','2','3','4','1'],C.DEFAULTS,NOW).map(r=>r.post.id),['2','1','4']);assert.deepEqual(s.rank(['1'],C.DEFAULTS,NOW).map(r=>r.post.id),['1']);assert.equal(Object.hasOwn(s.rank(['1'],C.DEFAULTS,NOW)[0],'behavior'),false);assert.deepEqual(s.rank(['1','2'],{...C.DEFAULTS,sort:'observed'},NOW).map(r=>r.viral.observed),[null,null]);
});
test('the in-memory store deduplicates and evicts old observations at its bound',()=>{
 const s=new C.RadarStore(2);s.upsert(p('1'));s.upsert(p('2'));s.upsert(p('1'));s.upsert(p('3'));assert.equal(s.posts.size,2);assert.equal(s.get('2'),undefined);assert.ok(s.get('1'));s.clear();assert.equal(s.posts.size,0);
});

test('fixed velocity tiers handle both boundaries and never classify missing rates as normal',()=>{
 for(const [rate,tier]of [[0,'normal'],[999.999,'normal'],[1000,'trending'],[9999.999,'trending'],[10000,'viral'],[1e9,'viral'],[null,'unknown'],[undefined,'unknown'],[NaN,'unknown'],[Infinity,'unknown'],[-1,'unknown'],['1000','unknown']])assert.equal(C.velocityTier(rate),tier,String(rate));
 const settings=C.sanitizeSettings({trending:5,viral:10});assert.equal(settings.trending,1000);assert.equal(settings.viral,10000);
});

test('compact hourly rates use lowercase k/m with one decimal and retain raw metric precision',()=>{
 for(const [value,text]of [[0,'0'],[950,'950'],[1000,'1k'],[1200,'1.2k'],[32200,'32.2k'],[99900,'99.9k'],[999950,'1m'],[1200000,'1.2m'],[32200000,'32.2m'],[null,'—'],[NaN,'—'],[Infinity,'—'],[-1,'—']])assert.equal(C.formatRate(value),text,String(value));
 const raw=32201.234;assert.equal(C.formatRate(raw),'32.2k');assert.equal(raw,32201.234);
});
