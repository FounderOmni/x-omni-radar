/* Original UI artwork: shared by the content panel, inline badges and popup. */
(function(root){'use strict';
 const line={external:['M9 2.5h4.5V7','M13.5 2.5 7 9','M6 3H3v10h10v-3'],chart:['M2.5 2v11.5H14','M4 10l3-3 2.5 2 3-5'],moon:['M13.5 9.6A5.7 5.7 0 0 1 6.4 2.5a5.7 5.7 0 1 0 7.1 7.1Z'],sun:['M8 1.5v1.2M8 13.3v1.2M1.5 8h1.2M13.3 8h1.2M3.4 3.4l.9.9M11.7 11.7l.9.9M3.4 12.6l.9-.9M11.7 4.3l.9-.9','M11 8a3 3 0 1 1-6 0 3 3 0 0 1 6 0Z'],collapse:['M3 8h10'],close:['M4 4l8 8M12 4l-8 8'],check:['M3 8l3.5 3.5L13 4.5'],plus:['M8 3v10M3 8h10'],edit:['M3 11.5 10.5 4 12 5.5 4.5 13H3Z','M9.5 5l1.5 1.5'],chevron:['M4 6l4 4 4-4'],pause:['M5 3v10M11 3v10'],play:['M5 3l8 5-8 5Z'],refresh:['M13 7a5 5 0 1 0-1 4','M13 3v4H9']};
 const solid={
  expand:{box:16,paths:[{d:'M9 2H14V7ZM2 9V14H7Z'}]},
  restore:{box:16,paths:[{d:'M8.5 7.5V2.5L13.5 7.5ZM7.5 8.5V13.5L2.5 8.5Z'}]},
  normal:{box:24,paths:[{d:'M12 21v-9',fill:'none',stroke:'currentColor','stroke-width':'1.8','stroke-linecap':'round'},{d:'M11.8 14C6.7 14.2 3.6 11.5 3 6c5.5-.1 8.5 2.5 8.8 8Z',opacity:'.7'},{d:'M12 11.7C12.2 6.7 15.2 3.6 21 3c0 5.3-3 8.6-9 8.7Z'}]},
  trending:{box:24,paths:[{d:'M8.4 9.1C12 4.8 16.9 2.4 21 3c.6 4.2-1.8 9.1-6.1 12.7l-4.4 1.5-3.7-3.7Z'},{d:'M8.4 9.1 4.7 9.4 2 14.2l5.1-.7ZM14.9 15.7l-.3 3.6-4.8 2.7.7-5.1Z',opacity:'.55'},{d:'M7.4 16.7c-2.6-.2-4 1.3-4.4 4.3 3-.4 4.5-1.8 4.4-4.3Z',fill:'#f6ad36'},{d:'M17.8 7.3a2 2 0 1 1-2.8 2.8 2 2 0 0 1 2.8-2.8Z',fill:'#fff'}]},
  viral:{box:24,paths:[{d:'M13 1.5c1.5 4.3 7.5 7.1 7.5 12.2a8.5 8.5 0 1 1-17 0c0-3.4 1.7-6 4.3-8.3-.3 3.7 1 4.9 2.1 5.5 2.4-2.5 3.3-5.6 3.1-9.4Z'},{d:'M12.7 11c.8 2 3.4 3.7 3.4 6a4.1 4.1 0 1 1-8.2 0c0-1.6.9-3.1 2.1-4.3 0 1.6.6 2.2 1.2 2.7 1.1-1.2 1.5-2.5 1.5-4.4Z',fill:'#ffdc83'}]}
 };
 function create(doc,name){const ns='http://www.w3.org/2000/svg',svg=doc.createElementNS(ns,'svg'),art=solid[name];for(const [k,v]of Object.entries({viewBox:'0 0 '+(art?.box||16)+' '+(art?.box||16),fill:'none',stroke:'currentColor','stroke-width':'1.6','stroke-linecap':'round','stroke-linejoin':'round','aria-hidden':'true',focusable:'false'}))svg.setAttribute(k,v);const parts=art?.paths||line[name]?.map(d=>({d}));for(const attrs of parts||[]){const path=doc.createElementNS(ns,'path');if(art){path.setAttribute('fill','currentColor');path.setAttribute('stroke','none');}for(const [k,v]of Object.entries(attrs))path.setAttribute(k,v);svg.append(path);}return svg;}
 root.XSignalIcons=Object.freeze({create});
})(globalThis);
