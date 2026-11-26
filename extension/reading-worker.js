/* Read marks: post IDs and timestamps in this browser session only. */
(function(root,factory){const api=factory();if(typeof module==='object'&&module.exports)module.exports=api;else root.XOmniReading=api;})(globalThis,function(){'use strict';
 const KEY='radarReadPosts',LIMIT=2000,id=v=>typeof v==='string'&&/^\d{1,25}$/.test(v);
 function clean(raw={},now=Date.now()){return Object.fromEntries(Object.entries(raw).filter(([k,v])=>id(k)&&Number.isFinite(v)&&v>=0&&v<=now).sort((a,b)=>b[1]-a[1]).slice(0,LIMIT));}
 function create({chrome,isXSender,now=Date.now}){const peers=new Map();
 async function publish(ids){if(!chrome.tabs?.sendMessage)return;await Promise.all([...peers].map(async([key,peer])=>{try{await chrome.tabs.sendMessage(peer.tabId,{type:'reading:changed',ids},peer.documentId?{documentId:peer.documentId}:{});}catch{peers.delete(key);}}));}
 return {handle:async(m,sender)=>{
  if(sender.id!==chrome.runtime.id||!isXSender(sender))return {error:'unsupported-sender'};
  if(Number.isInteger(sender.tab?.id)){const key=sender.tab.id+':'+(sender.documentId||'');peers.delete(key);peers.set(key,{tabId:sender.tab.id,documentId:sender.documentId});while(peers.size>50)peers.delete(peers.keys().next().value);}
  const state=clean((await chrome.storage.session.get(KEY))[KEY]||{},now());
  if(m.type==='reading:get')return {ids:Object.keys(state)};
  if(m.type==='reading:clear'){await chrome.storage.session.set({[KEY]:{}});await publish([]);return {ids:[]};}
  if(m.type!=='reading:mark'||!id(m.id)||typeof m.read!=='boolean')return {error:'invalid-mark'};
  if(m.read)state[m.id]=now();else delete state[m.id];const next=clean(state,now()),ids=Object.keys(next);await chrome.storage.session.set({[KEY]:next});await publish(ids);return {ids};
 }};}
 return {KEY,LIMIT,clean,create};
});
