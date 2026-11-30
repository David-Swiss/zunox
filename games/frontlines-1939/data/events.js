const historical=[
[1,"1939-09-01","Der Angriff auf Polen","Deutsche Truppen greifen Polen an. Der Krieg in Europa beginnt.", "mobilize"],
[2,"1939-09-03","Kriegserklärungen","Grossbritannien und Frankreich erklären Deutschland den Krieg.", "diplomacy"],
[15,"1939-09-17","Einmarsch der Sowjetunion in Ostpolen","Die Sowjetunion marschiert gemäss dem geheimen Zusatzprotokoll des deutsch-sowjetischen Pakts in Ostpolen ein.", "supply"],
[36,"1940-05-10","Westfeldzug","Der deutsche Angriff auf die Niederlande, Belgien, Luxemburg und Frankreich beginnt.", "defend"],
[40,"1940-06-22","Waffenstillstand von Compiègne","Frankreich schliesst einen Waffenstillstand mit Deutschland; die Freien Französischen Kräfte setzen den Kampf fort.", "rebuild"],
[44,"1940-07-10","Luftschlacht um England","Die Luftkämpfe über Grossbritannien und dem Ärmelkanal eskalieren.", "air"],
[55,"1940-09-27","Dreimächtepakt","Deutschland, Italien und Japan schliessen den Dreimächtepakt.", "diplomacy"],
[68,"1941-03-11","Leih- und Pachtgesetz","Die Vereinigten Staaten schaffen die Grundlage für umfangreiche Unterstützung alliierter Staaten.", "industry"],
[95,"1941-06-22","Unternehmen Barbarossa","Der deutsche Angriff auf die Sowjetunion eröffnet die Ostfront.", "supply"],
[110,"1941-12-07","Angriff auf Pearl Harbor","Japan greift den US-Pazifikstützpunkt Pearl Harbor an.", "mobilize"],
[111,"1941-12-11","Kriegserklärungen an die USA","Deutschland und Italien erklären den Vereinigten Staaten den Krieg.", "diplomacy"],
[130,"1942-05-04","Schlacht im Korallenmeer","Die Seeschlacht im Korallenmeer begrenzt den japanischen Vormarsch im Südpazifik.", "navy"],
[140,"1942-06-04","Schlacht um Midway","Die US-Marine erringt einen wichtigen Sieg im Pazifik.", "navy"],
[151,"1942-08-23","Schlacht um Stalingrad","Die Kämpfe um Stalingrad erreichen eine entscheidende Eskalation.", "supply"],
[166,"1942-11-08","Operation Torch","Britisch-amerikanische Truppen landen in Französisch-Nordafrika.", "navy"],
[178,"1943-02-02","Ende der Schlacht von Stalingrad","Die verbliebenen deutschen Truppen im Kessel kapitulieren.", "morale"],
[185,"1943-07-05","Schlacht bei Kursk","Die deutsche Offensive bei Kursk beginnt; die Kämpfe werden zu einer der grössten Panzerschlachten.", "armor"],
[190,"1943-07-10","Landung auf Sizilien","Die Alliierten landen auf Sizilien.", "navy"],
[198,"1943-09-03","Waffenstillstand Italiens","Italien schliesst einen Waffenstillstand mit den Alliierten; die politische Lage zerfällt.", "politics"],
[220,"1944-01-22","Landung bei Anzio","Alliierte Truppen landen südlich von Rom.", "navy"],
[235,"1944-06-06","D-Day in der Normandie","Die alliierte Landung in der Normandie eröffnet eine grosse Westfront.", "defend"],
[240,"1944-06-22","Operation Bagration","Die sowjetische Grossoffensive gegen die deutsche Heeresgruppe Mitte beginnt.", "supply"],
[252,"1944-08-25","Befreiung von Paris","Alliierte und französische Kräfte befreien Paris.", "morale"],
[265,"1944-12-16","Ardennenoffensive","Deutsche Truppen beginnen eine letzte grosse Offensive im Westen.", "oil"],
[283,"1945-02-04","Konferenz von Jalta","Die alliierten Staats- und Regierungschefs beraten über die Nachkriegsordnung Europas und den weiteren Kriegsverlauf.", "diplomacy"],
[279,"1945-01-12","Weichsel-Oder-Operation","Die Rote Armee beginnt eine Grossoffensive Richtung Oder.", "defend"],
[290,"1945-04-16","Schlacht um die Seelower Höhen","Die sowjetische Offensive auf Berlin erreicht die Seelower Höhen.", "supply"],
[293,"1945-04-25","Zusammentreffen an der Elbe","Sowjetische und US-amerikanische Truppen treffen bei Torgau aufeinander.", "diplomacy"],
[296,"1945-05-08","Kriegsende in Europa","Die bedingungslose Kapitulation der deutschen Wehrmacht tritt in Kraft.", "peace"],
[300,"1945-08-15","Kriegsende im Pazifik","Japan kündigt die Annahme der Potsdamer Erklärung an; die formelle Kapitulation folgt am 2. September.", "peace"]
];
const templates=[
["Lagebesprechung: Versorgung","Der Generalstab meldet Engpässe bei Transport und Verteilung. Eine bessere Organisation kostet kurzfristig Ressourcen.","supply"],
["Industriebericht","Fabriken melden Verschleiss und fehlende Ersatzteile. Die Produktion kann umgestellt werden.","industry"],
["Stimmung im Hinterland","Die Bevölkerung reagiert auf Rationierung, Verluste und die Dauer des Krieges.","morale"],
["Diplomatische Note","Ein neutraler Staat bietet Gespräche über Handel und humanitäre Fragen an.","diplomacy"],
["Wetterlage","Schlechtes Wetter erschwert Strassenverkehr und Luftoperationen in mehreren Regionen.","weather"],
["Nachrichtendienst","Aus abgefangenen Funksprüchen ergibt sich ein unvollständiges Bild gegnerischer Planungen.","intel"],
["Sanitätsbericht","Feldlazarette benötigen zusätzliche medizinische Versorgung und Transportkapazität.","health"],
["Wiederaufbau","Kommunale Verwaltungen bitten um Material zur Reparatur ziviler Infrastruktur.","rebuild"],
["Geleitzugmeldung","Die Sicherung der Seewege bindet Schiffe und Treibstoff.","navy"],
["Ausbildungsbericht","Neue Rekruten benötigen Zeit, Ausrüstung und erfahrene Ausbilder.","training"]
];
const alternative=[
{id:"alt-poland-attack",turn:4,requiresPlayer:"germany",title:"Polnische Truppen überschreiten die Grenze",text:"Ein Grenzbericht meldet, dass polnische Einheiten nach einem Zwischenfall auf deutsches Gebiet vorgedrungen sind. Die Lage ist unübersichtlich. Deine Entscheidung bestimmt, ob daraus ein grösserer Konflikt entsteht. Dieses Ereignis ist ein fiktiver alternativer Spielverlauf.",kind:"Alternative Krise",choices:[{label:"Verhandlungen anbieten",effect:"negotiate"},{label:"Grenze defensiv sichern",effect:"defend"},{label:"Gegenangriff vorbereiten",effect:"counter"}]},
{id:"alt-soviet-offer",turn:8,requiresPlayer:"germany",title:"Moskau schlägt einen Rohstoffpakt vor",text:"Die sowjetische Führung bietet einen neuen Handelsvertrag an. Er könnte deine Industrie stärken, aber auch deine Abhängigkeit von sowjetischen Lieferungen erhöhen.",kind:"Alternative Entscheidung",choices:[{label:"Handel annehmen",effect:"soviet_trade"},{label:"Angebot ablehnen",effect:"soviet_reject"},{label:"Ostgrenze vorsorglich sichern",effect:"soviet_mobilize"}]},
{id:"alt-us-aid",turn:10,requiresPlayer:["britain","france","poland","ussr"],title:"Washington bietet Unterstützung an",text:"Die Vereinigten Staaten prüfen zusätzliche Lieferungen. Du kannst umfassende Hilfe annehmen, eine kleinere Lieferung verlangen oder politisch unabhängig bleiben.",kind:"Alternative Entscheidung",choices:[{label:"Umfangreiche Hilfe annehmen",effect:"accept_aid"},{label:"Nur wichtige Güter anfordern",effect:"limited_aid"},{label:"Angebot ablehnen",effect:"decline_aid"}]},
{id:"alt-malta",turn:12,requiresPlayer:["britain","france"],title:"Italien stellt Forderungen im Mittelmeer",text:"Rom fordert Zugeständnisse auf Malta und droht mit einer Verschärfung der Lage. Deine Reaktion beeinflusst die Beziehungen zu Italien.",kind:"Alternative Krise",choices:[{label:"Diplomatisch verhandeln",effect:"negotiate_malta"},{label:"Malta verteidigen",effect:"defend_malta"},{label:"Forderungen zurückweisen",effect:"reject_malta"}]},
{id:"alt-trade",turn:14,title:"Ein neutraler Staat bietet Rohstoffe an",text:"Ein neutraler Handelspartner bietet zusätzliche Lieferungen an. Die Konditionen sind teuer, könnten aber Engpässe verhindern.",kind:"Wirtschaftliche Entscheidung",choices:[{label:"Handelsvertrag abschliessen",effect:"accept_trade"},{label:"Angebot ablehnen",effect:"refuse_trade"}]}
];
const generated=Array.from({length:120},(_,i)=>{const t=templates[i%templates.length];return{ id:"brief-"+String(i+1).padStart(3,"0"),turn:3+i*2,date:null,title:t[0],text:t[1],kind:"Lagebericht",effect:t[2],choices:[{label:"Ressourcen bereitstellen",effect:"invest"},{label:"Vorläufig zurückstellen",effect:"conserve"}]};});
export const EVENTS=[
...alternative,
...historical.map(([turn,date,title,text,effect],i)=>({id:"history-"+String(i+1).padStart(3,"0"),turn,date,title,text,kind:"Historisches Ereignis",effect,choices:[{label:"Vorbereitungen verstärken",effect:"invest"},{label:"Vorsichtig abwarten",effect:"conserve"}]})),
...generated
].sort((a,b)=>a.turn-b.turn);
