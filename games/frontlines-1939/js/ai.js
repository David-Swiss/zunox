import{UNIT_TYPES}from"../data/units.js";import{seeded}from"./utils.js";
const TERRAIN_DEFENSE={forest:1.18,mountain:1.35,city:1.3,river:1.25,marsh:1.2,hills:1.12,plains:1,coast:1.05,desert:.92};
function routeToFront(state,start,faction){const queue=[{id:start,path:[]}],seen=new Set([start]);while(queue.length){const cur=queue.shift(),p=state.provinces.find(x=>x.id===cur.id);if(!p)continue;if(p.owner===state.player&&cur.path.length)return cur.path[0];for(const id of p.neighbors||[]){if(seen.has(id))continue;const next=state.provinces.find(x=>x.id===id);if(!next||![faction,state.player,"neutral"].includes(next.owner))continue;seen.add(id);queue.push({id,path:[...cur.path,id]});}}return null;}
function retreatDefenders(state,target,defenders){for(const d of defenders){const retreat=(target.neighbors||[]).map(id=>state.provinces.find(p=>p.id===id)).find(p=>p&&p.owner===state.player);if(retreat){d.province=retreat.id;d.org=Math.max(10,d.org-12);}else d.strength=0;}}
function reinforce(state,faction){if(state.turn%5!==0)return;const active=state.units.filter(u=>u.faction===faction&&u.strength>0);if(active.length>=5)return;const capital=state.provinces.find(p=>p.capital&&p.owner===faction)||state.provinces.find(p=>p.owner===faction);if(!capital)return;const id="AI-"+faction+"-"+String(state.turn).padStart(3,"0");if(state.units.some(u=>u.id===id))return;const type=active.length===0?"infantry":active.length%3===0?"armor":active.length%3===1?"artillery":"infantry";state.units.push({id,faction,province:capital.id,type,strength:72,org:65,experience:0,supply:82,fatigue:0});state.log.unshift({turn:state.campaignTurn,text:"Gegnerische Verstärkung erreicht "+capital.name+" ("+faction+")."});}
export function aiTurn(state){
 const rng=seeded(state.seed+state.turn*31337),factions=[...new Set(state.units.filter(u=>u.faction!==state.player&&u.strength>0&&state.diplomacy[u.faction]?.war).map(u=>u.faction))];
 for(const faction of factions)reinforce(state,faction);
 for(const u of state.units){if(u.faction===state.player||u.strength<=0||!state.diplomacy[u.faction]?.war)continue;
 const here=state.provinces.find(p=>p.id===u.province);if(!here)continue;
 const targets=(here.neighbors||[]).map(id=>state.provinces.find(p=>p.id===id)).filter(p=>p&&p.owner===state.player);
 if(targets.length&&rng()>.2){
  targets.sort((a,b)=>{const strength=p=>state.units.filter(x=>x.faction===state.player&&x.province===p.id&&x.strength>0).reduce((n,x)=>n+x.strength,0);return strength(a)-strength(b)+(b.industry-a.industry)*2;});
  const target=targets[0],defenders=state.units.filter(x=>x.faction===state.player&&x.province===target.id&&x.strength>0);
  const attack=UNIT_TYPES[u.type].attack*u.strength/100*u.org/100*(u.supply??100)/100*Math.max(.5,1-(u.fatigue||0)/200);
  const defense=defenders.reduce((sum,x)=>sum+UNIT_TYPES[x.type].defense*x.strength/100*x.org/100*(.75+.25*(x.supply||0)/100),0)*(TERRAIN_DEFENSE[target.terrain]||1)*(1+(target.fortification||0)*.12);
  const roll=.78+rng()*.44,win=defenders.length===0||attack*roll>defense*.9;
  const attackerLoss=defenders.length?Math.min(42,Math.round((win?9:18)+rng()*10)):0,defenderLoss=defenders.length?Math.min(48,Math.round((win?27:8)+rng()*12)):0;
  u.strength=Math.max(0,u.strength-attackerLoss);u.org=Math.max(0,u.org-(win?22:30));u.experience=Math.min(100,(u.experience||0)+(win?7:3));u.fatigue=Math.min(100,(u.fatigue||0)+18);u.supply=Math.max(0,(u.supply||0)-12);
  for(const d of defenders){d.strength=Math.max(0,d.strength-defenderLoss);d.org=Math.max(0,d.org-25);d.fatigue=Math.min(100,(d.fatigue||0)+14);}
  if(win&&u.strength>0){target.owner=u.faction;u.province=target.id;retreatDefenders(state,target,defenders);state.log.unshift({turn:state.campaignTurn,text:"Durchbruch: "+faction+" erobert "+target.name+"."});}
  else state.log.unshift({turn:state.campaignTurn,text:"Angriff von "+faction+" auf "+target.name+" wird abgewehrt."});
 }else{const step=routeToFront(state,u.province,u.faction);if(step&&rng()>.12){u.province=step;u.org=Math.max(0,u.org-4);u.fatigue=Math.min(100,(u.fatigue||0)+4);}}
 }
 return state;
}