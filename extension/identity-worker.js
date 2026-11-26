(function(root,factory){const api=factory();if(typeof module==='object'&&module.exports)module.exports=api;else root.XOmniIdentityWorker=api;})(globalThis,function(){'use strict';
function create({chrome,model:M,isXSender,now=Date.now}){const CACHE='radarIdentityCache',TARGETS='radarIdentityTargets';let queue=Promise.resolve();
 async function handle(m,sender){if(sender.id!==chrome.runtime.id||!isXSender(sender))return {error:'unsupported-sender'};const settings=(await chrome.storage.local.get('settings')).settings||{};if(settings.enabled===false)return {records:{},targets:[]};const stamp=now(),stored=await chrome.storage.session.get([CACHE,TARGETS]),targets=Object.fromEntries(Object.entries(stored[TARGETS]||{}).filter(([h,at])=>M.handle(h)===h&&Number.isFinite(at)&&at<=stamp&&stamp-at<M.TTL).slice(-50));let cache=Object.fromEntries(Object.entries(stored[CACHE]||{}).filter(([h,r])=>h===M.handle(h)&&M.view(r,stamp)).slice(-M.LIMIT));
  if(m.type==='identity:get'){if(!Array.isArray(m.handles)||m.handles.length>4)return {error:'invalid-handles'};for(const raw of m.handles){const h=M.handle(raw);if(h){delete targets[h];targets[h]=stamp;}}const bounded=Object.fromEntries(Object.entries(targets).slice(-50));await chrome.storage.session.set({[CACHE]:cache,[TARGETS]:bounded});return {records:Object.fromEntries(m.handles.map(M.handle).filter(Boolean).map(h=>[h,M.view(cache[h],stamp)]).filter(([,r])=>r)),targets:Object.keys(bounded)};}
  if(m.type==='identity:targets')return {records:{},targets:Object.keys(targets)};
  if(m.type!=='identity:observe'||!Array.isArray(m.records)||m.records.length>50)return {error:'invalid-observation'};
  const accepted={};for(const raw of m.records){const h=M.handle(raw?.handle);if(!h||!Object.hasOwn(targets,h))continue;const merged=M.merge(cache[h],raw,stamp);if(merged){delete cache[h];cache[h]=merged;accepted[h]=M.view(merged,stamp);}}
  cache=Object.fromEntries(Object.entries(cache).slice(-M.LIMIT));await chrome.storage.session.set({[CACHE]:cache,[TARGETS]:targets});return {records:accepted,targets:Object.keys(targets)};
 }
 return {handle:(m,sender)=>{const next=queue.then(()=>handle(m,sender));queue=next.catch(()=>{});return next;}};
}
return {create};});
