/* First-install onboarding. No page data, identifiers, or additional permissions. */
(function(root,factory){const api=factory();if(typeof module==='object'&&module.exports)module.exports=api;else root.FounderOmniWelcome=api;})(globalThis,function(){
'use strict';
const products=Object.freeze({radar:'x-omni-radar',pagecheck:'omni-pagecheck'});
function localePrefix(language){
 const value=String(language||'en').toLowerCase().replace(/_/g,'-');
 if(/^zh-(tw|hk|mo|hant)(-|$)/.test(value))return 'zh-hant/';
 if(value==='zh'||value.startsWith('zh-'))return 'zh-hans/';
 const base=value.split('-')[0];
 return base==='pt'?'pt-br/':['es','fr','de','ja','ko','it'].includes(base)?base+'/':'';
}
function urlFor(product,language){if(!products[product])throw new Error('Unsupported welcome product');const url=new URL('https://founderomni.com/'+localePrefix(language)+'extensions/'+products[product]+'/welcome/');const tag=product==='radar'?'x_omni_radar':'omni_pagecheck';for(const key of ['utm_source','utm_medium','utm_campaign'])url.searchParams.set(key,tag);return url.href;}
function create({chrome,product}){
 if(!products[product])throw new Error('Unsupported welcome product');
 let opening=null;
 async function installed(details){
  if(details?.reason!=='install')return {opened:false};
  if(opening)return opening;
  opening=(async()=>{
   let language='en';try{language=chrome.i18n.getUILanguage();}catch{}
   const url=urlFor(product,language);
   await chrome.tabs.create({url});
   return {opened:true,url};
  })();
  try{return await opening;}catch(error){opening=null;throw error;}
 }
 return {installed};
}
return {create,localePrefix,urlFor};
});
