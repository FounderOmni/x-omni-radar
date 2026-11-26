/* Serialized by background.js. Explicit saves persist text; metric history is
 * numeric/session-only. Watch alerts cover loaded pages, never background X scans. */
(function(root,factory){const api=factory();if(typeof module==='object'&&module.exports)module.exports=api;else root.XSignalWorkspaceWorker=api;})(typeof globalThis!=='undefined'?globalThis:this,function(){
 'use strict';
 function create({chrome,F,isXSender}){
  const KEY='radarWorkspace',METRICS='radarMetricHistory';let listening=false;
  const trusted=sender=>sender.id===chrome.runtime.id&&(isXSender(sender)||String(sender.url||'').startsWith('chrome-extension://'+chrome.runtime.id+'/'));
  const load=async()=>F.workspace((await chrome.storage.local.get(KEY))[KEY]);
  const publicState=s=>({...s,seen:[]});
  async function metricCache(now=Date.now()){
   const raw=(await chrome.storage.session.get(METRICS))[METRICS]||{};
   return Object.fromEntries(Object.entries(raw).filter(([id,v])=>/^\d{1,25}$/.test(id)&&v&&v.seenAt>=now-30*60000&&v.seenAt<=now).slice(-200).map(([id,v])=>[id,{seenAt:v.seenAt,points:F.samples(v.points,now)}]));
  }
  async function notificationClick(id){if(!/^radar-post-\d{1,25}$/.test(id))return;const state=await load(),a=state.alerts.find(a=>'radar-post-'+a.post.id===id);if(a)await chrome.tabs.create({url:F.permalink(a.post)});}
  function setup(){if(!listening&&chrome.notifications?.onClicked){chrome.notifications.onClicked.addListener(id=>notificationClick(id).catch(()=>{}));listening=true;}}
  chrome.permissions?.onAdded?.addListener(setup);setup();
  async function handle(m,sender){
   if(!trusted(sender))return null;
   const now=Date.now(),state=await load();
   if(m.type==='workspace:get')return {state:publicState(state),metricHistory:await metricCache(now),limits:F.LIMITS};
   if(m.type==='workspace:clear-metrics'){if(!isXSender(sender)||!Array.isArray(m.ids)||m.ids.length>2500)return null;const cache=await metricCache(now);for(const id of m.ids)if(/^\d{1,25}$/.test(id))delete cache[id];await chrome.storage.session.set({[METRICS]:cache});return {state:publicState(state)};}
   let changed=false,notificationStatus=null,history=null,importResult=null;
   if(m.type==='workspace:import'){try{importResult=F.mergeBackup(state,m.backup);changed=importResult.added>0;}catch(e){return {error:e.message==='saved-limit'?'saved-limit':'invalid-backup'};}}
   else if(m.type==='workspace:save'){if(!F.safePost(m.post))return {error:'invalid-post'};if(!state.saved.some(x=>x.post.id===String(m.post.id))&&state.saved.length>=F.LIMITS.saved)return {error:'saved-limit'};F.saveItem(state,m.post,now);changed=true;}
   else if(m.type==='workspace:update'){
    const item=state.saved.find(x=>x.post.id===m.id);if(!item)return {error:'not-found'};
    item.note=typeof m.note==='string'?m.note.slice(0,1000):item.note;item.tags=m.tags===undefined?item.tags:F.tags(m.tags);item.updatedAt=now;changed=true;
   }else if(m.type==='workspace:remove'){
    const item=state.saved.find(x=>x.post.id===m.id);if(item){state.saved=state.saved.filter(x=>x!==item);state.trash=[{...item,deletedAt:now},...state.trash.filter(x=>x.post.id!==m.id)].slice(0,F.LIMITS.trash);changed=true;}
   }else if(m.type==='workspace:restore'){
    const item=state.trash.find(x=>x.post.id===m.id);if(!item)return {error:'not-found'};if(state.saved.length>=F.LIMITS.saved)return {error:'saved-limit'};
    if(!state.saved.some(x=>x.post.id===m.id)){const {deletedAt,...saved}=item;state.saved.unshift(saved);}state.trash=state.trash.filter(x=>x.post.id!==m.id);changed=true;
   }else if(m.type==='workspace:rule'){
    const rule=F.rule(m.rule);if(!rule)return {error:'invalid-rule'};if(!state.rules.some(r=>r.id===rule.id)&&state.rules.length>=F.LIMITS.rules)return {error:'rule-limit'};
    state.rules=[rule,...state.rules.filter(r=>r.id!==rule.id)];changed=true;
   }else if(m.type==='workspace:remove-rule'){state.rules=state.rules.filter(r=>r.id!==m.id);changed=true;}
   else if(m.type==='workspace:read-alerts'){for(const a of state.alerts)a.read=true;changed=true;}
   else if(m.type==='workspace:clear-alerts'){state.alerts=[];changed=true;}
   else if(m.type==='workspace:preset'){
    try{F.savePreset(state,m.preset);changed=true;}catch(e){return {error:e.message};}
   }else if(m.type==='workspace:remove-preset'){const p=state.presets.find(p=>p.id===m.id);if(p){state.presets=state.presets.filter(x=>x!==p);state.presetTrash=[p,...state.presetTrash.filter(x=>x.id!==p.id)].slice(0,5);changed=true;}}
   else if(m.type==='workspace:restore-preset'){const p=state.presetTrash.find(p=>p.id===m.id);if(!p)return {error:'invalid-preset'};try{F.savePreset(state,p);changed=true;}catch(e){return {error:e.message};}}
   else if(m.type==='workspace:observe'){
    if(!isXSender(sender)||!Array.isArray(m.posts)||m.posts.length>100)return null;
    const settings=(await chrome.storage.local.get('settings')).settings||{};if(settings.enabled===false)return null;
    history=await metricCache(now);let metricsChanged=false;
    const posts=m.posts.filter(p=>F.safePost(p)).map(p=>{
     const points=F.samples([...(history[p.id]?.points||[]),...F.samples(p.samples,now)],now);
     if(points.length&&JSON.stringify(points)!==JSON.stringify(history[p.id]?.points||[])){delete history[p.id];history[p.id]={seenAt:now,points};metricsChanged=true;}
     return {...F.safePost(p),samples:points};
    });
    history=Object.fromEntries(Object.entries(history).slice(-200));if(metricsChanged)await chrome.storage.session.set({[METRICS]:history});
    const before=JSON.stringify([state.seen,state.alerts]),added=F.batchAlerts(state,posts,now);changed=before!==JSON.stringify([state.seen,state.alerts]);
    // One desktop notification per minute, with a combined inbox entry count.
    // All matches still appear in the inbox, even if system delivery is muted.
    if(added.length&&settings.desktopAlerts===true){
     try{const allowed=await chrome.permissions.contains({permissions:['notifications']});if(!allowed)notificationStatus='permission-required';
      else {const last=(await chrome.storage.session.get('lastRadarNotification')).lastRadarNotification||0;
       if(now-last>=60000){setup();const first=added[0];await chrome.notifications.create('radar-post-'+first.post.id,{type:'basic',iconUrl:chrome.runtime.getURL('icons/icon128.png'),title:'X-Omni Radar',message:globalThis.XSignalI18n.t(settings.language,'watchMatch')+first.ruleNames.join(', ').slice(0,80)+(added.length>1?' · +'+(added.length-1):''),priority:0});await chrome.storage.session.set({lastRadarNotification:now});notificationStatus='sent';}
       else notificationStatus='cooldown';}
     }catch{notificationStatus='unavailable';}
    }
   }else return {error:'unknown-action'};
   if(changed)await chrome.storage.local.set({[KEY]:state});
   return {state:publicState(state),notificationStatus,...(importResult?{importResult}:{}),...(history?{metricHistory:Object.fromEntries(m.posts.filter(p=>p&&history[p.id]).map(p=>[p.id,history[p.id]]))}:{})};
  }
  return {handle};
 }
 return {create};
});
