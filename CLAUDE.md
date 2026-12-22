# Pflegegradassistent für Berater – Projektanweisung

Diese Datei wird bei jeder Sitzung automatisch geladen. Sie ersetzt das fehlende
Gedächtnis zwischen Sitzungen. Bei Änderungen an der Arbeitsweise hier nachtragen.

**Arbeitsstand: v67.16** (22.12.2026) – Vier-Spalten-Wahl statt Slider in der eigenen
Einschätzung, NUR für Erwachsene (Regel 91). Die 0–3-Kriterien der Module 1/2/3/4/6 (und
4.5.16) werden jetzt wie im Gutachten angekreuzt: vier Knöpfe nebeneinander (0,1,2,3), die
gewählte Stufe grün markiert – alle Positionen auf einen Blick erkennbar. **Modul 5** behält
den Häufigkeits-Slider, **Kinderfälle** behalten vorerst den Slider (samt Sperre/Dämpfung,
Regeln 56/57). Reine Darstellung, geschrieben wird weiter über `updateValue → setzeBewertung`
(Regel 11); keine Logik-/Rechenänderung. `goldOberflaeche()` zählt jetzt „bedienbares
Eigen-Bedienelement" (Slider ODER Vier-Spalten-Wahl) – Zusage 64 bedienbar / 0 gesperrt bleibt.
Selbsttest 2249/2249, Servertest 113/113 (Server unverändert); noch NICHT als Master freigegeben.
**Vorher:** v67.15 (kompaktere Kriterienzeilen, Regel 90: `.vorg-box`/`.own-box` flacher,
Anhörungszeile ~119 statt ~216 px);
v67.14 (Bild-zuerst-Lesung als Modus auf Knopfdruck, Regel 89);
v67.13 (schlanker Rückfall beim Einlesen greift auch beim Timeout, Regel 39/63);
v67.12 (Befund-/Vordaten-Block überlebt den Merge, Regel 88).

**Mastercode: v67.08** (Stand 15.12.2026). Geprüfter, freigegebener Referenzstand –
Git-Tag `v67.08-master` (Vorgänger `v67.07-master`). Selbsttest 2190/2190 grün, alle
JS-Dateien syntaktisch sauber, lokal und Remote identisch. Zuletzt: Konflikt-Hinweis unter
dem Gutachten-Kopffeld (Regel 86). Gemeldet (Herr Kaufmann): Gutachten „kein Pflegegrad /
10,00", die eingelesenen Kriterien ergaben aber 20 / Pflegegrad 1. Das Kopffeld zeigte 10,
weil die Gutachten-Zusammenfassung (`stateOrig.extracted`) die Rechnung bestimmt (Regel 48).
Jetzt zeigt die App beide Zahlen sichtbar unter dem Kopffeld und bietet den Knopf „Modulwerte
verwenden", der die Zusammenfassung verwirft, sodass die Kriterien gelten. Keine stille
Automatik (mal ist die Zusammenfassung zu niedrig, mal unterlesen die Kriterien – Regel 83);
der Berater entscheidet. Vorgänger-Stand: Abhängigkeit 4.2.6 ↔ 4.6.1 (Regel 85). Davor: Gitter
„Kognitiver Befund / Psychische Problemlagen" (Regel 84), GESAMT-Gegenprobe (Regel 83). Gemeldet (Medicproof, Fall Dopczynski): Gutachten wies Modul 5 = 15 und
Gesamt 43,75 aus; beim Einlesen fehlten die Besuchszeilen 4.5.13/4.5.14, Modul 5 kam mit 10/
38,75 – und KEINE Prüfung schlug an, weil die Gegenproben nur die gedruckten EINZELpunkte je
Modul vergleichen (bei Modul 5 oft nicht erfasst). Die neue Gesamt-Gegenprobe hängt an der
ausgewiesenen Gesamtpunktzahl und den gewichteten Punkten je Modul und benennt das
abweichende Modul. Die Modul-5-Rechnung selbst ist korrekt (gegen SGB XI Anlage 2 und
wasmirzusteht.de geprüft) und bleibt unangetastet. Wiederherstellungspunkt für alles Weitere.

## Was die App ist
Lokale Web-App für einen Pflegeberater (Familiara GmbH). Liest deutsche Pflegegutachten
(Medizinischer Dienst, Medicproof) ein, lässt die NBA-Modulwerte prüfen und erzeugt eine
pflegefachliche Stellungnahme bzw. einen Widerspruch. Läuft lokal über einen Python-Server
(Port 8765) und online über GitHub Pages.

## Aufbau
```
pflege-app/
  index.html          Oberfläche, lädt alle Bausteine (Reihenfolge ist bindend)
  styles.css          Oberflächen-Stile
  js/basis.js         API-Schlüssel, Durchführungsarten, ITEMS (65 Kriterien), Zustand
  js/ki.js            Google-Gemini-Anbindung, Überlagerungen
  js/auslese.js       Lokaler Server, Gutachten-Import, Prüfansicht, PDF-Vorschau
  js/vorlage.js       Logo, Dokument-Stile, Verfasser, Datumsformate, Stilvorlagen
  js/vorschlaege.js   BRi-Zugriff, Widerspruchspunkte, Abweichungen, KI-Begründungen
  js/dokument.js      Stellungnahme bauen, Zitatprüfung, Zusammenführen, Word-Export
  js/oberflaeche.js   NBA-Ansicht, Diagnosezeilen, init
  js/berechnung.js    Punkte, Pflegegrad
  js/auswertung.js    Sidebar, Auswertung, Fall speichern/laden
  js/faelle.js        Fallablage: „Meine Fälle" aus dem Arbeitstag-Dashboard (Regel 87)
  js/modus.js         Startauswahl: Verfasser und Vorgangsart
  js/bewertung.js     Einzige Schreibstelle fuer Bewertungen, Protokoll
  js/laenge.js        Laengengrenzen der erzeugten Texte
  js/kurzfassung.js   Kurzfassung der Mitschrift fuer den einleitenden Abschnitt
  js/korrektur.js     Erfasste Daten nachtraeglich korrigieren
  js/anhoerung.js     Anhoerungsverfahren: Erfassung und Vorlage
  js/grundlage.js     Anhoerung: Grundlage aus einer alten Stellungnahme (Ausweichweg)
  js/vergleich.js     Dreiervergleich und Schwellenwertrechnung
  js/anlagen.js       Anlagen: Zuordnung zum Kriterium, Verzeichnis im Dokument
  js/belege.js        Ärztliche Unterlagen als Beleg (Widerspruch, Anhörung): Auslesen, Abgleich
  js/anhang.js        Stellungnahme + Arztberichte zu einer PDF (pdf-lib), Fallwechsel leert Unterlagen
  js/prognose.js      Prognose, Schwellen/Kipp-Analyse, Rueckstufungsrisiko, Quervergleich, Tragfaehigkeit
  js/verfahren.js     Verfahrensfehler-Checkliste (Widerspruch, Anhoerung)
  js/chronik.js       Zeitachse der Verschlechterung (Hoeherstufungsantrag)
  js/stillernen.js    Lernt aus den eigenen Ueberarbeitungen (Stilpaare, nur im Browser)
  js/namenspruefung.js Abgleich der eingelesenen Namen gegen den Dokumenttext
  js/befund.js        Befunderhebung (Erstantrag, Höherstufung)
  js/erfassung.js     Pflegepersonen, Aufenthalte, Versorgung, Übernahme in Modul 5
  js/hoeherstufung.js Dokumentvorlage der Anträge und Deckblatt
  js/arztberichte.js  Mehrfach-Upload ärztlicher Unterlagen in die Erfassungstabellen
  js/unterlagen.js    Unterlagen als dokumentierten Eintrag in die Notizen
  js/nachimport.js    Komfort-Abläufe nach dem Übernehmen: Anhörungs-Kette, Unterlagen-Frage (Regeln 72-73)
  js/zeit.js          Zeiterfassung je Fall: vier Phasen, 5-Minuten-Aufrundung, Kopier-Zeile (Regel 74)
  js/auftrag.js       Auftragsbogen S1/A1 einlesen (nur Erstantrag)
  js/nummerierung.js  Nummerierung des Gutachtens (4.x.y bzw. 5.x.y bei Medicproof)
  js/alter.js         Alter am Begutachtungstag, drei Altersklassen (Kinderbegutachtung)
  js/kinder_bri.js    Alterstabelle der BRi S. 146-149, 35 Kriterien x 3 Grenzen (Regel 55)
  js/kinder.js        Lage je Kriterium: gesperrt oder Altersnorm (Regeln 56-58)
werkzeuge/kinder_abgleich.py  Prueft kinder_bri.js gegen die Tabellen der PDF (Regel 55)
  js/goldmaster.js    Golden Master: sechs vollstaendige Faelle mit handgerechnetem Soll
  js/selbsttest.js    Selbsttest (Knopf oben rechts)
  befund_katalog.js   Befundkatalog, acht Gruppen (nicht von Hand ändern)
  bri_texte.js        BRi-Originaltexte, 65 Kriterien + 6 Moduleinleitungen (Regel 34)
werkzeuge/bri_abgleich.py  Prüft bri_texte.js wörtlich gegen Richtlinien/*.pdf (Regel 34)
  laien_hinweise.js   Praxishinweise, 58 Kriterien (Hilfsmittel-Regeln, Fallstricke)
  pdf-lib.min.js      pdf-lib 1.17.1 (MIT, pdf-lib.LICENSE.md), aus dem npm-Paket, Prüfsumme geprüft
  pflege_server.py    Lokaler Server: PDF-Text, OCR, liefert die App aus
  test_pflege_server.py  Selbsttest für den Server, 113 Pruefungen (python test_pflege_server.py)
```
Alle Skripte sind klassische Skripte im gemeinsamen Namensraum – **keine ES-Module**,
weil die Oberfläche über `onclick` auf globale Funktionen zugreift.

## Feste Regeln
1. **Nach jeder Änderung den Selbsttest ausführen** und das Ergebnis nennen. Er darf nie
   rot werden. Neue Funktionen bekommen eine eigene Prüfung in `js/selbsttest.js`.
   Der Selbsttest prüft nur den Browserteil. Wird `pflege_server.py` geändert, zusätzlich
   im Ordner `pflege-app` `python test_pflege_server.py` laufen lassen **und den Server
   neu starten** – er lädt die Datei nur beim Start.
2. **Jede Änderung committen und pushen.** Repository ist öffentlich:
   https://github.com/christianschulz1983/schulz-pflege-assistent
2a. **Nach jedem Push die lokale Version des Verfassers aktualisieren** – ohne Nachfrage, als
   letzter Schritt jeder Änderung (Vorgabe des Verfassers, 22.12.2026). Eine Änderung gilt erst
   als fertig, wenn sie auf seinem Rechner liegt.
   - Ordner: `Desktop/Projekte/Pflegegradassistent für Berater` (NICHT „Mein-erstes-Repository").
   - Erst `git status` und `git stash list` ansehen, dann `git fetch origin` und
     `git merge --ff-only origin/main`. Danach prüfen: HEAD = origin/main und Version im `<title>`.
   - Liegen dort ungesicherte Änderungen: mit `git stash push -u` sichern und dem Verfasser
     nennen. Nie verwerfen, nie `reset --hard`, vorhandene Stashes nicht anfassen.
   - Ist der Rechner nicht erreichbar: ausdrücklich sagen, dass das Update aussteht, und es
     nachholen, sobald er wieder verbunden ist.
   - In der Schlussmeldung nennen: Version, offenen Fall speichern, Strg + F5 – und den
     Server-Neustart, wenn sich `pflege_server.py` geändert hat (Regel 1).
3. **Keine Patientendaten, keine Zugangsdaten, keine Bankdaten im Code.** Das Repository ist
   öffentlich. Eigene Fallbeispiele bleiben im Feld „Stilvorlage" (nur im Browser gespeichert).
4. **BRi-Zitate niemals erfinden oder sinngemäß in Anführungszeichen setzen.** Die technische
   Zitatprüfung in `js/dokument.js` deckt das auf; sie darf nicht umgangen werden.
5. **Stilvorlagen nur aus regulären Widersprüchen** („PS_<Nr>_<Name>"), niemals aus
   Anhörungsschreiben – das ist ein anderer Dokumenttyp.
6b. **Genitiv der Gutachtenorganisation** (`orgGenitiv()` in `js/vorlage.js`): Es heißt
   „des Medizinischen Dienstes Nord", nicht „des Medizinischer Dienst Nord". Der Artikel
   gehört zur Funktion, weil er von der Firmierung abhängt: „der Medicproof GmbH".
   Nie wieder `des ${org}` in eine Vorlage schreiben.
6a. **Name der Falldatei:** „Vorname, Nachname, Bezeichnung.json" – Bezeichnung ist
   Widerspruch, Erstantrag, Höherstufung oder **Anhörungsschreiben**
   (`fallDateiname()` in `js/auswertung.js`). Keine Anrede, kein Zusatz
   „Pflegegradassistent". Zu einer Person entstehen nacheinander mehrere Vorgänge –
   deshalb gehört die Vorgangsart in den Namen. `fallNamensteile()` trennt Vor- und
   Nachname; sie heißt bewusst NICHT `namensteile` – das gibt es in
   `js/namenspruefung.js` bereits mit anderer Rückgabe.
6. **Formatvorgaben:** Name immer „Herr/Frau Vorname Nachname". Alle Datumsangaben tt.mm.jjjj.
   Organisation „Medizinischer Dienst <Region>" oder „Medicproof GmbH". Nie „Pflegegrad 0",
   immer „kein Pflegegrad". Schrift Calibri 11 pt, blaue Überschriften 14 pt, Briefkopf 9 pt.
7. **Die drei Durchführungsarten** sind abschließend: Hausbesuch mit persönlicher
   Befunderhebung / per Aktenlage / strukturiertes Telefoninterview.
7a. **Namen buchstabengenau.** Schrifterkennung verwechselt l/I/i/1, rn/m, cl/d, 0/O, 5/S,
   8/B. Die Prüfansicht gleicht den eingelesenen Namen gegen den Dokumenttext ab
   (`js/namenspruefung.js`) und bietet die dort gefundene Schreibweise an. Der Abgleich
   greift nur, wenn der lokale Server Text geliefert hat – online steht er nicht zur
   Verfügung, dort bleibt die Sichtprüfung.
8. **Längenvorgaben für erzeugte Texte** (`js/laenge.js`, Grenzen nur dort pflegen):
   Einleitung („Allgemeine Angaben" bzw. „Anamnese") höchstens 260 Wörter / 1.800 Zeichen –
   das ist eine **halbe** A4-Seite bei Calibri 11 pt. Jede Begründung zu einem
   Modulpunkt höchstens **5 Sätze** / 150 Wörter, dabei aber Notizen, BRi-Bezug und
   Schlusssatz enthalten. Die Grenzen werden nach der Erzeugung gemessen; bei Überschreitung
   läuft **ein** gezielter Kürzungsdurchgang, danach wird der Berater gewarnt. Niemals
   mechanisch abschneiden – das zerstört Zitate und den Ableitungssatz.
8c. **Anamnese im Antrag: zwei Unterabschnitte.** „Anamnese" bleibt die große Überschrift.
   Darunter **„Angaben laut Vorgutachten"** – eine von der KI erzeugte Kurzfassung des
   Anamnesetextes, höchstens eine **Viertelseite** (`anamneseAufgabe()`, Grenzen in
   `LAENGE.anamnese*`), ohne Bewertung, Stufen, Punkte oder Aussagen zur Verschlechterung.
   Danach **„Aktuelle Situation"** aus Notizen und Unterschieden, höchstens eine
   **Drittelseite** (`allgemeinWortGrenze()` – der Widerspruch behält die halbe Seite, die
   Anhörung hat seit Regel 38 ebenfalls eine Drittelseite). Ohne Vorgutachten entfällt der erste Abschnitt ganz. Die Kurzfassung entsteht im
   **selben** KI-Aufruf wie die Begründungen – ein zweiter Abruf würde das Limit reißen.
   **Nie der Rohtext als Ersatz:** Fällt die KI aus, entfällt der Abschnitt und die
   Schlussmeldung sagt es. Früher stand dann der ganze Anamnesetext da – im Fall des
   Verfassers drei Seiten. `mergeStellungnahme` entfernt so einen Rohtext aus älteren
   Dokumenten (erkennbar an `data-ai="0"` und mehr als 1,5 Viertelseiten).
8a. **Zweck der Einleitung** (`allgemeinAufgabe()` in `js/vorschlaege.js`): Sie begründet
   NICHTS. Kein Richtlinienbezug, kein Zitat, keine Stufenbezeichnung, kein Ableitungssatz,
   kein Abzählen von Kriterien – das gehört ausschließlich in „Befund und Stellungnahme".
   Bei **Widerspruch und Anhörung** zeigt sie **Lücken und Widersprüche** des Gutachtens auf,
   bei **Erstantrag und Höherstufung** stellt sie die **aktuelle Pflegesituation** dar
   (Höherstufung zusätzlich: was hat sich verschlechtert). Sie baut immer auf den Notizen auf.
8b. **Kopfzeile und Druckbild.** In den Datenzeilen steht der Doppelpunkt unmittelbar
   hinter der Bezeichnung; die Angaben beginnen bei 217 px (`.k` in `STELLUNGNAHME_CSS`).
   Zwischen beiden Feldern steht ein Leerzeichen – der Flex-Satz überspringt es, aber
   Word kennt kein Flex und bräuchte es sonst.
   **Im Druck setzt die App die Seiten selbst** (`seitenAufteilen()` in `js/dokument.js`).
   `@page{margin:0}` verhindert die Kopf-/Fußzeile des Browsers („about:blank", Datum) –
   damit fällt aber auch dessen Seitenzahl weg. Deshalb misst die App die Blöcke, verteilt
   sie auf A4-Seiten und schreibt in jede Seite eine eigene Fußzeile „Seite n von m".
   Das löst zugleich die Umbrüche: `.crit`, `.data-block` und Tabellen werden nie
   zerschnitten, und eine Überschrift wandert mit dem folgenden Block auf die nächste
   Seite – „Allgemeine Angaben" steht nie allein unten. Niemals wieder einen Seitenrand
   in `@page` eintragen.
9. **Anhörungsverfahren** (`js/anhoerung.js`, `js/vergleich.js`): Vierter Vorgang. Beginnt
   mit „Fall laden" (Widerspruchsfall) – Erstgutachten und eigene Bewertung stehen damit
   fest; neu eingelesen wird nur das Anhörungsgutachten in `stateZweit`. Vorlage: zwei
   Gutachtenblöcke im Kopf, Einleitung mit **„aufrecht"**, neu verfasste Allgemeine Angaben,
   **drei Spalten** in der Gegenüberstellung, nur die **strittig gebliebenen** Kriterien,
   Fazit mit beiden Gutachten. Bis zu 10 Sätze je Begründung (Regel 38), eigene Stilvorlage
   (`pflege_stilbeispiele_anhoerung`). Anhörungsschreiben bleiben Stilvorlage **nur** hier.
   In den **Allgemeinen Angaben** steht **immer** ein Verweis darauf, wie sich das
   Anhörungsgutachten zur ursprünglichen Stellungnahme verhält – worin ihm gefolgt wurde
   und worin nicht. Dieser Satz wird von `anhoerungVerweisSatz()` **gerechnet** und
   angehängt – aber nur, wenn der KI-Text den Bezug nicht ohnehin schon herstellt
   (`anhoerungVerweisVorhanden()`). Der Satz enthält **keine Nummernreihe**; in den Vorlagen
   des Verfassers werden zwei bis drei Kriterien beispielhaft mit **Namen** benannt, nicht
   zwanzig Nummern abgezählt. Die KI ist entsprechend angewiesen (höchstens drei Beispiele).
9b. **Form der Anhörung folgt den Vorlagen** (Vorlagen A und B im Drive des Verfassers).
   Im Kriterienblock steht **nur** „Gutachterliche Bewertung: „…“" – gemeint ist die des
   **Zweitgutachtens**, gegen das sich die Stellungnahme richtet. Keine Dreierzeile mit
   „Meine Beurteilung"; die drei Stände stehen in der Gegenüberstellung. Im Schriftstück und
   in den KI-Anweisungen heißt es **Zweitgutachten**, nicht „Anhörungsgutachten" (in der
   Bedienoberfläche bleibt der Verfahrensbegriff stehen). Die Allgemeinen Angaben folgen dem
   Dreiklang der Vorlagen: Diskrepanz benennen – worin gefolgt wurde (max. drei Beispiele mit
   Namen) – worin nicht, mit dem Abstand zur Schwelle.
9a. **Grundlage der Anhörung – zwei Wege** (`js/grundlage.js`). **Regelweg: „Fall laden".**
   Die Falldatei enthält alle 65 Kriterien exakt; nichts wird geraten. **Ausweichweg für
   Altfälle:** Erstgutachten einlesen, danach die damalige Stellungnahme als PDF. Das geht,
   weil die eigene Einschätzung im Widerspruch überall dort dem Gutachten entspricht, wo
   nicht widersprochen wurde – die Stellungnahme nennt genau die strittigen Kriterien mit
   beiden Wertungen. Der Ausweichweg schreibt **nur** `stateEigene`; Erstgutachten,
   Stammdaten und Notizen bleiben unberührt. `wertungAusText()` ordnet einen Wortlaut einer
   Stufe zu und liefert **null**, wenn er zu keiner passt – dann wird nichts eingetragen,
   sondern in der Prüfansicht gemeldet. `stellungnahmeGegenprobe()` rechnet die gelesenen
   Wertungen gegen die Modulsummen der Stellungnahme.
10. **Korrigieren zerstört nichts** (`js/korrektur.js`): „Erfasste Daten korrigieren" öffnet
   die Prüfansicht erneut, setzt aber – anders als das Einlesen – nichts zurück. Notizen,
   Befund, Erfassung und die geschriebene Stellungnahme bleiben erhalten. Übernommen werden
   nur Kriterien, die in der Ansicht tatsächlich angefasst wurden (`reviewGeaendert`);
   korrigiert wird das Vorgutachten, die eigene Einschätzung zieht nur dort mit, wo sie
   bisher unverändert dem Vorgutachten entsprach.
11. **Die App trägt niemals eigenmächtig Bewertungen ein.** Nach dem geprüften und
   bestätigten Import ist die Bepunktung Sache des Beraters. Die KI darf ausschließlich
   vorschlagen; übernommen wird nur, was ausdrücklich angehakt wurde – Auswahllisten
   starten deshalb **ohne** gesetzte Haken. Jeder Schreibzugriff läuft über
   `setzeBewertung()` in `js/bewertung.js`, nennt seine Quelle und wird protokolliert;
   ein unbekannter Ursprung wird abgewiesen. Neue Schreibstellen niemals direkt auf
   `stateEigene.values` / `stateOrig.values` setzen.
12. **Zwei Gutachtenformulare, eine Rechenlogik.** Neben dem Medizinischen Dienst wird das
   Formular der **Medicproof GmbH** eingelesen (Abschnitte 5.1–5.6 statt 4.1–4.6, siehe
   „SONDERFALL MEDICPROOF" in `js/auslese.js`). Drei Unterschiede sind fehleranfällig:
   (a) Es gibt **kein Antragsdatum** – das Feld bleibt leer.
   (b) Neben jeder Option steht ihr **Punktwert**; gesucht ist aber die **Spaltenposition
   0..3**. Bei 5.4.8 Essen (0/3/6/9), 5.4.9 und 5.4.10 (0/2/4/6) und Modul 3 (0/1/3/5)
   fallen beide auseinander – dort entsteht der typische Lesefehler.
   (c) In Modul 5 sagt die Markierung nur den **Zeitraum**; die Zahl steht rechts in der
   eigenen Spalte **„Häufigkeit"** (`extract_values` in `pflege_server.py` erkennt diese
   Spalte an der Überschrift und schaltet um).
   Absicherung: `modulGegenprobe()` in `js/auslese.js` rechnet die eingelesenen Kriterien
   je Modul nach und vergleicht sie mit „Summe der Einzelpunkte" aus dem Gutachten. Jede
   Abweichung wird in der Prüfansicht angezeigt. Diese Gegenprobe niemals entfernen.
   **Zwei Prüfungen, nicht eine:** `modulZeilenPruefung()` (`js/berechnung.js`) prüft jede
   Modulzeile **in sich** – passen Einzelpunkte und gewichtete Punkte nach den Richtlinien
   zusammen? Das geht ohne die Einzelkriterien und greift deshalb immer. Anlass: Ein
   Gutachten kam mit „Modul 4: 25 Einzelpunkte, 10,00 gewichtete Punkte" herein; 25 ergeben
   30,00, zu 10,00 gehören 3 bis 7. Der Hinweis nennt **beide Lesarten**, damit der Berater
   in der PDF nachsehen kann, welche der beiden Zahlen falsch gelesen wurde. Korrigiert wird
   von Hand – die App ändert die Zahlen nicht selbst.
13. **Gescannte Gutachten: Text ist Lesehilfe, das Bild ist maßgeblich.**
   `textDecktDokumentAb()` in `js/auslese.js` entscheidet, ob der lokal ausgelesene Text
   das Dokument ersetzen darf. Er darf es **nur** bei einer echten Text-PDF: keine leere
   Seite, keine Seite über Texterkennung, mindestens 20 Kriteriumsnummern im Text.
   Sonst gehen **Text und Dokument gemeinsam** an die KI, mit dem ausdrücklichen Hinweis,
   dass die Ankreuzungen aus dem Bild zu lesen sind. Grund: In erkanntem Text wird aus
   einer Zeile „Umsetzen [0X] O1 O2 O3", andere zerfallen ganz. Für Namen und Fließtext
   taugt er, für die Bewertungstabellen nicht.
   Der Pfad zur Sprachdatei geht über die Umgebungsvariable `TESSDATA_PREFIX`, **nie**
   über `--tessdata-dir`: pytesseract zerlegt den Konfigurationstext mit shlex, und daran
   zerbrach der Pfad am Leerzeichen in „Pflegegradassistent für Berater". Beim Start
   führt der Server einmal eine echte Texterkennung aus – nur wenn die gelingt, meldet
   er `ocrAvailable`. Fehler bei einzelnen Seiten werden nie stillschweigend übergangen.
14. **Das Schriftstück trägt die Nummerierung des Gutachtens** (`js/nummerierung.js`,
   Regeln nur dort pflegen). Medicproof nummeriert dieselben Module 5.1 bis 5.6. Die App
   rechnet intern immer mit 4.x.y – daran wird nichts geändert. Im **erzeugten
   Schriftstück** steht dagegen die Zählung des Gutachtens, auf das es sich bezieht:
   in der Tabelle (`modulNr`), in den Überschriften (`zeigeNr`) und in allen Fließtexten
   einschließlich Einleitung und Begründungen (`nummernImText`). Das gilt für **alle vier
   Vorgangsarten**.
   Zwei Ausnahmen, die genauso wichtig sind wie die Regel:
   - **Wörtliche BRi-Zitate bleiben unangetastet.** 4.x.y ist die Nummerierung der
     Richtlinie selbst; sie zu ändern hieße, ein Zitat zu verfälschen. Alles zwischen
     „ und “ wird deshalb ausgelassen. Die Zitatprüfung läuft immer über den
     Originaltext, nie über den umgestellten.
   - **Zweiteilige Nummern nur nach einem Hinweiswort** (Ziffer, Abschnitt, Nummer, Nr.,
     Punkt, Modul). Sonst würde aus „4.5 Punkte" ein falsches „5.5 Punkte".
   Die interne Kennung in `data-nr` bleibt immer 4.x.y – daran hängt das Wiederfinden
   bereits erzeugter Begründungen.

15. **Unterlagen zur Akte** (`js/unterlagen.js`): Neben den Notizen steht in **allen**
   Vorgangsarten ein Upload für Arztberichte, Entlassungsberichte, Befunde, Verordnungen,
   **Pflegetagebücher** und sonstige Schriftstücke. Je Unterlage entsteht ein Eintrag mit
   Verfasser, Profession, Einrichtung, Erstellungsdatum, bei stationärer Behandlung
   Aufenthalt von–bis samt Grund, den Diagnosen, einer Zusammenfassung und dem
   Pflegerelevanten. **Fehlende Angaben bleiben leer** – niemals „unbekannt" einsetzen,
   eine fehlende Angabe ist eine Information, eine erfundene nicht. Angehängt wird an die
   Notizen (`haengeAnNotizen`), **nie überschreibend**: Die Mitschrift des Erstgesprächs
   ist die Hauptquelle der erzeugten Texte. Nichts ist vorausgewählt.
   Nicht zu verwechseln mit `js/arztberichte.js` – das überträgt Diagnosen, Hilfsmittel
   und Therapien in die **Erfassungstabellen** von Erstantrag und Höherstufung.

16. **Überholte Begriffe** (`ueberholteBegriffeImText`, `markiereUeberholteBegriffe` in
   `js/dokument.js`): „Pflegestufe" gibt es seit 2017 nicht mehr. Die KI greift trotz
   Anweisung gelegentlich darauf zurück. Das fertige Schriftstück wird darauf geprüft und
   die Stelle **markiert** – nach dem Muster der Zitatprüfung, am Bildschirm sichtbar, im
   Ausdruck ausgeblendet. **Nicht still ersetzen**: Der Berater soll sehen, wo es steht.

17. **Jede Angabe nur an EINER Stelle erfassen** (`js/erfassung.js`). Die
   Kompressionsversorgung stand in den **Hilfsmitteln** und noch einmal in der
   **Behandlungspflege**; die App addierte beide Häufigkeiten und trieb 4.5.7 von 8 auf
   18 pro Tag. Aufteilung jetzt:
   - **Hilfsmittel:** eine Zeile je Hilfsmittel mit Nutzung (genutzt/ungenutzt), Anzahl,
     Zeitraum und **Tätigkeit der Pflegeperson**. Dieses Freifeld ist der Schalter:
     ausgefüllt = personelle Hilfe, leer = reine Auflistung. Ungenutztes zählt nie.
     Ältere Falldateien kennen das Feld nicht – dort gilt weiter `durchfuehrung`.
   - **Behandlungspflege:** nur die pflegerischen Maßnahmen (Verbände, Absaugen,
     Injektionen, Messungen, Stoma, Katheter). Körpernahe Hilfsmittel stehen NICHT mehr
     in der Auswahl; `doppelteErfassung()` warnt, wenn dort doch eines eingetragen wird.
   Im Schriftstück ist die Hilfsmitteltabelle eine **einfache Aufzählung** (Hilfsmittel,
   Nutzung, Tätigkeit) – die Häufigkeit steht in der Begründung zu 4.5.7.
18. **Größe, Gewicht und BMI stehen nur einmal im Schriftstück** – in der Tabelle
   „Körperlicher Befund". Die Katalogruppe „Ernährung" enthält dieselben vier Felder und
   wird deshalb übersprungen (`BEFUND_GRUPPEN_DOPPELT` in `js/hoeherstufung.js`).

19. **Ein Antrag stellt nichts gegenüber – und begründet nicht Kriterium für Kriterium.**
   Der Antrag ersetzt den **Fragebogen des Medizinischen Dienstes**. Statt „Befund und
   Stellungnahme" je Kriterium (BRi-Zitat, Ableitungssatz – die Form des Widerspruchs)
   steht dort **„Einschränkungen in den Lebensbereichen"** (`js/hoeherstufung.js`):
   je Modul mit Einschränkung (`antragBereiche()`) EIN dichter Absatz – was geht nicht mehr,
   wer hilft wobei wie oft, im Höherstufungsantrag: was hat sich seit dem Vorgutachten
   verschlechtert – und darunter die Zeile „Einschätzung: …" mit den eigenen Stufen.
   Kein Vorher/Nachher je Kriterium; die Gegenüberstellung steht in der **Tabelle**. Modul 5
   bekommt EINEN gerechneten Satz (`m5ModulSatz`), nicht einen je Kriterium.
   Die KI-Aufgabe ist eine eigene (`buildAntragPrompt`, `generateBegruendungenAntrag`): keine
   Stilbeispiele aus Widersprüchen, keine BRi-Zitate, keine Stufenbezeichnungen im Absatz,
   keine Punkte, keine Kritik. Länge: 5 Sätze / 110 Wörter je Bereich; das ganze Schriftstück
   rund **7 Seiten** (`LAENGE.antragSeitenMax`, der Selbsttest misst einen vollen Fall – 6).
   Die Befundtabellen enthalten im Antrag nur Befunde, keine NBA-Kriterien – die stehen in
   den Lebensbereichen (Regel 17; doppelt waren es 8 statt 6 Seiten).
   **Widerspruch und Anhörung bleiben, wie sie sind** – dort ist die Begründung je Kriterium
   und die Gegenüberstellung der Zweck.
20. **Nicht über die Vorgangsart hinweg zusammenführen.** Jede Vorlage schreibt
   `data-vorgang` in ihr Wurzelelement. `mergeStellungnahme()` behält unveränderte
   Kriterienblöcke im WORTLAUT – so wanderte die Gegenüberstellung aus einem früheren
   Widerspruch in einen Höherstufungsantrag und blieb dort stehen. Bei gewechselter
   Vorgangsart werden die Kriterienblöcke verworfen und neu aufgebaut; von Hand
   überarbeitete „Allgemeine Angaben" bleiben erhalten.
21. **Befund und Versorgung aus dem Vorgutachten – nur im Höherstufungsantrag**
   (`js/vorbefund.js`). **Der Hauptweg ist das Einlesen selbst:** Bei
   `appModus === 'hoeherstufung'` und `importZiel === 'orig'` (`vorbefundImportAktiv()`)
   bekommt der EINE Einleseaufruf die Anweisung und das Feld `versorgung` dazu – kein
   zweiter KI-Aufruf, der Schlüssel läuft sonst ins Limit. Die Angaben erscheinen in der
   Prüfansicht (`vorbefundReviewHtml`), jede mit Fundstelle, und werden nach der Freigabe
   eingetragen (`vorbefundImportUebernehmen`), dazu Pflegegrad und Datum im Kopf
   „Vorgutachten und Veränderung". Widerspruch, Erstantrag und Zweitgutachten lesen
   unverändert.
   - **Die Versorgung steht NICHT im Befund.** Sie steht in 1.3 (Hilfsmittel), 1.4
     (Versorgungssituation, Tabelle „Pflege durch", Wohnsituation) und 4.5.1 („Angaben zur
     Versorgung": Arztbesuche, Medikamente, Heilmittel, Behandlungspflege). Die erste Fassung
     las nur Befund und Anamnese und konnte die Tabellen deshalb nie füllen – die Anweisung
     (`vorbefundTabellenRegeln`) nennt die Fundorte ausdrücklich.
   - **In der Prüfansicht ist vorausgewählt**, anders als beim Knopf: Die Prüfansicht IST die
     Prüfung, wie bei Stammdaten und Diagnosen; was nicht stimmt, wird abgehakt (`_an`).
   - **Körpernahe Hilfsmittel werden fest zusammengeführt** (`vorbefundKoerpernahZusammenfuehren`):
     „Anziehen/Ausziehen Kompressionsstrümpfe 1× täglich" aus der Behandlungspflege wird EINE
     Hilfsmittelzeile mit 2× pro Tag und Tätigkeit – Regel 17, nicht der KI überlassen.
   - Pflegepersonen: Das Gutachten nennt Tage und Stunden PRO WOCHE; `stunden` (am Tag) wird
     daraus umgerechnet. Datumsfelder werden in die Form des Eingabefelds gebracht.
   - „beidseits" gilt für rechts UND links (die Maske kennt keinen Wert ohne Seite).
     Der Ernährungszustand wird nicht gesetzt (`VORBEFUND_ABGELEITET`) – er folgt aus dem BMI;
     die Worte des Gutachters gehen als weiterer Befund mit (`befund_weitere` → `befundExtra`).
   - **Tabellenzeilen tragen `_vg`** und sind orange markiert (`.erf-vg`, Hinweis je Tabelle),
     bis `erfSetzen` sie anfasst (`erfVgAufheben` – ohne Neuzeichnen, Regel 23). Angezeigt nur
     im Höherstufungsantrag.
   Der Knopf in der Befunderhebung bleibt als zweiter Weg; er liest nur den gespeicherten
   Befund- und Anamnesetext und findet die Versorgung deshalb nicht. Für ihn gilt:
   - **Die NBA-Einträge braucht die Vorbelegung gar nicht.** Einträge mit `nba:` lesen über
     `befundWert()` unmittelbar aus `stateEigene` und stehen nach dem Einlesen des
     Gutachtens bereits in der Maske – exakt und ohne KI. Vorbelegt werden nur die
     **beschreibenden** Katalogeinträge (Gangbild, Griffe, Größe, Gewicht …) und die
     Erfassungstabellen. Berechnetes (BMI) bleibt außen vor.
   - **Die Aufgabe an die KI wird aus dem Katalog erzeugt** (`vorbefundAufgabe()`), nicht von
     Hand geschrieben. Ein neuer Eintrag oder eine geänderte Skala wandert automatisch mit.
   - **Ohne Fundstelle kein Vorschlag.** `vorbefundPruefen()` verwirft jeden Vorschlag ohne
     wörtlichen Beleg, jede Stufe, die es im Katalog nicht gibt, und jeden Auswahlwert, den
     die Spalte nicht kennt. Was verworfen wurde, wird dem Berater benannt – lieber eine
     Lücke als eine geratene Angabe.
   - **Nichts ist vorausgewählt** (Regel 11 gilt unverändert). Übernommen wird nur, was der
     Berater anhakt.
   - **Übernommenes ist der ALTE Stand.** Der Höherstufungsantrag behauptet eine
     Verschlechterung; bliebe die Vorbelegung ungeprüft stehen, widerspräche das
     Schriftstück seinem eigenen Argument. Deshalb trägt jeder übernommene Eintrag die
     Marke „Vorgutachten" (`befundHerkunft`, `.befund-vg`), bis `setzeBefund` oder
     `setzeBefundText` ihn anfasst. Die Marke wird mit dem Fall gespeichert
     (`befundSichern`) und nur im Höherstufungsantrag angezeigt.
   - Die Auswahlliste (`#vorschlag-overlay`) wird von mehreren Stellen genutzt. Jede setzt
     beim Öffnen ihren Zweck über `vorschlagOverlayZweck()` – sonst bleibt der
     Übernahmeknopf einer fremden Liste stehen.

22. **Medikation: eine Zeile je Applikationsort, nicht je Medikament** (`js/erfassung.js`).
   Die BRi (F 4.5.1) sagt es wörtlich: „Berücksichtigt wird der einzelne Applikationsort
   (Ohren- und Augen zählen als jeweils ein Ort) und die Applikationshäufigkeit
   (unabhängig von der Anzahl der dort applizierten Arzneimittel)." Daraus folgt:
   - Spalten: Applikationsort · Unterschiedliche Präparate · Anzahl · Zeitraum ·
     Unterstützung. Kein Feld für einzelne Medikamentennamen mehr.
   - **Die Zahl der Präparate verändert die Bewertung NICHT.** Sie wird nur festgehalten.
     Gezählt wird die Häufigkeit je Ort.
   - **Augen und Ohren sind getrennte Orte.** Sie standen früher in einer Zeile – wer beides
     bekam, verlor dadurch eine Maßnahme.
   - „Werden Medikamente verabreicht, ist das Stellen nicht gesondert zu berücksichtigen":
     Liegt zu einem Ort eine „Gabe durch Pflegeperson" vor, zählen „Stellen" und
     „Bereitstellen" dort nicht zusätzlich (`medikationGezaehlt()` – die EINZIGE Stelle,
     die entscheidet, was in Modul 5 eingeht).
   - Unterstützung: selbständig · Erinnerung · Bereitstellen · Stellen · Gabe durch
     Pflegeperson. **Alles außer „selbständig" zählt.**
   - Arztberichte nennen jedes Präparat einzeln. `medikationGruppiert()` fasst sie beim
     Übernehmen je Ort zusammen (höchste Häufigkeit, Zahl der Präparate mitgeführt) – einzeln
     übernommen hätte die App die Häufigkeiten addiert und Modul 5 zu hoch gerechnet.
     „Unterstützung" bleibt leer: Wer hilft, steht in keinem Arztbrief.
   - Alte Fälle stellt `medikationUmstellen()` beim Laden um; die Medikamentennamen bleiben
     in der Zeile stehen und werden unter der Tabelle genannt. **Häufigkeiten bleiben
     unangetastet** – ein gespeicherter Fall darf seine Punkte nicht von selbst ändern.
     Stehen danach mehrere zählende Zeilen am selben Ort, wird das gemeldet
     (`medikationMehrfachOrt()`), nicht heimlich verrechnet.
23. **Beim Tippen nie die Tabelle neu zeichnen** (`js/erfassung.js`). Die Erfassungstabellen
   hängen beim Ausfüllen der letzten Zeile eine weitere an. Wurde dafür `renderErfassungTabelle()`
   aufgerufen, ersetzte der Browser auch das gerade beschriebene Feld – nach dem **ersten
   Buchstaben** sprang die Schreibmarke weg und man musste zurückklicken. Angehängt wird
   deshalb nur die neue Zeile (`erfZeileAnhaengen()`), und berechnete Felder werden einzeln
   nachgezogen (`erfFeldNachziehen()`). Jedes Feld trägt dafür `data-erf="tabelle|zeile|spalte"`.
   Der Selbsttest prüft, dass `document.activeElement` das Feld bleibt.

24. **Jede beschreibende Auswahlliste hat einen Ausweg** (`js/erfassung.js`). Eine Liste ohne
   eigene Angabe ist eine Wand: Die seltene Maßnahme, die zu werten ist, ließe sich gar nicht
   erfassen. Letzter Eintrag ist deshalb „＋ eigene Angabe …" (`ERF_FREI`); wird er gewählt,
   wird aus dem Auswahlfeld ein Schreibfeld in derselben Zelle, mit einem Knopf zurück zur
   Liste. Ein gespeicherter Wert außerhalb der Liste erscheint von selbst als Schreibfeld.
   Die Trennlinie – und sie ist der eigentliche Punkt der Regel:
   - **Offen (`frei`), wo die Angabe BESCHREIBT:** Applikationsort, Unterstützung bei der
     Medikation, Fachrichtung, Maßnahme der Behandlungspflege, Art der Pflegeperson.
   - **Geschlossen, wo der Wert die RECHNUNG steuert:** Zeitraum (`ZEITRAUM_UMRECHNUNG`),
     „in Begleitung", „durch Pflegeperson", genutzt/ungenutzt. Eine eigene Angabe würde dort
     stillschweigend nicht mehr zählen – schlimmer als die fehlende Freiheit.
   - **`kiFrei` ist nicht `frei`.** Freie Eingabe ist ein Recht des Beraters, nicht des
     Modells. `vorbefundPruefen()` hält die KI an die Liste, außer bei rein beschreibenden
     Spalten (`fach`, `art`). Sonst stünde eine erfundene Angabe in der Maske, die niemand
     nachgeschlagen hat.
   - Umgeschaltet wird immer nur die EINE Zelle (`erfZelleNeu()`) – siehe Regel 23.

25. **Rechnen nach der BRi: jeder Schritt auf vier Nachkommastellen, kaufmännisch gerundet.**
   Fußnote 13 zu Modul 5: „Bei allen Rechenschritten wird auf die 4. Stelle nach dem Komma
   gerundet." **Auf ganze Zahlen zu runden ist ausdrücklich falsch** – das Beispiel der BRi
   (S. 107: 3× täglich + 3× monatlich + 2× wöchentlich = 3,4 → 2 Punkte) gäbe dann nur 1 Punkt,
   und seltene Maßnahmen verschwänden ganz. Umgesetzt in `m5Runden()` / `rundeKaufmaennisch()`
   (`js/berechnung.js`), für JEDEN Schritt in `m5Gruppen()` – auch Gruppe C. Dort fehlte die
   Rundung: 3 × 4,3 ist für den Rechner 12,899999999999999, also „unter 12,9" – Physiotherapie
   dreimal wöchentlich brachte 2 statt 3 Punkte. `rundeKaufmaennisch` bereinigt den Binärfehler
   erst (zwölf gültige Stellen), dann rundet es; sonst wird aus BMI 31,25 → 31,2.
   - **Anzeige deutsch** (`zahlDE`, `haeufigkeitDE`): Komma, nie Punkt. Die Modultabelle zeigte
     „10.00". Nie wieder `toFixed()` ohne diese Funktionen in die Oberfläche schreiben.
   - **Im Schriftstück ganze Zahlen, wo es sie gibt** (`m5HaeufigkeitText`): Ein Termin im
     Quartal steht intern als 0,3333 pro Monat, im Dokument als „1x im Quartal".
26. **Ein neu eingelesenes Gutachten ist ein neuer Fall – auch für Befund und Erfassung.**
   `applyImportedData` leert `befundLaden({})` und `erfassungLaden({})`. Vorher blieben
   Pflegepersonen mit Namen und Anschrift, Medikation und Befund der VORIGEN Person stehen und
   wurden mit dem neuen Fall gespeichert – in jeder Vorgangsart.
27. **Der Selbsttest lässt den offenen Fall unversehrt und läuft immer vom Widerspruch aus.**
   Er sichert, was „Fall speichern" sichert (Stammdaten-, Diagnose- und Anhörungsfelder,
   Befund, Erfassung, Anlagen, Zweitgutachten, Vorgang) und stellt es am Ende wieder her. Vorher
   löschte ein Selbsttest mitten im Fall Name, Anamnese und alle Diagnosen. Zu Beginn stellt er
   den Widerspruch ein; Abschnitte, die einen anderen Vorgang brauchen, stellen ihn selbst ein.
28. **Ersatztexte werden nachgeholt** (`data-ai`). Fällt die KI aus (Limit), setzt die Vorlage
   Ersatztexte ein. Jeder Block trägt `data-ai="1"` (von der KI) oder `"0"` (Ersatz) – in allen
   drei Vorlagen, dazu `#stmt-notes` und `#stmt-anamnese`. Beim nächsten „Stellungnahme
   erstellen" gilt ein Ersatzblock als NICHT geschrieben (`generateAppealText`) und wird beim
   Zusammenführen durch den KI-Text ersetzt. Vorher blieb der Ersatzsatz für immer stehen,
   weil sich die Bewertung ja nicht geändert hatte.
29. **`escapeHtml` maskiert auch `"` und `'`.** Die App schreibt damit Werte in Attribute
   (`value="…"`, `data-vals="…"`). Ohne Maskierung endete das Attribut beim ersten `"`: Aus
   „Rollator "Premium" mit Korb" wurde im Feld „Rollator ", und die Kennung eines
   Lebensbereichs (JSON) war nach zwei Zeichen abgeschnitten – jeder Bereich wurde bei jedem
   Klick neu geschrieben, Handkorrekturen gingen verloren.
   **Gegenproben an der Quelle:** Wo eine Regel mitten in einem Ablauf steckt und sich nicht von
   außen aushebeln lässt, wird der alte Fehler in einer Sicherungskopie zurückgebaut, der Test
   läuft, die Datei wird zurückgespielt und per Prüfsumme verglichen. Genau so fiel der
   Fehler oben auf: Die Gegenprobe schlug nicht an, weil ohnehin alles neu geschrieben wurde.
30. **Es gilt nur eine Fassung der Begutachtungs-Richtlinien: 21.08.2024.** Erlassen vom MD Bund
   am 21.08.2024, vom BMG genehmigt am 18.09.2024, in Kraft seit 26.09.2024. Sie steht EINMAL
   im Programm (`BRI_FASSUNG`, `BRI_GRUNDLAGE_SATZ` in `js/basis.js`); alle vier Vorgangsarten
   setzen dieselbe Zeile `#stmt-grundlage` unter die Überschrift. Vorher stand dort ein falsches
   Datum (21.12.2023). Beim Zusammenführen wird die Zeile in älteren Schriftstücken erkannt und
   richtiggestellt, auch wenn sie noch keine Kennung trägt. Beruft sich die KI im Text auf die
   Fassung von 2017, meldet das `UEBERHOLTE_BEGRIFFE` – geändert wird nichts von allein.
31. **Der Seitenumbruch geht in Sammelkästen hinein** (`seitenAufteilen`, `js/dokument.js`).
   Die Begründungen stehen alle zusammen in `#stmt-crit`. Als ein Stück gemessen galt dieser
   Kasten als EINE Seite, war aber sechsmal so hoch (gemessen: 1522 mm): Der Browser brach ihn
   selbst um – mitten in einer Begründung – und druckte sieben Blätter, während die Fußzeile
   „Seite 4 von 5" zählte. Jetzt wird in jeden Kasten hineingegangen, der höher ist als eine
   Seite, und er wird auf der Folgeseite nachgebaut (Kennung nur beim ersten Mal, sonst wären
   `id`s doppelt). Eine Überschrift klebt auch dann an ihrem Inhalt, wenn dieser übergroß ist.
   Die Fußzeile zählt **gedruckte Blätter**, nicht Kästen: Ein unteilbarer übergroßer Block
   belegt mehrere, und die Fußzeile steht am Kastenende, also auf dem letzten davon.
   Gemessen wird EINMAL, bevor das erste Element verschoben wird.
32. **Keine Namen realer Personen im Code – auch nicht von Kollegen.** Das Repository ist
   öffentlich einsehbar gewesen. Beraternamen stehen nicht fest in der Auswahlliste (nur der
   Verfasser selbst); weitere Berater wählen „anderer Name", die App merkt ihn sich lokal.
   `loadVerfasser` übernimmt einen gespeicherten Namen, den die Liste nicht (mehr) führt, als
   „anderer Name" – sonst setzte `getVerfasser` still den ersten Listennamen in fremde
   Schriftstücke. Testdaten nur mit offensichtlichen Fantasienamen und -daten
   (Muster, Beispiel, Probe, 01.01.1950).
33. **Fazit bei gleichem Pflegegrad: „hinreichend" und „weiterhin".** Ergibt die eigene
   Einschätzung denselben Pflegegrad wie das Gutachten (`gleicherPflegegrad`, `js/basis.js`;
   liest „3", „Pflegegrad 3", leer/0/„kein" = kein Pflegegrad), lautet das Fazit „…berücksichtigt
   die tatsächlichen Einschränkungen … hinreichend … weiterhin den Pflegegrad X …". Ist das
   Ergebnis höher, bleibt der bisherige Wortlaut („nicht hinreichend"). Geltung:
   Widerspruch (Gutachten), Anhörung (NUR wenn Erst- UND Zweitgutachten gleich sind – das Fazit
   spricht über beide), Höherstufungsantrag (Vorgutachten; nur mit bekanntem Pflegegrad, sonst
   kein Vergleich; „Einschätzung" statt „Korrekturen"; Punkte des Vorgutachtens nur, wenn sie
   vorliegen). Erstantrag: kein Vorgutachten, also nie „weiterhin". Der Absatz trägt
   `#stmt-fazit` mit `data-art` (gleich/abweichend); beim Zusammenführen wird er ersetzt, wenn
   sich die Art ändert – ältere Schriftstücke werden am Text erkannt. Bei gleicher Art bleibt
   eine Handkorrektur stehen.
   **Niedrigerer Pflegegrad** (`niedrigererPflegegrad`, `data-art="niedriger"`): „…berücksichtigt
   … nicht hinreichend. Unter Berücksichtigung der oben genannten Korrekturen ergibt sich ein
   Punktwert von X Punkten. Es besteht ein geringerer Pflegegrad und das reelle Risiko einer
   Rückstufung." – ohne „rechtfertigt" und ohne Antragsdatum. Widerspruch: unter dem Gutachten;
   Anhörung: unter dem Zweitgutachten (zuletzt festgestellt); Höherstufungsantrag: unter dem
   Vorgutachten („Einschätzung" statt „Korrekturen"). Erstantrag: nie. Ältere Schriftstücke
   ohne Kennung werden am Wort „Rückstufung" erkannt.
   Der Selbsttest setzt die Diagnosezeilen am Ende auf die Zahl des offenen Falls zurück; ein
   zweiter Lauf ohne Neuladen war sonst rot („wächst auf 9 Zeilen": ist 12).
34. **BRi-Texte (`pflege-app/bri_texte.js`) sind wörtlich gegen die PDF geprüft – und bleiben es.**
   Quelle: Richtlinien vom 21.08.2024, barrierefreie Fassung vom 30.01.2025, lokal unter
   `Richtlinien/BRi_Pflege_21_08_2024_barrierefrei.pdf` (per `.gitignore` NICHT im Repository).
   Die erste Übernahme enthielt: Seitenzahlen im Wort („Auf65 forderungen" 4.2.10,
   „Systematisie57 rung" 4.1.B), Fußnote 11 samt Zeichen mitten in 4.5.16, Kapitelnummern am
   Textende (4.1.B, 4.2.11, 4.4.13, 4.5.16, 4.6.6), Steuerzeichen – und die KOMPLETTE Einleitung
   von Modul 4 (Kontinenzstufen) als angebliche Definition von 4.3.13; `BRI_MODULE['4.4']`
   fehlte deshalb. Die KI bekam also bei 4.3.13 den Kontinenztext als Definition.
   Nach JEDER Änderung an `bri_texte.js`: `python werkzeuge/bri_abgleich.py` (Rückgabe 0).
   Das Werkzeug prüft 1. wörtlich (ohne Leerraum/Trennung), 2. im RICHTIGEN Abschnitt
   ([F 4.x.y] bis zur nächsten Überschrift – fängt angehängte Fremdtexte), 3. auf Übernahmereste.
   Es bricht ab, wenn es die Überschriften nicht erkennt (vorher fiel Prüfung 2 still aus, weil
   die Kinder-Grenze schon im Inhaltsverzeichnis lag). Gegenprobe mit dem alten Stand: 18 Funde.
   Der Selbsttest prüft im Browser: sechs Moduleinleitungen, keine Übernahmereste, 4.3.13 ohne
   Kontinenztext, Zitat aus Modul 4 bei 4.4.11 belegt und bei 4.3.13 nicht.
35. **Kein Kriterium ohne Begründung – und nie still.** Gemeldet: Vorschlag für 4.4.6
   übernommen, in der Stellungnahme stand nur Überschrift + Ableitungssatz (Ersatzblock).
   Drei Ursachen, drei Sicherungen:
   a) `uebernehmeVorschlaege` übernahm nur die Bewertung; Begründung und Fundstelle gingen
      verloren. Jetzt `vorschlagGruende[nr] = {stufe, begruendung, fundstelle}` (mit dem Fall
      gespeichert, bei neuem Gutachten geleert). `buildBegruendungPrompt` gibt sie als
      „GRUNDLAGE DIESER BEWERTUNG" mit – nur solange die Bewertung noch diese Stufe hat
      (`vorschlagGrundFuer`). Fundstelle OHNE Anführungszeichen, sonst Zitatwarnung.
   b) Die KI lässt Kriterien aus oder schreibt die Nummer anders („F 4.4.6", „5.4.6").
      `kiKriteriumNr` führt die Nummer zurück; `generateAppealText` fordert fehlende
      Begründungen EINMAL gezielt nach (nur diese, ohne Einleitung).
   c) Bleibt ein Block leer, markiert `markiereFehlendeBegruendungen` ihn rot (Klasse
      `zitat-warnung begruendung-fehlt`, OHNE `data-warn` – zählt nicht als Zitatfehler,
      verschwindet in Druck und Word) und die Schlussmeldung nennt das Kriterium.
   Gegenprobe im Quelltext (a–c zurückgebaut): 10 Prüfungen schlagen an.
36. **Jede Änderung meldet die Stellungnahme als veraltet – mit Anlass** (`markiereStellungnahmeVeraltet(grund)`,
   `veraltetZuruecksetzen()` in `js/korrektur.js`). Vorher nur nach Korrektur, Kontinenz und
   Unterlagen; nach Vorschlag, Regler, Befund, Modul 5, Erfassung und Notizen stand die fertige
   Stellungnahme ohne Hinweis auf dem alten Stand. Angeschlossen: `setzeBewertung` (Quellen
   berater/vorschlag/befund/modul5 – NICHT import/laden), `setzeBefund*`, `befundExtraSetzen`,
   `erfSetzen`, Notizfelder (Erstgespräch, Anhörung, Kassenbegründung). Ohne Stellungnahme
   passiert nichts. Neue Schreibstellen hier ebenfalls anschließen.
   **Falldatei** (`fallDaten()` in `js/auswertung.js`, von `saveCase` genutzt und prüfbar):
   zusätzlich `bewertungsProtokoll`, `stellungnahmeVeraltet`, `veraltetGruende`,
   `vorschlagGruende`. Vorher war nach dem Laden nicht mehr erkennbar, welche Bewertung per
   Vorschlag, Regler oder Befund kam.
   **Selbsttest (Regel 27 erweitert):** sichert auch die ANGEZEIGTE Stellungnahme (nicht nur
   `appealDraft`, das erst beim Speichern nachgezogen wird), Protokoll, Veraltet-Hinweis und
   Vorschlagsgründe. Vorher war die Stellungnahme samt Handänderungen nach dem Selbsttest
   leer, und das nächste „Speichern" schrieb den leeren Stand in die Falldatei.
37. **Pflegegrad und Punkte eines Gutachtens nur über `gutachtenAngaben(r, pgFeld, ptsFeld)`**
   (`js/basis.js`) – in Widerspruch, Anhörung (Erst- und Zweitgutachten), Höherstufungsantrag
   und Deckblatt. Gemeldet: Spalte „Vorgutachten" 10,00 Punkte, darunter „Pflegegrad 3", im
   Fazit „47,5 Punkte" – die Handeingabe ging ungeprüft vor, der Reiter „Vergleich" rechnete
   mit den Kriterien. Regel: Widerspricht die Handeingabe den erfassten Kriterien, gilt die
   Rechnung (dieselbe Tabellenspalte) und es wird gemeldet (`gutachtenWidersprueche`, Reiter
   „Auswertung", Arbeitshinweis oben im Schriftstück, Schlussmeldung). Ohne erfasste Kriterien
   gilt die Handeingabe. Punkte immer über `punkteDE` („47,50", nie „10.00"); nach „mit"
   `pflegegradMit` (nie „mit kein Pflegegrad"); `pflegegradWort` statt `'Pflegegrad ' + x`
   (Eingabe „Pflegegrad 3" ergab „Pflegegrad Pflegegrad 3", 0 ergab „Pflegegrad 0").
   `fehlendePflichtangaben` nennt fehlenden Namen und fehlende Daten, statt still „Herr/ Frau"
   und „vom —" zu drucken. Die Schlussmeldung von „Stellungnahme erstellen" nennt ALLE offenen
   Punkte vollständig (vorher verdrängte der erste die übrigen).
38. **Anhörung nach allen PS-Anhörungsschreiben 2025/2026** (Auswertung der Struktur, keine
   Inhalte übernommen). **Allgemeine Angaben kurz** (Drittelseite, `LAENGE.allgemeinAnhoerung*`)
   im Dreiklang Erstgutachten – eigene Stellungnahme (`anh-ps-datum`) – Zweitgutachten, die
   Fehler des Zweitgutachtens immer mit Bezug auf den Inhalt der Stellungnahme.
   **Je Kriterium vier Teile** (`ANH_TEILE`): Erstgutachten (kurz) – Pflegefachliche
   Stellungnahme – Zweitgutachten (warum falsch) – Würdigung nach den Begutachtungs-Richtlinien
   mit Ableitungssatz. Die KI liefert die vier Felder, die **App setzt die Bezeichnungen** und
   ergänzt einen fehlenden Ableitungssatz (`anhoerungBegruendungZusammen`); ohne KI entsteht
   derselbe Aufbau aus den Wertungen (`anhoerungErsatzBegruendung`, bleibt `data-ai="0"`).
   Im Kriterienkopf bleibt es bei „Gutachterliche Bewertung" (Regel 9b). Bis zu 10 Sätze.
   **Quelle „meine Stellungnahme"**: `widerspruchStellungnahme` (nach „Fall laden" bzw. vor dem
   ersten Erstellen gemerkt, in der Falldatei als `stellungnahmeWiderspruch`), im Ausweichweg
   `widerspruchKerne` aus der PDF. **Die KI erhält alle Kopfdaten als FAKTEN** – gemeldet waren
   das Bescheiddatum als Gutachtendatum und „unverändert Pflegegrad 1" bei keinem Pflegegrad –
   und den Befund des Zweitgutachtens getrennt (`anh-zweit-befund`). „Gefolgt" behauptet sie
   nur, wenn gerechnet; „teilweise gefolgt" heißt nie „in keinem Punkt gefolgt"
   (`anhoerungVerweisSatz`). Leere Kopffelder füllt das Einlesen des Zweitgutachtens, ohne
   Vorhandenes zu überschreiben. `mergeStellungnahme` führt **nie** Widerspruch und Anhörung
   zusammen – sonst wanderten Einleitung, Tabellenkopf und Allgemeine Angaben mit.

39. **KI-Fehler im Klartext, Modelle vom Schlüssel** (`js/ki.js`). Gemeldet: Der neue Schlüssel
   einer Kollegin „funktionierte nicht", die App sagte bei JEDEM Fehler „Google-Limit
   erreicht". Jetzt übersetzt `kiFehlerErklaerung()` Googles Antwort (ungültiger Schlüssel,
   Standort/VPN, Zugriff verweigert, Kontingent 0 → Abrechnung, Tages- oder Minutenlimit,
   keine Verbindung); alle KI-Meldungen nutzen sie. Die Modelle fragt `kiModelleFuer()` bei
   Google ab (models.list, kein Kontingent), statt abgeschaltete (1.5, 2.0) zu raten;
   Vorzugsreihenfolge `KI_MODELL_VORZUG`. Bei 429 wird das **nächste Modell** versucht (eigenes
   Kontingent), ein Tageslimit nie abgewartet, ein kurzes Minutenlimit einmal. Knopf
   **„✓ Prüfen"** am Schlüsselfeld (`pruefeApiSchluessel`). Der Schlüssel wird nie in
   Meldungen, Protokolle oder den Modell-Zwischenspeicher geschrieben.
   **Zeitgrenzen** (`KI_ZEIT`): Gemeldet „lädt ewig" – ein gescanntes Gutachten ging an
   mehrere Modelle, eine Anfrage hatte keine Zeitgrenze. Jetzt je Anfrage höchstens
   `anfrageMs`, zusammen `gesamtMs`, höchstens `maxModelle` Modelle; nach einer
   Zeitüberschreitung kein weiteres Modell mit derselben Datei; bei 429 kein Warten.
   Knopf **„Abbrechen"** im Ladefenster (`kiAbbrechen`), Anzeige des laufenden Modells.
   **Nachtrag (v67.13): schlanker Rückfall auch beim Timeout.** Gemeldet (Kollegin Katja,
   online, heruntergeladenes PDF): „liest die Gutachten nicht mehr aus", rote Meldung
   „Google hat nicht rechtzeitig geantwortet (Zeitgrenze überschritten)". Das ist der
   `KI_ZEITUEBERSCHREITUNG`-Zweig von `kiFehlerErklaerung` – KEIN Schlüsselproblem. Häufigste
   Ursache: Die App läuft **online** (ohne lokalen Server), deshalb geht das ganze PDF an
   Google und die Anfrage ist groß/langsam; über den lokalen Server (`127.0.0.1:8765`) extrahiert
   `pflege_server.py` vorher den Text und die Anfrage wird klein. Code-seitig fängt der schlanke
   Rückfall in `aiReadGutachten` (Regel 63) jetzt AUCH `KI_ZEITUEBERSCHREITUNG` (vorher nur
   `KI_ABGESCHNITTEN`): ein zweiter, kleinerer Versuch (ohne Anamnese/Befund/Versorgung) kommt
   bei großen Gutachten oft noch durch. Auf dem schlanken Weg entfällt der separate
   Versorgungs-Aufruf (`!knappWegenLaenge`), damit kein zweiter langer Timeout entsteht.
   Selbsttest (16. KI-Antwort-Prüfung): Bedingung nennt `KI_ABGESCHNITTEN|KI_ZEITUEBERSCHREITUNG`
   und `!knappWegenLaenge`. Der Live-KI-Aufruf selbst ist ohne Schlüssel nicht prüfbar.

40. **Ärztliche Unterlagen als Beleg in Widerspruch und Anhörung** (`js/belege.js`, Karte
   `#belege-bereich` auf Reiter 1; die Anlagenliste aus `js/anlagen.js` steht nicht mehr in der
   Anhörungskarte). Beim Hinzufügen wird jede Unterlage ausgelesen (eine KI-Anfrage je Datei:
   Art, Datum, Diagnosen, Verordnungen, **wörtliche** Befunde, Dauer) und **gerechnet** mit dem
   Gutachten abgeglichen (`belegAbgleich`): Diagnosen mit ICD, die im Gutachten fehlen
   (gleiche 3-stellige Kategorie gilt als vorhanden; ohne Code kein Fund), und Verordnungen,
   deren Kriterium im Gutachten nicht gewertet ist (`BELEG_M5_REGELN` nach BRi-Wortlaut:
   Heilmittel beim Therapeuten 4.5.14, Eigenübungen 4.5.11, Orthesen/Kompression/Hörgerät 4.5.7).
   Maßstab ist im Widerspruch das Erstgutachten, in der Anhörung das Zweitgutachten.
   **Nichts vorausgewählt, keine Bewertung von der App:** Nur abgehakte Funde (`bestaetigt`)
   erscheinen – als eigener Absatz `#stmt-belege` unter den Allgemeinen Angaben (Wortlaut
   `dok`, ohne Arbeitshinweise) und für die KI. Zugeordnete Anlagen gehen mit ihrem Inhalt je
   Kriterium an die KI (`anlagenFuerPrompt`: Quelle nennen, nur wörtlich zitieren, Diagnose →
   Einschränkung → Hilfe); die Zitatprüfung lässt wörtliche Anlagenstellen gelten
   (`anlagenZitatText`). Der Widerspruch hat jetzt ebenfalls Verweis und Anlagenverzeichnis.
   `mergeStellungnahme` hält `#stmt-belege` und `#stmt-anlagen` aktuell. Gespeichert wird die
   Auswertung, nicht die Datei (`belegDateien` nur im Arbeitsspeicher).

41. **Stellungnahme und Arztberichte zu EINER PDF – alle Vorgänge** (`js/anhang.js`, Knopf
   „📎 PDF mit Anlagen zusammenfügen" im Reiter Auswertung). Wunsch: Anlagen „wie die
   Stellungnahme als PDF", also echte Seiten. Die Druck-PDF gibt der Browser der App nicht
   zurück – deshalb zwei Schritte: erst „Drucken / PDF speichern", dann diese Datei wählen und
   Unterlagen abhaken (**nichts vorausgewählt**, ohne Datei nicht wählbar). `pdfZusammenfuegen`
   (pdf-lib, liegt als `pdf-lib.min.js` bei) kopiert die **Originalseiten** der Arztberichte
   (Text bleibt markierbar) und stempelt klein oben links „Anlage N – Seite x von y"; JPG/PNG
   kommen auf eine A4-Seite; eine defekte oder verschlüsselte Unterlage wird gemeldet, bricht
   aber nicht ab. Gespeichert über `speichereDatei` („… mit Anlagen - Name.pdf"). Quelle:
   Widerspruch/Anhörung die Anlagenliste, Anträge die hochgeladenen Arztberichte
   (`antragBerichtDateien`). Eine frühere Variante (Anlagen als Bild im Druck, v66.58) wurde
   auf Wunsch wieder entfernt; `druckeStellungnahme()` druckt nur die Stellungnahme.
   **Fallwechsel** (`unterlagenZuruecksetzen`): neues Gutachten → Dateien, Anlagen und gemerkte
   Widerspruchs-Stellungnahme geleert; „Fall laden" → Dateien im Arbeitsspeicher geleert.
   `vorschlagOverlayZweck(titel, aufruf, knopfText)` setzt auch die Beschriftung zurück.
   Selbsttest im **vorderen** Tab laufen lassen – im Hintergrund bremst der Browser pdf.js aus.

42. **Prognose, Schwellen, Risiko, Quervergleich, Tragfähigkeit** (`js/prognose.js`, Karten in
   `#analyse-bereich` auf Reiter „Einschätzung", gezogen von `calculate('own')` und `setzeModus`).
   Alles **gerechnet**, keine KI, und die App setzt **keine** Bewertung.
   `naechsteSchwelle()` – 12,5 → PG 1, 27 → 2, 47,5 → 3, 70 → 4, 90 → 5 (die Zuordnung war beim
   Bauen erst falsch). `kippAnalyse(basis, ziel)` – dieselbe Rechnung wie `schwellenAnalyse()`
   der Anhörung, jetzt auch für den Widerspruch: Welches abweichende Kriterium kippt allein?
   `rueckstufungsAnalyse()` – wo liegt die eigene Einschätzung UNTER dem Gutachten; der
   schlimmste Fall wird gerechnet und beantwortet „lohnt sich der Vorgang?" (Höherstufung und
   Widerspruch, vor dem Schreiben statt erst im Fazit). `quervergleichHtml()` macht die vom
   Gutachter anerkannten Einschränkungen sichtbar (die KI nutzte sie längst).
   `tragfaehigkeitFunde()` warnt: Modul 3 gewertet ohne psychiatrische Diagnose oder Demenz
   (ICD F.., G30/G31 oder Klartext), Modul 5 gewertet ohne Nachweis in Erfassungstabellen oder
   ausgelesenen Unterlagen. `zeigeKriterium(nr)` springt aus jeder Liste zur Bewertung.
43. **Verfahrensfehler-Checkliste** (`js/verfahren.js`, Karte `#verfahren-bereich` auf Reiter
   „Einschätzung" **unmittelbar unter der Mitschrift** – sie wird IM GESPRÄCH ausgefüllt, nicht
   vorab bei den Stammdaten; Widerspruch und Anhörung). `VERFAHREN_KATALOG` mit fertigen Sätzen; zwei Punkte nur in der
   Anhörung (wortgleicher Befundtext, „keine neuen Gesichtspunkte"). **Nichts vorausgewählt**;
   `verfahrenEmpfehlungen()` markiert „empfohlen" nur, was belegt ist (Aktenlage oder
   Telefoninterview laut Durchführungsart, vorhandene Anlagen, gemessene Textgleichheit ≥ 40 %).
   Abgehakte Punkte: Absatz `#stmt-verfahren` unter den Allgemeinen Angaben und
   `verfahrenFuerPrompt()` für die KI (ohne Wiederholung). Gespeichert als `verfahrensfehler`,
   geleert beim neuen Fall.
44. **Zeitachse und Textvergleich.** `js/chronik.js` (Höherstufungsantrag): datierte Ereignisse
   aus Krankenhaus- und Hilfsmittelzeilen, Erstdiagnosen und ausgelesenen Unterlagen; nur was
   NACH dem Begutachtungsdatum liegt, geht als `#stmt-chronik` in den Antrag und an die KI.
   `textUebernahme()` in `js/vergleich.js` misst über Achtwortfolgen, wie viel des
   Zweitgutachten-Befundes wörtlich im Erstgutachten steht (plus längste Passage – nur zur
   Anzeige, **nicht als Zitat**); daraus die Empfehlung „wortgleich übernommen". Der
   Vergleichsreiter zeigt zusätzlich `lagenUebersichtHtml()`: gefolgt, teilweise, nicht,
   verschlechtert – je mit Sprung zum Kriterium.

45. **Übertragung der Modulbewertungen: ZWEI QUELLEN.** Gemeldet als Kernproblem des
   Einlesens. Früher lieferte die KI die Kriterien nicht mehr, sobald der lokale Server sie
   gelesen hatte – ein Lesefehler fiel nur auf, wenn zufällig die Modulsumme nicht passte,
   und **nicht gefundene Kriterien wurden still zu 0 („selbständig")**. Jetzt liest die KI
   immer mit; `werteVergleich(lokal, ki)` (js/auslese.js) vergleicht je Kriterium:
   `beide` (gesichert), `konflikt`, `lokal`, `ki`, `fehlt`. Ein fehlendes Kriterium
   kommt **nicht** in `values_orig`. Die Prüfansicht zeigt `quellenBilanz` („x von 64 gelesen,
   y bestätigt, z abweichend …"), je Zeile Herkunft, Grund und Fundstelle
   (`quelleHinweisHtml`) und den Filter **„nur zu prüfende zeigen"** (`rvNurZuPruefen`);
   eine Handeingabe setzt die Zeile auf `korrigiert` (`rvQuelleKorrigiert`).
   **Konfliktauflösung (v66.94): die KI gewinnt nur bei ECHTER Positions-Unsicherheit.**
   Gemeldet (4.1.1 „überwiegend unselbständig" stand direkt unter dem Kriterium, wurde aber
   als „selbständig" übertragen): Der Koordinatenleser hatte die **richtige** Spalte, war aber
   als „unsicher: mehrere Kreuze" markiert (die leeren ○-Kreise in der Zeile mitgezählt) – und
   die App nahm darum den falschen KI-Wert. Jetzt gilt bei Streit: Die Gründe `mehrere`,
   `unvollstaendig` und `zahl` sagen **nichts** über die GEWÄHLTE Spalte (`posUnsicher` ist
   dann false) – die koordinatengenaue Lesung bleibt tragend. Nur `abstand` (Kreuz passt zu
   keiner Spalte) und `heuristik` (nur über eine Notlösung erkannt) sind echte
   Positions-Unsicherheiten; **nur dann** gibt die lokale Lesung der KI nach
   (`wert = (sicher || !posUnsicher) ? lWert : kWert`). Der Konflikt bleibt in beiden Fällen
   als `konflikt` markiert – der Melder (Regel 70) fängt ihn, der Berater sieht beide Werte.
   EINE Stelle (`werteVergleich`), gilt damit für **alle Items und alle vier Vorgänge**
   (Widerspruch, Erstantrag, Höherstufung, Anhörung) und für Kinderfälle gleichermaßen.
   Selbsttest „45d": `mehrere`/`unvollstaendig`/`zahl` → lokale Spalte bleibt; `abstand`/
   `heuristik` → KI; Konflikt bleibt gemeldet; Scan ohne lokale Lesung → KI (`ki`).
   **Modul 5 (v66.95): eine gelesene 0 in der Häufigkeit ist „nichts gefunden", nicht 0.**
   Gemeldet (4.5.1 „Tabelle: 0 pro Woche, KI: 1 pro Woche", 4.5.7 „Tabelle: 0 pro Woche,
   KI: 2 pro Tag"; in der PDF stehen 1 bzw. 2): In Modul 5 steht die Häufigkeit als ZAHL in
   der eigenen Spalte „Häufigkeit" (Regel 12c). Liest der koordinatengenaue Leser dort 0 und
   die KI eine echte Häufigkeit (> 0), hat der Leser die Zahl verfehlt – die gelesene 0 ist
   dort kein gemessener Wert, sondern „keine Zahl gefunden", also gilt bei Konflikt die KI.
   Umgekehrt (lokal zählt eine Zahl, KI 0) bleibt die gemessene Zahl; tragen beide eine Zahl,
   gilt wie bei den Spaltenmodulen die lokale Lesung (Konflikt bleibt markiert). Ebenfalls in
   `werteVergleich`, damit für alle Items, alle vier Vorgänge und Kinderfälle. Selbsttest „45d"
   erweitert: lokal 0 / KI 1 pro Woche → 1; lokal 0 / KI 2 pro Tag → 2; lokal 3 pro Tag / KI 0
   → 3 pro Tag.
46. **Markierungserkennung ohne feste Koordinaten** (`pflege_server.py`). Die Kreuze sitzen je
   nach Gutachten (Medizinischer Dienst, Medicproof, Vorlage, Druckqualität) an
   unterschiedlichen Stellen. Deshalb: `_spalten_aus_marken()` bildet die Spalten **je Seite
   und je Modul aus allen Kriteriumszeilen**; der Stufenindex ist die nächstgelegene Spalte,
   nicht die Position in der Zeile. Fehlt in einer Zeile ein leeres Kästchen, verschiebt sich
   nichts mehr (vorher wurde aus Stufe 2 still Stufe 1 – Gegenprobe im Servertest).
   `_widget_marken()` liest zusätzlich echte AcroForm-Checkboxen ausfüllbarer Gutachten.
   Zeilentoleranz aus der Zeilenhöhe statt fester 6 pt. Je Wert kommen `sicher`, `grund`
   (mehrere, keine, unvollstaendig, abstand, heuristik, zahl), `seite` und `y` zurück.

47. **Aus den eigenen Überarbeitungen lernen** (`js/stillernen.js`). Überarbeitet der Verfasser
   einen erzeugten Absatz, merkt sich die App Vorher und Nachher und gibt beides als
   Stilhinweis an die KI – zusätzlich zur handgepflegten Stilvorlage.
   Ablauf: `stilStandMerken(html)` nach dem Erzeugen (das „Vorher"), `stilLernenPruefen()` beim
   nächsten Erzeugen, beim Speichern, Drucken und Word-Export vergleicht den angezeigten Text
   und legt die Paare ab. `stilEchteAenderung()` filtert Tippfehler und Stichworte heraus.
   `stilLernenFuerPrompt(nrn)` wählt höchstens `STIL_LERNEN_PROMPT_MAX` Paare (gleiches
   Kriterium, dann gleicher Vorgang, dann die jüngsten) und weist die KI an, **nur die Sprache**
   zu übernehmen – niemals einen Sachverhalt aus einem anderen Fall.
   **Datenschutz:** `stilAnonym()` ersetzt vor dem Speichern Name, Anrede mit Nachname, Kasse,
   Daten, Versicherungs- und lange Nummern durch Platzhalter (`<Name>`, `<Kasse>`, `<Datum>` …;
   keine Umschreibung, sonst lernt die KI schlechtes Deutsch). Die Paare liegen **nur im
   Browser** (`localStorage`, höchstens `STIL_LERNEN_MAX`), **nicht in der Falldatei** und nicht
   im Repository. In der Auswertung sind sie einzeln sichtbar, löschbar und ganz abschaltbar.

48. **Kriterienliste, Modulergebnisse und Auswertung sagen dasselbe** (`js/bewertung.js`,
   `js/berechnung.js`, `js/oberflaeche.js`). Liegt eine Zusammenfassung aus dem Gutachten vor
   (`stateOrig.extracted`), gilt sie für die Rechnung – die Kriterienliste zeigte aber weiter die
   eingelesenen Kreuze. Gemeldet: „4.3.13 Vorgutachten: selten" in der Liste, „Modul 3 laut
   Vorgutachten 0,00" in der Tabelle, „23,75 gegen 27,50" in der Auswertung; drei Ansichten,
   die einander widersprachen, und kein Weg, das falsch gelesene Kreuz zu berichtigen.
   Regel: Eine Abweichung wird **an dem Modul** ausgewiesen, in dem sie auftritt
   (`modulAbweichungen()`, `modulAbweichungSatz()` – gleicher Wortlaut in Hinweiszeile und
   Auswertung), die Summenzeile nennt **beide** Zahlen (`origRefText()`), und die Warnung nennt
   beide Ursachen: ein Kreuz zu viel erkannt ODER nicht erkannt.
   Berichtigt wird unmittelbar in der Kriterienliste (`vorgEditFeld()`, Feld „berichtigen" in
   der Zeile „Vorgutachten"); die Handkorrektur verwirft die Zusammenfassung (Regel: siehe
   `updateValue`), der gedruckte Wert des Gutachtens bleibt als Gegenprobe in „Pflegegrad
   (Gutachten)"/„Gesamtpunkte (Gutachten)" (`gutachtenAngaben`).
   **Nicht** aus `calculate()`/`updateLiveCompRows()` heraus `renderAuswertung()` aufrufen: Das
   Neuzeichnen verwirft die Vorschlagsliste und die Stilvorlage im selben Reiter, und zwar bei
   jeder Reglerbewegung. Die Auswertung wird beim Reiterwechsel neu aufgebaut (`js/basis.js`).

49. **Nie die rohe Mitschrift im Schriftstück** (`js/kurzfassung.js`). Der einleitende
   Abschnitt („Allgemeine Angaben" bzw. „Aktuelle Situation") wird von der KI verfasst.
   Fiel sie aus, standen dort ersatzweise die Notizen des Erstgesprächs – im Widerspruch
   sogar als Stichpunktliste, im Antrag als Textblock, beides ohne Längengrenze.
   Regel: In das Schriftstück kommt **nie** der Rohtext. Ohne KI bildet die App selbst eine
   Kurzfassung (`kurzfassungAusNotizen`): Fließtext, nach Themen gebündelt (Ablauf der
   Begutachtung, Mobilität, Selbstversorgung, psychische Situation, therapiebedingte
   Anforderungen, Versorgung), höchstens so lang wie der Abschnitt darf (`js/laenge.js`).
   Eine Zeile der Mitschrift ist EINE Angabe: Ihre Sätze bleiben zusammen, sonst zerreißt
   es zusammengehörende Gedanken. Was nicht mehr hineinpasst, wird weggelassen **und**
   gemeldet (`data-gekuerzt` am Abschnitt, Schlussmeldung in `generateAppealText`).
   `alsFliesstext()` zieht auch eine Aufzählung der KI zu Fließtext zusammen; ein Absatz
   ohne Aufzählungszeichen bleibt unangetastet. Beim Zusammenführen wird eine alte
   Stichpunktliste ersetzt – sie ist keine Überarbeitung des Beraters.

50. **Medicproof lesen** (`pflege_server.py`). Gemeldet: Ein Medicproof-Gutachten wurde als
   Gutachten des Medizinischen Dienstes erkannt, der Name war der einer Kassenabteilung, die
   Punktzahl stammte aus einer Modulzeile, die Diagnosen aus dem Vorgutachten.
   Drei Ursachen, drei Regeln:
   - **„Medicproof" steht nur im Logo, nicht im Text.** Erkannt wird an der Formularsoftware
     `ProofForms` (`ist_medicproof`). Diese Prüfung steht VOR der Suche nach „Medizinischer
     Dienst" – im Anschreiben der privaten Kasse steht „der medizinische Dienst überprüfte …".
     Die Organisation entscheidet über die Nummerierung 4.x.y gegen 5.x.y (Regel 30).
   - **Die Ankreuzfelder sind keine Sonderzeichen.** Medicproof setzt FontAwesome-Zeichen aus
     dem privaten Unicode-Bereich (`` voll, `` leer), der Medizinische Dienst
     zeichnet Quadrate als Vektorgrafik (`_zeichnungs_marken`, schwarz gefüllt = angekreuzt).
     Ohne beides fand der Server KEINE Markierung und riet über `_row_filled_index`.
   - **Häufigkeiten gibt es nur in Modul 5.** Steht der Modul-5-Kopf auf derselben Seite wie
     die letzten Zeilen des Moduls 4, wurden 4.4.11 und 4.4.12 als Häufigkeit gelesen (`ist_m5`).
   Dazu: „Beurteilung nicht erforderlich" ist die Null und kein fehlender Wert; mehrzeilige
   Zeilen reichen bis zur nächsten Kriteriumsnummer (`y_ende`); das Wasserzeichen „Kopie stimmt
   mit dem Original überein" wird vor dem Lesen der Stammdaten entfernt (`_ohne_wasserzeichen`).
   **Prüfmaßstab ist das Gutachten selbst:** Die gelesenen Modulsummen müssen den im Gutachten
   ausgewiesenen „Summe der Einzelpunkte" entsprechen. Für das gemeldete Gutachten: 64 von 64
   Kriterien, 63 davon sicher, alle sechs Modulsummen exakt.

51. **Der Name jeder gespeicherten Datei** (`fallBasisname`, `ausgabeDateiname` in
   `js/auswertung.js`). Vorgabe des Verfassers: **„Kürzel_Kundennummer_Nachname"**.
   Kürzel: **PS** Widerspruch · **PS Anhörungsschreiben** Anhörung · **EA** Erstantrag ·
   **HA** Höherstufung. Die Form passt zu den übrigen Unterlagen des Falls (Gutachten
   „BE_GA_<Datum>_<Kundennummer>_<Nachname>", Auftragsbogen „S1_A1_<Kundennummer>_<Nachname>");
   die Kundennummer ist der verlässliche Teil, Namen gleichen sich und werden verschieden
   geschrieben. Gilt für **alle** Ausgaben: Falldatei (.json), Word (.doc), PDF mit Anlagen
   (Zusatz „_mit Anlagen.pdf") und den Vorschlag des Druckdialogs (er nimmt den Titel des
   Druckfensters). Eine Stelle, vier Ausgaben – wer eine neue Ausgabe baut, nimmt
   `ausgabeDateiname(endung)`. Fehlt die Kundennummer oder der Name, entfällt nur dieser
   Teil; fehlt beides, heisst die Datei „<Kürzel>_Fall". Der Selbsttest prüft nicht nur die
   Namensfunktion, sondern auch, dass jede Ausgabe sie tatsächlich aufruft.
   **Der Dateiname ist der Name.** Steht im Feld „Betreffend" ein Wort aus dem Briefkopf
   der Kasse („Serviceteam", „Telefon"), heisst die Falldatei so und der Fehler wandert in
   jeden Schriftsatz. `nameUnplausibel()` (js/namenspruefung.js) prüft das an zwei Stellen:
   in der Prüfansicht neben dem Namen und beim Speichern als Hinweis. Gespeichert wird
   trotzdem – die Entscheidung bleibt beim Berater.

52. **Auftragsbogen S1 und A1** (`js/auftrag.js`, nur Erstantrag). Beim Erstantrag gibt es
   kein Gutachten, aus dem die Stammdaten kommen könnten – wohl aber den unterschriebenen
   Auftragsbogen: Blatt S1 trägt die Kundendaten, Blatt A1 den Auftrag. Der Knopf heißt
   **„Upload A1 und S1"** (Vorgabe des Verfassers) und steht nur im Erstantrag.
   Gelesen wird über den **lokalen Server**, nicht im Browser: Die Bögen werden
   unterschrieben, eingescannt und in Goodnotes abgelegt; aus dieser Textebene liest
   pdf.js nichts (gemessen: zwei Seiten, ein Zeichen), PyMuPDF dagegen 4.500 Zeichen,
   und bei reinen Bildseiten kommt die Schrifterkennung dazu. pdf.js bleibt Rückfall.
   Übernommen werden Name, Geburtsdatum, Kundennummer, Kasse, Versicherungs-Nr.,
   Anschrift, Telefon und E-Mail – die letzten drei sind neue Felder und stehen im
   Antragsschriftstück nur, wenn sie ausgefüllt sind. Wie beim Gutachten gilt: **Die App
   trägt nichts ungefragt ein**, jedes Feld wird einzeln angehakt, und was ein bereits
   ausgefülltes Feld überschreiben würde, ist rot gekennzeichnet.

53. **Golden Master: die ganze Rechenkette an vollständigen Fällen** (`js/goldmaster.js`).
   Angelegt als Messlatte vor dem Einbau der Kinderbegutachtung. Die übrigen Prüfungen
   prüfen Bausteine; hier laufen sechs vollständige Fälle von den 65 Kriterien über die
   vier Modul-5-Gruppen und die Inkontinenzbedingung bis zu Gesamtpunkten und Pflegegrad.
   **Die Sollwerte sind von Hand aus den Tabellen der BRi gerechnet**, nicht aufgezeichnet,
   und die Herleitung steht je Fall im Quelltext. Ein aufgezeichneter Sollwert bestätigt nur,
   dass das Programm tut, was es gestern tat – auch wenn es gestern schon falsch rechnete.
   Fälle: A mittlere Einschränkung (PG 2) · B schwerste mit zählender Inkontinenz (PG 5) ·
   C dieselbe Lage, Inkontinenz zählt NICHT (Prüfstein für `zaehltMit`) · D besondere
   Bedarfskonstellation · E Rundung in Gruppe C · F Modul 3 höher als Modul 2.
   **E und F entstanden erst durch die Gegenprobe** und sind der Grund, warum es diese
   Regel gibt:
   - Der erste Versuch, den historischen Rundungsfehler zurückzubauen, schlug NICHT an.
     Zwei Ursachen: `2 × 4,3` ist binär exakt 8,6 (Verdoppeln erhöht nur den Exponenten),
     erst `3 × 4,3` zeigt den Fehler – und die Summe der Gruppe C wird **zweimal** gerundet,
     je Kriterium und noch einmal am Ende. Eine Gegenprobe muss beide entfernen.
   - In den Fällen A bis D war Modul 2 immer ≥ Modul 3. Ein Programm, das statt des höheren
     Wertes schlicht Modul 2 nähme, hätte alle bestanden.
   Wer einen Fall ergänzt, prüft zuerst, ob die Gegenprobe ohne ihn durchkäme. Ein Fall,
   der nichts fangen kann, ist kein Prüfstein, sondern eine Zeile mehr.
   `goldOberflaeche()` hält zusätzlich die Kriterienliste fest: 64 Zeilen, 64 bedienbare
   Regler, **kein** gesperrter. Die Kinderbegutachtung wird Zeilen sperren – für Erwachsene
   muss diese Messung unverändert bleiben.

54. **Das Alter wird am Begutachtungstag gerechnet, in Kalendermonaten** (`js/alter.js`).
   BRi Seite 146: „Es gilt das Alter am Tag der Begutachtung." Nicht heute, nicht das
   Antragsdatum. Bei einem Kind kurz vor einer Altersgrenze entscheidet ein Monat über
   Punkte – dasselbe Kind, zwei Jahre später begutachtet, fiele unter den
   Erwachsenenmaßstab.
   - **Kalendermonate, keine Tage.** Die Grenzen der BRi lauten „ab 18 Monaten", „ab
     2 Jahren und 6 Monaten", bei 4.2.1 und 4.6.5 „ab 6 Wochen". Ein Monat hat keine
     feste Zahl von Tagen; 18 Monate als 540 Tage zu rechnen liegt je nach Geburtsdatum
     um mehrere Tage daneben. Eine Grenze ist deshalb `{ m: Monate }` oder `{ w: Wochen }`.
   - **§§ 187, 188 BGB**, auf die die BRi auf Seite 144 ausdrücklich verweist: Der
     Geburtstag zählt mit; fehlt der Tag im Zielmonat (31. August plus 18 Monate), gilt
     dessen letzter Tag (§ 188 Absatz 3).
   - **Kein stillschweigendes heutiges Datum.** Fehlt das Begutachtungsdatum, sagt die
     App das sichtbar und gibt keine Altersklasse aus. Vorgabe des Verfassers.
   - **Datumsfelder örtlich lesen** (`alterDatum`). `new Date('2019-03-15')` ist
     UTC-Mitternacht und westlich von Greenwich örtlich der Vortag – bei einer
     Altersgrenze ein Tag zu früh.
   - Drei Klassen in `ALTERSKLASSE`: `saeugling` bis 18 Monate · `kind` 18 Monate bis
     unter 11 Jahre · `erwachsen` ab 11 Jahren. `istKinderfall()` ist die EINE Stelle,
     die beantwortet, ob die Kinderlogik greift.
   - `stam-geboren` gibt es seit jeher; ein zweites Geburtsdatumsfeld wäre Doppel-
     erfassung (Regel 17). Der Hinweis wird nach Import, Fall laden, Korrektur und
     Auftragsbogen nachgezogen, weil `.value = …` kein `onchange` auslöst.

55. **Die Alterstabelle der BRi ist doppelt gesichert** (`js/kinder_bri.js`,
   `werkzeuge/kinder_abgleich.py`). `KINDER_ALTERSNORM` sind **105 Zahlen**, aus vier
   gedruckten Tabellenseiten abgeschrieben (BRi Seiten 146–149). Ein Zahlendreher darin
   ergibt einen falschen altersentsprechenden Grad, eine falsche Punktzahl und damit
   einen falschen Pflegegrad für ein Kind. Zwei unabhängige Sicherungen:
   - **Im Browser** leitet der Selbsttest aus der Tabelle die Liste her, die die BRi
     auf **Seite 201** selbst aufzählt („erst ab zwei Jahren zu beurteilen …"), und
     vergleicht sie mit einer getrennt ausgeschriebenen Abschrift. Elf Kriterien.
     Das greift auch online, ohne PDF – deckt aber nur die ERSTE Grenze dieser elf ab.
   - **`python werkzeuge/kinder_abgleich.py`** liest die Tabellen unmittelbar aus der
     PDF und vergleicht alle 105 Zahlen. Nach jeder Änderung an `kinder_bri.js`
     ausführen (Rückgabe 0), wie `bri_abgleich.py` bei `bri_texte.js` (Regel 34).
   - **Beim ersten Lauf meldete das Werkzeug 17 Abweichungen – und lag selbst falsch.**
     Alle 17 waren genau sechs Monate groß. Ursache: In der Alternative
     `Jahr|Jahre|Jahren` greift bei „2 Jahren und 6 Monate" schon `Jahr`, danach passt
     das `und` nicht mehr und der Zusatz fällt still weg. **Längste Form zuerst.**
     Die Abschrift war richtig. Wer hier etwas ändert: erst prüfen, ob das Werkzeug
     oder die Tabelle irrt – 17 gleich große Abweichungen sind ein Werkzeugfehler.
   - **Stufenzählung umgekehrt zur gedruckten Tabelle:** 0 ist „selbständig", 3 ist
     „unselbständig" (wie in ITEMS); die BRi-Tabelle läuft andersherum. Häufigste
     Fehlerquelle beim Übertragen.
   - **Drei Kriterien haben nur zwei Spannen:** Bei 4.4.11, 4.4.12 und 4.4.13 ist die
     Zelle zusammengefasst. Alle drei Grenzen liegen auf demselben Alter, die Stufe
     springt von 3 unmittelbar auf 0. Vier Stufen würden dort Punkte verschenken.
   - Module 3 und 5 und die besondere Bedarfskonstellation haben **keine** Altersnorm
     (BRi Seite 143) – das ist keine Lücke, sondern die Regel.

56. **Nicht beurteilbare Kriterien werden GESPERRT, nicht ausgeblendet** (`js/kinder.js`,
   `renderRow` in `js/oberflaeche.js`). Vorgabe des Verfassers wörtlich: „Bei den anderen
   müsste lediglich nicht bearbeitbar aufgrund Alter so und so stehen. Nicht verschwinden
   oder ausblenden. Aber nicht bearbeitbar."
   - **Warum stehen bleiben:** Eine gesperrte Zeile mit Begründung zeigt dem
     Sachbearbeiter der Kasse, dass das Kriterium geprüft und bewusst nicht bewertet
     wurde. Eine fehlende Zeile sieht aus wie ein Versäumnis.
   - **Gesperrt wird genau dann, wenn der altersentsprechende Grad „unselbständig" ist**
     (Stufe 3). BRi Seite 143: Solche Kriterien „müssen nicht beurteilt werden".
     Die Bedingung ist aus der Tabelle abgeleitet, nicht zweitgepflegt.
   - **`kinderKriteriumLage(nr)` ist die EINE Stelle**, die beantwortet, was das Alter
     für ein Kriterium bedeutet. `renderRow` fragt dort und greift nicht selbst in
     `KINDER_ALTERSNORM` – sonst entstünde ein zweiter Weg zu derselben Frage.
   - **Bearbeitbare Zeilen eines Kinderfalls zeigen die Altersnorm.** Ohne sie wäre ab
     Stufe 5 nicht nachvollziehbar, warum „unselbständig" nur zwei statt drei Punkte gibt.
   - **Deckkraft wirkt auf den ganzen Teilbaum.** Gedämpft wird nur `.slider-wrapper`,
     nicht die ganze `.own-box`: Läge der Grundtext in einem Element mit `opacity: 0.5`,
     könnte er selbst nicht deckender werden. Er gehört zur Begründung und bleibt voll
     lesbar.
   - **Das Feld „berichtigen" am Vorgutachten bleibt offen**, auch in einer gesperrten
     Zeile. Es betrifft das Lesen des Gutachtens, nicht das Bewerten.
   - Die Liste wird neu aufgebaut, wenn sich Geburts- oder Begutachtungsdatum ändert
     (`kinderAnsichtAktualisieren`). Beide sind Datumsfelder mit `onchange`, die beim
     Verlassen feuern – Regel 23 (beim Tippen nie neu zeichnen) bleibt gewahrt.

57. **Bei Kindern wird die DIFFERENZ gewertet, nicht die Stufe** (`wirksameStufe` in
   `js/berechnung.js`). BRi Seite 150: Gewertet wird nicht, wie unselbständig das Kind
   ist, sondern um wie viele Stufen es von einem altersentsprechend entwickelten Kind
   abweicht. **Punkte = Stufe des Kindes − Stufe der Altersnorm, nie unter null.**
   - **Die vier Rechenbeispiele der BRi auf Seite 151 sind die Prüffälle** im
     Selbsttest, dazu das Modul-2-Beispiel. Maßstab ist die Richtlinie, nicht die
     eigene Lesart.
   - **Mehrfachwertungen gelten analog** (BRi Seite 149). Deshalb wird die Differenz in
     den **Stufenindex** gelegt und erst danach über `item.val` umgerechnet: Essen
     [0,3,6,9] und Trinken/Toilette [0,2,4,6] sind Vielfache, das trifft zu. 4.4.13 hat
     mit [0,6,3] eine nicht lineare Tabelle, ist aber nie betroffen – seine Altersnorm
     ist entweder „unselbständig" (dann wird es nicht beurteilt) oder „selbständig"
     (dann ist die Differenz die Stufe selbst).
   - **Nie unter null.** Ein Kind, das selbständiger ist als altersentsprechend, bekommt
     keine Minuspunkte – die würden sonst Punkte anderer Kriterien auffressen. Die
     Gegenprobe ohne diese Grenze ergab Modulsummen von −5 und −4.
   - **Gilt für alle drei Spalten**, auch für das Gutachten: Die eingelesenen Kreuze sind
     der Selbständigkeitsgrad des Kindes, die ausgewiesenen Einzelpunkte sind bereits die
     Differenz. Ohne die Umrechnung käme `modulGegenprobe()` bei jedem Kindergutachten
     auf andere Summen als das Gutachten selbst.
   - **EINE Stelle.** `nbaEinzelpunkte` wendet `wirksameStufe` an, sonst niemand;
     `calculateInternal` fragt das Alter nicht selbst ab. Auch die Module 1, 2 und 6
     rechnen seit Stufe 5 über `getV` statt über `st.values[...]` – vorher wäre die
     Differenz an vier Stellen zu pflegen gewesen. Der Selbsttest prüft beides.
   - **Schwellen-, Kipp- und Rückstufungsanalyse ziehen von selbst mit**, weil sie über
     `calculateInternal` rechnen. Geprüft wird ausdrücklich, dass ein gesperrtes
     Kriterium in der Kipp-Analyse **keinen** Punktgewinn verspricht – sonst stünde in
     der Prognose ein Vorschlag, der rechnerisch nichts bringen kann.
   - `kinderLage()` hat seit Stufe 5 einen Zwischenspeicher (Schlüssel: die beiden
     Feldinhalte). Die Kipp-Analyse rechnet den ganzen Fall je abweichendem Kriterium
     neu – das sind schnell einige tausend Aufrufe auf zwei Datumsfelder.
   - **Stufenmarkierungen im Selbsttest.** Prüfungen der Art „Stufe N ändert noch nichts"
     sind Gerüst und werden ersetzt, sobald ihre Stufe endet – sonst geben sie falsche
     Sicherheit. Das betrifft NUR selbst gesetzte Markierungen; die 1596
     Bestandsprüfungen bleiben unverändert.

58. **Kinder bis zu 18 Monaten sind eine eigene Welt** (§ 15 Absatz 7 SGB XI; BRi
   Seiten 144, 176, 200, 202, 258). Nicht „wie Kinder, nur jünger" – andere Module,
   eine andere Frage, andere Schwellen.
   - **Nur Modul 3 und Modul 5 werden bewertet**, dazu die besondere Bedarfskonstellation
     4.1.B. Die Module 1, 2, 4 und 6 entfallen **ganz**
     (`KINDER_MODULE_BIS_18_MONATE_AUSGESETZT`, `js/kinder.js`). 4.1.B steht nicht in
     `item.m`, sondern in `state.special`, und bleibt deshalb von selbst unberührt.
   - **Modul 4 wird durch die Frage KF 4.4.0 ersetzt**: „Bestehen gravierende Probleme
     bei der Nahrungsaufnahme …?" Bejaht sind es **20 Einzelpunkte** (BRi Seite 258),
     in der Tabelle des Moduls 4 die Spanne 19–36 und damit **30 gewichtete Punkte**.
     Gespeichert als `state.nahrung` – kein Kriterium des Instruments, sondern ein
     Ersatz für ein ganzes Modul, deshalb am Zustand wie `special`. Wandert dadurch von
     selbst in die Falldatei. Die Karte erscheint nur in dieser Altersgruppe.
   - **Verschobene Schwellen** (`PG_SCHWELLEN_BIS_18_MONATE`, `js/basis.js`): ab 12,5
     Pflegegrad 2, ab 27 Pflegegrad 3, ab 47,5 Pflegegrad 4, ab 70 Pflegegrad 5. Einen
     **Pflegegrad 1 gibt es in dieser Gruppe nicht.** `pgSchwellenFuer()` wählt die
     Tabelle; ohne ausdrückliche Angabe entscheidet das Alter des offenen Falls, damit
     alle bisherigen Aufrufe unverändert richtig bleiben.
   - **Die Aussetzung hat KEINE eigene Abfrage in `wirksameStufe`.**
     `kinderKriteriumLage` meldet für ein ausgesetztes Modul die Altersnorm
     „unselbständig" (Stufe 3), womit die Differenz nie über null kommt. Eine zweite
     Abfrage dort war toter Code – die Gegenprobe, die sie entfernte, liess ausnahmslos
     alle Prüfungen bestehen. **Dass die Meldung „unselbständig" lautet, ist deshalb
     selbst eine geprüfte Zusage** und keine stillschweigende Annahme.
   - Besondere Bedarfskonstellation ergibt auch hier Pflegegrad 5 (BRi Seite 202,
     „auch wenn ihre Gesamtpunkte unter 70 Punkten liegen") – die App setzt bei 4.1.B
     100 Punkte, damit ist es erfüllt; geprüft ist es trotzdem.
   - **Beratungsrelevant:** Nach dem 18. Lebensmonat gilt wieder die reguläre
     Einstufung, **ohne dass es einer erneuten Begutachtung bedarf** (BRi Seite 145).
     Der Pflegegrad fällt also von Gesetzes wegen um eine Stufe.

59. **Acht Kacheln in der Startauswahl – vier Vorgänge, je für Erwachsene und Kinder**
   (`js/modus.js`, `appKindVorgang`). Gemeldet: „Warum sind hier die Tabs für Kinder
   nicht? Das muss sein." Die Kindersystematik hing bis dahin allein am Geburtsdatum
   und schaltete sich damit **still** zu – rechnerisch richtig, zu bedienen schlecht:
   Beim Start war nicht zu sehen, dass es den Weg gibt, und wer das Geburtsdatum
   vergaß, bekam ohne Warnung eine Rechnung nach dem Erwachsenenmaßstab.
   - **Die Kachel entscheidet NICHT, wie gerechnet wird.** Das täte sonst ein Haken,
     und ein Haken kann falsch gesetzt sein. Maßgeblich bleibt das Alter am
     Begutachtungstag (BRi Seite 146). Die Kachel fordert die beiden Daten ein und
     benennt, wenn Kachel und Alter auseinanderfallen – drei Fälle, alle geprüft:
     Kindervorgang ohne Geburtsdatum · Kindervorgang bei einem über Elfjährigen ·
     Erwachsenenvorgang bei einem Kind. Der Hinweis steht in `#alter-hinweis`.
   - **Die Vorgangsart bleibt dieselbe.** Ein Widerspruch für ein Kind ist ein
     Widerspruch: gleiche Vorlage, gleiche Reiter, **gleiche Dateinamen**
     (PS_/HA_/EA_, Regel 51 – eigens geprüft).
   - `setzeModus(key, kind)`: Das zweite Argument ist **dreiwertig**. Weggelassen bleibt
     die bisherige Einstellung stehen – „Fall laden", Selbsttest und Wiederherstellung
     rufen ohne es auf. `appKindVorgang` wandert mit `fallDaten()` in die Falldatei;
     ältere Fälle sind Erwachsenenvorgänge.
   - **Aus `setzeModus` NICHT `kinderAnsichtAktualisieren()` aufrufen.** Das zeichnet
     die Kriterienliste neu und lässt die Analyse ein zweites Mal rechnen (`setzeModus`
     ruft `renderAnalyseBereich` bereits selbst, und `calculate('own')` nochmals). Die
     Analyse rechnet den ganzen Fall je abweichendem Kriterium neu – der Selbsttest lief
     damit nicht mehr durch, und „Fall laden" verlor die Stammdaten, weil das
     zeitversetzte Zurückschreiben gegen das Dauerneuzeichnen lief. Es genügt
     `alterHinweisZeigen()`: Die Kachel ändert keine Sperre und keine Punktzahl.
   - `itemZuNr()` statt `ITEMS.find` in `kinderKriteriumLage`: Die Funktion läuft bei
     JEDER Punkteermittlung je Kriterium, und die Kipp-Analyse rechnet den Fall je
     abweichendem Kriterium neu. Ein `find` darin macht daraus eine quadratische Suche.

60. **Übernahme in Modul 5: wie mehrere Zeilen zu EINEM Kriterium werden**
   (`modul5AusErfassung` in `js/erfassung.js`). Gemeldet: „Bei der Übernahme der
   Arztbesuche wird in Modul 5 ein deutlich höherer Wert eingetragen und auch bei der
   Medikation." Nachgestellt – **drei verschiedene Ursachen**:
   - **(1) Der gröbste statt des feinsten Zeitraums.** „3 pro Tag" plus „1 pro Woche"
     ergab **22 pro Woche**. Der Tagesdurchschnitt stimmte (22/7), aber im Kriterium
     stand eine 22, und der Regler reicht nur bis 15. Jetzt bleibt der **feinste**
     beteiligte Zeitraum: 3,1429 pro Tag.
   - **(2) Gruppe C rechnet mit eigenen Faktoren, nicht mit Kalendertagen.** Die BRi
     wertet dort jeden wöchentlichen Besuch mit **4,3** und jeden monatlichen mit 1
     (bei 4.5.12 und 4.5.15 doppelt). Die Umrechnung über 30/7 = 4,2857 ergab aus
     „1 pro Woche" plus „1 pro Monat" 5,2857 statt 5,3. In Gruppe C ist die **additive
     Größe die Punktzahl**, nicht die Häufigkeit – erst zum Schluss wird zurückgerechnet.
   - **(3) „pro Tag" fiel in Gruppe C still aus.** Die Zeitraum-Auswahl bietet „pro Tag"
     an, die Punktetabelle von 4.5.13 bis 4.5.15 kennt aber nur W und M – `factor['D']`
     war `undefined`, also **null Punkte, ohne jede Meldung**. Zwei Arztbesuche täglich
     ergaben gar nichts. Jetzt wird ein täglicher Eintrag dort auf die Woche umgelegt
     (×7); nur 4.5.12 hat einen eigenen Tagesfaktor (60) und behält ihn.
   **Einzelne Zeilen rechnen unverändert** – die Änderung betrifft das Zusammenführen.
   Dass der Fehler so lange überlebte, lag daran, dass keine Prüfung mehrere Zeilen mit
   **verschiedenen** Zeiträumen auf dasselbe Kriterium führte. Genau das prüfen die
   neuen Fälle; die Gegenprobe stellt den gemeldeten Wert „22 pro Woche" wieder her.

61. **Tätigkeit der Pflegeperson am Hilfsmittel ist eine Auswahl mit freiem Ausweg**
   (`HILFSMITTEL_TAETIGKEIT`, `js/erfassung.js`). Vorgabe des Verfassers: „selbständig
   oder durch Pflegeperson und auch noch die Möglichkeit einer freien Eingabe."
   Ein reines Schreibfeld war als Schalter unglücklich – man sah ihm nicht an, dass es
   über die Wertung in Modul 5 entscheidet.
   - **Der Schalter heißt jetzt „nicht selbständig", nicht mehr „nicht leer".**
     Vorher galt allein „steht da etwas". Seit die Spalte eine Auswahl ist, kann dort
     ausdrücklich „selbständig" stehen – das ist eine Aussage und bedeutet KEINE
     personelle Hilfe. Eine **leere** Zelle bedeutet weiterhin dasselbe: Wer nichts
     einträgt, hat nichts behauptet.
   - Ältere Falldateien kennen das Feld nicht – dort gilt unverändert `durchfuehrung`.
   - Offene Liste nach Regel 24: Was die Pflegeperson tut, BESCHREIBT; nur die
     Unterscheidung „selbständig oder nicht" steuert die Rechnung, und die steht in
     der Liste.

62. **Der Gruppen-Einzelpunkt von Modul 5 steht auf der beitragenden Zeile**
   (`showGroupPts` in `js/berechnung.js`). Gemeldet: „4.5.1 Medikation auf 1x täglich
   geändert, die 1 fehlt dahinter" und „bei 4.5.7 bzw. 4.5.14 steht eine 1, obwohl dort
   nichts gewertet ist". Modul 5 wird je Gruppe EINMAL bepunktet (A 4.5.1–4.5.7,
   B 4.5.8–4.5.11, C 4.5.12–4.5.15) – der eine Punkt braucht eine Zeile zum Stehen. Vorher
   war das starr die **strukturell unterste** Zeile der Gruppe (4.5.7, 4.5.11, 4.5.15); das
   setzte einen Scheinpunkt auf eine 0-Zeile und ließ die Zeile mit dem Eintrag leer. Jetzt
   steht er auf der **letzten Zeile der Gruppe mit einem Eintrag** (`count>0`, `m5Traegt`);
   Zeilen ohne Eintrag zeigen „–". Trägt keine Zeile etwas bei, zeigen alle „–" (kein „0"
   auf einer 0-Zeile). **Reine Anzeige – die Rechnung (`m5Gruppen`) ist unberührt**, Gruppe D
   (4.5.16) zeigt wie bisher ihren eigenen Wert. Selbsttest: Abschnitt „3b" prüft, dass der
   Gruppenpunkt bei 4.5.1 bzw. 4.5.13 steht und 4.5.7/4.5.14/4.5.15 „–" zeigen.
63. **KI-Antwort robust lesen – EINE Stelle, kein kryptischer Fehler** (`kiJsonAusAntwort`,
   `kiTextAusAntwort` in `js/ki.js`). Gemeldet beim Höherstufungs-Vorbefund (Patientin Linde):
   „Google-KI nicht verfügbar: Expected double-quoted property name in JSON at position 132800".
   Ursache: Die geforderte JSON-Struktur (Regel 21 füllt Befund UND Versorgungstabellen in
   EINEM Aufruf) ist groß; ohne Ausgabelimit schnitt Google die Antwort am Standard-Token-Limit
   ab (`finishReason: MAX_TOKENS`), und jede Auslese-Stelle parste bis dahin selbst – ein
   krummes Zeichen tief in 132 KB warf die ganze Erfassung weg, mit einer Meldung, die der
   Berater nicht deuten konnte. Drei Teile:
   - **Ursache weg:** `callGeminiWithFallback` setzt zentral `maxOutputTokens` (`KI_ZEIT.maxTokens`
     = 65536); moderne Modelle begrenzen selbst, kleinere ignorieren ein zu hohes Limit. Lehnt
     ein Modell das Feld ab (400), wird es einmal ohne Limit wiederholt – wie beim responseSchema.
   - **Klartext statt Parser-Kauderwelsch:** `kiJsonAusAntwort(response)` liest die Antwort an
     EINER Stelle (alle elf früheren `JSON.parse`-Blöcke rufen sie auf), setzt den Text aus ALLEN
     `parts` zusammen, entfernt den Code-Zaun und meldet `KI_ABGESCHNITTEN` (MAX_TOKENS) bzw.
     `KI_ZURUECKGEHALTEN` (SAFETY/RECITATION); `kiFehlerErklaerung` übersetzt beide. `correctText`
     nutzt `kiTextAusAntwort` (fängt abgeschnittene Korrekturen).
   - **KEINE geratenen Teildaten:** Ein halb geparstes Gutachten mit fehlenden Kriterien wäre
     schlimmer als eine ehrliche Lücke (Regeln 35, 45). Nur ein abschließendes Komma vor `}`/`]`
     – ein bekannter, verlustfreier Ausrutscher – wird geglättet; alles andere scheitert ehrlich,
     und der bestehende lokale Vorab-Füll-Pfad samt Warnung greift wie bisher.
   Selbsttest: 12 Prüfungen mit synthetischen Antwortobjekten (sauber, Code-Zaun, mehrteiliger
   Text, Komma-Glättung, MAX_TOKENS, SAFETY, leer, Klartext-Übersetzung, maxOutputTokens gesetzt).
   **Nachtrag (v66.85): Die eigentliche Ursache war das „Denken".** `maxOutputTokens = 65536`
   half nicht, weil das schon die Obergrenze von `gemini-2.5-flash` ist – verschenkt wurde das
   Budget an den Denkmodus (Gemini 2.5 denkt per Voreinstellung mit, die Denk-Token zählen gegen
   maxOutputTokens). Beim großen Vorbefund fraß das Denken so viel, dass die JSON-Antwort am
   Limit abbrach und der Berater weiter „Antwort war zu lang und wurde abgeschnitten" sah. Jetzt
   setzt `callGeminiWithFallback` zentral `thinkingConfig.thinkingBudget: 0` (Auslesen und
   geführtes Schreiben brauchen kein Nachdenken) – so geht das ganze Budget an die Antwort. Ein
   Modell, das das Feld ablehnt (ältere ohne Denkmodus), fängt dasselbe 400-Sicherheitsnetz wie
   bei maxOutputTokens (beide Felder werden entfernt und erneut versucht). Selbsttest prüft
   zusätzlich, dass der Aufruf `thinkingBudget: 0` setzt (13. Prüfung).
   **Nachtrag (v66.86): schlanker Rückfall beim Einlesen.** Wurde dieselbe Abbruch-Meldung trotz
   abgeschaltetem Denken erneut gemeldet (gescanntes Gutachten, auch im Widerspruch), fängt
   `aiReadGutachten` (`js/auslese.js`) sie jetzt ab: Bei `KI_ABGESCHNITTEN` startet EIN zweiter
   Versuch mit einem schlanken Schema OHNE die langen Freitexte (`anamnese`, `befund`,
   `versorgung` gelöscht) und dem Hinweis, nur Bewertungen, Stammdaten, Modulsummen und Diagnosen
   zu liefern. So kommen die Wertungspunkte und die Berechnung zustande, statt in die lokale
   Vorab-Füllung zu fallen; die Schlussmeldung sagt, dass Anamnese/Befund aus der PDF zu ergänzen
   sind. Der Versuch greift NUR nach einem Fehlschlag und kann nichts Funktionierendes stören.
   Selbsttest prüft, dass `aiReadGutachten` diesen Rückfall enthält (14. Prüfung).
   **Nachtrag (v66.88): Der Abbruch kam vor allem beim Höherstufungsantrag** („Das kommt beim
   HA"). Grund: Nur im HA packte Regel 21 zusätzlich die **Versorgungstabellen** in denselben,
   ohnehin großen Einlese-Aufruf – das war die mit Abstand größte Antwort und brach zuerst ab.
   Deshalb wird die Versorgung jetzt **nicht mehr** in den Hauptaufruf gepackt (`vorbefundImportSchema`
   wird nicht mehr aufgerufen, `vorbefundImportAnweisung` nicht mehr an den Haupt-Prompt gehängt),
   sondern **nach** dem Haupt-Einlesen in einem EIGENEN, best-effort Aufruf geholt (`haVorbefund`,
   `schemaVers = {versorgung: VORBEFUND_SCHEMA}`). Der Hauptaufruf (Kriterien, Stammdaten,
   Diagnosen, Anamnese, Befund) ist damit so klein wie bei jedem anderen Vorgang und bricht nicht
   mehr ab. Scheitert der Versorgungs-Aufruf, bleibt `versorgungFehlt`-Hinweis in der
   Schlussmeldung und die Tabellen bleiben leer – Kriterien und Berechnung stehen trotzdem. Das
   ist die bewusste Abkehr von Regel 21 („kein zweiter Aufruf"): zwei kleine Aufrufe sind
   verlässlicher als ein riesiger, der ganz scheitert; das 429-Limit fängt die Modell-Kaskade.
   Selbsttest (15.): `aiReadGutachten` nutzt `haVorbefund`/`schemaVers` und ruft NICHT mehr
   `vorbefundImportSchema(responseSchema)` auf.
64. **Vorgutachten-Karte Modul 5: nie „0× pro Woche" bei Häufigkeit null** (`getVergleichsRef`
   in `js/oberflaeche.js`). Gemeldet: In jeder Modul-5-Zeile stand in der Vorgutachten-Karte
   der Kriterienliste „0× pro Woche" – in der Schmuckschrift gelesen als „ox pro Woche". Eine
   Häufigkeit von null ist KEINE Bewertung (dieselbe Vorgabe gilt im Schriftstück, siehe
   `m5HaeufigkeitText`: „entfällt oder selbständig", nie „0", „null", „0x pro Woche"). Jetzt
   zeigt die Karte bei `count===0` **„entfällt oder selbständig"**, gedämpft wie der Leer-Fall
   (`vorg-empty`); eine echte Häufigkeit (`3× pro Tag`) erscheint unverändert. Gilt für
   Vorgutachten UND Zweitgutachten (beide über `getVergleichsRef`). Das Berichtigen-Feld
   (`vorgEditFeld`, Zahl + Zeitraum) bleibt unberührt – dort ist 0 ein gültiger Eingabewert.
   Selbsttest „3c": 0 zeigt nicht „0× pro", zeigt „entfällt oder selbständig", 3 zeigt „3× pro Tag".
65. **Die Begründung baut in ALLEN Vorgängen auf den Erstgespräch-Notizen auf** (`js/vorschlaege.js`).
   Vorgabe des Verfassers: In Widerspruch, Anhörung und Höherstufungsantrag muss jede Begründung
   aus den Notizen in der App bestehen und darauf aufbauen. Widerspruch (`buildBegruendungPrompt`)
   und Erstantrag/Höherstufung (`buildAntragPrompt`) stellten die Erstgespräch-Notizen
   (`erstgespraech-notes`) bereits als „HAUPTQUELLE" voran. Die **Anhörung**
   (`generateBegruendungenAnhoerung`) kannte dagegen nur ihre eigenen `anh-notizen` – die
   Mitschrift des Erstgesprächs fehlte. Jetzt erhält auch die Anhörung die Erstgespräch-Notizen
   als HAUPTQUELLE, das System-Prompt-Feld „stellungnahme" nennt die Notizen (Erstgespräch und
   Anhörungsverfahren) ausdrücklich als Quelle, und eine ZWINGEND-Regel verlangt, jede Begründung
   auf den Notizen aufzubauen. Selbsttest „9c": alle drei Prompt-Bauer nehmen die Erstgespräch-
   Notizen auf (Widerspruch und Antrag live geprüft, Anhörung über den Quelltext).
66. **Lokale Vorab-Diagnosen hören am Diagnosen-Kapitel auf** (`diagnosenBereinigen` in
   `js/auslese.js`). Gemeldet (gescanntes Gutachten, KI abgeschnitten → lokale Vorab-Füllung):
   In den Diagnosefeldern standen Überschriften und die Modul-Zusammenfassung statt Diagnosen
   („Einschränkungen fanden sich:", „im Modul 2 … mit 3,75 gewichteten Punkten"). Ursache: Die
   Server-Auslese (`extract_diagnoses` in `pflege_server.py`) liest über das Diagnosen-Kapitel
   hinaus. Behoben **im Browser, ohne Server-Neustart**: `localMetaToData` schickt die Liste
   durch `diagnosenBereinigen`, das ab der ersten Zusammenfassungszeile abschneidet
   (`Einschränkungen fanden sich`, `… gewichtete Punkte`, `im Modul N`) und leere Zeilen
   entfernt. Nur die Vorab-Füllung ist betroffen; die KI-Diagnosen bleiben unangetastet, die
   Rechnung ebenso. Selbsttest: Zusammenfassung wird abgeschnitten, echte Diagnosen bleiben,
   Modulsummen-Zeile fliegt raus. (Die saubere Lösung an der Quelle – Kapitelende in
   `extract_diagnoses` – bleibt offen und braucht dann einen Server-Neustart, Regel 1.)

67. **Nach dem Übernehmen zeigt das Kopffeld das übernommene Modulergebnis**
   (`gutachtenFelderAusRechnung` in `js/basis.js`). Gemeldet: „GESAMTPUNKTE (GUTACHTEN)" stand
   auf 10 (der roh gelesene Kopfwert des Gutachtens), während die Tabelle „Modulergebnisse
   laut Gutachten" aus denselben Modulen 12,5 ergab. Grund: Die KI liest die Gesamtpunktzahl
   aus ZWEI Stellen – dem gedruckten Kopfwert (`stam_pts_manual`) und der Summe der
   Modul-Zusammenfassung (`total_weight`, = `extracted.total`). Gehen sie auseinander (ein
   Lesefehler an einer der beiden), widersprachen sich Kopffeld und Modultabelle. Vorgabe des
   Verfassers: „Wenn ich Werte übernehme und auf übernehmen klicke, dann muss das da aufgeführt
   werden." Deshalb setzt die Übernahme die Kopffelder „GESAMTPUNKTE/PFLEGEGRAD (GUTACHTEN)"
   auf das, was die Modultabelle zeigt (`calculateInternal('…').total`/`.pg`, Format wie
   `total-w-…`: zwei Nachkommastellen mit Komma; 0 → „kein Pflegegrad"). In **allen vier
   Vorgängen**: Widerspruch, Erstantrag und Höherstufung über `stam-pts-manual`/
   `stam-pg-manual` (`applyImportedData`, nach `calculate('orig')`), die Anhörung über das
   Zweitgutachten `anh-pts`/`anh-pg` (`uebernehmeAnhoerung`, nach `calculate('zweit')`).
   - **Die Gegenprobe gegen den gedruckten Kopfwert bleibt** – sie läuft VOR der Übernahme in
     der Prüfansicht (`modulGegenprobe` nach Regel 12, `rvPruefePlausibel`). Ab der Übernahme
     gilt das vom Berater bestätigte Ergebnis. Das ergänzt Regel 48: Berichtigt der Berater
     später ein Kreuz in der Kriterienliste, nennt `origRefText()` weiterhin beide Zahlen.
   - **`gutachtenAngaben` (Regel 37) bleibt unberührt** – es rechnete die Rechnung ohnehin
     gegen die Handeingabe; jetzt stimmen beide nach der Übernahme von selbst überein.
   Selbsttest „37b": Kopfwert 10 weicht bewusst von der Modul-Zusammenfassung 12,5 ab; nach
   `applyImportedData` steht im Feld die 12,50, nicht die 10 – ebenso in der Anhörung.

68. **Jede Begründung bleibt im Gegenstand ihres Kriteriums/Moduls** (`kriteriumZuordnungRegel`
   in `js/vorschlaege.js`). Gemeldet (4.4.7 „Mundgerechtes Zubereiten der Nahrung/Eingießen von
   Getränken"): Die KI begründete mit „Tabletten aus dem Blister drücken und teilen" – das ist
   Medikation (Modul 5, 4.5.1) und gehört NICHT zur Nahrungszubereitung. Der Verfasser hatte mit
   dem Öffnen von Flaschen argumentiert, was zu 4.4.7 passt. Daraus die drei Vorgaben:
   1. **Zuordnung:** Jede Begründung behandelt ausschließlich das, was DIESES Kriterium misst
      (seine BRi-Definition). Angaben aus Notizen, Befund und Arztberichten werden dem Kriterium
      zugeordnet, zu dem sie fachlich gehören. Eine Einschränkung aus einem ANDEREN Kriterium/
      Modul darf nur **ergänzendes Indiz** sein, nie die tragende Begründung – und nur mit
      ausdrücklicher Brücke (Beispiel: An-/Ausziehen der Kompressionsstrümpfe ist bei 4.4.6
      „An-/Auskleiden Unterkörper" nur Indiz; tragend ist „Socken an-/ausziehen gelingt nicht,
      da Handkraft reduziert und Sprunggelenke nicht erreicht"). Die Regel steht in **allen vier
      Vorgängen** im System-Prompt (`einheit` = „Kriterium" bei Widerspruch/Anhörung,
      „Lebensbereich" beim Antrag) und nennt die Beispiele des Verfassers (Flaschen, Socken).
   2. **„Befund und Stellungnahme":** kurz, prägnant, aber nicht so gekürzt, dass der Kern
      verloren geht – höchstens 5 Sätze (Widerspruch, Regel 8; Anhörung bis 10, Regel 38), unter
      Einbezug von Richtlinien, Befund, Arztberichten und dem Unterstützungsbedarf aus den Notizen,
      jeweils korrekt dem Modul zugeordnet.
   3. **Prozess-spezifische Argumentation:** Erstantrag, Höherstufung, Widerspruch und Anhörung
      argumentieren unterschiedlich (eigene System-Prompts – bestand bereits). Zusätzlich lernt
      die App den Stil jetzt **getrennt je Vorgang**: `stilLernenAuswahl` (`js/stillernen.js`)
      filtert Stilpaare HART nach `appModus` (vorher nur weiches Gewicht) – ein Paar aus einem
      anderen Vorgang prägt die Begründung nicht mehr.
   Selbsttest „35d" (Regel, Einheit, Verankerung in allen vier Prompts) und „35" (fremder Vorgang
   wird aus `stilLernenAuswahl` ausgeschlossen).

69. **Eine Korrektur zieht die Gutachten-Kopffelder nach** (`gutachtenFelderNachKorrektur`
   in `js/basis.js`). Gemeldet: Feld „GESAMTPUNKTE (GUTACHTEN)" zeigte 36,25 (der Stand beim
   Import), die Auswertung und die Modultabelle aber 32,50, nachdem der Berater ein Kriterium
   in der Kriterienliste berichtigt hatte. Grund: Regel 67 setzte die Kopffelder nur beim
   Übernehmen (`applyImportedData`/`uebernehmeAnhoerung`); eine spätere Handkorrektur verwarf
   zwar die Zusammenfassung (`extracted`) und rechnete die Module neu (→ 32,50), ließ das
   Kopffeld aber auf dem Import-Wert stehen. Jetzt zieht **jede** Korrektur die Kopffelder
   nach – `gutachtenFelderNachKorrektur(pref)` ruft `gutachtenFelderAusRechnung` für `orig`
   (stam-*-manual) bzw. `zweit` (anh-pg/anh-pts). Angeschlossen in `js/oberflaeche.js`
   (`updateValue`, `updateM5Count`, `updateM5Period`, `updateSpecial`, `updateNahrung`) und in
   `js/korrektur.js` (Übernahme der „Erfassten Daten korrigieren"). Gilt für **alle vier
   Vorgänge**. Damit stimmen Kopffeld, Live-Tabelle und Auswertung immer überein (alle lesen
   `calculateInternal(pref).total`).
   - **Das ergänzt, was Regel 48 zur Gegenprobe sagt:** Der gedruckte Gutachten-Kopfwert ist
     die Gegenprobe VOR der Übernahme (Prüfansicht: `modulGegenprobe`, `vorgutachtenAbweichung`).
     Nach einer bestätigten Korrektur gilt das vom Berater gerechnete Ergebnis – Feld und
     Tabelle dürfen sich nicht widersprechen.
   Selbsttest „37c": Kopfwert 36,25 beim Import, nach `updateValue('orig', …)` folgt das Feld
   dem neu gerechneten `calculateInternal('orig').total` und ist nicht mehr 36,25.

70. **Auslese-Verbesserung, Stufe 2: der Modulsummen-Melder** (`modulSelbstpruefung`,
   `rvZeigeModulMelder` in `js/auslese.js`). Ausgangsproblem (Vorgabe des Verfassers): Die
   Bewertungstabellen stehen nie an derselben Position – je MD, Scan und Upload anders –, das
   koordinatenbasierte Auslesen bleibt fehleranfällig. Lösung ist nicht, die Koordinaten zu
   verbessern, sondern an **layout-unabhängigen Inhalten** zu verankern. Stufe 2 ist der
   „Melder": je Modul EIN Urteil, ob die Lesung belastbar ist, aus zwei unabhängigen Prüfungen:
   (1) Summenabgleich – gelesene Modulsumme gegen die vom Gutachten gedruckte „Summe der
   Einzelpunkte" (reiner Text, immer vorhanden, positionsunabhängig); (2) Zeilenlage – ist eine
   Zeile des Moduls strittig (`quelleZuPruefen`: Konflikt lokal/KI, fehlend, unsicher)? Punkt (2)
   fängt auch Lesefehler, die sich in der Summe gegenseitig **aufheben** und die der reine
   Summenabgleich übersieht. Urteil: `gesichert` / `strittig` / `offen`. Eine kompakte
   Modul-Ampel (grün/orange/grau) steht oben in der Prüfansicht, damit der Berater sofort sieht,
   welche wenigen Module er noch ansehen muss.
   - **Rein additiv, ändert nichts** an Lesung, Bewertung oder Rechnung (Regel 11).
     `modulGegenprobe` und `modulZeilenPruefung` bleiben unberührt und laufen weiter; der Melder
     nutzt dieselben Daten (`rev.extracted.raws`, `rev.quellen`) und ist die **Grundlage für
     Stufe 3** (gezielte Bild-Nachfrage nur für die strittigen Module – noch offen).
   - **Leitplanke:** Die gedruckte Summe ist Prüfmaßstab, nicht die Wahrheit, zu der hin gebogen
     wird. Stimmen lokaler Leser UND KI überein und weichen trotzdem von der Summe ab, rechnet
     das Gutachten selbst falsch (Regel 12) – dann wird gemeldet, nicht korrigiert.
   - Wiederherstellungspunkt vor dieser Änderung: Git-Tag `v66.91-vor-melder`.
   Selbsttest „45b": alle Module gesichert; eine Summenabweichung macht genau ihr Modul
   strittig; ein Konflikt macht sein Modul trotz passender Summe strittig; ohne Grundlage `offen`.

71. **Auslese-Verbesserung, Stufe 3: gezielte Bild-Nachfrage** (`modulBildNachfrage` und
   `bildNachfrage*` in `js/auslese.js`). Der Melder (Stufe 2, Regel 70) markiert strittige
   Module; Stufe 3 löst sie auf: Für die strittigen **Spalten-Module (1, 2, 3, 4, 6)** liest die
   KI NUR deren Kriterien noch einmal aus dem **Bild** – mit einer fokussierten Frage je Kriterium
   („welche der vier Spalten ist angekreuzt, 0 bis 3?"). Das ist layout-UNABHÄNGIG (ein Sehmodell
   braucht keine Koordinaten) und klein (nur die strittigen Kriterien, winzige Antwort → kein
   Token-Limit, Regel 63). Anlass: Auf einem **gescannten** Gutachten findet der koordinatengenaue
   Leser nichts (Kreuze sind Bildpixel), und die erste KI-Lesung fiel auf „selbständig" zurück –
   genau das liest Stufe 3 gezielt nach.
   - **Ablauf:** Knopf „⟳ Strittige Module per Bild nachlesen" in der Melder-Box →
     `modulBildNachfrage()` schickt die **gemerkte Datei** (`letzterUpload`, beim Einlesen
     gesetzt) mit `bildNachfragePrompt`/`bildNachfrageSchema` an `callGeminiWithFallback` →
     `bildNachfrageAuswerten` filtert die Antwort (nur erlaubte Nummern, Stufe 0..3) →
     `bildNachfrageCrosscheck` rechnet je Modul gegen die gedruckte Summe → Anzeige als
     **Vorschlag** mit „Modul N übernehmen".
   - **Regel 11 bleibt:** Nichts wird automatisch eingetragen. „Übernehmen" setzt die Werte über
     `rvValNum` – denselben Weg wie eine Handkorrektur – und baut die Prüfansicht mit `rvFormNeu`
     neu auf (Melder/Gegenprobe ziehen nach).
   - **Leitplanke (Regel 70):** Die gedruckte Modulsumme ist Prüfmaßstab, nicht die Wahrheit.
     Stimmt der Bild-Vorschlag trotzdem nicht mit der Summe überein, sagt die Anzeige das
     („⚠ Summe weicht weiter ab – bitte prüfen"), statt zu biegen. Erkennt die KI nichts
     Eindeutiges, wird zum Handabgleich mit der PDF geraten – nichts geraten.
   - **Modul 5 (Häufigkeiten) ist noch nicht dabei** – das ist eine andere Frage (Zeitraum statt
     Spalte) und folgt. Ist nur Modul 5 strittig, sagt die App das.
   - Wiederherstellungspunkt vor dieser Änderung: Git-Tag `v66.92-vor-bildnachfrage`.
   Selbsttest „45c" prüft die reinen Bausteine (Kriterienauswahl ohne Modul 5, Schema, Prompt
   nennt 0–3, Auswertung verwirft ungültige Stufen/Nummern, Summen-Gegenprobe passt/passt nicht);
   der Live-KI-Aufruf ist ohne Schlüssel nicht prüfbar und wird im echten Betrieb getestet.

72. **Komfort-Abläufe nach dem Übernehmen – rein additiv** (`js/nachimport.js`). Zwei geführte
   Abläufe setzen NACH dem interaktiven „✓ Werte übernehmen" an, über den EINEN Einstieg
   `nachImportAblauf(ziel)` am Ende von `applyReviewedImport` (`js/auslese.js`). **Angestoßen nur
   von dort, nicht von `applyImportedData`** – deshalb löst der Selbsttest, der `applyImportedData`
   direkt ruft, keine Dialoge aus. Beide führen in die BESTEHENDEN Upload-Funktionen hinein und
   setzen **nie** eine Bewertung (Regel 11); wird der Weg nicht genutzt, läuft die App
   zeichengleich wie bisher.
   **Anhörungs-Kette (Ausweichweg, Regel 9a):** Bei `appModus === 'anhoerung'` erscheint nach
   jedem Übernehmen der nächste Knopf (`anhoerungKetteSchritt`): Erstgutachten (`ziel 'orig'`) →
   „jetzt pflegefachliche Stellungnahme hochladen" (klickt `grundlageStellungnahme`); Stellungnahme
   (`ziel 'stellungnahme'`) → „jetzt Anhörungsschreiben / Zweitgutachten hochladen" (klickt
   `anhoerungFiles`); Zweitgutachten (`ziel 'zweit'`) → Kette fertig, danach die Unterlagen-Frage.
   Der Regelweg „Fall laden" importiert nichts und löst daher nichts aus.
   Der Dialog ist ein wiederverwendbares Modal (`nachImportModal`, Muster von `#confirm-modal`,
   `#nachimport-overlay`).
73. **Frage nach weiteren Unterlagen – alle Vorgänge und Kinderfälle** (`nachImportFrage`,
   `js/nachimport.js`). In Widerspruch, Erstantrag, Höherstufung und Kinderfällen (und am Ende der
   Anhörungs-Kette) fragt die App nach dem Übernehmen: „Befunde, Berichte hochladen? Ja/Nein".
   Ja öffnet den Auswahl-Dialog `nachImportWahl` mit den Zielen aus `nachImportZiele(modus)`:
   **Notizen** immer (`unterlagenWaehlen`, `js/unterlagen.js`), dazu vorgangsspezifisch **Beleg**
   bei Widerspruch/Anhörung (`anlagenFiles`, `js/belege.js`) bzw. **Arztbericht** bei
   Erstantrag/Höherstufung (`berichteWaehlen`, `js/arztberichte.js`). Nein schließt. Die Abfrage
   erscheint jedes Mal (nicht abschaltbar). `nachImportUploadStart(key)` löst nur den vorhandenen
   Upload aus und trägt selbst nichts ein. Selbsttest „72/73": Ziele je Vorgang, Kettenschritte
   (Input-IDs), Dialog-Aufbau und -Abbau, `nachImportAblauf` richtet sich nach `appModus`.

74. **Transparente Zeiterfassung je Fall** (`js/zeit.js`, Karte `#zeit-bereich` oben in Reiter 1).
   Vier Phasen, je Start/Stopp, **es läuft immer nur EINE** (`zeitStart` faltet die vorige über
   `zeitFold`): Vorbereitung → Spalte **Admin**, Telefonat → **ET**, Nachbereitung → **PS/GA**,
   Vorbereitungsgespräch → **Coaching** (die Spalten des Reiters „Christian" in der Tabelle des
   Verfassers). **Aufrundung auf 5 Minuten** (`zeitMinutenAufgerundet`: `Math.ceil(min/5 - 1e-9)*5`
   – 6→10, 23→25, genau 5 bleibt 5, 0 bleibt 0). Gemessen wird über **Wanduhr-Zeitstempel**
   (`zeitStartEpoch`), nicht über einen Zähler – so läuft der Timer nach einem Neuladen korrekt
   weiter. Beim Laden eines Falls, dessen Timer länger als die **Kappung** (`ZEIT_LADE_KAPPUNG_MS`,
   4 h) offen war, wird die Pause NICHT mitgezählt (ein über Nacht offener Timer bläht sonst auf).
   - **Reine Erfassung, kein Einfluss auf die Rechnung** (Regel 11 unberührt). Die Zeiten
     gehören zum Fall: `zeitState()` wandert als `zeiterfassung` in `fallDaten()`, `zeitLadeState`
     stellt sie bei „Fall laden" wieder her, `zeitReset()` leert sie bei neuem Gutachten
     (`applyImportedData`, Regel 26).
   - **Kopier-Zeile für die Tabelle** (`zeitKopierZeile`, Knopf „📋 Zeile für die Tabelle
     kopieren"): nur die vier Phasen-Werte **Tab-getrennt** (`Admin⇥ET⇥PS/GA⇥Coaching`), weil
     diese Spalten in der Tabelle nebeneinanderstehen. Einfügen in die Admin-Zelle der Fallzeile
     überschreibt so keine andere Spalte (Nummer, Nachname, Code). 0 wird als **leere Zelle**
     kopiert, wie in der Tabelle des Verfassers.
   - **Noch offen (zweiter Schritt, auf Wunsch):** Ein-Klick-Schreiben direkt in die Google-
     Tabelle über ein kleines Google-Apps-Script des Verfassers – ohne Zugangsdaten im Code
     (Regel 3). Bisher der Kopier-Weg.
   Selbsttest „74": Aufrundung (6→10, 23→25, 5→5, 0→0), Kopier-Zeile, Phasenwechsel (nur eine
   läuft, vorige gefaltet), Falldatei-Runde, Kappung bei langer Pause, Zurücksetzen.

75. **Ein Upload LÖSCHT NICHTS – er ergänzt nur** (`applyImportedData`, `neuerFallZuruecksetzen`
   in `js/auslese.js`). Gemeldet: „Ich habe ein Gutachten hochgeladen und alle meine Eintragungen
   waren verschwunden." Früher begann jeder Import einen neuen Fall und leerte Notizen, Befund,
   Erfassung, Zeiterfassung, Anlagen, Stellungnahme und Stammfelder (das war Regel 26). Vorgabe
   des Verfassers: beim Hochladen von Gutachten/Befunden „dürfen die bereits gemachten Angaben
   nicht gelöscht werden, sondern nur sinnvoll ergänzt oder ausgetauscht werden". Jetzt:
   - **`applyImportedData` bewahrt alles** Vorhandene – Notizen, Befund, Erfassung, **Zeiterfassung
     (Punkt 4: der Timer läuft weiter)**, Anlagen, die geschriebene Stellungnahme, `stateZweit`
     und die Kontinenzangabe. Gesetzt werden nur die **Bewertungen** des Gutachtens (der Zweck
     des Imports, „ausgetauscht") und die Kopffelder aus der Rechnung (Regel 67).
   - **Stammfelder: Ausgefülltes bleibt, Leeres wird gefüllt** (`fuelleLeer`; Handeintrag hat
     Vorrang, Regel 11). Abweichungen zeigt die Prüfansicht, überschrieben wird nichts.
   - **Diagnosen werden zusammengeführt** (vorhandene behalten, neue aus dem Gutachten ergänzen,
     ohne Dubletten über ICD bzw. Wortlaut).
   - **Ein echter neuer Fall läuft über `neuerFallZuruecksetzen()`** (Knopf „Neuer Fall" in
     Reiter 1, mit Bestätigung über `neuerFallBestaetigen`/das Modal aus js/nachimport.js). Das
     tut, was früher jeder Import tat: alles leeren. Wer eine andere Person beginnt, klickt das.
   - **Timer nicht im Schriftstück** (Punkt 4): Die Zeiterfassung (`zeitState`) steht nur in der
     Falldatei, nie in einem KI-Prompt oder der generierten Stellungnahme – geprüft.
   Betroffene Bestandstests (die das alte Löschen absicherten) sind auf die neue Zusage
   umgestellt: der Import bewahrt, `neuerFallZuruecksetzen` leert. Selbsttest „75": Upload bewahrt
   Notizen/Erfassung/Stellungnahme/Timer, füllt nur leere Stammfelder, ergänzt Diagnosen; „Neuer
   Fall" setzt alles zurück. **Gilt für alle vier Vorgänge und Kinderfälle.**
76. **Medikation: beschreibende Angaben statt einzelner Präparate** (`js/erfassung.js`). Vorgabe
   des Verfassers: nicht jedes einzelne Medikament eintragen – nur die **Anzahl** der Präparate,
   ob **dauerhaft**, die **Darreichungsform** (Tablette/Tropfen/Dosieraerosol …), **wie oft am
   Tag** und ob **nüchtern/nach den Mahlzeiten**. Umgesetzt als zusätzliche Spalten der
   Medikationstabelle: `form` (`MEDIKATION_FORM`), `einnahme` (`MEDIKATION_EINNAHME`), `dauerhaft`
   (`JA_NEIN`); `praeparate` heißt jetzt „Anzahl Medikamente", `anzahl` „Häufigkeit".
   - **Rein beschreibend – die Bewertung ändert sich NICHT.** Nach der BRi (F 4.5.1) zählen
     Applikationsort und Applikationshäufigkeit, nicht Form oder Einnahmezeitpunkt.
     `medikationGezaehlt`/`modul5AusErfassung` lesen weiter nur `applikation`, `unterstuetzung`,
     `anzahl`, `zeitraum` – unverändert (Regel 22 bleibt gültig). Die neuen Spalten sind offen
     (`frei`) bei Form und Einnahme (beschreibend, Regel 24), `dauerhaft` ist ein ja/nein.
   - Der Berater trifft wie bisher die Auswahl vor der Übernahme (Regel 11); Arztbericht-Übernahme
     (`medikationGruppiert`) füllt die neuen Felder leer, wenn der Bericht sie nicht nennt.
   Selbsttest „76": die drei neuen Spalten sind da, Applikationsort/Häufigkeit/Zeitraum (Scoring)
   bleiben; die bestehende Scoring-Prüfung (13b) läuft unverändert grün.
   **Punkt 1 (Einleitung treu zu den Notizen):** `allgemeinAufgabe` (`js/vorschlaege.js`, Widerspruch/
   Erstantrag/Höherstufung) verlangt jetzt ausdrücklich, die KONKRETEN Angaben der Notizen zu
   übernehmen (benannte Tätigkeiten, Häufigkeiten, wer wobei hilft), NICHT zu Floskeln zu
   verallgemeinern, nichts Wesentliches wegzulassen und Rechtschreibung/Grammatik/Ausdruck zu
   korrigieren. Je Prozess gerahmt (Widerspruch=Lücken, Erstantrag=Pflegebedarf,
   Höherstufung=Verschlechterung). Die Anhörungs-Einleitung ist gerechnet (Dreiklang) plus
   Notiz-Kurzfassung. Die inhaltliche Qualität ist nur mit gültigem KI-Schlüssel im echten
   Betrieb beurteilbar.

77. **Modulsumme bis auf die Kriteriumszeile – „bitte prüfen" statt scheinbar gelesen**
   (`modulSummeAufQuellen`, `quelleZuPruefen`, `quelleHinweisHtml`, `bildNachfrageAutoNoetig`
   in `js/auslese.js`, `apiSchluesselVorhanden` in `js/ki.js`). Gemeldet mit Bild: Ein Modul-4
   stand in der Prüfansicht in JEDER Zeile auf „selbständig / von der KI gelesen", obwohl die
   PDF in Spalte 1 angekreuzt war und „Summe der Einzelpunkte 9" druckte. Der Melder (Regel 70)
   markierte Modul 4 zwar als strittig, die EINZELZEILE sah aber weiter nach einer
   zuverlässigen Lesung aus – der Berater hätte jede Zeile einzeln misstrauen müssen. Die
   Vorgabe des Verfassers: „eine bessere Lösung, als Vorbereitung". Drei Teile, rein additiv
   (Regel 11 unberührt – nichts wird automatisch eingetragen):
   - **Die Modulsumme wird bis auf die Kriteriumszeile durchgereicht.** `modulSummeAufQuellen(rev)`
     rechnet je Modul die gelesene Summe (`calculateInternal` aus `rev.valuesMap`) gegen die vom
     Gutachten gedruckte „Summe der Einzelpunkte" (`rev.extracted.raws`). Weicht sie ab, bekommt
     JEDES Kriterium dieses Moduls `q.summeStrittig = true` (mit `summeInfo{ausKriterien, laut}`) –
     AUSSER es ist schon `korrigiert` (Handeingabe hat Vorrang) oder `beide` (lokaler Leser UND
     KI stimmen überein; dann rechnet eher das Gutachten selbst falsch, Regel 12 – gemeldet,
     nicht gebogen). Aufgerufen am Ende von `normalizeImport` (`return {` → `const rev = …`).
   - **Die Prüfansicht zeigt es.** `quelleZuPruefen` ist bei `summeStrittig` wahr (die Zeile zählt
     zu „zu prüfen" und erscheint im Filter „nur zu prüfende zeigen"), `quelleHinweisHtml` stellt
     der Zeile ein rotes „⚠ Modulsumme weicht ab (… statt …) – bitte prüfen" voran, und
     `quellenBilanz` zählt solche Zeilen als unsicher. So sieht der Berater sofort: Diese Zeile
     ist NICHT verlässlich gelesen, obwohl dort eine Stufe steht.
   - **Die Bild-Nachfrage (Regel 71) läuft von selbst.** `bildNachfrageAutoNoetig(rev)` ist wahr,
     sobald ein Spalten-Modul (nicht Modul 5) strittig ist; `showReview` stößt dann
     `modulBildNachfrage()` automatisch an – aber NUR, wenn die Datei noch im Speicher liegt
     (`letzterUpload.base64`) und ein Schlüssel vorhanden ist (`apiSchluesselVorhanden()`, löst
     den Schlüssel aus DOM/`userApiKey`/`apiKey` auf). Ohne Schlüssel bleibt es beim sichtbaren
     „bitte prüfen" und dem Knopf von Hand. Der Vorschlag wird wie bisher angehakt übernommen
     (Regel 11), nichts automatisch gesetzt.
   **Ehrliche Grenze:** Verlässlich wird die Lesung erst durch den lokalen Koordinatenleser
   (Text-PDF) oder die Bild-Nachfrage mit gültigem Schlüssel; beides ist ohne Schlüssel hier
   nicht voll prüfbar. Was Regel 77 sicher leistet: Ein falsch als „selbständig" gelesenes Modul
   gibt sich nicht mehr als zuverlässig aus, sondern verlangt sichtbar die Prüfung.
   Wiederherstellungspunkt davor: Git-Tag `v66.98-master`. Selbsttest „77": `modulSummeAufQuellen`
   markiert die Kriterien eines summenabweichenden Moduls, lässt `beide`/passende unberührt,
   `quelleZuPruefen` wahr, `quelleHinweisHtml` zeigt die Warnung, `quellenBilanz` zählt sie,
   `bildNachfrageAutoNoetig` wahr; Gegenprobe: bei passenden Summen wird nichts markiert.

78. **Die lokale Vorab-Füllung trägt keine unplausiblen Angaben ein – lieber eine Lücke**
   (`localMetaToData`, `diagnosenBereinigen` in `js/auslese.js`, `NAME_UNPLAUSIBEL` in
   `js/namenspruefung.js`). Gemeldet mit Bild (Widerspruch, TK, Patientin Hobein): Die KI
   wurde abgeschnitten (`KI_ABGESCHNITTEN`), die lokale Reserve füllte die Felder vorab (Regel
   63) – und dabei stand im Namen „Frau Vorgangsnummer Anja", in der Versicherungs-Nr. „Hinweis"
   und in den Diagnosen Satzfragmente („n wurden Antriebsminderung bei rezidivierende depressive
   Störung mit", „… Generalisierte Angststörung genannt"). Das sind Briefkopf-Wörter und
   zerrissene Sätze, keine Daten. Nach der Philosophie der Regeln 35/45/66 ist eine ehrliche
   Lücke besser als eine geratene Angabe – die der Berater sonst übersieht und die in jeden
   Schriftsatz und den Dateinamen wandert (Regel 51). Deshalb prüft die Vorab-Füllung jeden Wert:
   - **Name:** Enthält er ein Briefkopf-/Beschriftungswort (`nameUnplausibel`), wird er NICHT
     vorab eingetragen (leeres Feld). `NAME_UNPLAUSIBEL` ist um die gemeldeten Wörter erweitert
     (`vorgangsnummer`, `hinweis`, `geschäftszeichen`, `aktenzeichen`, `kundennummer`,
     `versicherungsnummer`, `betreff(end)`, `anschrift`, `datum`, `seite` …). Der bestehende
     Prüfansicht-Hinweis „das sieht nicht nach einem Namen aus" (Regel 51) greift damit auch hier.
   - **Versicherungs-Nr.:** bleibt leer, wenn sie keine Ziffer enthält – eine Versicherungsnummer
     hat immer Ziffern, „Hinweis" nicht.
   - **Diagnosen:** `diagnosenBereinigen` überspringt jetzt zusätzlich Satzfragmente OHNE ICD –
     Zeilen, die klein beginnen oder auf einem Erzählverb enden (`genannt`, `festgestellt`,
     `beschrieben`, `angegeben`, `berichtet`). Übersprungen (nicht abgeschnitten – echte
     Diagnosen können danach folgen); die Zusammenfassung beendet die Liste weiterhin (Regel 66).
     Eine Diagnose MIT ICD bleibt immer stehen.
   **Nur die lokale Vorab-Füllung ist betroffen** (greift nur nach einem KI-Ausfall); die
   KI-Auslese und die Rechnung bleiben unberührt (Regel 11). Das behebt nicht den KI-Abbruch
   selbst (Regel 63 mildert ihn, voll nur mit gültigem Schlüssel prüfbar) – es sorgt dafür, dass
   die Reserve keine Scheindaten zeigt. Selbsttest „78": unplausibler Name/Versnr bleiben leer,
   echte Stammfelder bleiben, Satzfragmente fliegen raus, Diagnosen mit/ohne ICD bleiben,
   plausibler Name/Versnr werden durchgereicht.

79. **Psychische Problemlagen (Modul 3) als Tabelle unter der Kognition**
   (`psycheTabelleHtml`, `psycheTabellenZeilen` in `js/befund.js`, `befundBlock` in
   `js/hoeherstufung.js`). Vorgabe des Verfassers (mit Bild, Höherstufungsantrag, Frau Schütz):
   „Auch müssen die psychischen Problemlagen in einer Tabelle unter der Kognition erfasst
   werden." Vorher gingen die in der Befunderhebung erfassten Problemlagen (4.3.x: Bezeichnung,
   Häufigkeit, Bewertung, Bemerkung) NUR als Einschätzungszeile in den Lebensbereich Modul 3
   (`antragBereiche`) – im Befund des Schriftstücks tauchten sie gar nicht auf, weil die
   Katalog-Gruppe `psyche` keine statischen `eintraege` hat (ihr Inhalt ist die dynamische
   `psycheListe`). Jetzt baut `befundBlock()` für die Gruppe `psyche` eine eigene Tabelle
   („Psychische Problemlagen", Spalten Problemlage · Häufigkeit · Bewertung · Bemerkung) aus
   `psycheListe`. Die Gruppe `psyche` folgt im Katalog unmittelbar auf `kognition`, deshalb
   steht die Tabelle genau „unter der Kognition". Nur im Erst-/Höherstufungsantrag
   (`befundBlock` wird nur dort genutzt).
   - **Rein beschreibend, Regel 11 unberührt** – die Tabelle liest nur `psycheListe`, setzt
     keine Bewertung. Die Rechnung läuft weiter über `psycheUebernehmen` → `setzeBewertung`.
   - **Bewusste Ausnahme zur Doppel-Erfassung (Regel 17):** Die Problemlage steht nun im Befund
     (beschreibend: welche Problemlage, wie oft, Bemerkung) UND im Lebensbereich Modul 3
     (die Einschätzung/Wertung). Zwei verschiedene Zwecke, auf ausdrücklichen Wunsch.
   - Keine Problemlage erfasst → `psycheTabelleHtml()` gibt '' zurück (keine leere Tabelle).
   Selbsttest „79": eine Zeile je Problemlage, vier Spalten mit Bezeichnung/Häufigkeit/
   Bewertung/Bemerkung, Überschrift und Spalten im HTML, Tabelle steht im Befundblock hinter
   der Kognition, ohne Problemlage leer.

80. **Kognitive Befunderhebung (Modul 2) als Tabelle** — ÜBERHOLT durch Regel 82 (das Format
   ist jetzt ein Gitter, nicht die schlanke 2-Spalten-Tabelle; der Rest des Eintrags ist
   historisch). (`befundBlock` in `js/hoeherstufung.js`).
   Vorgabe des Verfassers (Höherstufungsantrag): „Da führe ich doch eine Befunderhebung der
   Kognition und der Problemlagen durch. Das muss in einer Tabelle der generierten Stellungnahme
   hinzugefügt werden." Die Problemlagen stehen seit Regel 79 als Tabelle; Regel 80 ergänzt die
   Kognition. Vorher übersprang `befundBlock()` ALLE NBA-Kriterien (Regel 19) – sie standen nur
   in den Lebensbereichen. Jetzt nimmt die Befundtabelle der Gruppe `kognition` jedes
   EINGESCHRÄNKTE Modul-2-Kriterium (4.2.x) mit seiner Einschätzung als Zeile auf; „unbeeinträchtigt"
   (Stufe 0) bleibt weg, damit die Tabelle nur die Befunde zeigt.
   - **NUR die Gruppe `kognition`.** Der Befundkatalog hat NBA-Einträge auch in der Mobilität
     (Modul 1: 4.1.x, u.a. „Positionswechsel im Bett") und im Modul 6 (4.6.x). Diese bleiben
     unverändert außen vor (Regel 19) – sonst stünde das halbe Instrument doppelt im Befund und
     der Antrag riss die 7-Seiten-Grenze (gemessen: 8). Deshalb die Bedingung `g.id === 'kognition'`.
   - **Rein beschreibend, Regel 11 unberührt** – gerechnet wird weiter über die Lebensbereiche
     (`antragBereiche`); die Tabelle liest nur `stateEigene` über `antragStufe`.
   - **Bewusste Ausnahme zu Regel 19** für Modul 2 und 3, auf ausdrücklichen Wunsch: Die
     Einschränkung steht im Befund (Tabelle) UND im Lebensbereich (Prosa/Einschätzung). Der
     Bestandstest „Befundtabellen enthalten keine NBA-Kriterien" prüft Modul 1
     („Positionswechsel im Bett") und bleibt deshalb gültig.
   Selbsttest „80": eingeschränktes Modul-2-Kriterium erscheint mit seiner Einschätzung im
   Befundblock, ein unbeeinträchtigtes bleibt weg.

81. **Sichtbare Versionsnummer und Cache-Busting** (`index.html`). Anlass: Mehrfach gemeldet,
   eine Änderung „sieht noch genauso aus" – obwohl der Code nachweislich stimmte. Ursache war
   jedes Mal der Browser-/GitHub-Pages-Cache: Es lief eine alte Fassung, und das war nicht zu
   erkennen, weil die Version nur im `<title>` (Browser-Tab) stand. Zwei Maßnahmen:
   - **Versionsnummer im Seitenkopf** (`#app-version` in der `.logo-sub`-Zeile). Ein kleines
     Inline-Skript liest die Version aus `document.title` (EINE Quelle) und schreibt sie sichtbar
     neben „Begutachtung nach dem NBA · SGB XI". So sieht der Berater ohne Umweg, welche Fassung
     geladen ist. Die Version wird weiterhin NUR im `<title>` gepflegt (wie bisher je Release).
   - **Cache-Busting:** An jede lokale Einbindung (`<script src=…js>`, `styles.css`) ist
     `?v=<version>` angehängt. Lädt eine neue `index.html`, werden damit garantiert die neuen
     JS/CSS geholt statt alter aus dem Cache. Bei JEDEM Release die Query mitziehen (dieselbe
     Nummer wie im Titel). Der `python -m http.server` des Selbsttests ignoriert die Query und
     liefert die Datei – der Testlauf bleibt unberührt.
   **End-to-end-Absicherung:** Die Tabellen aus Regel 79/80 sind über den ECHTEN Erzeugungsweg
   geprüft (`buildHoeherstufung` liefert sie im fertigen Dokument), nicht nur `befundBlock`
   isoliert. Eine frühere Probe meldete fälschlich „fehlt", weil sie `.outerHTML` auf den
   String-Rückgabewert von `buildHoeherstufung` anwandte – der Rückgabewert ist ein String.
   Selbsttest „81": Versions-Element vorhanden, Titel trägt eine Version, Seitenkopf zeigt
   dieselbe Version wie der Titel.

82. **Kognitive Einschränkungen als Gitter** (`kognitionGitterHtml`, `kognitionGitterDaten` in
   `js/hoeherstufung.js`). Vorgabe des Verfassers (mit Bild): Die Kognition (Modul 2) soll im
   Antrag wie im Begutachtungsformular erscheinen – als Gitter „Kognitive Einschränkungen" mit
   ALLEN elf Modul-2-Kriterien als Zeilen und VIER Spalten (vorhanden/selbständig · größtenteils
   vorhanden · in geringem Maße vorhanden · nicht vorhanden), das Kreuz in der Spalte der
   erfassten Stufe. Das löst die schlanke 2-Spalten-Tabelle aus Regel 80 ab.
   - **Alle Kriterien, nicht nur eingeschränkte.** Anders als Regel 80 zeigt das Gitter jede
     Zeile mit genau einem Kreuz – auch „vorhanden/selbständig" (Stufe 0). Das ist das volle
     Bild wie im Gutachten. Die Stufe 0..3 kommt direkt aus `stateEigene.values` (0 = selbständig).
   - **`befundBlock()`** rendert das Gitter für die Gruppe `kognition` VOR etwaigen freien
     Zusatzbefunden; NBA-Kriterien kommen generell nicht mehr als 2-Spalten-Zeile in den Befund
     (nur die Kognition als Gitter). Mobilität (Modul 1) und Modul 6 bleiben außen vor (Regel 19).
   - **Rein beschreibend (Regel 11)** – gerechnet wird weiter über die Lebensbereiche. Erst-
     UND Höherstufungsantrag (`befundBlock` wird nur dort genutzt). Die 7-Seiten-Grenze hält
     (ein Gitter, elf Zeilen).
   - **Spaltenüberschriften sind statisch** (`KOGNITION_GITTER_SPALTEN`, mit `<br>` – NICHT durch
     `escapeHtml`); die Zuordnung Stufe→Spalte ist der Index (0 = erste Spalte). Die
     Kriteriumsnamen kommen aus `ITEMS` (Quelle der Wahrheit), die Nummern 4.2.1–4.2.11 aus
     `KOGNITION_GITTER_NRN`.
   End-to-end über `buildHoeherstufung` bestätigt: Gitter im Dokument, elf Kreuze, Kreuz in der
   richtigen Spalte (4.2.5 Stufe 2 → Spalte „in geringem Maße"). Selbsttest „82": elf Zeilen,
   Stufe→Spalte stimmt (4.2.5→1, 4.2.1→0), Überschrift/Spalten/Kriteriumstitel im HTML, Gitter
   steht im Befundblock.

83. **Gesamt-Gegenprobe beim Einlesen** (`gesamtGegenprobe`, `rvZeigeGesamtGegenprobe` in
   `js/auslese.js`). Gemeldet mit Bildern (Medicproof, Fall Dopczynski): Das Gutachten wies
   Modul 5 mit **15** gewichteten Punkten und **43,75** Gesamtpunkten aus. Beim Einlesen des
   Vorgutachtens wurden die Besuchszeilen **4.5.13** (2× pro Monat) und **4.5.14** (2× pro
   Woche) nicht erfasst – Gruppe C blieb 0, Modul 5 kam mit 3 Einzelpunkten / 10 gewichtet
   heraus, Gesamt 38,75 – und **KEINE** Prüfung schlug an.
   - **Die Rechnung war nie das Problem.** Mit vollständiger Eingabe rechnet die App exakt 15
     (Gruppe A 4.5.1 1×/Woche → 0, Gruppe B 4.5.11 5×/Tag → 3, Gruppe C 4.5.13 2×M + 4.5.14 2×W
     = 10,6 → 2; Summe 5 → 15 gewichtet). Gegen SGB XI Anlage 2 (Einzel→gewichtet, Modul 1/2
     „geringe" ab 2 Einzelpunkten) und die Besuchs-Faktoren/Schwellen (1/4,3 bzw. 8,6/2;
     4,3/8,6/12,9/60) geprüft – `MODUL_SPANNEN` und `m5Gruppen` bleiben unangetastet. „Kognition
     Einzel 1 → 0,00 gewichtet" ist ebenfalls korrekt (nicht ändern).
   - **Die LÜCKE war die Gegenprobe.** `modulGegenprobe`, `modulSummeAufQuellen` und der Melder
     (Regel 70/77) vergleichen ausschließlich die gedruckten **Einzelpunkte** je Modul
     (`extracted.raws`) und überspringen ein Modul stillschweigend, wenn die nicht erfasst sind.
     Viele Ergebnisblöcke drucken je Modul nur die **gewichteten** Punkte und die
     **Gesamtpunktzahl** – dann fehlt der Vergleichsmaßstab. `rvPruefePlausibel` prüft nur
     Pflegegrad gegen eigene Punktzahl, nicht die Kriterien gegen die Gesamtsumme.
   - **Neu, rein additiv (Regel 11 unberührt):** `gesamtGegenprobe` rechnet die eingelesenen
     Kriterien zusammen und vergleicht die Gesamtpunktzahl mit der ausgewiesenen
     (`extracted.total` bzw. Feld „Gesamtpunkte") UND die gewichteten Punkte je Modul mit den
     gedruckten (`extracted.weights`, wo vorhanden); `rvZeigeGesamtGegenprobe` warnt sichtbar in
     der Prüfansicht (`#rev-gesamt-pruefung`) und benennt das abweichende Modul. Ändert keine
     Bewertung. Selbsttest „83": vollständige Lesung = keine Abweichung; fehlende Besuchszeilen
     = Abweichung, aus den Kriterien 10 / laut Gutachten 15, Modul 5 benannt; ohne
     Gesamtpunktzahl keine Falschmeldung.
   - **Offen:** Das eigentliche **Lesen** der zwei Besuchszeilen aus genau diesem Medicproof-
     Gutachten (warum der lokale Leser/die KI sie übersprang) braucht die Original-PDF zur
     Reproduktion – noch nicht behoben. Die Gesamt-Gegenprobe macht den Fehler ab jetzt
     sichtbar; der Berater kann die zwei Zeilen im Vorgutachten berichtigen, dann stimmt alles.

84. **Das Antrags-Gitter umfasst Modul 2 UND Modul 6** (`KOGNITION_GITTER_NRN`,
   `kognitionGitterHtml` in `js/hoeherstufung.js`). Vorgabe des Verfassers mit Bild: Das
   Begutachtungsformular führt unter der Überschrift **„Kognitiver Befund / Psychische
   Problemlagen"** EIN Vier-Spalten-Gitter, in dem die elf Kriterien des Moduls 2 (4.2.1–4.2.11)
   UND die sechs des Moduls 6 (4.6.1–4.6.6, „Gestaltung des Tagesablaufs" bis „Kontaktpflege zu
   Personen außerhalb des direkten Umfelds") zusammenstehen – beide auf derselben
   Selbständigkeits-Skala. Das erweitert Regel 82 (dort nur Modul 2, Titel „Kognitive
   Einschränkungen").
   - **Was sich änderte:** `KOGNITION_GITTER_NRN` um 4.6.1–4.6.6 ergänzt (17 Zeilen); die vier
     Spaltenköpfe lauten jetzt voll wie im Formular („vorhanden/selbständig",
     „größtenteils vorhanden/überwiegend selbständig", „in geringem Maße vorhanden/überwiegend
     unselbständig", „nicht vorhanden/unselbständig"); die Überschrift heißt „Kognitiver Befund /
     Psychische Problemlagen". Stufe 0..3 → Spalte 0..3, Kreuz je Zeile, direkt aus `stateEigene`.
   - **Rein beschreibend (Regel 11)** – gerechnet wird weiter über die Lebensbereiche. Nur im
     Erst- UND Höherstufungsantrag (`befundBlock`). Mobilität (Modul 1) bleibt außen vor
     (Regel 19). Die Modul-3-Problemlagen stehen weiter als eigene Tabelle (Regel 79).
   - **8 statt 7 Seiten:** Die sechs zusätzlichen Zeilen und die längeren Spaltenköpfe heben den
     vollen Höherstufungsantrag auf 8 Seiten (genau der Effekt, vor dem Regel 80 gewarnt hatte).
     Weil die Tabelle ausdrücklich gefordert ist, wurde `LAENGE.antragSeitenMax` bewusst von 7
     auf 8 angehoben – nicht die Tabelle gekürzt. Der Selbsttest misst dynamisch gegen diesen Wert.
   End-to-end über `buildHoeherstufung` bestätigt (Titel, volle Spaltenköpfe, 17 Zeilen,
   17 Kreuze, Modul-2- und Modul-6-Zeile vorhanden). Selbsttest „82/84": 17 Zeilen (11+6),
   Stufe→Spalte stimmt für ein Modul-2- (4.2.5→1, 4.2.1→0) und ein Modul-6-Kriterium (4.6.2→3),
   neue Überschrift und volle Spalten im HTML, Modul-2- und Modul-6-Titel erscheinen, Gitter
   steht im Befundblock.

85. **Abhängigkeit 4.2.6 ↔ 4.6.1** (`entscheidungKoppelFund`, `koppelSatz` in
   `js/vorschlaege.js`; `koppelHtml`, `koppelUebernehmen` in `js/prognose.js`). Vorgabe des
   Verfassers mit Beispiel: Die KI begründete 4.2.6 „Treffen von Entscheidungen im Alltagsleben"
   mit dem Verstehen/Verarbeiten von Informationen – das ist 4.2.7, nicht 4.2.6. Zudem müssen
   4.2.6 und 4.6.1 „Gestaltung des Tagesablaufs und Anpassung an Veränderungen" **zusammen
   passen**: Die Tagesstrukturierung IST eine fortlaufende Alltagsentscheidung.
   - **Die Kopplung ist symmetrisch am Null-Schwellenwert:** Ist 4.6.1 mindestens „überwiegend
     selbständig" (Stufe ≥ 1) gewertet, muss 4.2.6 mindestens „größtenteils vorhanden" (Stufe ≥ 1)
     sein – und umgekehrt. Steht genau EINES auf „selbständig/unbeeinträchtigt" (Stufe 0) und das
     andere ist eingeschränkt, ist das widersprüchlich. `entscheidungKoppelFund(pref)` liefert
     dann, welches Kriterium auf mindestens Stufe 1 anzuheben ist.
   - **Erkennen + vorschlagen (Regel 11):** Eine rote Karte auf Reiter „Einschätzung"
     (`koppelHtml`, in `renderAnalyseBereich` für ALLE Vorgänge) benennt den Widerspruch, springt
     per `nrKnopf` zum Kriterium und bietet einen Knopf „… anheben" (`koppelUebernehmen` → `setze-
     Bewertung('own', …, 1, 'berater')` → `fillTable`/`calculate`, Muster `uebernehmeVorschlaege`).
     Nichts wird von selbst gesetzt.
   - **Gerechnete Argumentation in der Stellungnahme:** `koppelSatz(nr, pref)` liefert – NUR wenn
     BEIDE eingeschränkt sind – einen Stützsatz, der die Kopplung nach den Begutachtungs-Richtlinien
     erklärt (kein erfundenes Zitat, kein Text in „…", Regel 4; „Nr." als Hinweiswort, damit die
     Nummern bei Medicproof auf 5.x.y umgestellt werden, Regel 14). Eingehängt je Kriterium im
     Widerspruch (`js/dokument.js`), in der Anhörung (`js/anhoerung.js`) und – je Lebensbereich
     Modul 2/Modul 6 – im Antrag (`lebensbereicheHtml` in `js/hoeherstufung.js`), jeweils neben dem
     `m5WirkungSatz`.
   - **KI-Erdung (Regel 68 erweitert):** `kriteriumZuordnungRegel` nennt jetzt ausdrücklich, dass
     4.2.6 das Abwägen/Auswählen zwischen Handlungsmöglichkeiten misst (nicht das Verstehen von
     Informationen = 4.2.7, nicht das Erinnern = 4.2.4) und die Kopplung zu 4.6.1. Läuft in allen
     drei Prompt-Bauern. Die inhaltliche KI-Qualität ist nur mit gültigem Schlüssel prüfbar.
   End-to-end über `buildHoeherstufung` bestätigt (Stützsatz im Antrag, leer wenn nur eines
   eingeschränkt). Selbsttest „85": beide 0 / beide ≥1 → kein Fund; Stützsatz bei beiden ≥1 und
   leer sonst; 4.6.1≥1 & 4.2.6=0 → 4.2.6 anheben (und umgekehrt); Karte zeigt den Knopf, ist leer
   bei Konsistenz; Übernehmen hebt auf Stufe 1; fremdes Kriterium bekommt keinen Satz.

86. **Konflikt Gutachten-Zusammenfassung vs. Modulwerte – mit Ein-Klick-Lösung**
   (`gutachtenKonfliktZeigen`, `gutachtenModulwerteVerwenden` in `js/bewertung.js`; Container
   `#gutachten-konflikt` in `index.html`). Gemeldet mit Bildern (Herr Kaufmann, Widerspruch):
   Oben stand „Gesamtpunkte (Gutachten) 10,00 / kein Pflegegrad", die eingelesenen Modulwerte
   (Modul 4 = 7 Einzel → 10, Modul 5 = 2 → 10) ergaben aber **20 / Pflegegrad 1**.
   - **Ursache (kein Rechenfehler):** Beim Einlesen bleibt die Gutachten-**Zusammenfassung**
     (`stateOrig.extracted`) gesetzt; `calculateInternal('orig')` nimmt dann nach Regel 48 deren
     Summe (10) statt der Kriterien (20). Das Kopffeld (`gutachtenFelderAusRechnung`) folgt dem.
     Die Rechnung selbst ist korrekt – dieselben Kriterien ergeben in der eigenen Spalte (ohne
     `extracted`) 20. Mit SGB XI Anlage 2 gegengerechnet und per Probe bestätigt.
   - **Warum keine stille Automatik:** Mal ist die Zusammenfassung ZU NIEDRIG und die Kriterien
     stimmen (Kaufmann: 20), mal UNTERLESEN die Kriterien und die Zusammenfassung ist richtig
     (Dopczynski, Regel 83: Kriterien 38,75, Gutachten 43,75). Eine Automatik kann das nicht
     unterscheiden – der Berater entscheidet.
   - **Neu, rein additiv (Regel 11):** `vorgutachtenAbweichung()` (bestand) erkennt die Differenz;
     `gutachtenKonfliktZeigen()` zeigt sie SICHTBAR unter dem Kopffeld (beide Zahlen) mit dem Knopf
     **„Modulwerte verwenden"**. `gutachtenModulwerteVerwenden()` verwirft `stateOrig.extracted`
     (wie eine Handkorrektur nach Regel 48, nur ohne eine Kriteriumszeile anzufassen) → Kopffeld
     und Rechnung folgen den Kriterien (20 / PG 1). Der Hinweis nennt auch den umgekehrten Weg
     (Zusammenfassung stimmt → Zeile in der Kriterienliste berichtigen). Angehängt an
     `updateLiveCompRows` (läuft beim Einlesen und bei jeder Gutachten-Änderung); ohne Konflikt
     ausgeblendet, also keine Falschmeldung bei stimmigen Gutachten.
   Selbsttest „86": mit Zusammenfassung rechnet die App 10; Konflikt erkannt (10 vs. 20/PG 1);
   Hinweis sichtbar mit Knopf; nach „Modulwerte verwenden" keine Zusammenfassung mehr, App rechnet
   20 / PG 1, Kopffeld 20,00; ohne Konflikt Hinweis ausgeblendet.

87. **Fallablage für das Arbeitstag-Dashboard** (`js/faelle.js`; Abschnitt „Fallablage" in
   `pflege_server.py`). Vorgabe des Verfassers: Aus der Auftragsmail heraus („Unterschriebener
   Auftrag im Fall Nachname, Kundennummer" – HA, EA oder Widerspruchsverfahren = PS) legt ein Klick
   im Dashboard den Fall an; in der App wird er nur noch per Kundennummer geöffnet und geprüft,
   ohne Vorgangswahl und ohne Datei-Hineinziehen.
   - **Ablauf:** Das Dashboard öffnet `http://127.0.0.1:8765/neuer-fall?kd=<Nr>&art=HA|EA|PS`
     (nur Nummer und Art, kein Name in der Adresse). Der Server legt `<Fallordner>/<Nr>/auftrag.json`
     an, sucht im Download-Ordner `BE_GA_…`/`BEGA_…` (hat Vorrang) bzw. `BE_…` und `GA_…` mit dieser
     Nummer, fügt getrennte Dateien zu EINER PDF zusammen (**erst Bescheid, dann Gutachten**, wie in
     „BE_GA"; die Reihenfolge ist noch mit dem Verfasser zu bestätigen) und leitet auf `/?fall=<Nr>`
     um. Die App öffnet den Fall: Auftragsart setzt den Vorgang (HA → Höherstufung, EA → Erstantrag,
     PS → Widerspruch, Erwachsenenvorgang), die Kundennummer wird eingetragen, die Nummer aus der
     Adresszeile entfernt, und die PDF läuft durch `aiReadGutachten` – **denselben** Einleseweg wie
     ein Upload (KI und Koordinatenleser, Gegenproben, Prüfansicht). Es gibt keinen zweiten Leseweg;
     Regel 11 bleibt: übernommen wird erst mit „Werte übernehmen". Danach sichert
     `fallNachImportSpeichern` den Stand als `fall.json` im Fallordner; „Meine Fälle" (Karte oben in
     Reiter 1) öffnet ihn später wieder über `loadCase`.
   - **Die Kundennummer ist die Erkennung** – und zwar als ganze Zahl (`(?<!\d)<Nr>(?!\d)`). Die
     Gegenprobe ohne diese Grenze mischte das Gutachten eines anderen Kunden mit längerer Nummer in
     den Fall. Nummern nur 4–8 Ziffern (`KD_RE`); das sperrt auch Pfadangaben.
   - **Patientendaten nur im Fallordner, nie im Repository** (Regel 3): Vorgabe
     `~/Pflegeassistent-Faelle`, Download-Ordner `~/Downloads`; änderbar über
     `pflege_einstellungen.json` neben dem Server (per `.gitignore` ausgeschlossen) oder die
     Umgebungsvariablen `PFLEGE_FAELLE`/`PFLEGE_DOWNLOADS`.
   - **Falldaten nur an die App selbst.** Der Server sendet sonst `Access-Control-Allow-Origin: *`
     (für `/extract` unbedenklich). Die Fall-Pfade senden KEINE CORS-Kopfzeilen, prüfen den
     `Host` (Schutz gegen DNS-Rebinding) und lehnen `Sec-Fetch-Site: cross-site` ab. `/neuer-fall`
     ist nur als Seitenaufruf erlaubt (`Sec-Fetch-Mode: navigate`) und gibt keine Daten zurück.
     Die Fallablage erscheint nur, wenn die App über `127.0.0.1:8765` läuft, nicht online.
   - **Nichts geht still verloren:** Ist ein anderer Fall offen, fragt „Öffnen" nach
     (`fallWechselBraeuchteBestaetigung`). Gespeichert wird nur, wenn die Kundennummer im Feld zum
     geöffneten Fall passt – ein anderer Fall landet nie in diesem Ordner.
   - **Dateinamen (v67.10, `unterlage_art`):** In Salesforce heißen die Dateien meist
     „Bescheid_GA_<Datum>_<Nr>_<Name>“, daneben „BE_GA_“, „Bescheid_“, „BE_“,
     „Bescheid_<Datum>_GA_“, „Bescheid_Ga_“, „GA_“, „GA-“. Die erste Fassung kannte nur die
     „BE“-Formen und hätte im Download-Ordner des Verfassers 425 statt 939 Unterlagen
     gefunden – die häufigste Schreibweise „Bescheid_GA_“ fehlte ganz. „Bescheid“ steht im
     Muster vor „BE“ (längste Form zuerst, Regel 55). Nach dem Kopf muss ein Datum, eine
     Nummer oder „GA“ folgen („BE Arbeitslosengeld_…“ ist kein Pflegebescheid). Ein „GA“
     zwischen Kopf und Kundennummer macht die Datei zur kombinierten; hinter der Nummer
     (im Namen) zählt es nicht. „Anhörungsschreiben_GA_…“ wird bewusst NICHT genommen –
     das ist das Zweitgutachten. Gegenprobe: ohne „Bescheid“ im Muster 7 Prüfungen rot.
   - **Status:** `bereit` (PDF da) · `eingelesen` (fall.json da) · `unterlagen_fehlen` (Knopf
     „Erneut suchen", `/fall-unterlagen`) · `ohne_gutachten` (Erstantrag – Auftragsbogen wie bisher
     über „Upload A1 und S1").
   - **Bewusst NICHT umgesetzt (offen):** Das Auslesen per Gemini im Server, ohne dass die App offen
     ist. Die Auslese-Anweisung und die Zwei-Quellen-Prüfung (Regel 45) leben im Browser; eine
     zweite Fassung im Server wäre ein ungeprüfter Parallelweg. Heute liest die App beim Öffnen –
     über den Dashboard-Link also sofort nach dem Klick.
   Selbsttest „87" (18 Prüfungen) und Servertest (37 neue: Suche, Zahlengrenze, Zusammenführen und
   Reihenfolge, Nachname aus dem Dateinamen, Status, Abweisungen, Speichern, Zugriffssperre über
   HTTP). Gegenproben: Sperre und Zahlengrenze ausgebaut → 7 Serverprüfungen rot; Maskierung und
   Nummernprüfung ausgebaut → 4 Browserprüfungen rot.

88. **Der beschreibende Tabellenblock des Antrags überlebt das Zusammenführen**
   (`#stmt-befund` in `js/hoeherstufung.js`, `mergeStellungnahme`/`antragModulUeberschrift`
   in `js/dokument.js`). Gemeldet: Beim erneuten „Stellungnahme erstellen" wurde im
   Höherstufungsantrag das **Kognitionsgitter** (Regel 82/84) nicht mit eingefügt, „so wie
   bei Mobilität und so" – obwohl die Kognition eingeschätzt war.
   - **Ursache (kein Rechen-/Gitterfehler):** `buildHoeherstufung` enthält das Gitter korrekt
     (end-to-end geprüft). Beim ERSTEN Erzeugen (kein Vordokument) wird `fresh` angezeigt – da
     ist es da. Beim ERNEUTEN Erzeugen läuft `mergeStellungnahme(existing, fresh)`: Die
     Funktion patcht nur **benannte** Felder/Abschnitte im vorhandenen Dokument
     (`stmt-data`, `stmt-cmp-body`, `stmt-crit`, `stmt-verfahren`, `stmt-chronik`,
     `stmt-belege`, `stmt-anlagen`, `stmt-notes`, `stmt-anamnese`, `stmt-fazit`). Der ganze
     beschreibende Tabellenblock – **Hilfsmittel, Körperlicher Befund, Kognitionsgitter,
     Problemlagen, Arzt-/Therapiebesuche, Medikation, Behandlungspflege** – hatte **keine
     Kennung** und stand in keiner Liste. Er wurde deshalb nie aus `fresh` übernommen: fehlte
     er im Vordokument (z. B. weil es vor Regel 82/84 erzeugt wurde), blieb er für immer weg;
     war er da, blieb er auf altem Stand.
   - **Neu:** Der Block ist in `<div id="stmt-befund">` gekapselt (rein gerechnet/beschreibend,
     Regel 11, nie von Hand bearbeitet). `mergeStellungnahme` übernimmt ihn vollständig aus
     `fresh`: beide vorhanden → `outerHTML` ersetzen; nur `fresh` → im **Altfall** den alten,
     unverpackten Block zwischen „Aktuelle Situation"/Chronik und der Modultabelle entfernen
     (`antragModulUeberschrift` findet die Grenze über `#stmt-cmp-body`) und den frischen Block
     davor einsetzen – **ohne Duplikat**; nur `cur` (Vorgangswechsel zu Widerspruch/Anhörung)
     → entfernen. Bei `artGewechselt` wird im Altfall nichts entfernt (fremde Vorlage hat den
     Block nicht), nur eingesetzt.
   - **Nur der Antrag** (Erst-/Höherstufung) hat `#stmt-befund`; Widerspruch und Anhörung haben
     keinen und bleiben unberührt. Rein additiv, keine Bewertung (Regel 11).
   - **Vordaten-Tabellen (v67.12):** Die Tabellen **Krankenhausaufenthalte** und **Diagnosen**
     stehen VOR der Anamnese (Pflegeperson/Zweck liegen dazwischen, deshalb ein EIGENER
     Container, nicht derselbe wie der Befundblock) und hatten dieselbe Lücke: Eine neu
     hinzugefügte Diagnose erschien beim erneuten Erzeugen nicht. Jetzt in `<div id="stmt-vordiag">`
     gekapselt und ebenso vollständig aus `fresh` übernommen. Im Altfall ohne Container entfernt
     `entferneUeberschriftMitTabelle` die alten, unverpackten „Krankenhausaufenthalte"/„Diagnosen"
     (per Überschriftstext) und setzt den Container vor der „Anamnese"-Überschrift ein
     (`antragAnamneseUeberschrift`) – ohne Duplikat. Bei `artGewechselt` nur einsetzen, nicht
     entfernen (fremde Vorlage hat die Tabellen nicht an dieser Stelle).
   Selbsttest „88" (13): `fresh` hat `#stmt-befund` und das Gitter trägt die Stufe; Merge mit
   Container aktualisiert das Gitter; Altfall ohne Container setzt es ein, Kreuz korrekt, kein
   doppeltes Gitter, kein doppelter Körperlicher Befund; Verankerung auf `stmt-befund`; für
   `#stmt-vordiag` dieselbe Zusage (neue Diagnose übernommen, alte weg, kein doppeltes „Diagnosen").

89. **Bild-zuerst als Haupt-Leseweg – Modus auf Knopfdruck** (`gruendlichBildLesen`,
   `gruendlichBildAnzeigen`, `gruendlichAlleUebernehmen`, `gruendlichModule`, `GRUENDLICH_MODULE`
   in `js/auslese.js`; Knopf in `buildReviewKriterien`). Vorgabe des Verfassers: Das heutige
   Einlesen ist koordinaten-zuerst (lokaler Spaltenleser + KI), Bild nur als Notnagel bei
   strittigen Modulen (Regel 71/77). Die Kreuze sitzen je Gutachten/Scan/Druckqualität anders –
   deshalb bleibt die Koordinatenlesung fehleranfällig. Die Umkehrung (Bild zuerst) ist der
   größte Hebel für die Lesequalität, vervielfacht aber die KI-Anfragen je Einlesung – genau
   das, was Last/Timeout treibt. Deshalb **nicht** als Zwangs-Standard, sondern als **Modus auf
   Knopfdruck** (vom Verfasser so gewählt).
   - **Knopf „🖼 Gründlich per Bild lesen (alle Spalten-Module)"** in der Prüfansicht, über der
     Kriterienliste. Erscheint nur beim **echten Gutachten-Import** (`!rev.nurKriterien`) und
     nur, solange die Datei im Speicher liegt (`letzterUpload.base64`). Nicht bei der
     Anhörungs-Rekonstruktion (dort gibt es kein Bild).
   - **Je Modul EINE Anfrage**, Modul für Modul (`gruendlichModule()` = 1,2,3,4,6; Modul 5
     vertagt – Häufigkeit/Zeitraum ist eine andere Frage). Fokussiert, robust: ein Modul-Fehler
     bricht den Durchgang nicht ab (`gruendlichFehler[m]`), die übrigen Module stehen trotzdem;
     kleine Antwort → kein Token-Limit (Regel 63). Nutzt die getesteten Bausteine der
     Bild-Nachfrage (`bildModulKriterien`, `bildNachfragePrompt`, `bildNachfrageSchema`,
     `bildNachfrageAuswerten`, `bildNachfrageCrosscheck`) und teilt den Store `bildVorschlaege`.
   - **Der Koordinaten-/Textleser wird zur Gegenprobe:** je Kriterium zeigt die Anzeige den
     Bild-Wert und – wo das Bild abweicht – „(bisher: …)". Je Modul die Summen-Gegenprobe gegen
     die gedruckte „Summe der Einzelpunkte" (Leitplanke Regel 70: stimmt der Vorschlag trotzdem
     nicht mit der Summe, wird das gesagt, nicht gebogen).
   - **Regel 11 unberührt:** Der Leser selbst trägt NICHTS ein. Übernommen wird nur mit Klick –
     je Modul (`bildVorschlagUebernehmen`) oder „Alle gelesenen Spalten-Module übernehmen"
     (`gruendlichAlleUebernehmen`) – über denselben Weg wie eine Handkorrektur (`rvValNum`),
     danach `rvFormNeu` (Melder/Gegenproben ziehen nach).
   - **Standard bleibt der heutige schnelle Weg.** Der Gründlich-Modus ist additiv und ändert am
     automatischen Einlesen nichts.
   - **Ehrliche Grenze:** Die inhaltliche Trefferquote der Seh-Lesung ist ohne gültigen
     Google-Schlüssel hier nicht prüfbar – der Selbsttest sichert Aufbau, Bausteine und Regel 11.
     Nächster Schritt (offen): Modul 5 (Häufigkeiten) per Bild.
   Selbsttest „89" (12): GRUENDLICH_MODULE ohne Modul 5; gruendlichModule() nur lesbare
   Spalten-Module; der Leser nutzt die Bausteine und setzt selbst keine Bewertung; Modul-Fehler
   bricht nicht ab; „Alle übernehmen" nutzt rvValNum/rvFormNeu; Anzeige baut die Übernehmen-Knöpfe
   und zeigt Bild-Wert samt „bisher:"-Gegenprobe; Knopf steht beim Import, fehlt bei der
   Rekonstruktion.

90. **Kompakte Kriterienzeilen (reine Darstellung)** (`styles.css`). Vorgabe des Verfassers:
   Die Zeilenhöhe auf Reiter 3 („Einschätzung & Vergleich") ist zu groß – es sollen deutlich mehr
   Zeilen auf eine A4-Seite passen, etwa die halbe Höhe. Umgesetzt an den drei Karten je Zeile
   (`.vorg-box`, `.own-box`, und die blaue `.zweit-box` = Anhörungsgutachten):
   `min-height` 60→28 px, `padding` 8/11→3/10 px, `gap` 5→2 px, `.vorg-box margin-bottom` 8→4 px,
   Zell-`padding` der `.nba-row td` 10→4 px, Wertschrift `.vorg-val` 15→12 px (passt „entfällt oder
   selbständig" wieder auf eine Zeile), `.vorg-dot` 10→8 px.
   - **Gemessen:** eine volle Anhörungszeile mit allen drei Karten misst ~119 px statt vorher
     ~216 px (Playwright-Messung an einer nachgebauten Zeile), also knapp die Hälfte. Tiefer geht
     es ohne Lesbarkeitsverlust kaum – der umbrechende Referenztext und der Slider bilden den Boden.
   - **Gilt für ALLE Vorgänge** (Widerspruch, Erstantrag, Höherstufung, Anhörung) und Kinderfälle,
     weil alle dieselben Karten/Zeilen nutzen. **Keine** Logik-, Rechen- oder Wertänderung – die
     Zahlen, Slider-Werte und Bewertungen bleiben unberührt (Regel 11 nicht betroffen).
   - Die bereits halbierte Variante `.vorg-box.vorg-higher` (rot, wenn die eigene Einschätzung höher
     ist) bleibt wie sie war. `styles.css` ist cache-gebustet (`?v=<Version>`), deshalb Version
     mitziehen (Regel 81), sonst lädt der Browser die alte Höhe aus dem Cache.

91. **Vier-Spalten-Wahl statt Slider – eigene Einschätzung, nur Erwachsene** (`renderRow`,
   `updateValue` in `js/oberflaeche.js`; `.stufen-wahl`/`.stufe-btn`/`.stufe-label` in
   `styles.css`). Vorgabe des Verfassers: Die 0–3-Kriterien sollen wie im Gutachten zum
   **Ankreuzen** sein – alle Stufen (0,1,2,3) nebeneinander, die Positionen genau erkennbar,
   die gewählte markiert – statt eines Sliders, bei dem man die gewählte Stufe schlecht abliest.
   - **Weiche an `istKinderfall()`:** Erwachsene (keine Kinderlogik) bekommen die Vier-Spalten-
     Wahl; **Kinderfälle behalten vorerst den Slider** (samt Alters-Sperre/Dämpfung, Regeln
     56/57 – `disabled`, `.alters-gesperrt .slider-wrapper`). Die Weiche steht in `renderRow`
     als EINE Bedingung; bei Erwachsenen rendert der `.own-box` vier `.stufe-btn` mit
     `data-idx`, `aria-pressed`, `title`=voller Stufentext und `onclick="updateValue(…)"`, dazu
     eine Klartext-Caption `.stufe-label` mit DERSELBEN `label-<pref>-<id>`-Kennung wie zuvor der
     Slider-Text (so aktualisiert `updateValue` sie unverändert).
   - **Modul 5 bleibt der Häufigkeits-Slider** (Zahl + Tägl./Wöch./Mon.). Nur die 0–3-Kriterien
     wechseln – dazu zählt **4.5.16** (Gruppe D, 0–3), aber NICHT 4.5.1–4.5.15.
   - **Regel 11 unberührt:** `updateValue` schreibt weiter über `setzeBewertung('…','berater')`;
     die Darstellung ändert nichts an Rechnung, Zuständen oder Protokoll. `updateValue` zieht
     zusätzlich den aktiven Knopf nach (`.stufe-btn.aktiv`, `aria-pressed`); bei Kinderfällen
     (Slider, keine `.stufe-btn`) passiert dort nichts.
   - **Gilt in allen vier Vorgängen** (Widerspruch/Erstantrag/Höherstufung/Anhörung), aber nur
     für die eigene Einschätzung. Das Feld „berichtigen" am Gutachten (`vorgEditFeld`) bleibt
     eine Auswahlliste.
   - **Goldmaster-Zusage angepasst, nicht gelockert:** `goldOberflaeche()` (Regel 53) zählte
     `input[type=range]`; jetzt zählt es je Zeile das EINE bedienbare Eigen-Bedienelement
     (Slider ODER `.stufen-wahl`) und die gesperrten. Die Zusagen „64 bedienbar / 0 gesperrt
     (Erwachsener)" bleiben damit wörtlich erhalten – die Messung erfasst nur die neue
     Darstellung mit. Die Kinder-Sperrtests (Regel 56) laufen im Kinderfall-Modus (Slider) und
     bleiben unverändert.
   - Reine CSS-Höhe: `.stufe-btn` min-height 26 px (wie der kompakte Slider, Regel 90), die
     Caption darunter ~13 px. `styles.css`/`index.html` cache-gebustet – Version mitziehen
     (Regel 81). Nächster Schritt (offen, auf Wunsch): dieselbe Darstellung auch für Kinderfälle,
     sobald die gesperrten/Differenz-Zeilen sauber als Vier-Spalten-Wahl abgebildet sind.
   Selbsttest „91" (15): Erwachsener → `.stufen-wahl` mit allen Stufen nebeneinander, kein
   Slider, genau eine markiert; `updateValue` schreibt in `stateEigene` und markiert den
   richtigen Knopf (nur einen); Modul 5 behält den Slider, 4.5.16 wird Vier-Spalten-Wahl;
   `goldOberflaeche` 64/0; Kinderfall → Slider kommt zurück.

## Fachliche Fallstricke (aus der Handreichung des Verfassers)
- Hilfsmittel, die laut Regel zu „selbständig" führen, begründen **keine** Einschränkung
  (Rollator und Gehstock bei 4.1.4, Treppengeländer bei 4.1.5, Haltegriffe bei 4.1.3).
- Bei 4.2.7 und 4.2.8 **keine** Schwerhörigkeit oder Sehschwäche werten – bei 4.2.10 dagegen schon.
- Kognitiv bedingter Anleitungsbedarf bei Alltagshandlungen gehört zu 4.2.5.
- Modul 3 setzt eine fachärztliche Diagnose mit mindestens sechs Monaten Behandlung voraus.
- Modul 5 setzt in der Regel ärztliche Verordnung und sechs Monate Dauerhaftigkeit voraus.
- **Die Schwellen des Pflegegrads stehen in `PG_SCHWELLEN`** (`js/basis.js`) und nirgends
  sonst. 12,5 / 27 / 47,5 / 70 / 90 nach § 15 Absatz 3 SGB XI. Sie standen ausgeschrieben
  an fünf Stellen: Berechnung, Fußzeile der Modultabelle, Prognose, Schwellenanalyse der
  Anhörung und Gegenprobe beim Einlesen. Für Erwachsene folgenlos – für Kinder bis zu
  18 Monaten gelten nach § 15 Absatz 7 andere Grenzen, und die übersehene Stelle rechnete
  stillschweigend weiter mit den Erwachsenenwerten. Genutzt wird `pflegegradAus(punkte)`
  und `naechstePgSchwelle(punkte, toleranz)`. **Die Toleranz ist kein Beiwerk:** Die
  Prognose sucht mit 0,001 Abstand, damit bei einem binär knapp verfehlten Wert nicht
  „es fehlen 0,00 Punkte" steht; Modultabelle und Schwellenanalyse rechnen ohne. Beide
  Verhalten bestanden vorher nebeneinander und bleiben erhalten – der Aufrufer sagt, was
  er braucht. Der Selbsttest prüft jede Grenze von beiden Seiten gegen eine getrennt
  ausgeschriebene Solltabelle **und** dass alle fünf Stellen die eine Funktion aufrufen.
- **Die Umrechnungstabellen aller sechs Module stehen in `MODUL_SPANNEN`** (`js/berechnung.js`)
  und nirgends sonst. Eine falsche Grenze bleibt sonst jahrelang unbemerkt: In Modul 1 stand
  die Grenze zu 7,5 gewichteten Punkten bei 7 statt bei 6 – wer genau 6 Einzelpunkte hatte,
  bekam 5,00 statt 7,50. Der Selbsttest prüft **jede einzelne Punktzahl** jedes Moduls gegen
  eine getrennt ausgeschriebene Solltabelle. Grenzen nie an zwei Stellen führen – die
  Sprungmarken der Spalte „fehlende Punkte" kommen aus derselben Tabelle.
- **Modul 4, Kriterien 4.4.11 und 4.4.12** gehen in die Summe **nur ein**, wenn die Person
  „überwiegend inkontinent" oder „komplett inkontinent" ist oder eine künstliche Ableitung
  besteht (BRi 21.08.2024, Seite 103). Umgesetzt in `zaehltMit()` (`js/berechnung.js`) über
  `state.kontinenz`. **Ohne Angabe wird wie bisher gezählt** und in der Ansicht nachgefragt –
  ein stilles Wegrechnen von Punkten wäre der schlimmere Fehler.
- Modul 5 wird je Gruppe summiert und dann **einmal** bepunktet, nicht je Kriterium.
  Gerechnet wird das ausschließlich in `m5Gruppen()` in `js/berechnung.js`.
  Die gewichteten Punkte liegen in **breiten Spannen** (`m5Gewichtet`): 0 → 0, 1 → 5,
  2–3 → 10, 4–5 → 15, ab 6 → 20. Ein Kriterium kann sich deshalb ändern, ohne dass sich
  die gewichteten Punkte bewegen. Das ist richtig gerechnet und **kein Fehler** – es sieht
  nur wie einer aus. Damit das Schriftstück nicht widersprüchlich wirkt, ergänzt
  `m5WirkungSatz()` (`js/vorschlaege.js`) bei jedem Modul-5-Kriterium einen **gerechneten**
  Satz: Gruppe, Einzelpunkte vorher/nachher und die Wirkung auf die gewichteten Punkte –
  einschließlich der Aussage, wenn sie sich nicht ändern. In allen vier Vorgangsarten.
  Die KI wird eigens angewiesen, für Modul 5 **keine** Punktzahl und keinen Punktgewinn
  zu behaupten; die Rechnung ergänzt die App.
- Modul 5, Kriterien **4.5.1 bis 4.5.14**: Ist keine Maßnahme festgestellt, steht im erzeugten
  Schriftstück **„entfällt oder selbständig"** – niemals „0", „null" oder „0x pro Woche".
  Eine Häufigkeit von null ist keine Bewertung (`m5HaeufigkeitText` in `js/vorschlaege.js`).

## Arbeitsweise
- Große Datei nie am Stück neu schreiben. Gezielt suchen, lesen, punktuell ändern.
- Vor umfangreichen mechanischen Umbauten ein Skript schreiben, das die Vollständigkeit prüft
  (so wurde die Aufteilung der Einzeldatei abgesichert).
- Was nicht geprüft werden konnte, offen benennen – besonders die inhaltliche Qualität der
  KI-Texte, solange kein gültiger Google-Schlüssel vorliegt.

## Stand der Ausbaustufen
Vier Vorgaenge sind einsatzbereit: Widerspruch (unveraendert), Erstantrag und
Hoeherstufungsantrag mit Befundkatalog, erweiterter Erfassung, Uebernahme in Modul 5,
Arztbericht-Auslese und Deckblatt sowie das Anhoerungsverfahren mit drittem
Bewertungsstand, Vergleichsreiter und eigener Vorlage.
Anlagen (Arztberichte, Verordnungen) lassen sich hochladen, einem strittigen Kriterium
zuordnen und erscheinen als Verweis bei der Begruendung sowie als Verzeichnis am Ende.
Die Dateien selbst lassen sich nicht in das Word-Dokument einbetten - der Berater legt
sie beim Versand bei. Gutachten des Medizinischen Dienstes und der Medicproof GmbH werden
beide eingelesen, als Text-PDF wie als Scan. Im Hoeherstufungsantrag laesst sich die
Befunderhebung und die Versorgungstabellen schon beim Einlesen des Vorgutachtens
fuellen (Regel 21).
Der Selbsttest umfasst 2249 Pruefungen (1596 Bestand + 87 Golden Master + 25 Schwellen
+ 42 Alter + 139 Alterstabelle + 22 Kriterienliste + 26 Differenzrechnung + 40 bis 18 Monate + 16 Startauswahl + 19 Uebernahme Modul 5 + 6 Modul-5-Anzeige + 16 KI-Antwort + 3 Vorgutachten-Karte + 5 Notizen-Begruendung + 3 Lokale-Diagnosen + 5 Kopffeld-Uebernahme + 8 Kriteriumszuordnung + 5 Kopffeld-Korrektur + 6 Modulsummen-Melder + 8 Bild-Nachfrage + 10 Konfliktaufloesung + 12 Komfort-Abläufe + 13 Zeiterfassung + 17 Ergaenzen-statt-Loeschen/Medikation + 8 Modulsumme-Kriteriumszeile + 10 Unplausible-Vorab-Fuellung + 7 Problemlagen-Tabelle + 8 Kognition-/Modul-6-Gitter + 3 Versionsnummer + 6 Gesamt-Gegenprobe + 12 Koppel-4.2.6-4.6.1 + 8 Konflikt-Zusammenfassung + 18 Fallablage + 13 Befundblock-/Vordaten-Merge + 12 Gruendlich-Bild-Lesen + 15 Vier-Spalten-Wahl).

**Im Bau: Begutachtung von Kindern** (BRi Kapitel 5, Seiten 143–251). Stufenplan, in
dieser Reihenfolge: 0 Messlatte (erledigt) · 1 Pflegegrad-Schwellen an eine Stelle
(erledigt) · 2 Geburtsdatum und Alter anzeigen (erledigt) · 3 Alterstabelle (erledigt) ·
4 Kriterien sperren (erledigt) · 5 Differenzrechnung (erledigt) ·
6 die 18-Monats-Welt (erledigt) · 7 Kriterium 4.5.K Fruehfoerderung · 8 alle vier Vorgaenge ·
9 Dokumentinhalte · 10 Import des Kinderformulars.
**Bestandsregel fuer dieses Vorhaben: keine bestehende Pruefung wird veraendert.**
Muesste eine angepasst werden, ist das ein Konstruktionsfehler, kein Testproblem.
Ohne Geburtsdatum oder ab elf Jahren rechnet und schreibt die App zeichengleich wie bisher.

Wichtige Grundsätze, die beim Weiterbauen gelten:
- Abgeleitete Werte bleiben immer von Hand überschreibbar (Beispiel: Ernährungszustand aus
  dem BMI). Eine eigene Eingabe hat Vorrang und darf nicht automatisch überschrieben werden;
  es muss einen Weg zurück zur Ableitung geben.
- Angaben, die einem NBA-Kriterium entsprechen, werden nur EINMAL erfasst und schreiben
  unmittelbar in die eigene Einschätzung. Funktionsbefunde schlagen nur vor.
- Bei Höherstufung und Erstantrag keine Kritik am Gutachter; dort wird über die
  Verschlechterung beziehungsweise den erstmaligen Hilfebedarf begründet.

Offen: Für den Widerspruch später ein eigener Befund (siehe Abgrenzung oben).

**Der Befundkatalog gehört ausdrücklich NICHT in den Widerspruch.** Dort wird zu einem
späteren Zeitpunkt ein anderer, eigener Befund gebraucht: eine Gegenüberstellung je
Kriterium aus (1) was während der Begutachtung nicht geprüft wurde, (2) wie das Gutachten
es beschreibt, (3) wie es tatsächlich ist. Das ist die strukturierte Form des inneren
Widerspruchs und wird erst beim Feintuning der Widerspruchsbegründung angegangen.
