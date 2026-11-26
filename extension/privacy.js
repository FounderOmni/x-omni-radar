(() => {
  'use strict';
  const C=globalThis.XSignalCore,I=globalThis.XSignalI18n;
  let settings={...C.DEFAULTS};
  const copy=[...document.querySelectorAll('[data-copy]')].map(node=>({node,zh:node.textContent,en:node.dataset.en}));
  const select=document.querySelector('#language');select.replaceChildren(...I.languageOptions().map(([value,key])=>{const o=document.createElement('option');o.value=value;if(I.has(key))o.dataset.i18n=key;o.textContent=I.t(settings.language,key);return o;}));const policyNote=document.createElement('p');policyNote.className='date';select.closest('label').after(policyNote);
  function render(){const locale=I.resolve(settings.language);I.apply(document,settings.language);for(const item of copy){item.node.textContent=locale==='zh-CN'?item.zh:item.en;item.node.lang=locale==='zh-CN'?'zh-CN':'en';}select.value=settings.language;policyNote.textContent=['en','zh-CN'].includes(locale)?'':I.t(settings.language,'隐私政策目前提供英文与简体中文。');document.title=locale==='zh-CN'?'X-Omni Radar · 隐私与方法':'X-Omni Radar · Privacy and methods';}
  if(globalThis.chrome?.storage){chrome.storage.local.get('settings').then(r=>{settings=C.sanitizeSettings(r.settings);render();});chrome.storage.onChanged.addListener((changes,area)=>{if(area==='local'&&changes.settings){settings=C.sanitizeSettings(changes.settings.newValue);render();}});}
  select.addEventListener('change',async()=>{const current=globalThis.chrome?.storage?await chrome.storage.local.get('settings'):null;settings=C.sanitizeSettings({...current?.settings,...(!current?settings:{}),language:select.value});render();if(globalThis.chrome?.storage)await chrome.storage.local.set({settings});});
  window.addEventListener('languagechange',render);render();
})();
