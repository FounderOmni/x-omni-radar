const test=require('node:test'),assert=require('node:assert/strict'),{create}=require('../extension/spotlight-worker.js');
const id='11111111-1111-4111-8111-111111111111',deliveryId='22222222-2222-4222-8222-222222222222',sender={tab:{id:1},documentId:'mode'},time=Date.now();
const uploaded='https://api.founderomni.com/v1/avatars/uploads/'+'a'.repeat(64)+'.webp',xPhoto='https://pbs.twimg.com/profile_images/1/photo.jpg';
async function selected(card){return create({chrome:{tabs:{create:async()=>{}}},isXSender:()=>true,now:()=>time,fetch:async()=>({ok:true,text:async()=>JSON.stringify({card:{id,version:3,profileVersion:3,...card},deliveryId,expiresAt:new Date(time+300000).toISOString()})})}).handle({type:'spotlight:select'},sender);}
test('explicit source choices strip inactive links, accounts and images before rendering',async()=>{
 const card=(await selected({founderMode:'custom',founderName:'Manual Founder',founderX:'unused',founderUrl:'https://founder.example/',founderWebsite:'https://founder.example/',founderAvatarUrl:uploaded,companyMode:'x',companyName:'Public X product',companyX:'product',companyUrl:'https://x.com/product',website:'https://unused.example/',companyAvatarUrl:uploaded})).card;
 assert.equal(card.profileVersion,3);assert.equal(card.founderMode,'custom');assert.equal(card.founderX,'');assert.equal(card.founderAvatarUrl,uploaded);assert.equal(card.companyMode,'x');assert.equal(card.website,'');assert.equal(card.companyAvatarUrl,'');
 const manual=(await selected({founderMode:'custom',founderUrl:'https://founder.example/',founderAvatarUrl:xPhoto,companyMode:'custom',companyUrl:'https://product.example/',companyX:'unused',companyAvatarUrl:uploaded})).card;assert.equal(manual.founderAvatarUrl,'');assert.equal(manual.companyX,'');
});
test('invalid or mixed source flags cannot mislabel a website as an official X identity',async()=>{
 const product={companyMode:'custom',companyUrl:'https://product.example/'};
 assert.equal((await selected({...product,founderMode:'both',founderUrl:'https://founder.example/'})).card,null);
 assert.equal((await selected({...product,founderMode:'x',founderX:'mira',founderUrl:'https://other.example/'})).card,null);
 assert.equal((await selected({...product,founderMode:'x',founderX:'mira',founderUrl:'https://x.com/mira',founderAvatarUrl:xPhoto})).card.founderAvatarUrl,xPhoto);
});
