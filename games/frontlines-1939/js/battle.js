import{UNIT_TYPES}from"../data/units.js";import{seeded}from"./utils.js";
const TERRAIN={plains:1,forest:.82,city:.7,river:.72,mountain:.65,marsh:.7,desert:.9,coast:.9,hills:.85};
function atWar(state,owner){const relation=state.diplomacy[owner];if(relation)return !!relation.war;return owner==="poland"&&state.player==="germany"&&state.campaignTurn<=40;}
export function resolveBattle(state,provinceId){
 const attacker=state.units.find(u=>u.id===state.selectedUnit&&u.faction===state.player&&u.strength>0),province=state.provinces.find(p=>p.id===provinceId);
 if(!attacker||!province)return{ok:false,reason:"Wähle zuerst eine eigene Division und danach ein Zielgebiet."};
 const from=state.provinces.find(p=>p.id===attacker.province);if(!from?.neighbors.includes(provinceId))return{ok:false,reason:"Das Angriffsziel muss direkt an den Standort deiner Division grenzen."};
 if(province.owner===state.player)return{ok:false,reason:"Dieses Gebiet gehört bereits dir. Nutze «Bewegen»."};
 if(!atWar(state,province.owner))return{ok:false,reason:"Mit diesem Staat besteht noch kein Kriegszustand. Nutze zuerst die Diplomatie."};
 if(attacker.org<15||attacker.supply<20)return{ok:false,reason:"Organisation oder Nachschub reichen für einen Angriff nicht aus."};
 const defenders=state.units.filter(u=>u.province===provinceId&&u.faction!==state.player&&u.strength>0);
 if(!defenders.length){province.owner=state.player;attacker.province=provinceId;attacker.org=Math.max(0,attacker.org-10);attacker.fatigue=Math.min(100,attacker.fatigue+8);state.stats.provincesCaptured=(state.stats.provincesCaptured||0)+1;state.stats.provincesVisited=(state.stats.provincesVisited||0)+1;state.log.unshift({turn:state.campaignTurn,text:province.name+" wurde ohne gegnerische Verteidigung besetzt."});return{ok:true,report:{turn:state.campaignTurn,province:province.name,win:true,captureOnly:true,attack:0,defense:0,attackerLoss:0,defenderLoss:0,terrain:province.terrain,weather:state.weather,supply:attacker.supply,techBonus:1,airBonus:1}};}
 state.stats.battlesStarted=(state.stats.battlesStarted||0)+1;
 const techId=attacker.type==="armor"?"armor":attacker.type==="artillery"?"artillery":"infantry",techBonus=state.tech.completed.includes(techId)?1.15:1;
 const weatherPenalty=state.weather==="Schnee"?.82:state.weather==="Starkregen"?.88:1,airBonus=state.air.superiority>60?1.1:1,difficultyBonus=state.difficulty==="hard"?1.15:state.difficulty==="easy"?.9:1;
 const atk=UNIT_TYPES[attacker.type].attack*attacker.strength/100*attacker.org/100*attacker.supply/100*techBonus*weatherPenalty*airBonus;
 const def=defenders.reduce((sum,u)=>sum+UNIT_TYPES[u.type].defense*u.strength/100*u.org/100,0)*difficultyBonus,terrain=TERRAIN[province.terrain]||1,roll=seeded(state.seed+state.campaignTurn*91+provinceId.length*7)(),score=atk*(.8+roll*.4),resistance=def/terrain,win=score>resistance;
 const lossA=Math.min(55,Math.round((win?9:23)+Math.max(0,resistance-score)*1.4+roll*4)),lossD=Math.min(70,Math.round((win?38:7)+Math.max(0,score-resistance)*1.1+roll*5));
 attacker.strength=Math.max(0,attacker.strength-lossA);attacker.org=Math.max(0,attacker.org-28);attacker.fatigue=Math.min(100,attacker.fatigue+18);
 for(const u of defenders){u.strength=Math.max(0,u.strength-lossD);u.org=Math.max(0,u.org-30);}
 if(win){province.owner=state.player;attacker.province=provinceId;for(const u of defenders){const retreat=province.neighbors.map(id=>state.provinces.find(p=>p.id===id)).find(p=>p&&p.owner===u.faction);if(retreat){u.province=retreat.id;u.org=Math.max(10,u.org-15);}else u.strength=0;}state.stats.provincesCaptured=(state.stats.provincesCaptured||0)+1;state.stats.battlesWon=(state.stats.battlesWon||0)+1;}
 state.stats.ownLosses+=lossA;state.stats.enemyLosses+=lossD;if(!win)state.stats.defenseWins=(state.stats.defenseWins||0)+1;
 state.humanitarian.displacementIndex+=Math.max(1,Math.round((lossA+lossD)/12));state.humanitarian.infrastructureDamageIndex+=province.industry>0?Math.max(1,Math.round(lossD/15)):1;
 const report={turn:state.campaignTurn,province:province.name,win,attack:Math.round(atk*10)/10,defense:Math.round(resistance*10)/10,attackerLoss:lossA,defenderLoss:lossD,terrain:province.terrain,weather:state.weather,techBonus,airBonus,supply:attacker.supply,difficultyBonus};
 state.battles.unshift(report);state.log.unshift({turn:state.campaignTurn,text:(win?"Gebiet erobert":"Angriff abgewehrt")+" bei "+province.name+". Eigene Verluste: "+lossA+"%, gegnerische Verluste: "+lossD+"%."});return{ok:true,report};
}
