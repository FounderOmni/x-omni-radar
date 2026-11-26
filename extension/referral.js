/* Product-level attribution only: no installation ID, account ID, entrypoint or A/B tag. */
(function(root,factory){const api=factory();if(typeof module==='object'&&module.exports)module.exports=api;else root.XOmniReferral=api;})(globalThis,function(){'use strict';
 const origin='https://founderomni.com',product='x_omni_radar';
 function url(value='/'){const u=new URL(value,origin);if(u.protocol!=='https:'||!['founderomni.com','www.founderomni.com'].includes(u.hostname)||u.port||u.username||u.password)throw Error('Unsupported FounderOmni destination');u.hostname='founderomni.com';for(const key of [...u.searchParams.keys()])if(/^utm_/i.test(key))u.searchParams.delete(key);for(const key of ['utm_source','utm_medium','utm_campaign'])u.searchParams.set(key,product);return u.href;}
 function maybe(value){try{return url(value);}catch{return value;}}
 return Object.freeze({product,url,maybe,join:url('/auth/?mode=signup&next=%2Fdashboard%2F')});
});
