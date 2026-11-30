import{FACTION_BY_ID}from"../data/factions.js";import{PROVINCES as BASE}from"./provinces.js";import{economyTick}from"./economy.js";import{weekLabel,seeded,clone}from"./utils.js";import{makeUnit}from"./army.js";import{productionTick}from"./production.js";import{recalculateSupply}from"./supply.js";import{aiTurn}from"./ai.js";import{EVENTS}from"../data/events.js";import{SCENARIOS}from"../data/scenarios.js";
const CAPITALS={germany:"p003",britain:"p001",france:"p002",ussr:"p014",italy:"p007",usa:"p147"};
export function createState(factionId,difficulty="normal",seed=19390901,scenarioId="campaign"){
 const f=FACTION_BY_ID[factionId]||FACTION_BY_ID.germany,scenario=SCENARIOS.find(s=>s.id===scenarioId)||SCENARIOS[0],provinces=clone(BASE);
 for(const p of provinces)p.capital=false;
 for(const [id,pid] of Object.entries(CAPITALS)){const p=provinces.find(x=>x.id===pid);if(p){p.owner=id;p.capital=true;}}
 const unitStarts={germany:["p003","p027","p028"],britain:["p001","p043"],france:["p002","p036"],ussr:["p014","p016","p017"],italy:["p007","p086"],usa:["p147"]};
 const units=[];let nextUnit=1;
 for(const [fac,spots] of Object.entries(unitStarts))for(const pos of spots){const u=makeUnit("DIV-"+String(nextUnit++).padStart(3,"0"),fac,pos,fac==="germany"&&pos==="p027"?"armor":"infantry");units.push(u);}
 return{version:2,seed,turn:1,campaignTurn:scenario.turn,dateStart:scenario.date,scenario:scenarioId,phase:"map",paused:false,difficulty,player:factionId,resources:clone(f.start),provinces,units,nextUnit,selectedProvince:CAPITALS[factionId],selectedUnit:units.find(u=>u.faction===factionId)?.id||null,layer:"political",camera:{x:0,y:0,zoom:1},log:[{turn:scenario.turn,text:"Kampagnenstart: "+scenario.name+"."}],stats:{rounds:0,provincesVisited:0,provincesCaptured:0,battlesWon:0,ownLosses:0,enemyLosses:0},battles:[],tech:{completed:[],progress:{}},diplomacy:Object.fromEntries(Object.entries(FACTION_BY_ID).filter(([id])=>id!==factionId).map(([id,x])=>[id,{name:x.name,relation:id==="usa"||id==="ussr"||id==="britain"?35:15,war:id==="germany"||id==="italy"}])),air:{superiority:35},navy:{control:30,convoySafety:50},intel:{level:15,security:40,lastReport:"Noch keine besonderen Meldungen."},politics:{mobilized:false,policy:"balanced"},achievements:[],seenEvents:[],pendingEvent:clone(EVENTS.find(x=>x.turn===scenario.turn)||null),chronicle:[],weather:"Klar",gameOver:false};
}
export function currentDate(s){return weekLabel(s.dateStart,s.turn);}
export function factionFor(s){return FACTION_BY_ID[s.player];}
export function selectProvince(s,id){const n=clone(s);n.selectedProvince=id;n.stats.provincesVisited++;const own=n.units.find(u=>u.province===id&&u.faction===n.player&&u.strength>0);if(own)n.selectedUnit=own.id;return n;}
export function setLayer(s,layer){const n=clone(s);n.layer=layer;return n;}
export function endTurn(s){
 const n=clone(s);if(n.gameOver)return n;n.turn++;n.campaignTurn++;n.stats.rounds++;economyTick(n);productionTick(n);recalculateSupply(n);aiTurn(n);
 for(const u of n.units){if(u.faction===n.player){u.org=Math.min(100,u.org+3);u.fatigue=Math.max(0,u.fatigue-2);}}
 const due=EVENTS.find(e=>e.turn===n.campaignTurn&&!n.seenEvents.includes(e.id));
 const brief=EVENTS.find(e=>e.kind==="Lagebericht"&&e.turn===n.campaignTurn&&!n.seenEvents.includes(e.id));
 const event=due||brief;if(event)n.pendingEvent=clone(event);const seasonMonth=new Date(n.dateStart).getMonth();const weatherRoll=seeded(n.seed+n.campaignTurn*47)();n.weather=seasonMonth>=10||seasonMonth<=1?(weatherRoll<.45?"Schnee":weatherRoll<.75?"Frost":"Klar"):seasonMonth>=5&&seasonMonth<=8?(weatherRoll<.25?"Starkregen":weatherRoll<.5?"Hitze":"Klar"):(weatherRoll<.3?"Regen":"Klar");
 if(n.campaignTurn>=297&&n.scenario!=="sandbox"){n.gameOver=true;n.phase="ending";n.log.unshift({turn:n.turn,text:"Die europäische Kampagne erreicht ihr historisches Enddatum. Die Bilanz wird erstellt."});}
 n.log=n.log.slice(0,16);return n;
}
export function applyEventChoice(s,eventId,choice){const n=clone(s),e=EVENTS.find(x=>x.id===eventId);if(!e||n.seenEvents.includes(eventId))return{state:n,ok:false,reason:"Ereignis nicht verfügbar."};const invest=choice==="invest";if(invest){n.resources.industry=Math.max(0,n.resources.industry-1);n.resources.stability=Math.min(99,n.resources.stability+2);n.resources.morale=Math.min(99,n.resources.morale+1);n.resources.prestige=Math.min(99,n.resources.prestige+1);}else{n.resources.industry=Math.min(99,n.resources.industry+1);n.resources.morale=Math.max(0,n.resources.morale-1);}n.seenEvents.push(eventId);n.chronicle.unshift({date:e.date||currentDate(n),title:e.title,text:e.text,choice:invest?"Ressourcen bereitgestellt":"Zurückgestellt"});n.pendingEvent=null;n.log.unshift({turn:n.campaignTurn,text:"Ereignis entschieden: "+e.title+"."});return{state:n,ok:true};}
export function perform(s,fn){const n=clone(s);const result=fn(n);return{state:n,...result};}
