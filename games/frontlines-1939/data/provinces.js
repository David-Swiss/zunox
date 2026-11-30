// Approximate geographic positions for the 1939 European theatre.
// Coordinates are longitude/latitude; borders are schematic, not survey data.
const rows = [
"London|-0.1|51.5|britain|city","Paris|2.35|48.86|france|city","Berlin|13.4|52.52|germany|city","Warszawa|21.0|52.23|poland|city","Prag|14.42|50.08|neutral|city","Wien|16.37|48.21|neutral|city","Rom|12.5|41.9|italy|city","Amsterdam|4.9|52.37|neutral|city","Brüssel|4.35|50.85|neutral|city","Kopenhagen|12.57|55.68|neutral|city","Oslo|10.75|59.91|neutral|city","Stockholm|18.06|59.33|neutral|city","Helsinki|24.94|60.17|neutral|city","Moskau|37.62|55.75|ussr|city","Leningrad|30.3|59.93|ussr|city","Minsk|27.56|53.9|ussr|city","Kiew|30.52|50.45|ussr|city","Odessa|30.73|46.48|ussr|city","Budapest|19.04|47.5|neutral|city","Belgrad|20.46|44.82|neutral|city","Athen|23.73|37.98|neutral|city","Ankara|32.86|39.93|neutral|city","Madrid|-3.7|40.42|neutral|city","Lissabon|-9.14|38.72|neutral|city","Bern|7.45|46.95|neutral|mountain","Zürich|8.54|47.38|neutral|city","Warschau-West|20.7|52.25|poland|plains","Danzig|18.65|54.35|neutral|coast","Brest|23.7|52.1|poland|plains","Calais|1.85|50.95|france|coast","Dünkirchen|2.38|51.03|france|coast","Rotterdam|4.48|51.92|neutral|coast","Ruhrgebiet|7.1|51.45|germany|plains","Hamburg|9.99|53.55|germany|city","München|11.58|48.14|germany|city","Stuttgart|9.18|48.78|germany|city","Lyon|4.84|45.76|france|city","Marseille|5.37|43.3|france|coast","Bordeaux|-0.58|44.84|france|city","Toulouse|1.44|43.6|france|city","Brest-Frankreich|-4.49|48.39|france|coast","Nantes|-1.55|47.22|france|city","Birmingham|-1.9|52.49|britain|city","Liverpool|-2.98|53.41|britain|coast","Glasgow|-4.25|55.86|britain|city","Edinburgh|-3.19|55.95|britain|city","Belfast|-5.93|54.6|britain|coast","Dublin|-6.26|53.35|neutral|city","Tunis|10.18|36.8|neutral|coast","Tripolis|13.19|32.89|italy|desert","Bengasi|20.07|32.12|italy|desert","Tobruk|23.97|32.08|italy|desert","Kairo|31.24|30.04|neutral|desert","Alexandria|29.92|31.2|neutral|coast","Algier|3.06|36.75|neutral|coast","Oran|-0.64|35.7|neutral|coast","Casablanca|-7.59|33.57|neutral|coast","Rabat|-6.84|34.02|neutral|coast","Sofia|23.32|42.7|neutral|city","Bukarest|26.1|44.43|neutral|city","Krakau|19.94|50.06|poland|city","Lodz|19.46|51.76|poland|city","Smolensk|32.05|54.78|ussr|plains","Witebsk|30.2|55.19|ussr|plains","Riga|24.1|56.95|neutral|coast","Tallinn|24.75|59.44|neutral|coast","Kaunas|23.9|54.9|neutral|plains","Murmansk|33.08|68.97|ussr|coast","Archangelsk|40.54|64.54|ussr|coast","Gorki|44.0|56.33|ussr|city","Stalingrad|44.5|48.7|ussr|city","Rostow|39.7|47.23|ussr|city","Charkiw|36.23|49.99|ussr|city","Dnipro|35.05|48.46|ussr|city","Lwiw|24.03|49.84|poland|city","Kursk|36.19|51.73|ussr|plains","Brjansk|34.36|53.25|ussr|forest","Woronesch|39.2|51.67|ussr|city","Sewastopol|33.53|44.6|ussr|coast","Konstanza|28.63|44.18|neutral|coast","Sarajevo|18.41|43.86|neutral|mountain","Zagreb|15.98|45.81|neutral|city","Ljubljana|14.51|46.06|neutral|city","Skopje|21.43|41.99|neutral|city","Thessaloniki|22.94|40.64|neutral|coast","Palermo|13.36|38.12|italy|coast","Neapel|14.27|40.85|italy|coast","Florenz|11.25|43.77|italy|city","Genua|8.93|44.41|italy|coast","Turin|7.68|45.07|italy|city","Bologna|11.34|44.49|italy|city","Bari|16.87|41.12|italy|coast","Tarent|17.23|40.47|italy|coast","Sardinien|9.0|40.0|italy|coast","Korsika|9.0|42.0|neutral|coast","Sizilien|14.0|37.5|italy|coast","Malta|14.38|35.94|britain|coast","Gibraltar|-5.35|36.14|britain|coast","Reykjavik|-21.94|64.15|neutral|coast","Südschweden|14.0|56.5|neutral|forest","Nordfrankreich|2.0|49.5|france|plains","Normandie|-0.5|49.2|france|coast","Burgund|4.8|47.0|france|plains","Elsass|7.5|48.5|france|hills","Lothringen|6.0|49.0|france|hills","Bayern|11.5|48.8|germany|plains","Sachsen|13.5|51.0|germany|plains","Schlesien|17.0|51.0|germany|plains","Ostpreussen|20.5|54.5|germany|plains","Pommern|15.5|53.5|germany|coast","Hannover|9.7|52.4|germany|plains","Hessen|9.0|50.6|germany|hills","Saarland|6.9|49.3|germany|hills","Westfalen|7.5|51.5|germany|plains","Böhmen|15.0|49.8|neutral|hills","Mähren|16.8|49.2|neutral|hills","Slowakei|19.5|48.7|neutral|hills","Transsilvanien|24.5|46.5|neutral|mountain","Bessarabien|28.5|47.0|neutral|plains","Krim|34.0|45.2|ussr|coast","Kuban|39.0|45.0|ussr|plains","Donbass|37.5|48.0|ussr|plains","Wolga|46.0|51.0|ussr|plains","Ural-West|56.0|55.0|ussr|forest","Ural-Ost|62.0|55.0|ussr|forest","Nordafrika-West|-1.0|30.0|neutral|desert","Libysche Wüste|22.0|27.0|italy|desert","Sinai|33.5|29.5|neutral|desert","Palästina|35.2|31.8|neutral|desert","Transjordanien|36.0|31.0|neutral|desert","Syrien|38.0|35.0|neutral|desert","Libanon|35.8|33.9|neutral|coast","Irak|44.0|33.0|neutral|desert","Iran|51.0|32.0|neutral|mountain","Ägäis|25.0|38.0|neutral|coast","Kreta|24.8|35.2|neutral|coast","Rhodos|28.2|36.2|neutral|coast","Zypern|33.4|35.1|neutral|coast","Nordsee|4.0|57.0|neutral|coast","Ärmelkanal|-1.0|50.5|neutral|coast","Biskaya|-5.0|45.0|neutral|coast","Westliches Mittelmeer|5.0|38.0|neutral|coast","Zentrales Mittelmeer|15.0|34.0|neutral|coast","Östliches Mittelmeer|29.0|34.0|neutral|coast","Atlantik-Ost|-12.0|45.0|neutral|coast","Baltikum-Nord|25.0|58.0|neutral|coast","Baltikum-Süd|24.0|55.0|neutral|plains","Karpaten|24.0|47.0|neutral|mountain","Alpen-West|8.0|46.0|neutral|mountain","Alpen-Ost|13.0|47.0|neutral|mountain","Schweizer Mittelland|8.2|47.0|neutral|hills","Südfrankreich|3.0|44.0|france|plains","Norditalien|10.0|45.5|italy|plains","Südpolen|20.0|50.0|poland|plains","Weissrussland|28.0|53.5|ussr|plains","Westrussland|35.0|54.0|ussr|plains",
"New York|-74.0|40.71|neutral|city|USA",
"Washington|-77.04|38.9|neutral|city|USA",
"Ottawa|-75.7|45.42|neutral|city|Kanada",
"Mexico-Stadt|-99.13|19.43|neutral|city|Mexiko",
"Havanna|-82.37|23.13|neutral|city|Kuba",
"Rio de Janeiro|-43.2|-22.9|neutral|city|Brasilien",
"Buenos Aires|-58.38|-34.6|neutral|city|Argentinien",
"Santiago|-70.67|-33.45|neutral|city|Chile",
"Lima|-77.04|-12.05|neutral|city|Peru",
"Bogotá|-74.08|4.71|neutral|city|Kolumbien",
"Tokyo|139.69|35.68|neutral|city|Japan",
"Osaka|135.5|34.69|neutral|city|Japan",
"Beijing|116.4|39.9|neutral|city|China",
"Shanghai|121.47|31.23|neutral|city|China",
"Nanjing|118.8|32.06|neutral|city|China",
"Seoul|126.98|37.57|neutral|city|Korea",
"Delhi|77.21|28.61|neutral|city|Britisch-Indien",
"Mumbai|72.88|19.08|neutral|city|Britisch-Indien",
"Bangkok|100.5|13.75|neutral|city|Thailand",
"Singapore|103.82|1.35|neutral|city|Singapur",
"Jakarta|106.85|-6.21|neutral|city|Niederländisch-Indien",
"Manila|120.98|14.6|neutral|city|Philippinen",
"Sydney|151.21|-33.87|neutral|city|Australien",
"Melbourne|144.96|-37.81|neutral|city|Australien",
"Auckland|174.76|-36.85|neutral|city|Neuseeland",
"Cape Town|18.42|-33.92|neutral|city|Südafrika",
"Johannesburg|28.05|-26.2|neutral|city|Südafrika",
"Nairobi|36.82|-1.29|neutral|city|Kenia",
"Lagos|3.38|6.52|neutral|city|Nigeria",
"Dakar|-17.45|14.69|neutral|city|Senegal",
"Addis Abeba|38.75|8.98|neutral|city|Äthiopien",
"Bagdad|44.36|33.31|neutral|city|Irak",
"Teheran|51.39|35.69|neutral|city|Iran",
"Kabul|69.17|34.53|neutral|city|Afghanistan",
"Karatschi|67.01|24.86|neutral|city|Britisch-Indien",
"Jerusalem|35.21|31.77|neutral|city|Palästina",


];
const COUNTRY_BY_CITY={Tunis:"Tunesien",Bern:"Schweiz",Zürich:"Schweiz",Prag:"Tschechoslowakei",Wien:"Österreich",Amsterdam:"Niederlande",Brüssel:"Belgien",Kopenhagen:"Dänemark",Oslo:"Norwegen",Stockholm:"Schweden",Helsinki:"Finnland",Budapest:"Ungarn",Belgrad:"Jugoslawien",Athen:"Griechenland",Ankara:"Türkei",Madrid:"Spanien",Lissabon:"Portugal",Dublin:"Irland",Sofia:"Bulgarien",Bukarest:"Rumänien",Riga:"Lettland",Tallinn:"Estland",Kaunas:"Litauen",Danzig:"Freie Stadt Danzig",Kairo:"Ägypten",Alexandria:"Ägypten",Algier:"Französisch-Algerien",Oran:"Französisch-Algerien",Casablanca:"Marokko",Rabat:"Marokko",Konstanza:"Rumänien",Sarajevo:"Jugoslawien",Zagreb:"Jugoslawien",Ljubljana:"Jugoslawien",Skopje:"Jugoslawien",Thessaloniki:"Griechenland",Reykjavik:"Island"};
const records=rows.map(line=>{const [name,lon,lat,owner,terrain,country]=line.split("|");return{name,lon:+lon,lat:+lat,owner,terrain,country:country||COUNTRY_BY_CITY[name]||null};});
const project=r=>({x:(r.lon+22)*1.05,y:(72-r.lat)*1.12});
export const PROVINCES=records.map((r,i)=>{const pos=project(r);return{id:"p"+String(i+1).padStart(3,"0"),name:r.name,owner:r.owner,terrain:r.terrain,country:r.country,industry:r.terrain==="city"?4:r.terrain==="plains"?2:1,lon:r.lon,lat:r.lat,x:pos.x,y:pos.y,neighbors:[]};});
for(let i=0;i<PROVINCES.length;i++){const a=PROVINCES[i],near=PROVINCES.map((b,j)=>({id:b.id,j,d:Math.hypot(a.x-b.x,a.y-b.y),sameGroup:!!a.country===!!b.country&&(!a.country||a.country===b.country)})).filter(v=>v.j!==i&&v.sameGroup&&(!a.country||v.d<=10)).sort((x,y)=>x.d-y.d).slice(0,3);for(const n of near){if(!a.neighbors.includes(n.id))a.neighbors.push(n.id);}}
for(const a of PROVINCES)for(const id of [...a.neighbors]){const b=PROVINCES.find(p=>p.id===id);if(b&&!b.neighbors.includes(a.id))b.neighbors.push(a.id);}
