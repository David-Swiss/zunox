export const clamp=(v,min,max)=>Math.max(min,Math.min(max,v));
export function seeded(seed){let s=(seed>>>0)||1;return()=>{s=(s*1664525+1013904223)>>>0;return s/4294967296;};}
export const clone=value=>JSON.parse(JSON.stringify(value));
export function weekLabel(start,turn){const d=new Date(start);d.setDate(d.getDate()+(turn-1)*7);return new Intl.DateTimeFormat("de-CH",{day:"numeric",month:"long",year:"numeric"}).format(d);}
export function checksum(value){let h=2166136261;const s=JSON.stringify(value);for(let i=0;i<s.length;i++){h^=s.charCodeAt(i);h=Math.imul(h,16777619);}return(h>>>0).toString(16);}
