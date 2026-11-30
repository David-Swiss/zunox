export const UNIT_TYPES={
infantry:{name:"Infanterie",cost:3,attack:3,defense:5,move:1,icon:"I"},
armor:{name:"Panzer",cost:6,attack:8,defense:4,move:2,icon:"P"},
motorized:{name:"Motorisierte Infanterie",cost:5,attack:4,defense:4,move:2,icon:"M"},
mountain:{name:"Gebirgsjäger",cost:4,attack:4,defense:5,move:1,icon:"G"},
paratrooper:{name:"Fallschirmjäger",cost:5,attack:5,defense:3,move:1,icon:"F"},
artillery:{name:"Artillerie",cost:4,attack:6,defense:2,move:1,icon:"A"}
};
export function makeUnit(id,faction,province,type="infantry"){return{id,faction,province,type,strength:100,org:80,experience:0,supply:100,fatigue:0};}
export function recruit(state,type,province){const spec=UNIT_TYPES[type];if(!spec||state.resources.industry<spec.cost||state.resources.manpower<2)return{ok:false,reason:"Nicht genügend Industrie oder Arbeitskräfte."};state.resources.industry-=spec.cost;state.resources.manpower-=2;const id="DIV-"+String(state.nextUnit++).padStart(3,"0");state.units.push(makeUnit(id,state.player,province,type));state.log.unshift({turn:state.turn,text:spec.name+" wurde in "+province+" aufgestellt."});return{ok:true,id};}
export function unitsAt(state,province){return state.units.filter(u=>u.province===province&&u.strength>0);}
export function moveUnit(state,unitId,target){const unit=state.units.find(u=>u.id===unitId&&u.faction===state.player);if(!unit)return{ok:false,reason:"Keine eigene Division ausgewählt."};const from=state.provinces.find(p=>p.id===unit.province),to=state.provinces.find(p=>p.id===target);if(!from||!to||!from.neighbors.includes(target))return{ok:false,reason:"Das Ziel ist nicht direkt benachbart."};if(to.owner!==state.player)return{ok:false,reason:"Feindliches Gebiet muss angegriffen werden."};if(unit.org<15)return{ok:false,reason:"Die Division ist zu erschöpft."};unit.province=target;unit.org=Math.max(0,unit.org-8);unit.fatigue=Math.min(100,unit.fatigue+8);return{ok:true};}
