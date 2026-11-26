const test=require('node:test'),assert=require('node:assert/strict');
const {safeAvatar,endpoint}=require('../extension/spotlight-worker.js');
const hash='b'.repeat(64),old='https://kghdjjjwnpanzpuagqjb.supabase.co/storage/v1/object/public/spotlight-x-avatars/';
test('branded API preserves cached X and uploaded avatars without old host permission',()=>{
 assert.equal(endpoint,'https://api.founderomni.com/v1/spotlight');
 for(const mode of ['x','uploads']){const expected='https://api.founderomni.com/v1/avatars/'+mode+'/'+hash+'.webp';assert.equal(safeAvatar(expected),expected);assert.equal(safeAvatar(old+mode+'/'+hash+'.webp'),expected);for(const bad of [expected+'?token=a',expected+'#a',expected.replace('api.founderomni.com','api.founderomni.com.evil.test'),expected.replace('https:','http:'),expected.replace(hash,'short')])assert.equal(safeAvatar(bad),'');}
 const manifest=require('../extension/manifest.json');assert.deepEqual(manifest.host_permissions,['https://api.founderomni.com/*']);
});
