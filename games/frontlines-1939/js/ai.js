import{UNIT_TYPES}from"../data/units.js";import{seeded}from"./utils.js";
const TERRAIN_DEFENSE={forest:1.18,mountain:1.35,city:1.3,river:1.25,marsh:1.2,hills:1.12,plains:1,coast:1.05,desert:.92};
export function aiTurn(state){
 const rng=seeded(state.seed+state.turn*31337);
 for(const u of state.units){
  if(u.faction===state.player||u.strength<=0)continue;
  if(!state.diplomacy[u.faction]?.war)continue;
  const here=state.provinces.find(p=>p.id===u.province);if(!here)continue;
  const targets=here.neighbors.map(id=>state.provinces.find(p=>p.id===id)).filter(p=>p&&p.owner===state.player);
  if(targets.length&&rng()>.35){
   const target=targets[Math.floor(rng()*targets.length)];
   const defenders=state.units.filter(x=>x.faction===state.player&&x.province===target.id&&x.strength>0);
   const attack=UNIT_TYPES[u.type].attack*u.strength/100*u.org/100*(u.supply??100)/100;
   const defense=defenders.reduce((sum,x)=>sum+UNIT_TYPES[x.type].defense*x.strength/100*x.org/100*(.75+.25*(x.supply||0)/100)*(1+Math.min(40,x.experience||0)/250),0)*(TERRAIN_DEFENSE[target.terrain]||1)*(1+(target.fortification||0)*.12);
   const roll=.82+rng()*.36,win=defenders.length===0||attack*roll>defense*.88;
   const attackerLoss=defenders.length?Math.min(38,Math.round((win?8:17)+rng()*8)):0;
   const defenderLoss=defenders.length?Math.min(45,Math.round((win?30:7)+rng()*10)):0;
   u.strength=Math.max(0,u.strength-attackerLoss);u.org=Math.max(0,u.org-(win?22:30));u.experience=Math.min(100,(u.experience||0)+(win?7:3));u.fatigue=Math.min(100,(u.fatigue||0)+18);u.supply=Math.max(0,(u.supply||0)-12);
   for(const defender of defenders){defender.strength=Math.max(0,defender.strength-defenderLoss);defender.org=Math.max(0,defender.org-25);defender.fatigue=Math.min(100,(defender.fatigue||0)+14);}
   if(win&&u.strength>0){
    target.owner=u.faction;u.province=target.id;
    for(const defender of defenders){const retreat=target.neighbors.map(id=>state.provinces.find(p=>p.id===id)).find(p=>p&&p.owner===state.player);if(retreat){defender.province=retreat.id;defender.org=Math.max(10,defender.org-10);}else defender.strength=0;}
    state.log.unshift({turn:state.campaignTurn,text:"Gegnerische Kräfte erobern "+target.name+" nach einem Gefecht."});
   }else state.log.unshift({turn:state.campaignTurn,text:"Ein gegnerischer Angriff auf "+target.name+" wird abgewehrt."});
  }else if(!targets.length&&rng()>.78){
   const friendly=here.neighbors.find(id=>state.provinces.find(p=>p.id===id)?.owner===u.faction);
   if(friendly)u.province=friendly;
  }
 }
 return state;
}
