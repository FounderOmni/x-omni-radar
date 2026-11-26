(function(root,factory){const api=factory();if(typeof module==='object'&&module.exports)module.exports=api;else root.XOmniUpdates=api;})(globalThis,function(){'use strict';
const key='radarUpdateState',valid=v=>typeof v==='string'&&/^\d{1,5}(?:\.\d{1,5}){0,3}$/.test(v)&&v.split('.').every(n=>Number(n)<=65535);
function compare(a,b){if(!valid(a)||!valid(b))return 0;const x=a.split('.').map(Number),y=b.split('.').map(Number);for(let i=0;i<4;i++){const d=(x[i]||0)-(y[i]||0);if(d)return Math.sign(d);}return 0;}
function create({chrome,now=Date.now,isXSender=()=>false}){
 const version=chrome.runtime.getManifest().version;
 async function state(){let info;try{info=await chrome.management?.getSelf();}catch{}const channel=info?.installType==='development'?'development':['normal','admin'].includes(info?.installType)?'automatic':'unknown';const saved=(await chrome.storage.local.get(key))[key]||{};return {version,channel,pendingVersion:valid(saved.pendingVersion)&&compare(saved.pendingVersion,version)>0?saved.pendingVersion:null,updated:valid(saved.lastVersion)&&saved.lastVersion===version&&saved.noticeSeen!==version,lastCheck:saved.lastCheck||null};}
 async function badge(s){try{await chrome.action?.setBadgeText({text:s.pendingVersion?'↑':''});await chrome.action?.setBadgeBackgroundColor({color:'#31644b'});await chrome.action?.setTitle({title:s.pendingVersion?'X-Omni Radar · Update v'+s.pendingVersion:s.updated?'X-Omni Radar · Updated to v'+version:'X-Omni Radar · FounderOmni'});}catch{}}
 async function installed(details){if(details.reason!=='update')return;const saved=(await chrome.storage.local.get(key))[key]||{};await chrome.storage.local.set({[key]:{...saved,pendingVersion:null,...(compare(version,details.previousVersion)>0?{lastVersion:version,noticeSeen:null}:{} )}});await badge(await state());}
 async function available(details){if(compare(details.version,version)<=0)return;const saved=(await chrome.storage.local.get(key))[key]||{};await chrome.storage.local.set({[key]:{...saved,pendingVersion:details.version}});await badge(await state());}
 async function handle(message,sender){let popup=false;try{const u=new URL(sender.url);popup=u.protocol==='chrome-extension:'&&u.host===chrome.runtime.id&&u.pathname==='/popup.html';}catch{}const content=isXSender(sender);if(sender.id!==chrome.runtime.id||sender.frameId!=null&&sender.frameId!==0||!popup&&!content||content&&!['updates:state','updates:open'].includes(message.type))return {error:'unsupported-sender'};let s=await state();
  if(message.type==='updates:open'){await chrome.tabs.create({url:chrome.runtime.getURL('popup.html#version-updates')});return {opened:true};}
  if(message.type==='updates:state')return s;
  if(message.type==='updates:dismiss'){const saved=(await chrome.storage.local.get(key))[key]||{};await chrome.storage.local.set({[key]:{...saved,noticeSeen:version}});const next=await state();await badge(next);return next;}
  if(message.type==='updates:manage'){await chrome.tabs.create({url:'chrome://extensions/?id='+chrome.runtime.id});return {opened:true};}
  if(message.type==='updates:check'){
   if(s.channel!=='automatic')return {...s,status:'unsupported'};
   if(s.lastCheck&&now()-s.lastCheck<60000)return {...s,status:'throttled'};
   const saved=(await chrome.storage.local.get(key))[key]||{};await chrome.storage.local.set({[key]:{...saved,lastCheck:now()}});
   try{const result=await chrome.runtime.requestUpdateCheck();if(result?.status==='update_available'&&valid(result.version))await available(result);return {...await state(),status:['no_update','update_available','throttled'].includes(result?.status)?result.status:'failed'};}catch{return {...await state(),status:'failed'};}
  }
  if(message.type==='updates:apply')return {...s,canApply:s.channel==='automatic'&&!!s.pendingVersion};
  return {error:'unsupported-action'};
 }
 return {state,handle,installed,available,refreshBadge:async()=>badge(await state())};
}
return {create,compare,valid};});
