/* Local discovery, explicit saved items and loaded-page watch rules. */
(function(root,factory){const api=factory(typeof module==='object'&&module.exports?require('./core.js'):root.XSignalCore);if(typeof module==='object'&&module.exports)module.exports=api;else root.XSignalDiscovery=api;})(typeof globalThis!=='undefined'?globalThis:this,function(C){
 'use strict';
 const HOUR=3600000,LIMITS=Object.freeze({saved:300,trash:20,rules:40,alerts:200,seen:2000,presets:20});
 const str=(v,n=256)=>typeof v==='string'?v.slice(0,n):'';
 const num=(v,fallback=0,min=0,max=1e12)=>Number.isFinite(v)?Math.max(min,Math.min(max,v)):fallback;
 const timestamp=v=>num(v,0,0,8640000000000000);
 const canon=v=>str(v,16000).normalize('NFKC').toLowerCase().replace(/[\p{P}\p{S}\s]+/gu,' ').trim();
 const keywordParts=q=>[...new Map(str(q).split(/[,，;；\n]/).map(t=>t.trim()).filter(t=>canon(t)).map(t=>[canon(t),t])).values()].slice(0,10);
 const terms=q=>keywordParts(q).map(canon);
 function hasTerm(text,term){const t=canon(text);return /\p{Script=Han}/u.test(term)?t.includes(term):(' '+t+' ').includes(' '+term+' ');}
 const query=(text,q)=>!terms(q).length||terms(q).some(term=>hasTerm(text,term));
 function language(v){return typeof v==='string'&&/^[a-z]{2,3}(?:-[a-z0-9]{2,8})?$/i.test(v)&&v!=='und'?v.toLowerCase():null;}
  function domType(article,url){
    const none={kind:'unknown'};
    const mainTime=a=>[...a.querySelectorAll('a[href*="/status/"] time')].find(n=>!n.closest('[data-testid="quoteTweet"]'));
    const time=mainTime(article),match=time?.closest('a')?.getAttribute('href')?.match(/^\/(\w+)\/status\/(\d+)/);
    if(!match)return none;
    let path;try{path=new URL(url).pathname.toLowerCase().replace(/\/$/,'');}catch{return none;}
    if(!new RegExp('^/'+match[1].toLowerCase()+'(?:/with_replies)?$').test(path))return none;
    // A visible connector above the avatar, joined to the preceding article,
    // establishes a reply in X's profile thread layout. No @word/text inference.
    const avatar=article.querySelector('[data-testid="Tweet-User-Avatar"]');
    const head=avatar?.parentElement?.parentElement?.previousElementSibling;
    const ar=article.getBoundingClientRect(),av=avatar?.getBoundingClientRect();
    const topLine=av&&head&&[...head.querySelectorAll('div')].map(n=>n.getBoundingClientRect()).find(r=>r.width>=1&&r.width<=3&&r.height>=5&&Math.abs(r.top-ar.top)<=3&&Math.abs(r.left+r.width/2-av.left-av.width/2)<=4);
    if(topLine){
      const previous=article.closest('[data-testid="cellInnerDiv"]')?.previousElementSibling?.querySelector('article[data-testid="tweet"]'),pt=previous&&mainTime(previous),parent=pt?.closest('a')?.getAttribute('href')?.match(/\/status\/(\d+)$/);
      const pa=previous?.querySelector('[data-testid="Tweet-User-Avatar"]');
      const joined=pa&&[...pa.parentElement.querySelectorAll('div')].map(n=>n.getBoundingClientRect()).some(r=>r.width>=1&&r.width<=3&&r.height>=5&&Math.abs(r.left-topLine.left)<=4&&Math.abs(r.bottom-ar.top)<=5);
      return joined&&parent&&Date.parse(pt.dateTime)<=Date.parse(time.dateTime)?{kind:'reply',replyTo:parent[1]}:none;
    }
    // The dedicated Posts tab excludes sent replies, apart from connected threads.
    // Social-context rows (including reposts) stay unknown without network metadata.
    const selected=article.ownerDocument.querySelector('[role="tab"][aria-selected="true"]');
    return !path.endsWith('/with_replies')&&selected?.getAttribute('href')?.toLowerCase().replace(/\/$/,'')===path&&!article.querySelector('[data-testid="socialContext"]')?{kind:article.querySelector('[data-testid="quoteTweet"]')?'quote':'post'}:none;
  }
 function samples(raw,now=Date.now()){
  const rows=(Array.isArray(raw)?raw:[]).filter(s=>Number.isFinite(s?.at)&&Number.isFinite(s.views)&&s.at<=now&&s.at>=now-30*60000&&s.views>=0).sort((a,b)=>a.at-b.at);
  let out=[];for(const s of rows){if(out.at(-1)?.at===s.at)continue;if(out.at(-1)?.views>s.views)out=[];out.push({at:s.at,views:s.views});}return out.slice(-120);
 }
 function growth(post,now=Date.now()){
  const points=samples(post.samples,now),last=points.at(-1),fresh=last&&now-last.at<=5*60000;
  const out={status:!last?'pending':!fresh?'stale':'pending',points,rate:null,delta:null,minutes:null,direction:'pending',previousRate:null};
  if(!fresh)return out;
  const first=points.find(p=>last.at-p.at>=60000);
  if(!first)return out;
  out.status='ready';out.minutes=(last.at-first.at)/60000;out.delta=last.views-first.views;out.rate=out.delta*HOUR/(last.at-first.at);
  const mid=[...points].reverse().find(p=>last.at-p.at>=60000),before=mid&&[...points].reverse().find(p=>mid.at-p.at>=60000);
  if(before){const older=(mid.views-before.views)*HOUR/(mid.at-before.at),recent=(last.views-mid.views)*HOUR/(last.at-mid.at);out.previousRate=older;
   out.direction=recent>older*1.25&&recent-older>=20?'accelerating':recent<older*.75&&older-recent>=20?'slowing':'steady';}
  return out;
 }
 function matches(post,settings){
  const followers=post.author?.followers;
  if(settings.followerMin>0||settings.followerMax>0||settings.minViewsPerFollower>0){
   if(!Number.isFinite(followers)||followers<0)return false;
   if(settings.followerMin>0&&followers<settings.followerMin||settings.followerMax>0&&followers>settings.followerMax)return false;
   if(settings.minViewsPerFollower>0&&(!(followers>0)||!Number.isFinite(post.metrics?.views)||post.metrics.views/followers<settings.minViewsPerFollower))return false;
  }

  if(!query(post.text,settings.includeKeywords))return false;
  if(terms(settings.excludeKeywords).some(t=>hasTerm(post.text,t)))return false;
  const lang=language(post.language);
  if(settings.contentLanguage==='en'&&!lang?.startsWith('en'))return false;
  if(settings.contentLanguage==='zh'&&!lang?.startsWith('zh'))return false;
  if(settings.contentLanguage==='other'&&(!lang||lang.startsWith('en')||lang.startsWith('zh')))return false;
  if(settings.contentLanguage&&!['any','en','zh','other'].includes(settings.contentLanguage)&&!(lang===settings.contentLanguage||lang?.startsWith(settings.contentLanguage+'-')))return false;
  const type=settings.contentType||'any',m=post.media||{};
  return type==='any'||type==='text'&&m.image===false&&m.video===false&&m.link===false||['image','video','link'].includes(type)&&m[type]===true;
 }
 function opportunity(post,settings,now=Date.now()){
  const age=Number.isFinite(post.createdAt)?(now-post.createdAt)/HOUR:null;
  if(age==null||age<2/60||age>settings.opportunityHours||post.kind==='reply'||post.kind==='repost')return null;
  const replies=post.metrics?.replies;if(!Number.isFinite(replies)||replies>settings.opportunityReplies)return null;
  const g=growth(post,now),basis=settings.opportunityMetric==='observed'?'observed':'average';
  const rate=basis==='observed'?g.rate:Number.isFinite(post.metrics?.views)?post.metrics.views/age:null;
  if(rate==null||rate<settings.opportunityRate)return null;
  return {rate,basis,age,replies,growth:g};
 }
 function safePost(p){
  if(!p||!/^\d{1,25}$/.test(String(p.id))||!/^\w{1,30}$/.test(p.author?.handle||''))return null;
  return {id:String(p.id),text:str(p.text,4000),truncated:p.truncated===true||str(p.text,16000).length>4000,createdAt:Number.isFinite(p.createdAt)?p.createdAt:null,author:{handle:p.author.handle,name:str(p.author.name,100)},kind:['post','reply','quote','repost'].includes(p.kind)?p.kind:'unknown',language:language(p.language),media:Object.fromEntries(['image','video','link'].map(k=>[k,typeof p.media?.[k]==='boolean'?p.media[k]:null])),metrics:Object.fromEntries(['views','likes','reposts','replies','quotes','bookmarks'].map(k=>[k,Number.isFinite(p.metrics?.[k])?num(p.metrics[k]):null]))};
 }
 const permalink=p=>'https://x.com/'+p.author.handle+'/status/'+p.id;
 function exactCount(raw){const s=str(raw,200).trim();if(/\d[\d.,\s]*\s*[kmb万萬亿億千]/i.test(s))return null;const token=s.match(/\d[\d.,\s]*/)?.[0]?.trim();if(!token||!(/^(?:\d+|\d{1,3}(?:[,\.\s]\d{3})+)$/.test(token)))return null;const n=Number(token.replace(/[,.\s]/g,''));return Number.isSafeInteger(n)&&n<=1e12?n:null;}
 const tags=v=>[...new Set((Array.isArray(v)?v:str(v,500).split(/[,，]/)).map(x=>str(x,24).trim()).filter(Boolean))].slice(0,10);
 function rule(r){
  if(!r||!['account','keyword'].includes(r.type)||!/^[a-zA-Z0-9_-]{1,80}$/.test(r.id||''))return null;
  const value=str(r.value,256).trim().replace(r.type==='account'?/^@/:/$^/,'');
  if(r.type==='account'?!/^\w{1,30}$/.test(value):!terms(value).length)return null;
  return {id:r.id,name:str(r.name,60)||value,type:r.type,value,enabled:r.enabled!==false,minRate:num(r.minRate,0,0,100000000),metric:r.metric==='observed'?'observed':'average',maxAgeHours:num(r.maxAgeHours,24,1,168)};
 }
 const FILTER_KEYS=Object.freeze(['scope','sort','maxAgeHours','includeKeywords','excludeKeywords','contentLanguage','contentType','opportunityHours','opportunityReplies','opportunityRate','opportunityMetric','followerMin','followerMax','minViewsPerFollower','minRate','maxPerAuthor','hideRead']);
 function filterSnapshot(input={}){const s=C.sanitizeSettings(input);return Object.fromEntries(FILTER_KEYS.map(k=>[k,k==='includeKeywords'||k==='excludeKeywords'?keywordParts(s[k]).join('; '):s[k]]));}
 function filterSignature(input){const s=filterSnapshot(input);for(const k of ['includeKeywords','excludeKeywords'])s[k]=terms(s[k]).sort();return JSON.stringify(s);}
 function starterPresets(){
  const row=(id,name,nameKey,patch={},view='posts')=>({id:'builtin_'+id,name,nameKey,builtin:true,view,filters:filterSnapshot(patch)});
  return [row('all','All posts · 48h','presetAll'),row('small','Small-account discoveries','presetSmall',{maxAgeHours:24,followerMax:10000,minViewsPerFollower:2,minRate:100,maxPerAuthor:1}),row('rising','Rising now','presetRising',{maxAgeHours:6,minRate:1000,maxPerAuthor:2}),row('replies','Reply opportunities','presetReplies',{maxAgeHours:24,maxPerAuthor:1},'opportunities'),row('unread','Unread & diverse','presetUnread',{maxAgeHours:24,hideRead:true,maxPerAuthor:1})];
 }
 function filterRanks(rows,settings,readIds=new Set(),view='posts'){
  const counts=new Map();return rows.filter(r=>{
   if(settings.hideRead&&readIds.has(r.post.id))return false;
   const rate=view==='opportunities'?r.opportunity?.rate:settings.sort==='observed'?r.viral.observed:r.viral.average;
   if(settings.minRate>0&&(!Number.isFinite(rate)||rate<settings.minRate))return false;
   const h=r.post.author.handle.toLowerCase(),count=counts.get(h)||0;
   if(settings.maxPerAuthor>0&&count>=settings.maxPerAuthor)return false;counts.set(h,count+1);return true;
  });
 }
 function auditRanks(rows,settings,readIds=new Set(),view='posts'){
  const out={inWindow:rows.length,knownFollowers:rows.filter(r=>Number.isFinite(r.post.author?.followers)).length,followers:0,ratio:0,rate:0,other:0,matched:0},counts=new Map();
  for(const r of rows){const p=r.post,f=p.author?.followers,requires=settings.followerMin>0||settings.followerMax>0||settings.minViewsPerFollower>0;
   if(requires&&(!Number.isFinite(f)||f<0||settings.followerMin>0&&f<settings.followerMin||settings.followerMax>0&&f>settings.followerMax)){out.followers++;continue;}
   if(settings.minViewsPerFollower>0&&(!(f>0)||!Number.isFinite(p.metrics?.views)||p.metrics.views/f<settings.minViewsPerFollower)){out.ratio++;continue;}
   if(!matches(p,settings)||view==='opportunities'&&!r.opportunity||settings.hideRead&&readIds.has(p.id)){out.other++;continue;}
   const rate=view==='opportunities'?r.opportunity?.rate:settings.sort==='observed'?r.viral.observed:r.viral.average;
   if(settings.minRate>0&&(!Number.isFinite(rate)||rate<settings.minRate)){out.rate++;continue;}
   const h=p.author.handle.toLowerCase(),n=counts.get(h)||0;if(settings.maxPerAuthor>0&&n>=settings.maxPerAuthor){out.other++;continue;}counts.set(h,n+1);out.matched++;
  }return out;
 }
 function preset(raw){if(!raw||!/^[a-zA-Z0-9_-]{1,80}$/.test(raw.id||'')||typeof raw.name!=='string'||!raw.name.trim()||!raw.filters||typeof raw.filters!=='object'||Array.isArray(raw.filters))return null;return {id:raw.id,name:raw.name.trim().slice(0,40),view:raw.view==='opportunities'?'opportunities':'posts',filters:filterSnapshot(raw.filters)};}
 function savePreset(state,raw){const p=preset(raw);if(!p)throw Error('invalid-preset');if(!state.presets.some(x=>x.id===p.id)&&state.presets.length>=LIMITS.presets)throw Error('preset-limit');if(state.presets.some(x=>x.id!==p.id&&x.name.normalize('NFKC').toLowerCase()===p.name.normalize('NFKC').toLowerCase()))throw Error('preset-name');state.presets=[p,...state.presets.filter(x=>x.id!==p.id)];state.presetTrash=state.presetTrash.filter(x=>x.id!==p.id);return p;}
 function workspace(raw={}){
  const saved=[],seenIds=new Set();for(const item of Array.isArray(raw.saved)?raw.saved:[]){const p=safePost(item.post);if(!p||seenIds.has(p.id))continue;seenIds.add(p.id);saved.push({post:p,savedAt:timestamp(item.savedAt),updatedAt:timestamp(item.updatedAt),note:str(item.note,1000),tags:tags(item.tags)});if(saved.length>=LIMITS.saved)break;}
  const rules=[...new Map((Array.isArray(raw.rules)?raw.rules:[]).map(rule).filter(Boolean).map(r=>[r.id,r])).values()].slice(0,LIMITS.rules);
  const alerts=(Array.isArray(raw.alerts)?raw.alerts:[]).filter(a=>safePost(a.post)).slice(0,LIMITS.alerts).map(a=>({post:{...safePost(a.post),text:str(a.post.text,280)},at:timestamp(a.at),ruleNames:(Array.isArray(a.ruleNames)?a.ruleNames:[]).map(x=>str(x,60)).slice(0,10),rate:Number.isFinite(a.rate)?num(a.rate):null,metric:a.metric==='observed'?'observed':'average',read:a.read===true}));
  const seen=(Array.isArray(raw.seen)?raw.seen:[]).filter(v=>typeof v?.key==='string'&&v.key.length<=500&&Number.isFinite(v.at)).slice(-LIMITS.seen).map(v=>({key:v.key,at:v.at}));
  const trash=(Array.isArray(raw.trash)?raw.trash:[]).filter(v=>safePost(v.post)).slice(0,LIMITS.trash).map(v=>({post:safePost(v.post),note:str(v.note,1000),tags:tags(v.tags),savedAt:timestamp(v.savedAt),updatedAt:timestamp(v.updatedAt),deletedAt:timestamp(v.deletedAt)}));
  const presets=[...new Map((Array.isArray(raw.presets)?raw.presets:[]).map(preset).filter(Boolean).map(p=>[p.id,p])).values()].slice(0,LIMITS.presets);
  const presetTrash=(Array.isArray(raw.presetTrash)?raw.presetTrash:[]).map(preset).filter(Boolean).slice(0,5);
  return {version:1,saved,rules,alerts,seen,trash,presets,presetTrash};
 }
 function saveItem(state,raw,now=Date.now()){
  const p=safePost(raw);if(!p)throw Error('invalid-post');const old=state.saved.find(s=>s.post.id===p.id);
  if(!old&&state.saved.length>=LIMITS.saved)throw Error('saved-limit');
  if(old)return state;
  state.saved.unshift({post:p,savedAt:now,updatedAt:now,note:'',tags:[]});state.trash=state.trash.filter(s=>s.post.id!==p.id);return state;
 }
 function batchAlerts(state,posts,now=Date.now()){
  state.seen=state.seen.filter(x=>x.at>=now-14*24*HOUR&&x.at<=now);const known=new Set(state.seen.map(x=>x.key)),newAlerts=[];
  for(const raw of posts){const p=safePost(raw);if(!p||p.createdAt==null||p.createdAt>now)continue;const matched=[];let rate=null,metric='average';
   for(const r of state.rules){if(!r.enabled||(now-p.createdAt)/HOUR>r.maxAgeHours)continue;if(r.type==='account'?p.author.handle.toLowerCase()!==r.value.toLowerCase():!query(p.text,r.value))continue;
    const g=r.metric==='observed'?growth(raw,now):null;const v=r.metric==='observed'?g.rate:(now-p.createdAt>=120000&&p.metrics.views!=null?p.metrics.views*HOUR/(now-p.createdAt):null);
    if(r.minRate>0&&(v==null||v<r.minRate))continue;
    const key=JSON.stringify([r.id,r.type,r.value.toLowerCase(),r.metric,r.minRate,r.maxAgeHours,p.id]);if(known.has(key))continue;known.add(key);state.seen.push({key,at:now});matched.push(r.name);rate=v;metric=r.metric;
   }
   if(!matched.length)continue;const old=state.alerts.find(a=>a.post.id===p.id);
   if(old){old.ruleNames=[...new Set([...old.ruleNames,...matched])].slice(0,10);continue;}
   const alert={post:{...p,text:p.text.slice(0,280),truncated:p.truncated||p.text.length>280},at:now,ruleNames:matched,rate,metric,read:false};state.alerts.unshift(alert);newAlerts.push(alert);
  }
  state.alerts=state.alerts.slice(0,LIMITS.alerts);state.seen=state.seen.slice(-LIMITS.seen);return newAlerts;
 }
 function exported(items,format='json'){
  if(format==='json')return JSON.stringify({product:'X-Omni Radar',version:1,scope:'Explicitly saved loaded text; local snapshot',items},null,2);
  if(format==='md')return items.map(s=>'## @'+s.post.author.handle+'\n\n'+permalink(s.post)+'\n\n'+s.post.text.replace(/[<>]/g,c=>c==='<'?'&lt;':'&gt;')+'\n\nTags: '+s.tags.join(', ')+'\n\n'+s.note).join('\n\n---\n\n');
  const cell=v=>{let s=String(v??'');if(/^[\s]*[=+@-]/.test(s)||/^[\t\r]/.test(s))s="'"+s;return '"'+s.replace(/"/g,'""')+'"';};
  return '\uFEFF'+[['URL','Author','Text','Tags','Notes','Saved at'],...items.map(s=>[permalink(s.post),s.post.author.handle,s.post.text,s.tags.join(', '),s.note,new Date(s.savedAt).toISOString()])].map(row=>row.map(cell).join(',')).join('\r\n');
 }
 function mergeBackup(state,backup){
  if(!backup||backup.product!=='X-Omni Radar'||backup.version!==1||!Array.isArray(backup.items)||backup.items.length>LIMITS.saved)throw Error('invalid-backup');
  if(backup.items.some(x=>!x||!safePost(x.post)||typeof x.note!=='string'||!Array.isArray(x.tags)||!Number.isFinite(x.savedAt)))throw Error('invalid-backup');
  const incoming=workspace({saved:backup.items}).saved,known=new Set(state.saved.map(x=>x.post.id)),added=incoming.filter(x=>!known.has(x.post.id));
  if(state.saved.length+added.length>LIMITS.saved)throw Error('saved-limit');
  state.saved=[...state.saved,...added];const restored=new Set(added.map(x=>x.post.id));state.trash=state.trash.filter(x=>!restored.has(x.post.id));
  return {added:added.length,duplicates:backup.items.length-added.length};
 }
 return {LIMITS,FILTER_KEYS,starterPresets,filterRanks,auditRanks,filterSnapshot,filterSignature,preset,savePreset,keywordParts,domType,terms,query,language,samples,growth,matches,opportunity,safePost,permalink,exactCount,tags,rule,workspace,saveItem,batchAlerts,exported,mergeBackup};
});
