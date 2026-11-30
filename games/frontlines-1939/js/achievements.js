import{ACHIEVEMENTS}from"../data/achievements.js";
export function updateAchievements(state){const s=state.stats,owned=state.units.filter(u=>u.faction===state.player),done=state.tech.completed,trees=new Set(done.map(id=>({infantry:"Heer",armor:"Heer",artillery:"Heer",logistics:"Logistik",radio:"Luft",fighters:"Luft",bombers:"Luft",submarines:"Marine",convoys:"Marine",industry:"Wirtschaft",cryptography:"Aufklärung",rockets:"Forschung",atomic:"Forschung"}[id]))),checks={
"first-step":true,"first-battle":s.battlesWon>=1,"frontline":s.rounds>=5,"strategist":s.battlesWon>=10,"territory":s.provincesCaptured>=1,"expansion":s.provincesCaptured>=5,"continental":s.provincesCaptured>=20,
"recruiter":(s.recruits||0)>=1,"army":owned.length>=10,"engineer":(s.industryBuilds||0)>=1,"industry":(s.industryBuilds||0)>=5,"scholar":done.length>=1,"innovator":done.length>=5,
"diplomat":(s.diplomaticActions||0)>=1,"statesman":(s.diplomaticActions||0)>=3,"air-command":(s.airMissions||0)>=1,"sea-command":(s.navalMissions||0)>=1,"observer":(s.intelActions||0)>=1,"mobilization":(s.politicalActions||0)>=1,
"survivor":s.rounds>=10,"veteran":s.rounds>=50,"long-war":s.rounds>=100,"historian":state.seenEvents.length>=5,"historical-eye":state.seenEvents.length>=10,
"balanced":state.resources.stability>=8,"morale":state.resources.morale>=8,"supply":owned.some(u=>u.supply>=100),"logistics":owned.filter(u=>u.supply>=100).length>=5,
"defender":(s.defenseWins||0)>=3,"commander":(s.battlesStarted||0)>=20,"patient":(s.battlesStarted||0)===0&&s.rounds>=5,"planner":trees.size>=3,"recovery":state.resources.stability>=9,
"resourceful":state.resources.steel>=15&&state.resources.coal>=15,"naval-guard":state.navy.convoySafety>=80,"air-superiority":state.air.superiority>=80,"intel-master":state.intel.level>=80,
"campaign-finish":state.gameOver,"low-loss":state.gameOver&&s.ownLosses<100,"sandbox":state.scenario==="sandbox"
};const existing=new Set(state.achievements);for(const a of ACHIEVEMENTS)if(checks[a.id]&&!existing.has(a.id)){state.achievements.push(a.id);state.log.unshift({turn:state.campaignTurn,text:"Erfolg freigeschaltet: "+a.name+"."});}return state.achievements;}
