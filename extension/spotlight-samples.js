/* Bundled local design samples. Never enrolls, calls the public pool, or records telemetry. */
(function(root,factory){const api=factory();if(typeof module==='object'&&module.exports)module.exports=api;else root.XOmniSpotlightSamples=api;})(globalThis,function(){'use strict';
const cards=Object.freeze([
 Object.freeze({id:'preview-founderomni',founderName:'Jack',founderX:'JackFOmni',companyName:'FounderOmni',companyX:'FounderOmni',founderUrl:'https://x.com/JackFOmni',companyUrl:'https://x.com/FounderOmni',initial:'J',color:'#39745b',publicExample:true}),
 Object.freeze({id:'preview-studio',founderName:'Mira · Demo',founderX:'founder_placeholder',companyName:'Sample Studio',companyX:'company_placeholder',founderUrl:'',companyUrl:'',initial:'M',color:'#6667a9',publicExample:false}),
 Object.freeze({id:'preview-labs',founderName:'Theo · Example',founderX:'founder_placeholder',companyName:'Example Labs',companyX:'company_placeholder',founderUrl:'',companyUrl:'',initial:'T',color:'#b0743f',publicExample:false}),
 Object.freeze({id:'preview-works',founderName:'Alex · Sample',founderX:'founder_placeholder',companyName:'Demo Works',companyX:'company_placeholder',founderUrl:'',companyUrl:'',initial:'A',color:'#3f7b96',publicExample:false})
]);return {cards};});
