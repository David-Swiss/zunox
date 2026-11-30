export const FACTIONS=[
{id:"germany",name:"Deutsches Reich",short:"DR",side:"axis",color:"#a66d58",start:{industry:9,steel:7,coal:9,oil:3,food:8,manpower:8,prestige:5,morale:7,stability:6},goal:"Militärische Kontrolle und politische Handlungsfähigkeit sichern."},
{id:"britain",name:"Grossbritannien",short:"GB",side:"allies",color:"#6689a5",start:{industry:7,steel:6,coal:9,oil:5,food:7,manpower:5,prestige:7,morale:8,stability:8},goal:"Insel und Seewege verteidigen, Verbündete unterstützen."},
{id:"ussr",name:"Sowjetunion",short:"SU",side:"allies",color:"#9a745f",start:{industry:8,steel:8,coal:8,oil:7,food:7,manpower:10,prestige:5,morale:6,stability:6},goal:"Staatsgebiet sichern und industrielle Kapazität mobilisieren."},
{id:"usa",name:"Vereinigte Staaten",short:"USA",side:"allies",color:"#587d9b",start:{industry:10,steel:10,coal:9,oil:10,food:10,manpower:9,prestige:8,morale:7,stability:9},goal:"Wirtschaftliche Stärke und globale Handlungsfreiheit bewahren."},
{id:"france",name:"Frankreich",short:"F",side:"allies",color:"#718b9c",start:{industry:6,steel:5,coal:6,oil:3,food:8,manpower:6,prestige:7,morale:7,stability:7},goal:"Das Staatsgebiet verteidigen und die Republik erhalten."},
{id:"italy",name:"Italien",short:"I",side:"axis",color:"#9a8b65",start:{industry:5,steel:4,coal:4,oil:2,food:6,manpower:6,prestige:5,morale:6,stability:6},goal:"Mediterrane Interessen verfolgen und Versorgung sichern."},
{id:"poland",name:"Polen",short:"PL",side:"allies",color:"#a87562",start:{industry:5,steel:4,coal:4,oil:2,food:7,manpower:8,prestige:5,morale:7,stability:6},goal:"Die Unabhängigkeit verteidigen, Mobilmachung organisieren und Verbündete gewinnen."}
];
export const FACTION_BY_ID=Object.fromEntries(FACTIONS.map(f=>[f.id,f]));
