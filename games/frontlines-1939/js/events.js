import{EVENTS}from"../data/events.js";
export function eventForTurn(campaignTurn,seen=[]){return EVENTS.find(e=>e.turn===campaignTurn&&!seen.includes(e.id))||null;}
export function eventChoiceOptions(event){return event?.choices||[{label:"Ressourcen bereitstellen",effect:"invest"},{label:"Abwarten",effect:"conserve"}];}
export function eventCount(){return EVENTS.length;}
