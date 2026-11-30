import{FACTION_BY_ID}from"../data/factions.js";import{PROVINCES}from"./provinces.js";import{economyTick}from"./economy.js";import{weekLabel,seeded,clone}from"./utils.js";
export function createState(factionId,difficulty="normal",seed=19390901){const f=FACTION_BY_ID[factionId]||FACTION_BY_ID.germany;return{version:1,seed,turn:1,dateStart:"1939-09-01",phase:"map",paused:false,difficulty,player:factionId,resources:clone(f.start),selectedProvince:null,layer:"political",camera:{x:0,y:0,zoom:1},log:[{turn:1,text:"Der Feldzug beginnt. Die Lage ist angespannt."}],stats:{rounds:0,provincesVisited:0},rngState:seed};}
export function endTurn(state){const next=clone(state);next.turn++;next.stats.rounds++;economyTick(next);const random=seeded(next.seed+next.turn*7919);if(random()<.25)next.log.unshift({turn:next.turn,text:"Lagebericht: Nachschub und Industrie werden neu bewertet."});next.log=next.log.slice(0,12);return next;}
export function currentDate(state){return weekLabel(state.dateStart,state.turn);}
export function factionFor(state){return FACTION_BY_ID[state.player];}
export function selectProvince(state,id){const next=clone(state);next.selectedProvince=id;next.stats.provincesVisited++;return next;}
export function setLayer(state,layer){const next=clone(state);next.layer=layer;return next;}
