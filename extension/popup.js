(() => {
  'use strict';
  const C = globalThis.XSignalCore, I = globalThis.XSignalI18n;
  for(const node of document.querySelectorAll('.velocity-tier'))node.querySelector('.velocity-mark').append(globalThis.XSignalIcons.create(document,node.dataset.tier));
  document.querySelector('.language-select-arrow').append(globalThis.XSignalIcons.create(document,'chevron'));
  let settings = {...C.DEFAULTS}, message = '';
  const status = document.getElementById('status'), t = key => I.t(settings.language, key);
  const languageSelect=document.getElementById('language');languageSelect.replaceChildren(...I.languageOptions().map(([value,key])=>{const o=document.createElement('option');o.value=value;if(I.has(key))o.dataset.i18n=key;o.textContent=I.t(settings.language,key);return o;}));
  function render() {
    I.apply(document, settings.language);for(const node of document.querySelectorAll('[data-release-copy]'))node.textContent=globalThis.XOmniReleaseCopy.text(I.resolve(settings.language),node.dataset.releaseCopy);document.getElementById('spotlight-join').textContent=globalThis.XOmniSpotlightCopy.get(I.resolve(settings.language)).join;document.body.dataset.theme=settings.theme;document.querySelector('.version').textContent='v'+chrome.runtime.getManifest().version;
    document.getElementById('language').value = settings.language;
    for (const key of ['enabled', 'panelOpen', 'badges','desktopAlerts']) document.getElementById(key).checked = settings[key];
    status.textContent = t(message);
  }
  async function persist(patch) {
    try {
      const current = await chrome.storage.local.get('settings');
      settings = C.sanitizeSettings({...current.settings, ...patch});
      await chrome.storage.local.set({settings}); message = '已保存，打开的 X 页面会自动更新。';
    } catch {message = '保存失败，请重新打开扩展。';}
    render();
  }
  chrome.storage.local.get('settings').then(result => {
    settings = C.sanitizeSettings(result.settings); render();
  }).catch(() => {message = '设置读取失败，请重新打开扩展。'; render();});
  chrome.storage.onChanged.addListener((changes, area) => {if(area==='local'&&changes.settings){settings=C.sanitizeSettings(changes.settings.newValue);render();}});
  window.addEventListener('languagechange',render);
  for (const key of ['enabled', 'panelOpen', 'badges']) document.getElementById(key).addEventListener('change', event => persist({[key]: event.target.checked}));
  document.getElementById('desktopAlerts').addEventListener('change',async event=>{
    if(!event.target.checked){await persist({desktopAlerts:false});return;}
    try{const allowed=await chrome.permissions.request({permissions:['notifications']});if(allowed)await persist({desktopAlerts:true});else{message='未获得通知许可，匹配仍会显示在提醒箱。';await persist({desktopAlerts:false});message='未获得通知许可，匹配仍会显示在提醒箱。';render();}}catch{await persist({desktopAlerts:false});message='系统通知不可用，匹配仍会显示在提醒箱。';render();}
  });
  document.getElementById('language').addEventListener('change',event=>persist({language:event.target.value}));
  document.getElementById('show-panel').addEventListener('click',async()=>{
    await persist({enabled:true,panelOpen:true});
    try{const [tab]=await chrome.tabs.query({active:true,currentWindow:true});if(!tab?.id)throw Error();const shown=await chrome.tabs.sendMessage(tab.id,{type:'ui:show'});if(!shown?.shown)throw Error();message='已在当前页面显示雷达。';}
    catch{message='请在 X 页面打开这个设置，再点击显示雷达。';}
    render();
  });
  render();
})();
