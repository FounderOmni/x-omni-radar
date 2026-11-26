/* Replay the public guide without collecting page or installation data. */
(()=>{'use strict';
const labels={'en':'Getting Started','zh-hans/':'使用入门','zh-hant/':'使用入門','es/':'Primeros pasos','pt-br/':'Primeiros passos','fr/':'Bien démarrer','de/':'Erste Schritte','ja/':'使い方ガイド','ko/':'시작 가이드','it/':'Per iniziare'};
function update(){for(const link of document.querySelectorAll('[data-welcome]')){const language=document.documentElement.lang||'en';const prefix=FounderOmniWelcome.localePrefix(language);link.href=FounderOmniWelcome.urlFor(link.dataset.welcome,language);link.textContent=(labels[prefix]||labels.en)+' ↗';}}
update();new MutationObserver(update).observe(document.documentElement,{attributes:true,attributeFilter:['lang']});
})();
