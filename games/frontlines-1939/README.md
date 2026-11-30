# FRONTLINES 1939 – ZUNOX

Ein eigenständiges, deutschsprachiges Grand-Strategy-Browsergame für GitHub Pages. Statisches HTML, CSS und JavaScript mit ES-Modulen – kein Build-Schritt, keine externen Bibliotheken und keine externen Bild- oder Audiodateien.

## Start und Steuerung

- GitHub Pages: `/zunox/games/frontlines-1939/`
- Zurück zur ZUNOX-Startseite über den Link oben links
- Provinz antippen: Gebiet auswählen; eigene Divisionen erscheinen in der Provinzinfo und können dort einzeln ausgewählt werden\n- Truppen bewegen: Division auswählen, erreichbares eigenes Zielgebiet antippen und „Truppen bewegen“ ausführen; Panzer und motorisierte Verbände haben grössere Bewegungsreichweite\n- Krieg und Angriffsplanung: Zielgebiet auswählen, bei Bedarf Krieg erklären, eigene Divisionen aus der näheren Umgebung auswählen und vor dem Angriff Siegchance sowie erwartete Verluste anzeigen lassen; nach Bestätigung wird das Gefecht ausgewürfelt und Gebietskontrolle aktualisiert
- Karte ziehen: verschieben; Mausrad oder +/−: Zoom
- Aktionen: Bewegen, Angreifen, Rekrutieren, Industrie bauen, Forschen, Diplomatie, Luftwaffe, Marine, Aufklärung und Politik
- Zug beenden: eine Woche fortschreiten; KI und Wirtschaft werden verarbeitet
- Pause oder Tab-Wechsel: pausiert die Partie und speichert automatisch
- Speichern/Laden: drei manuelle Slots; Slot 1 erhält zusätzlich den automatischen Rundenspeicher

## Inhalt der Vollversion

- Sieben spielbare Fraktionen: Deutsches Reich, Grossbritannien, Sowjetunion, USA, Frankreich, Italien und Polen\n- Die USA werden im Europa-Spielraum als Übersee-Kommando in Gibraltar dargestellt; die nordamerikanische Heimatfront ist nicht Teil der aktuellen Karte
- Je nach gewähltem Land wechseln Diplomatie, Starttruppen und KI-Gegner; Japan als vereinfachte Hintergrundmacht im Pazifik
- Weltkarte mit Ländergrenzen für 177 Staaten sowie umschaltbarer Europa-Detailansicht; 156 europäische Gebiete plus zusätzliche anklickbare Weltstädte, Zoom und Verschieben
- Politische, Gelände-, Industrie- und Versorgungsebenen; alle Länder und Städte sind direkt anklickbar und zeigen Land, Bündnisstatus, Streitkräfte und Ressourcen
- Wöchentlicher Rundenablauf, seeded Zufall, Wirtschaft und Ressourcen
- Divisionen: Infanterie, Panzer, motorisierte Infanterie, Gebirgsjäger, Fallschirmjäger und Artillerie
- Bewegung mit Reichweiten je Division, Besetzung unbewachter Gebiete, Eroberung nach Siegen, Gelände- und Wettermodifikatoren, Moral/Organisation, Nachschub, Verluste und Schlachtberichte\n- Neuer Operationsplaner: auswählbare Divisionen, berechnete Siegchance in Prozent vor dem Losschicken und geschätzte Verluste; berücksichtigt Einheitentyp, Stärke, Organisation, Versorgung und Gelände\n- In der Europa-Ansicht werden die vorhandenen Ländergrenzen zusätzlich über den Gebietsflächen gezeichnet; Länderflächen lassen sich direkt anklicken
- KI-Züge mit deterministischen, begrenzten Heuristiken
- Produktion, Industrieausbau, Forschung, Luftmissionen, Marineaufträge und Nachrichtendienst
- Diplomatie mit Gesprächen, Hilfen, Kriegserklärungen und Waffenstillständen
- Politik mit Mobilisierung, Rationierung, Wiederaufbau, Verhandlungsfrieden und Verteidigungsziel
- Interaktive Ereigniskarten mit mehreren Konsequenzen; alternative Krisen wie ein polnischer Grenzvorstoss, ein sowjetisches Handelsangebot oder US-Hilfe können unterschiedlich beantwortet werden; 30 historische Ereignisse, 5 alternative Krisen und 120 fiktive Lageberichte
- Szenarien: Kampagne, Polen 1939, Westfront 1940, Ostfront 1941, Nordafrika 1942, Normandie 1944, Kriegsende 1945 und Sandbox
- Historischer Kodex, Personenübersicht, Chronik, Statistik und 40 Erfolge
- Drei Speicherstände, Prüfsumme, Backup-Fallback und Migration des alten Phase-1-Speicherformats
- Debug-Modus mit `?debug=1`

## Historische und ethische Einordnung

Die Karte nutzt vereinfachte geografische Koordinaten für Städte und Regionen. Die eingeblendeten Ländergrenzen und Landumrisse stammen aus Natural Earth 1:110m und sind daher generalisiert, nicht exakt vermessene oder historische Grenzen von 1939. Provinzpositionen und Nachbarschaften sind spielerisch vereinfacht. Historische Ereignisse sind sachlich eingeordnet; alternative Entscheidungen sind als Spielverläufe gekennzeichnet. Keine NS-Symbole, Runen oder Propaganda. Der Holocaust und andere Verbrechen sind keine Spielmechaniken. Der Kodex enthält eine respektvolle historische Einordnung. Die angezeigten Werte für Fluchtbewegungen und Infrastrukturschäden sind abstrakte Belastungsindizes, keine historischen Opferzahlen.

## Qualitätssicherung

### Durchgeführte statische Prüfungen
- Alle JavaScript-Module auf Syntax geprüft
- Sieben Fraktionen auf Startgebiet, Starttruppen und Diplomatie geprüft
- Polen als spielbare Fraktion mit eigenen Ressourcen, Hauptstadt und drei Startdivisionen geprüft
- KI-Gefechte mit Verlusten, Rückzug und Gebietseroberung geprüft
- Relative ES-Modulpfade und Moduldateien geprüft
- ZUNOX-Katalogeintrag und Spiel-HTML auf benötigte Bedienelemente geprüft
- Ereignisdaten: 30 historische, 5 alternative Krisen und 120 fiktive Einträge; Entscheidungsfolgen für Diplomatie und Ressourcen geprüft
- Provinzdatensatz: 192 Einträge; 177 Welt-Ländergrenzen, 178 Länder-Datensätze und alle Länder-/Stadtmarker geprüft; Nachbarschaften werden beim Start validiert
- Speicherformat mit Prüfsumme, Backup und Migration geprüft

### iPad-Testliste
1. ZUNOX öffnen und FRONTLINES 1939 starten.
2. Alle sieben Nationen auswählen, ihre Startressourcen und Ziele vergleichen und jede Kampagne starten.
3. Alle acht Szenarien starten.
4. Provinzen antippen; eigene und unbekannte Gebiete prüfen.
5. Karte ziehen, zoomen und Kartenebenen wechseln.
6. Eigene Division bewegen und einen angrenzenden Feind angreifen.
7. Rekrutieren, Industrie ausbauen und Forschung starten.
8. Diplomatie, Politik, Luftwaffe, Marine und Aufklärung ausprobieren.
9. Ereignisentscheidung treffen, Zug beenden und KI-Zug abwarten.
10. Slot 1–3 speichern/laden, Pause, Tab-Wechsel und `?debug=1` testen.

## Bekannte Grenzen

- Die Weltkarte zeigt globale Landumrisse und anklickbare Länder sowie ausgewählte Städte; die detaillierten Bewegungs- und Eroberungsregeln bleiben auf den europäischen Spielraum beschränkt. Die Länderwerte ausserhalb der sieben spielbaren Fraktionen sind abstrakte Spielwerte (Skala 1–10), keine exakten historischen Statistiken. Provinzpositionen bilden keine exakten Grenzen oder Distanzen ab.
- Luft- und Marineoperationen sind strategische Kennwerte/Aufträge, keine separat animierten Echtzeitgefechte.
- Die KI verwendet einfache deterministische Heuristiken und ist keine vollwertige historische Operations-KI.
- Ereignisse und alternative Verläufe sind spielerisch abstrahiert; nicht jeder historische Verlauf wird simuliert.
- Opfer- und Flüchtlingszahlen werden nicht erfunden; die Folgen werden als abstrakte Belastungsindizes ausgewiesen.
- Ein echter iPad-Safari-Lauf und die Kontrolle des Live-GitHub-Pages-Deployments müssen nach dem Merge erfolgen.

## Entwicklung

```bash
git checkout feature/frontlines-1939-phase-1
git pull
```

Alle Dateien liegen in `games/frontlines-1939/`. Das Projekt kann direkt als GitHub-Pages-Unterverzeichnis betrieben werden.


## Kartendaten

Die globalen Landumrisse und Ländergrenzen basieren auf Natural Earth 1:110m (Public Domain). Diese Auflösung ist für eine Übersichtskarte gedacht; für eine präzise Europa-Detailkarte muss später auf Natural Earth 1:10m oder gleichwertige hochauflösende Grenzdaten gewechselt werden. Provinzpositionen und spielinterne Nachbarschaften sind für das Spiel vereinfacht.
