import{FACTIONS,FACTION_BY_ID}from"../data/factions.js";import{createState,endTurn,currentDate,selectProvince,setLayer}from"./engine.js";import{WorldMap}from"./map.js";import{saveGame,loadGame}from"./save.js";import{renderResources,renderLog,renderProvince}from"./ui.js";import{validateData}from"./provinces.js";import{initDebug}from"./debug.js";import{initAudio}from"./audio.js";
const $=id=>document.getElementById(id);let state=null,map=null,paused=false;
function showError(message){const box=$("errorBox");box.textContent="SPIELFEHLER\n"+message;box.classList.remove("hidden");}
window.addEventListener("error",e=>showError((e.message||"Unbekannter Fehler")+" · "+(e.filename||"")+" :"+(e.lineno||"")));
window.addEventListener("unhandledrejection",e=>showError(String(e.reason||"Nicht behandelter Fehler")));
const validation=validateData();if(!validation.ok)showError(validation.errors.join("\n"));
function refresh(){if(!state)return;const faction=FACTION_BY_ID[state.player];$("playerName").textContent=faction.name;$("dateLabel").textContent=currentDate(state);$("turnLabel").textContent=String(state.turn).padStart(2,"0");renderResources($("resourceBar"),state);renderLog($("log"),state);$("statusMessage").textContent="Runde "+state.turn+" · "+faction.goal;if(map){map.selected=state.selectedProvince;map.layer=state.layer;map.draw();}}
function openGame(next){state=next;$("menu").classList.add("hidden");$("game").classList.remove("hidden");if(map)map.destroy();map=new WorldMap($("worldMap"),p=>{state=selectProvince(state,p.id);renderProvince($("selectedInfo"),p);refresh();});refresh();saveGame(state);}
function toMenu(){$("game").classList.add("hidden");$("menu").classList.remove("hidden");$("pauseOverlay").classList.add("hidden");paused=false;}
function togglePause(value=!paused){paused=value;$("pauseOverlay").classList.toggle("hidden",!paused);$("pauseButton").textContent=paused?"▶ Fortsetzen":"Ⅱ Pause";}
$("factionSelect").innerHTML=FACTIONS.map(f=>'<option value="'+f.id+'">'+f.name+'</option>').join("");$("startButton").addEventListener("click",()=>{initAudio();openGame(createState($("factionSelect").value,$("difficultySelect").value));});
$("loadButton").addEventListener("click",()=>{const result=loadGame();if(result.ok)openGame(result.state);else{$("statusMessage")?.replaceChildren(document.createTextNode(result.reason));alert(result.reason);}});
$("endTurnButton").addEventListener("click",()=>{if(paused)return;state=endTurn(state);refresh();saveGame(state);});
$("saveButton").addEventListener("click",()=>{const r=saveGame(state);$("statusMessage").textContent=r.ok?"Spielstand gespeichert.":r.error;});
$("pauseSaveButton").addEventListener("click",()=>saveGame(state));$("pauseButton").addEventListener("click",()=>togglePause());$("resumeButton").addEventListener("click",()=>togglePause(false));$("quitButton").addEventListener("click",toMenu);$("menuButton").addEventListener("click",toMenu);
$("zoomIn").addEventListener("click",()=>map?.setZoom(map.zoom*1.2));$("zoomOut").addEventListener("click",()=>map?.setZoom(map.zoom/1.2));$("resetView").addEventListener("click",()=>map?.center());
document.querySelectorAll(".layer").forEach(btn=>btn.addEventListener("click",()=>{document.querySelectorAll(".layer").forEach(b=>b.classList.toggle("active",b===btn));state=setLayer(state,btn.dataset.layer);refresh();}));
document.addEventListener("visibilitychange",()=>{if(document.hidden&&state){togglePause(true);saveGame(state);}});
window.addEventListener("pagehide",()=>{if(state)saveGame(state);});
if(new URLSearchParams(location.search).has("debug"))initDebug($("debugPanel"),()=>state,()=>{state=endTurn(state);refresh();saveGame(state);});
