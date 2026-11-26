/* Built-in starters plus named local filter snapshots. Names are text only. */
(function(root){'use strict';root.XSignalPresetsUI={create({el,button,icon,t,state,settings,currentView,apply,action,saveSettings,openFilters}){
 const F=root.XSignalDiscovery,copy=k=>root.XOmniReleaseCopy?.text(root.XSignalI18n.resolve(settings().language),k)||k;
 const starters=()=>F.starterPresets().map(p=>({...p,name:copy(p.nameKey)})),find=id=>state().presets.find(p=>p.id===id)||starters().find(p=>p.id===id);
 const bar=el('div','preset-bar'),label=el('span','preset-label','筛选预设'),select=el('select','preset-select'),applyButton=button('','preset-tool',()=>applySelected(),'应用预设'),saveButton=button('','preset-tool',()=>openEditor(null),'保存当前筛选'),manageButton=button('','preset-tool',()=>{mode=mode==='manage'?'':'manage';openFilters();render(true);},'管理预设'),editor=el('section','preset-editor');
 select.setAttribute('aria-label',t('筛选预设'));for(const [b,name]of [[applyButton,'check'],[saveButton,'plus'],[manageButton,'edit']])icon(b,name);bar.append(label,select,applyButton,saveButton,manageButton);
 let mode='',editingId=null,notice='',signature='',draftName='';
 select.addEventListener('change',async()=>{if(!select.value){await saveSettings({activePresetId:''});return;}await applySelected(select.value);});
 const raw=(tag,cls,text)=>{const n=el(tag,cls);n.textContent=text;return n;};
 async function applySelected(id=settings().activePresetId){const p=find(id);if(p){await apply(p);mode='';notice='';render(true);}}
 function openEditor(id){editingId=id;draftName=find(id||settings().activePresetId)?.name||'';mode='edit';notice='';openFilters();render(true);editor.querySelector('input')?.focus();}
 async function write(p,activate=true){try{await action({type:'workspace:preset',preset:p});if(activate)await saveSettings({activePresetId:p.id});mode='';notice='预设已保存';render(true);}catch(e){notice=e.message;render(true);}}
 function render(force=false){
  const s=state(),active=find(settings().activePresetId),quick=starters(),dirty=!!active&&(active.view!==currentView()||F.filterSignature(active.filters)!==F.filterSignature(settings()));
  const options=JSON.stringify([s.presets,quick,active?.id,dirty,t('筛选预设')]);if(select.dataset.signature!==options){select.dataset.signature=options;select.replaceChildren();const custom=el('option','','自定义筛选');custom.value='';select.append(custom);for(const [title,items]of [[copy('quickPresets'),quick],[copy('personalPresets'),s.presets]]){if(!items.length)continue;const group=el('optgroup');group.label=title;for(const p of items){const o=raw('option','',p.name+(p.id===active?.id&&dirty?' · '+t('已修改'):''));o.value=p.id;group.append(o);}select.append(group);}select.value=active?.id||'';}
  select.title=active?.name||copy('builtinHint');label.textContent=t('筛选预设');select.setAttribute('aria-label',t('筛选预设'));applyButton.disabled=!active;saveButton.disabled=false;bar.dataset.modified=String(dirty);
  for(const [b,k]of [[applyButton,'应用预设'],[saveButton,'保存当前筛选'],[manageButton,'管理预设']]){b.setAttribute('aria-label',t(k));b.title=t(k);}
  const key=JSON.stringify([mode,editingId,s.presets,s.presetTrash,notice,copy('builtinHint')]);if(!force&&signature===key)return;
  const focused=editor.getRootNode().activeElement;if(!force&&editor.contains(focused)&&focused?.tagName==='INPUT')return;signature=key;editor.replaceChildren();editor.hidden=!mode&&!notice;
  if(mode==='edit'){
   const old=s.presets.find(x=>x.id===editingId),form=el('form','preset-form'),input=el('input','workspace-input');input.maxLength=40;input.required=true;input.value=draftName;input.addEventListener('input',()=>{draftName=input.value;});input.setAttribute('aria-label',t('预设名称'));input.placeholder=t('例如：创业话题');form.append(el('h3','',old?'重命名预设':'保存当前筛选'),input,el('p','source-note','仅保存筛选与排序，不更改语言、主题或通知。最多 20 个，保存在本机。'));if(active?.builtin)form.append(raw('p','source-note',copy('builtinHint')));
   const submit=button(old?'保存名称':'保存为新预设','small-btn',()=>{});submit.type='submit';form.append(submit);
   if(!old&&active&&!active.builtin)form.append(button('更新当前预设','small-btn',()=>{if(input.reportValidity())write({...active,name:input.value,filters:F.filterSnapshot(settings()),view:currentView()});}));
   form.append(button('取消','small-btn',()=>{mode='';notice='';render(true);}));form.addEventListener('submit',e=>{e.preventDefault();if(old)write({...old,name:input.value},false);else write({id:crypto.randomUUID(),name:input.value,view:currentView(),filters:F.filterSnapshot(settings())});});editor.append(form);
  }else if(mode==='manage'){
   editor.append(el('h3','','管理预设'),raw('p','source-note',copy('builtinHint')));if(!s.presets.length)editor.append(el('p','source-note','还没有预设。先设置筛选，再点击加号保存。'));
   for(const p of s.presets){const row=el('div','preset-entry'),name=button('','preset-name',()=>applySelected(p.id));name.textContent=p.name;name.title=p.name;row.append(name,button('重命名','small-btn',()=>openEditor(p.id)),button('删除','small-btn',async()=>{try{await action({type:'workspace:remove-preset',id:p.id});if(settings().activePresetId===p.id)await saveSettings({activePresetId:''});render(true);}catch(e){notice=e.message;render(true);}}));editor.append(row);}
   const removed=s.presetTrash[0];if(removed)editor.append(button('撤销删除','small-btn',async()=>{try{await action({type:'workspace:restore-preset',id:removed.id});render(true);}catch(e){notice=e.message;render(true);}}));editor.append(button('完成','small-btn',()=>{mode='';notice='';render(true);}));
  }
  if(notice){const p=el('p','workspace-status',notice);p.setAttribute('role','status');editor.append(p);}
 }
 render();return {bar,editor,render};
}};})(globalThis);
