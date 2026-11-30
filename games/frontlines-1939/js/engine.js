import{FACTION_BY_ID}from"../data/factions.js";import{PROVINCES as BASE}from"./provinces.js";import{economyTick}from"./economy.js";import{weekLabel,seeded,clone}from"./utils.js";import{makeUnit}from"./army.js";import{productionTick}from"./production.js";import{recalculateSupply}from"./supply.js";import{aiTurn}from"./ai.js";import{EVENTS}from"../data/events.js";import{eventForTurn}from"./events.js";import{updateAchievements}from"./achievements.js";import{SCENARIOS}from"../data/scenarios.js";
const CAPITAL_NAMES={germany:"Berlin",britain:"London",france:"Paris",ussr:"Moskau",italy:"Rom",usa:"Gibraltar",poland:"Warszawa"};
export function createState(factionId,difficulty="normal",seed=19390901,scenarioId="campaign"){
 const f=FACTION_BY_ID[factionId]||FACTION_BY_ID.germany,scenario=SCENARIOS.find(s=>s.id===scenarioId)||SCENARIOS[0],provinces=clone(BASE);
 for(const p of provinces)p.capital=false;
 const capitalIds={};for(const [id,name] of Object.entries(CAPITAL_NAMES)){const p=provinces.find(x=>x.name===name);if(p){p.owner=id;p.capital=id!=="usa";capitalIds[id]=p.id;}}
 const at=name=>provinces.find(p=>p.name===name)?.id||capitalIds.germany;
 const unitStarts={germany:[at("Berlin"),at("Ostpreussen"),at("Saarland")],britain:[at("London"),at("Birmingham")],france:[at("Paris"),at("Elsass")],ussr:[at("Moskau"),at("Minsk"),at("Leningrad")],italy:[at("Rom"),at("Norditalien")],usa:[at("Gibraltar")],poland:[at("Warszawa"),at("Krakau"),at("Lodz")]};
 const explored=new Set(provinces.filter(p=>p.owner===factionId).map(p=>p.id));for(const p of provinces.filter(p=>p.owner===factionId))for(const n of p.neighbors)explored.add(n);const units=[];let nextUnit=1;
 for(const [fac,spots] of Object.entries(unitStarts))for(let i=0;i<spots.length;i++){const type=fac==="germany"&&i===0?"armor":fac==="ussr"&&i===1?"artillery":fac==="poland"&&i===0?"mountain":"infantry";units.push(makeUnit("DIV-"+String(nextUnit++).padStart(3,"0"),fac,spots[i],type));}
 const initialWar=id=>{if(factionId==="germany")return ["britain","france"].includes(id)||(id==="ussr"&&scenario.turn>=95)||(id==="usa"&&scenario.turn>=111)||(id==="poland"&&scenario.turn<=40);if(factionId==="poland")return id==="germany"&&scenario.turn<=40;if(["britain","france"].includes(factionId))return id==="germany"||(id==="italy"&&scenario.turn>=44&&scenario.turn<198);if(factionId==="ussr")return ["germany","italy"].includes(id)&&scenario.turn>=95;if(factionId==="usa")return ["germany","italy"].includes(id)&&scenario.turn>=111;if(factionId==="italy")return (["britain","france"].includes(id)&&scenario.turn>=44&&scenario.turn<198)||(["germany","ussr","usa"].includes(id)&&scenario.turn>=198);return false;};
 return{version:2,seed,turn:1,campaignTurn:scenario.turn,dateStart:scenario.date,scenario:scenarioId,phase:"map",paused:false,difficulty,player:factionId,resources:clone(f.start),countryResources:Object.fromEntries(Object.entries(FACTION_BY_ID).map(([id,x])=>[id,clone(x.start)])),provinces,units,explored:[...explored],nextUnit,selectedProvince:capitalIds[factionId]||capitalIds.germany,selectedUnit:units.find(u=>u.faction===factionId)?.id||null,layer:"political",camera:{x:0,y:0,zoom:1},log:[{turn:scenario.turn,text:"Kampagnenstart: "+scenario.name+"."}],stats:{rounds:0,provincesVisited:0,provincesCaptured:0,battlesWon:0,ownLosses:0,enemyLosses:0,recruits:0,industryBuilds:0,diplomaticActions:0,airMissions:0,navalMissions:0,intelActions:0,politicalActions:0,battlesStarted:0,defenseWins:0},battles:[],tech:{completed:[],progress:{}},diplomacy:Object.fromEntries(Object.entries(FACTION_BY_ID).filter(([id])=>id!==factionId).map(([id,x])=>[id,{name:x.name,relation:id==="poland"?10:35,war:initialWar(id)}])),air:{superiority:35},navy:{control:30,convoySafety:50},intel:{level:15,security:40,lastReport:"Noch keine besonderen Meldungen."},politics:{mobilized:false,policy:"balanced"},achievements:[],seenEvents:EVENTS.filter(e=>e.turn<scenario.turn).map(e=>e.id),pendingEvent:clone(EVENTS.find(x=>x.turn===scenario.turn)||null),chronicle:[],weather:"Klar",humanitarian:{displacementIndex:0,infrastructureDamageIndex:0},governmentStatus:"Regierung im Land",backgroundPowers:["japan"],gameOver:false,ending:null,endReason:""};
}
export function currentDate(s){return weekLabel(s.dateStart,s.turn);}
export function factionFor(s){return FACTION_BY_ID[s.player];}
export function selectProvince(s,id){const n=clone(s);n.selectedProvince=id;n.stats.provincesVisited++;const own=n.units.find(u=>u.province===id&&u.faction===n.player&&u.strength>0);if(own)n.selectedUnit=own.id;return n;}
export function setLayer(s,layer){const n=clone(s);n.layer=layer;return n;}
function updateWarState(n){const t=n.campaignTurn,p=n.player;for(const [id,rel] of Object.entries(n.diplomacy)){if(rel.manualOverride)continue;let war=false;if(p==="germany")war=(["britain","france"].includes(id))||(id==="ussr"&&t>=95)||(id==="usa"&&t>=111)||(id==="poland"&&t<=40);else if(["britain","france"].includes(p))war=id==="germany"||(id==="italy"&&t>=44&&t<198);else if(p==="ussr")war=(["germany","italy"].includes(id)&&t>=95);else if(p==="usa")war=(["germany","italy"].includes(id)&&t>=111);else if(p==="italy")war=(["britain","france"].includes(id)&&t>=44&&t<198)||(["germany","ussr","usa"].includes(id)&&t>=198);else if(p==="poland")war=id==="germany"&&t<=40;rel.war=war;}return n;}
export function endTurn(s){
 const n=clone(s);if(n.gameOver)return n;n.turn++;n.campaignTurn++;n.stats.rounds++;economyTick(n);productionTick(n);recalculateSupply(n);updateWarState(n);aiTurn(n);
 for(const u of n.units){if(u.faction===n.player){u.org=Math.min(100,u.org+3);u.fatigue=Math.max(0,u.fatigue-2);const p=n.provinces.find(x=>x.id===u.province);if(p){n.explored.push(p.id,...p.neighbors);}}}n.explored=[...new Set(n.explored)];
 const event=eventForTurn(n.campaignTurn,n.seenEvents,n.player);if(event)n.pendingEvent=clone(event);const weatherDate=new Date(n.dateStart);weatherDate.setDate(weatherDate.getDate()+(n.turn-1)*7);const seasonMonth=weatherDate.getMonth();const weatherRoll=seeded(n.seed+n.campaignTurn*47)();n.weather=seasonMonth>=10||seasonMonth<=1?(weatherRoll<.45?"Schnee":weatherRoll<.75?"Frost":"Klar"):seasonMonth>=5&&seasonMonth<=8?(weatherRoll<.25?"Starkregen":weatherRoll<.5?"Hitze":"Klar"):(weatherRoll<.3?"Regen":"Klar");
 if(n.player==="france"&&n.campaignTurn>=40&&n.governmentStatus!=="Exilregierung"){n.governmentStatus="Exilregierung";n.log.unshift({turn:n.turn,text:"Die französische Regierung setzt den Kampf aus dem Exil fort."});}if(n.player==="italy"&&n.campaignTurn>=198&&!n.politics.alignment){n.politics.alignment="Ko-Belligerente an der Seite der Alliierten";n.log.unshift({turn:n.turn,text:"Italien wechselt nach dem Waffenstillstand die politische Seite."});updateWarState(n);}if(n.campaignTurn>=297&&n.scenario!=="sandbox"){n.gameOver=true;n.phase="ending";n.ending=n.stats.ownLosses<100?"Kriegsende mit begrenzten Verlusten":"Historisches Kriegsende";n.endReason="Die europäische Kampagne erreicht ihr historisches Enddatum. Die Bilanz wird erstellt.";n.log.unshift({turn:n.turn,text:"Die europäische Kampagne erreicht ihr historisches Enddatum. Die Bilanz wird erstellt."});}
 updateAchievements(n);n.log=n.log.slice(0,16);return n;
}
export function applyEventChoice(s,eventId,choice){
 const n=clone(s),e=n.pendingEvent?.id===eventId?n.pendingEvent:EVENTS.find(x=>x.id===eventId);
 if(!e||n.seenEvents.includes(eventId))return{state:n,ok:false,reason:"Ereignis nicht verfügbar."};
 const change=(key,amount)=>{n.resources[key]=Math.max(0,Math.min(99,(n.resources[key]||0)+amount));};
 const improveRelation=(id,amount,war)=>{const rel=n.diplomacy[id];if(!rel)return;rel.relation=Math.max(-100,Math.min(100,rel.relation+amount));if(war!==undefined)rel.war=war;rel.manualOverride=true;};
 let label=e.choices?.find(x=>x.effect===choice)?.label||"Entscheidung getroffen";
 if(choice==="negotiate"){improveRelation("poland",25,false);change("prestige",2);change("stability",2);}
 else if(choice==="defend"){change("manpower",-1);change("stability",3);change("morale",2);}
 else if(choice==="counter"){improveRelation("poland",-30,true);change("manpower",-2);change("morale",4);n.politics.escalation=(n.politics.escalation||0)+1;}
 else if(choice==="soviet_trade"){improveRelation("ussr",20,false);change("oil",3);change("steel",1);change("prestige",1);}
 else if(choice==="soviet_reject"){improveRelation("ussr",-15);change("stability",2);}
 else if(choice==="soviet_mobilize"){improveRelation("ussr",-10);change("manpower",-1);change("morale",2);}
 else if(choice==="accept_aid"){improveRelation("usa",20);change("industry",2);change("steel",2);change("oil",1);change("prestige",2);}
 else if(choice==="limited_aid"){improveRelation("usa",10);change("steel",1);change("oil",1);change("prestige",1);}
 else if(choice==="decline_aid"){change("stability",2);change("prestige",-1);}
 else if(choice==="negotiate_malta"){improveRelation("italy",20,false);change("stability",2);}
 else if(choice==="defend_malta"){improveRelation("italy",-5);change("manpower",-1);change("morale",3);}
 else if(choice==="reject_malta"){improveRelation("italy",-25,true);change("manpower",-1);change("morale",2);}
 else if(choice==="accept_trade"){change("industry",-1);change("oil",2);change("food",1);change("prestige",1);}
 else if(choice==="refuse_trade"){change("stability",1);change("prestige",1);}
 else if(choice==="invest"){change("industry",-1);change("stability",2);change("morale",1);change("prestige",1);}
 else{change("industry",1);change("morale",-1);}
 n.countryResources=n.countryResources||{};n.countryResources[n.player]=clone(n.resources);n.seenEvents.push(eventId);n.chronicle.unshift({date:e.date||currentDate(n),title:e.title,text:e.text,choice:label});n.pendingEvent=null;n.log.unshift({turn:n.campaignTurn,text:"Entscheidung: "+e.title+" – "+label+"."});return{state:n,ok:true};
}
export function perform(s,fn){const n=clone(s);const result=fn(n);return{state:n,...result};}
