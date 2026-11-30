import{EVENTS}from"../data/events.js";
export function eventForTurn(campaignTurn,seen=[],player=null){return EVENTS.find(e=>e.turn<=campaignTurn&&!seen.includes(e.id)&&(!e.requiresPlayer||(Array.isArray(e.requiresPlayer)?e.requiresPlayer.includes(player):e.requiresPlayer===player)))||null;}
export function eventChoiceOptions(event){return event?.choices||[{label:"Ressourcen bereitstellen",effect:"invest"},{label:"Abwarten",effect:"conserve"}];}
export function eventCount(){return EVENTS.length;}
