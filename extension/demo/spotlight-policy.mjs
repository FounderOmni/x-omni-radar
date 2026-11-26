/* Probability policy for a future server-side spotlight endpoint. No account data or networking. */
export function validatePolicy(input={mode:'uniform'}) {
 if(!input||!['uniform','recommended'].includes(input.mode))throw Error('Choose uniform or recommended rotation.');
 const seen=new Set();let total=0;
 const reservations=(input.reservations||[]).map(item=>{
  if(typeof item.id!=='string'||!item.id.trim()||item.id.length>128||seen.has(item.id))throw Error('Each recommendation needs a unique entry ID.');
  seen.add(item.id);
  if(!Number.isInteger(item.shareBps)||item.shareBps<0||item.shareBps>10000)throw Error('A share must be 0–100%, in basis points.');
  total+=item.shareBps;return {id:item.id,shareBps:item.shareBps};
 });
 if(total>10000)throw Error('Recommended shares cannot total more than 100%.');
 return {version:1,mode:input.mode,reservations};
}
export function eligible(entry) {
 return !!entry && typeof entry.id==='string' && entry.id.length>0 && entry.status==='approved' && entry.optIn===true && entry.paused!==true && entry.active===true && Number.isInteger(entry.contentVersion) && entry.contentVersion>0 && entry.reviewedVersion===entry.contentVersion;
}
export function distribution(entries,rawPolicy={mode:'uniform'}) {
 const policy=validatePolicy(rawPolicy),seen=new Set(),pool=entries.filter(entry=>{if(!eligible(entry))return false;if(seen.has(entry.id))throw Error('Duplicate eligible entry ID.');seen.add(entry.id);return true;});
 if(!pool.length)return [];
 const reserved=new Map(policy.mode==='recommended'?policy.reservations.filter(r=>r.shareBps>0&&seen.has(r.id)).map(r=>[r.id,r.shareBps/10000]):[]);
 const remaining=Math.max(0,1-[...reserved.values()].reduce((a,b)=>a+b,0)),ordinary=pool.filter(e=>!reserved.has(e.id));
 // If only recommended entries remain, allocate the unused share equally to those eligible entries.
 const fallback=ordinary.length?0:remaining/pool.length;
 return pool.map(entry=>({id:entry.id,probability:reserved.has(entry.id)?reserved.get(entry.id)+fallback:remaining/ordinary.length}));
}
export function choose(entries,policy,random=Math.random) {
 const rates=distribution(entries,policy);if(!rates.length)return null;
 const value=random();if(!Number.isFinite(value)||value<0||value>=1)throw Error('Random source must return a value in [0,1).');
 let sum=0;for(const rate of rates){sum+=rate.probability;if(value<sum)return rate.id;}
 return rates.findLast(r=>r.probability>0)?.id||null;
}
