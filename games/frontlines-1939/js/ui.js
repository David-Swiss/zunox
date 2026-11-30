import{RESOURCE_LABELS}from"./economy.js";import{PROVINCES}from"./provinces.js";import{FACTION_BY_ID}from"../data/factions.js";
export function renderResources(el,state){el.innerHTML=Object.entries(state.resources).map(([k,v])=>'<div class="resource"><small>'+RESOURCE_LABELS[k]+'</small><strong>'+v+'</strong></div>').join("");}
export function renderLog(el,state){el.innerHTML=state.log.map(item=>'<p>Runde '+item.turn+' · '+item.text+'</p>').join("");}
export function renderProvince(el,p){const owner=FACTION_BY_ID[p.owner]?.name||(p.owner==="poland"?"Polen":"Neutral");el.innerHTML='<small>PROVINZ-INFO</small><h3>'+p.name+'</h3><p>Kontrolle: '+owner+'<br>Gelände: '+p.terrain+'<br>Industrie: '+p.industry+'/4<br>Nachbarn: '+p.neighbors.length+'</p>';}
