/* Four local discovery modes. No account collection, inference or scheduled X requests. */
importScripts('onboarding.js','referral.js','core.js','discovery.js','locale-packs.js','i18n.js','workspace-worker.js','spotlight-worker.js','update-state.js','identity-model.js','identity-worker.js','reading-worker.js');
let chain=Promise.resolve();
const serial=fn=>{const next=chain.then(fn);chain=next.catch(()=>{});return next;};
function xSender(sender){try{const u=new URL(sender.url);return sender.frameId===0&&u.protocol==='https:'&&['x.com','twitter.com'].includes(u.hostname)&&!/^\/(compose|messages|i\/chat|i\/grok|settings|i\/flow|login|logout|account\/access)(\/|$)/.test(u.pathname);}catch{return false;}}
const spotlightWorker=globalThis.XOmniSpotlightWorker.create({chrome,fetch:(...args)=>globalThis.fetch(...args),isXSender:xSender});
const workspaceWorker=globalThis.XSignalWorkspaceWorker.create({chrome,F:globalThis.XSignalDiscovery,isXSender:xSender});
chrome.runtime.onMessage.addListener((message,sender,respond)=>{
 if(!message||typeof message.type!=='string'||!message.type.startsWith('workspace:'))return false;
 serial(()=>workspaceWorker.handle(message,sender)).then(respond,()=>respond({error:'internal-error'}));return true;
});
chrome.runtime.onMessage.addListener((message,sender,respond)=>{if(!message?.type?.startsWith('spotlight:'))return false;spotlightWorker.handle(message,sender).then(respond,()=>respond({error:'spotlight-unavailable'}));return true;});
// Discard only obsolete session summaries, never the saved library or watch rules.
chrome.runtime.onInstalled?.addListener(()=>{chrome.storage.session.remove(['collectionJob','analysisSummaries']).catch(()=>{});});

const updates=globalThis.XOmniUpdates.create({chrome,isXSender:xSender});
void updates.refreshBadge().catch(()=>{});
chrome.runtime.onUpdateAvailable?.addListener(details=>{void updates.available(details).catch(()=>{});});
chrome.runtime.onInstalled?.addListener(details=>{void updates.installed(details).catch(()=>{});});
chrome.runtime.onMessage.addListener((message,sender,respond)=>{if(!message?.type?.startsWith('updates:'))return false;updates.handle(message,sender).then(respond,()=>respond({error:'update-unavailable'}));return true;});

const identityWorker=globalThis.XOmniIdentityWorker.create({chrome,model:globalThis.XOmniIdentity,isXSender:xSender});
chrome.runtime.onMessage.addListener((message,sender,respond)=>{if(!message?.type?.startsWith('identity:'))return false;identityWorker.handle(message,sender).then(respond,()=>respond({error:'identity-unavailable'}));return true;});
chrome.runtime.onInstalled?.addListener(()=>{void chrome.storage.session.remove(['radarIdentityCache','radarIdentityTargets']).catch(()=>{});});

const readingWorker=globalThis.XOmniReading.create({chrome,isXSender:xSender});
chrome.runtime.onMessage.addListener((message,sender,respond)=>{if(!message?.type?.startsWith('reading:'))return false;serial(()=>readingWorker.handle(message,sender)).then(respond,()=>respond({error:'reading-unavailable'}));return true;});

const welcome=globalThis.FounderOmniWelcome.create({chrome,product:'radar'});
chrome.runtime.onInstalled?.addListener(details=>{void welcome.installed(details).catch(()=>{});});
