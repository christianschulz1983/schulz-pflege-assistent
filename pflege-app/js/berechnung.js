// Punkte und Pflegegrad nach den Begutachtungs-Richtlinien.

// Einzelpunkte eines Kriteriums. Kriterien mit eigener Punkteskala (val) werden darüber
// abgebildet. Liegt ein unzulässiger Stufenindex vor, wird 0 gewertet – früher entstand
// hier stillschweigend NaN, wodurch die gesamte Punktzahl und der Pflegegrad ausfielen.
function nbaEinzelpunkte(st, id) {
    const item = ITEMS.find(it => it.id === id);
    const v = st.values[id];
    if (typeof v !== 'number' || !item) return 0;
    const stufe = wirksameStufe(item, v);
    if (!item.val) return Number.isFinite(stufe) ? stufe : 0;
    const p = item.val[stufe];
    return Number.isFinite(p) ? p : 0;
}

/* DIE WIRKSAME STUFE – bei Erwachsenen die eingetragene, bei Kindern die DIFFERENZ.
   ------------------------------------------------------------------------------
   BRi vom 21.08.2024, Seite 150, „Tabelle zur Berechnungssystematik der Punkte bei
   Kindern unter elf Jahren im Vergleich zu altersentsprechend entwickelten Kindern":
   Gewertet wird nicht, wie unselbständig das Kind ist, sondern um wie viele Stufen es
   von einem altersentsprechend entwickelten Kind abweicht.

       Punkte = Stufe des Kindes − Stufe der Altersnorm, nie unter null

   Die vier Rechenbeispiele der Richtlinie auf Seite 151 prüfen genau das; sie stehen
   als Prüffälle im Selbsttest. Zwei davon:
     • Kind „unselbständig" (3), altersentsprechend „überwiegend selbständig" (1)
       -> 3 − 1 = 2 Punkte.
     • Kriterium Essen, dieselbe Lage -> 2, mal Dreifachwertung = 6 Punkte.

   DIE MEHRFACHWERTUNGEN GELTEN UNVERÄNDERT. Die BRi, Seite 149: „Wird in der Systematik
   der Erwachsenen eine Doppelwertung (F 4.4.9 und F 4.4.10), eine Dreifachwertung
   (F 4.4.8) oder eine andere Bewertung (F 4.4.13) vorgenommen, so gilt dies für Kinder
   analog." Deshalb wird die Differenz in den Stufenindex gelegt und danach wie bisher
   über `item.val` umgerechnet – die Tabellen [0,3,6,9] und [0,2,4,6] sind Vielfache,
   also trifft das zu. 4.4.13 hat eine nicht lineare Tabelle [0,6,3], ist aber nie
   betroffen: Seine Altersnorm ist entweder „unselbständig" (dann wird es gar nicht
   beurteilt) oder „selbständig" (dann ist die Differenz die Stufe selbst).

   GILT FÜR ALLE DREI SPALTEN. Auch das Gutachten rechnet so – die eingelesenen Kreuze
   sind der Selbständigkeitsgrad des Kindes, die ausgewiesenen Einzelpunkte sind bereits
   die Differenz. Ohne diese Umrechnung käme `modulGegenprobe()` bei jedem
   Kindergutachten auf andere Summen als das Gutachten selbst.

   Für Erwachsene, ohne Geburtsdatum und ab elf Jahren ist `lage.aktiv` falsch und diese
   Funktion gibt die Stufe unverändert zurück.                                          */
function wirksameStufe(item, stufe) {
    if (typeof kinderKriteriumLage !== 'function' || !item) return stufe;
    const lage = kinderKriteriumLage(item.nr);
    if (!lage.aktiv) return stufe;
    /* Bis zu 18 Monaten entfallen die Module 1, 2, 4 und 6 ganz (BRi Seite 200).
       Dafür steht hier bewusst KEINE eigene Abfrage: `kinderKriteriumLage` meldet für
       ein ausgesetztes Modul die Altersnorm „unselbständig" (Stufe 3), womit die
       Differenz nie über null kommt. Eine zweite Abfrage wäre toter Code – die
       Gegenprobe, die sie entfernte, liess ausnahmslos alle Prüfungen bestehen.
       Dass die Meldung „unselbständig" lautet, ist deshalb selbst eine geprüfte
       Zusage und keine stillschweigende Annahme (siehe Selbsttest). */
    const diff = stufe - lage.normStufe;
    return diff > 0 ? diff : 0;
}

/* MODUL 4, KRITERIEN 4.4.11 UND 4.4.12 – die Inkontinenzbedingung der BRi.
   Sie zählen nur mit, wenn die Person „überwiegend inkontinent" oder „komplett
   inkontinent" ist oder eine künstliche Ableitung besteht (BRi 21.08.2024, S. 103).
   Fehlt die Angabe (null), wird wie bisher gezählt – und die Ansicht fragt nach.
   Ein stilles Wegrechnen von Punkten wäre der schlimmere Fehler. */
function inkontinenzKriterium(nr) {
    if (nr === '4.4.11') return 'harn';
    if (nr === '4.4.12') return 'stuhl';
    return null;
}

function zaehltMit(st, item) {
    const feld = inkontinenzKriterium(item && item.nr);
    if (!feld) return true;
    const k = (st && st.kontinenz) ? st.kontinenz[feld] : null;
    if (k === null || k === undefined || k === '') return true;   // keine Angabe -> wie bisher
    return Number(k) >= KONTINENZ_ZAEHLT_AB;
}

// Kriterien, die wegen der Inkontinenzbedingung NICHT mitzählen, obwohl sie bewertet sind.
function nichtGezaehlteInkontinenz(st) {
    return ITEMS.filter(i => inkontinenzKriterium(i.nr))
                .filter(i => (Number(st.values[i.id]) || 0) > 0 && !zaehltMit(st, i));
}

// Kriterien, die bewertet sind, während die Angabe zur Kontinenz noch fehlt.
function offeneKontinenzAngabe(st) {
    return ITEMS.filter(i => {
        const feld = inkontinenzKriterium(i.nr);
        if (!feld) return false;
        if ((Number(st.values[i.id]) || 0) <= 0) return false;
        const k = (st && st.kontinenz) ? st.kontinenz[feld] : null;
        return (k === null || k === undefined || k === '');
    });
}

/* MODUL 5 WIRD JE GRUPPE GEWERTET, NICHT JE KRITERIUM.
   Die Häufigkeiten einer Gruppe werden zuerst zusammengezählt, dann bekommt die GRUPPE
   EINEN Punktwert. Deshalb kann sich ein einzelnes Kriterium ändern, ohne dass die
   Punkte des Moduls sich bewegen – und umgekehrt kann eine kleine Änderung die ganze
   Gruppe kippen. Diese Funktion ist die einzige Stelle, an der das gerechnet wird.

   Gruppe A (4.5.1–4.5.7)   Maßnahmen, Durchschnitt pro Tag
   Gruppe B (4.5.8–4.5.11)  Maßnahmen, Durchschnitt pro Tag
   Gruppe C (4.5.12–4.5.15) Besuche, umgerechnet auf den Monat (1x pro Woche = 4,3)
   Gruppe D (4.5.16)        Diät – einziges Kriterium mit eigener Stufe */
const M5_BEREICHE = { A: '4.5.1–4.5.7', B: '4.5.8–4.5.11', C: '4.5.12–4.5.15', D: '4.5.16' };

/* KAUFMÄNNISCH RUNDEN – so, wie man es von Hand tut: ab 5 wird aufgerundet.
   Der Rechner kann das nicht von selbst. Er führt Dezimalzahlen binär und damit oft knapp
   daneben: 3 × 4,3 ist für ihn 12,899999999999999, 1,6² ist 2,5600000000000005. Rundet man
   so etwas unmittelbar, kippt es auf die falsche Seite – aus 12,9 wird „unter 12,9" und aus
   einem BMI von 31,25 wird 31,2 statt 31,3. Deshalb wird der Wert zuerst auf zwölf gültige
   Stellen gebracht (das beseitigt den Binärfehler), erst dann gerundet. Negative Werte
   werden spiegelbildlich behandelt: −2,5 wird −3, wie bei positiven 2,5 → 3. */
function rundeKaufmaennisch(x, stellen) {
    const z = Number(x);
    if (!isFinite(z)) return 0;
    const f = Math.pow(10, stellen || 0);
    const bereinigt = Number((Math.abs(z) * f).toPrecision(12));
    return Math.sign(z) * Math.round(bereinigt) / f;
}

/* Die BRi, Fußnote 13 zu Modul 5: „Bei allen Rechenschritten wird auf die 4. Stelle nach
   dem Komma gerundet." Also JEDER Schritt – die Umrechnung je Kriterium und die Summe. */
const m5Runden = x => rundeKaufmaennisch(x, 4);

function m5Gruppen(st) {
    let sumA = 0, sumB = 0, sumC = 0, pD = 0;
    ITEMS.filter(i => i.m === 5).forEach(i => {
        if (i.group === 'D') { pD += nbaEinzelpunkte(st, i.id); return; }
        const d = st.values[i.id] || { count: 0, period: 'W' };
        let daily = Number(d.count) || 0;
        if (d.period === 'W') daily /= 7;
        if (d.period === 'M') daily /= 30;
        if (i.group === 'A') sumA += m5Runden(daily);
        else if (i.group === 'B') sumB += m5Runden(daily);
        /* Gruppe C: Besuche × Faktor (wöchentlich 4,3, monatlich 1 bzw. 8,6 und 2).
           Hier fehlte die Rundung ganz: 3 × 4,3 ergab 12,899999999999999 und lag damit „unter
           12,9" – Physiotherapie dreimal wöchentlich brachte 2 statt 3 Punkte. */
        else if (i.group === 'C') sumC += m5Runden((Number(d.count) || 0) * (i.factor[d.period] || 0));
    });
    sumA = m5Runden(sumA);
    sumB = m5Runden(sumB);
    sumC = m5Runden(sumC);
    const pA = sumA > 8 ? 3 : sumA > 3 ? 2 : sumA >= 1 ? 1 : 0;
    const pB = sumB >= 3 ? 3 : sumB >= 1 ? 2 : sumB >= 0.1429 ? 1 : 0;
    const pC = sumC >= 60 ? 6 : sumC >= 12.9 ? 3 : sumC >= 8.6 ? 2 : sumC >= 4.3 ? 1 : 0;
    return { A: { summe: sumA, pkt: pA }, B: { summe: sumB, pkt: pB },
             C: { summe: sumC, pkt: pC }, D: { summe: pD, pkt: pD },
             gesamt: pA + pB + pC + pD };
}

/* UMRECHNUNG: SUMME DER EINZELPUNKTE -> GEWICHTETE PUNKTE.
   Die Tabellen der Begutachtungs-Richtlinien, je Modul absteigend nach Untergrenze.
   Sie stehen hier an EINER Stelle, weil eine falsche Grenze sonst unbemerkt bleibt:
   In Modul 1 stand die Grenze zu 7,5 Punkten lange bei 7 statt bei 6. Wer genau
   6 Einzelpunkte hatte, bekam 5,00 statt 7,50 gewichtete Punkte – zweieinhalb Punkte
   zu wenig, was einen Pflegegrad kosten kann.

   Modul 1  0–1 → 0    2–3 → 2,5    4–5 → 5      6–9  → 7,5     10–15 → 10
   Modul 2  0–1 → 0    2–5 → 3,75   6–10 → 7,5   11–16 → 11,25  17–33 → 15
   Modul 3  0   → 0    1–2 → 3,75   3–4 → 7,5    5–6  → 11,25   7–65  → 15
   Modul 4  0–2 → 0    3–7 → 10     8–18 → 20    19–36 → 30     37–54 → 40
   Modul 5  0   → 0    1   → 5      2–3 → 10     4–5  → 15      6–15  → 20
   Modul 6  0   → 0    1–3 → 3,75   4–6 → 7,5    7–11 → 11,25   12–18 → 15
   Der Selbsttest prüft jede einzelne Grenze gegen diese Tabelle. */
const MODUL_SPANNEN = {
    1: [{ ab: 10, bis: 15, gew: 10 },   { ab: 6, bis: 9,  gew: 7.5 },
        { ab: 4,  bis: 5,  gew: 5 },    { ab: 2, bis: 3,  gew: 2.5 },  { ab: 0, bis: 1, gew: 0 }],
    2: [{ ab: 17, bis: 33, gew: 15 },   { ab: 11, bis: 16, gew: 11.25 },
        { ab: 6,  bis: 10, gew: 7.5 },  { ab: 2,  bis: 5,  gew: 3.75 }, { ab: 0, bis: 1, gew: 0 }],
    3: [{ ab: 7,  bis: 65, gew: 15 },   { ab: 5,  bis: 6,  gew: 11.25 },
        { ab: 3,  bis: 4,  gew: 7.5 },  { ab: 1,  bis: 2,  gew: 3.75 }, { ab: 0, bis: 0, gew: 0 }],
    4: [{ ab: 37, bis: 54, gew: 40 },   { ab: 19, bis: 36, gew: 30 },
        { ab: 8,  bis: 18, gew: 20 },   { ab: 3,  bis: 7,  gew: 10 },   { ab: 0, bis: 2, gew: 0 }],
    5: [{ ab: 6,  bis: 15, gew: 20 },   { ab: 4,  bis: 5,  gew: 15 },
        { ab: 2,  bis: 3,  gew: 10 },   { ab: 1,  bis: 1,  gew: 5 },    { ab: 0, bis: 0, gew: 0 }],
    6: [{ ab: 12, bis: 18, gew: 15 },   { ab: 7,  bis: 11, gew: 11.25 },
        { ab: 4,  bis: 6,  gew: 7.5 },  { ab: 1,  bis: 3,  gew: 3.75 }, { ab: 0, bis: 0, gew: 0 }]
};

/* Zahlen deutsch schreiben – mit Komma, nicht mit Punkt.
   Die Anzeige lief bisher an mehreren Stellen über `toFixed(2)` ohne Umstellung; in der
   Modultabelle stand deshalb „10.00" statt „10,00". In einem Schriftstück für eine deutsche
   Pflegekasse ist das schlicht falsch geschrieben. Eine Stelle für alle.
   Achtung: Diese Funktion ist nur für die ANZEIGE. Gerechnet wird immer mit dem vollen Wert –
   die BRi schreibt vor, bei allen Rechenschritten erst auf die 4. Nachkommastelle zu runden. */
function zahlDE(n, stellen) {
    const z = Number(n);
    if (!isFinite(z)) return '';
    const s = (stellen === undefined) ? 2 : stellen;
    return rundeKaufmaennisch(z, s).toFixed(s).replace('.', ',');
}

/* Häufigkeiten ohne unnötige Nullen: „3" statt „3,00", aber „3,39" bleibt „3,39".
   Gebraucht für die Durchschnittswerte des Moduls 5, die naturgemäß Brüche sind. */
function haeufigkeitDE(n) {
    const z = rundeKaufmaennisch(n, 2);
    if (!isFinite(Number(n))) return '';
    return (Number.isInteger(z) ? String(z) : z.toFixed(2).replace(/0$/, '')).replace('.', ',');
}

function spanneZu(modul, einzel) {
    return (MODUL_SPANNEN[modul] || []).find(s => einzel >= s.ab) || null;
}
function gewichtetePunkte(modul, einzel) {
    const s = spanneZu(modul, einzel);
    return s ? s.gew : 0;
}
// Beschreibt die Spanne im Klartext: „2 bis 3 Einzelpunkte", „6 und mehr Einzelpunkte".
function spannenText(modul, einzel) {
    const s = spanneZu(modul, einzel);
    if (!s) return '';
    const hoechst = (MODUL_SPANNEN[modul] || [])[0];
    if (s === hoechst) return s.ab + ' und mehr Einzelpunkte';
    if (s.bis === s.ab) return s.ab === 0 ? 'kein Einzelpunkt' : s.ab + ' Einzelpunkt';
    return s.ab + ' bis ' + s.bis + ' Einzelpunkte';
}
// Umgekehrter Weg: Zu welcher Spanne von Einzelpunkten gehört ein gewichteter Wert?
// Gebraucht, um beim Einlesen sagen zu können, welche Einzelpunktzahl passen WÜRDE.
function spanneZuGewicht(modul, gew) {
    return (MODUL_SPANNEN[modul] || []).find(s => Math.abs(s.gew - Number(gew)) < 0.001) || null;
}
function spannenTextZuGewicht(modul, gew) {
    const s = spanneZuGewicht(modul, gew);
    if (!s) return '';
    const hoechst = (MODUL_SPANNEN[modul] || [])[0];
    if (s === hoechst) return s.ab + ' und mehr';
    if (s.bis === s.ab) return String(s.ab);
    return s.ab + ' bis ' + s.bis;
}

/* PRÜFT EINE MODUL-ZUSAMMENFASSUNG IN SICH.
   Einzelpunkte und gewichtete Punkte einer Zeile hängen über die Tabelle der
   Richtlinien zusammen. Passen sie nicht zueinander, wurde eine der beiden Zahlen
   falsch gelesen – das lässt sich feststellen, OHNE die Einzelkriterien zu kennen.
   Anlass: Ein Gutachten kam mit „Modul 4: 25 Einzelpunkte, 10,00 gewichtete Punkte"
   herein. 25 Einzelpunkte ergeben 30,00; zu 10,00 gehören 3 bis 7 Einzelpunkte.
   Rückgabe: Liste der unstimmigen Zeilen, jeweils mit BEIDEN Lesarten. */
function modulZeilenPruefung(extracted) {
    if (!extracted || !extracted.raws || !extracted.weights) return [];
    const namen = ['Modul 1 Mobilität', 'Modul 2 Kognitive Fähigkeiten', 'Modul 3 Verhaltensweisen',
                   'Modul 4 Selbstversorgung', 'Modul 5 Krankheitsbed. Anforderungen',
                   'Modul 6 Alltagsgestaltung'];
    const funde = [];
    for (let m = 0; m < 6; m++) {
        const einzel = extracted.raws[m];
        const gew = extracted.weights[m];
        if (einzel === null || einzel === undefined || einzel === '' ) continue;
        if (gew === null || gew === undefined || gew === '') continue;
        const passtZuEinzel = gewichtetePunkte(m + 1, Number(einzel));
        if (Math.abs(passtZuEinzel - Number(gew)) < 0.001) continue;
        funde.push({
            modul: namen[m],
            einzel: Number(einzel),
            gewichtet: Number(gew),
            gewichtetZuEinzel: passtZuEinzel,
            einzelZuGewichtet: spannenTextZuGewicht(m + 1, gew)
        });
    }
    return funde;
}

// Modul 5 ist der Fall, in dem die breiten Spannen im Schriftstück erklärt werden müssen.
function m5Gewichtet(einzel) { return gewichtetePunkte(5, einzel); }
function m5SpannenText(einzel) { return spannenText(5, einzel); }

// pref ist entweder eine Spalte ('orig' | 'zweit' | 'own') oder – für Was-wäre-wenn-
// Rechnungen – unmittelbar ein Bewertungsstand. Wird ein Stand übergeben, wird immer
// aus den Kriterien gerechnet; eine Zusammenfassung aus dem Gutachten gilt dann nicht.
function calculateInternal(pref) {
    const eigenerStand = (pref && typeof pref === 'object');
    const st = eigenerStand ? pref : zustandZu(pref);

    // Liegt eine Zusammenfassung aus dem Gutachten vor, gilt sie – das betrifft
    // Vorgutachten und Anhörungsgutachten gleichermaßen, nie die eigene Einschätzung.
    if (!eigenerStand && (pref === 'orig' || pref === 'zweit') && st.extracted) {
        return {
            raws: st.extracted.raws,
            weights: st.extracted.weights,
            total: st.extracted.total,
            pg: st.extracted.pg
        };
    }

    const getV = (id) => nbaEinzelpunkte(st, id);
    // Module 1, 2 und 6 haben keine eigene Punkteskala – dort IST die Stufe der
    // Punktwert. Gerechnet wird trotzdem über getV, damit die Differenzrechnung bei
    // Kindern an EINER Stelle sitzt (nbaEinzelpunkte) und nicht an vier.
    let s1=ITEMS.filter(i=>i.m===1).reduce((s,i)=>s+getV(i.id),0);
    let s2=ITEMS.filter(i=>i.m===2).reduce((s,i)=>s+getV(i.id),0);
    let s3=ITEMS.filter(i=>i.m===3).reduce((s,i)=>s+getV(i.id),0);
    // 4.4.11 und 4.4.12 zählen nur bei entsprechender Kontinenzlage mit (siehe zaehltMit).
    let s4=ITEMS.filter(i=>i.m===4).reduce((s,i)=>s+(zaehltMit(st,i)?getV(i.id):0),0);
    /* Bei Kindern bis zu 18 Monaten ersetzt die Frage KF 4.4.0 das ganze Modul 4
       (BRi Seite 176). Die dreizehn Kriterien stehen dann über `wirksameStufe` bereits
       auf null; bejaht ist die Frage 20 Einzelpunkte wert (BRi Seite 258). In jedem
       anderen Fall liefert kinderNahrungPunkte() eine Null. */
    if (typeof kinderNahrungPunkte === 'function') s4 += kinderNahrungPunkte(st);
    let s6=ITEMS.filter(i=>i.m===6).reduce((s,i)=>s+getV(i.id),0);
    // Modul 5 nach BRi: je Gruppe summieren, dann der GRUPPE EINEN Punktwert zuordnen.
    // Gerechnet wird in m5Gruppen() – der einzigen Stelle für diese Logik.
    const ptsM5 = m5Gruppen(st).gesamt;
    // Alle sechs Umrechnungen aus MODUL_SPANNEN – nicht mehr von Hand ausgeschrieben.
    let w1=gewichtetePunkte(1,s1);
    let p2=gewichtetePunkte(2,s2);
    let p3=gewichtetePunkte(3,s3);
    let w4=gewichtetePunkte(4,s4);
    let w5=gewichtetePunkte(5,ptsM5);
    let w6=gewichtetePunkte(6,s6);
    let wm23=Math.max(p2,p3);
    let total=st.special==1?100:(w1+wm23+w4+w5+w6);
    let pg=pflegegradAus(total);   // Schwellen: PG_SCHWELLEN in js/basis.js
    return {raws:[s1,s2,s3,s4,ptsM5,s6], weights:[w1,p2,p3,w4,w5,w6], total, pg};
}

function calculate(pref) {
    const st = zustandZu(pref);
    const res = calculateInternal(pref);
    const {raws:[s1,s2,s3,s4,ptsM5,s6], weights:[w1,p2,p3,w4,w5,w6], total, pg} = res;

    const getV = (id) => nbaEinzelpunkte(st, id);
    // Modul 5 nach BRi: Häufigkeiten je Gruppe summieren -> EIN Punktwert je Gruppe.
    // Anzeige: der Gruppen-Punktwert steht auf der Zeile, die ihn verursacht – der LETZTEN
    // Zeile der Gruppe mit einem Eintrag (count>0). Zeilen ohne Eintrag zeigen "–", damit
    // weder der Eindruck einer Mehrfachzählung entsteht noch ein Scheinpunkt auf einer 0-Zeile
    // (früher stand der Punkt starr auf der strukturell untersten Zeile – z.B. eine 1 bei
    // 4.5.7 oder 4.5.15, obwohl dort nichts eingetragen war). Trägt keine Zeile der Gruppe
    // etwas bei, zeigen alle "–".
    const grp5 = m5Gruppen(st);
    ITEMS.filter(i => i.m === 5 && i.group === 'D').forEach(i => {
        const el = document.getElementById('pts-'+pref+'-'+i.id); if (el) el.innerText = getV(i.id);
    });
    const m5Traegt = (id) => { const v = st.values[id]; return !!(v && typeof v === 'object' && (Number(v.count) || 0) > 0); };
    const showGroupPts = (grp, val, range) => {
        const ids = ITEMS.filter(i=>i.m===5 && i.group===grp).map(i=>i.id);
        const beitragende = ids.filter(m5Traegt);
        const zielId = beitragende.length ? beitragende[beitragende.length - 1] : null;
        ids.forEach(id => {
            const el = document.getElementById('pts-'+pref+'-'+id);
            if(!el) return;
            if(id === zielId){ el.innerText = val; el.title = 'Gruppen-Einzelpunkte '+range+' (gemeinsam gewertet)'; }
            else { el.innerText = '–'; el.title = 'Punkte werden je Gruppe '+range+' gemeinsam vergeben (Wert auf der Zeile mit Eintrag)'; }
        });
    };
    showGroupPts('A', grp5.A.pkt, M5_BEREICHE.A);
    showGroupPts('B', grp5.B.pkt, M5_BEREICHE.B);
    showGroupPts('C', grp5.C.pkt, M5_BEREICHE.C);
    ITEMS.filter(i=>i.m&&i.m!==5).forEach(i=>{const el=document.getElementById('pts-'+pref+'-'+i.id);if(el)el.innerText=getV(i.id);});
    if(pref==='own'){ ITEMS.forEach(it=>applyVorgHighlight(it.id)); }

    zeigeKontinenzHinweis(pref, st);

    const setEl = (id,v) => { const el=document.getElementById(id); if(el)el.innerText=v; };
    setEl('mod-w-'+pref+'-1',zahlDE(w1)); setEl('mod-r-'+pref+'-1',s1);
    setEl('mod-w-'+pref+'-2',zahlDE(p2)); setEl('mod-r-'+pref+'-2',s2);
    setEl('mod-w-'+pref+'-3',zahlDE(p3)); setEl('mod-r-'+pref+'-3',s3);
    setEl('mod-w-'+pref+'-4',zahlDE(w4)); setEl('mod-r-'+pref+'-4',s4);
    setEl('mod-w-'+pref+'-5',zahlDE(w5)); setEl('mod-r-'+pref+'-5',ptsM5);
    setEl('mod-w-'+pref+'-6',zahlDE(w6)); setEl('mod-r-'+pref+'-6',s6);
    setEl('total-w-'+pref, total.toFixed(2).replace('.',','));
    setEl('pg-title-'+pref, pg>0?'PFLEGEGRAD '+pg:'KEIN PFLEGEGRAD');

    // Die nächste erreichbare Stufe kommt aus derselben Tabelle wie die Umrechnung –
    // vorher stand sie ein zweites Mal von Hand da und wich in Modul 1 und 3 ab.
    const tiers = {};
    [1,2,3,4,5,6].forEach(m => {
        tiers[m] = MODUL_SPANNEN[m].map(s => s.ab).filter(a => a > 0).sort((a,b) => a-b);
    });
    const getGap=(mod,sum)=>{
        const next=tiers[mod].find(t=>t>sum);
        if(!next)return{t:'Max ✓',cls:'gap-green'};
        const diff=next-sum;
        const prev=[...tiers[mod]].reverse().find(t=>t<=sum)||0;
        const pct=Math.round((diff/(next-prev))*100);
        return{t:`-${diff} (${pct}%)`,cls:pct<50?'gap-green':'gap-red'};
    };

    const grid=document.getElementById('res-grid-'+pref);
    if(grid){
        const mNames=['Mobilität','Kognition','Verhalten','Selbstversorgung','Med. Anf.','Alltagsgest.'];
        if(pref==='own'){
            const rO=calculateInternal('orig');
            grid.innerHTML=[1,2,3,4,5,6].map(m=>{
                const rw=[w1,p2,p3,w4,w5,w6][m-1];
                const rv=[s1,s2,s3,s4,ptsM5,s6][m-1];
                const isWin=(m===2&&p2>=p3)||(m===3&&p3>p2);
                const gap=getGap(m,rv);
                return `<tr class="${isWin?'winner-row':''}">
                    <td>${m}. ${mNames[m-1]}</td>
                    <td class="center mono">${zahlDE(rw)}</td>
                    <td class="center mono">${rv}</td>
                    <td class="center" style="color:var(--accent);opacity:0.7;font-family:var(--font-mono);font-weight:700">${zahlDE(rO.weights[m-1])}</td>
                    <td class="center" style="color:var(--accent);opacity:0.7;font-family:var(--font-mono)">${rO.raws[m-1]}</td>
                    <td class="center"><span class="gap-badge ${gap.cls}">${gap.t}</span></td>
                </tr>`;
            }).join('');
            setEl('total-w-orig-ref', rO.total.toFixed(2).replace('.',','));
            const refEl = document.getElementById('pg-title-orig-ref');
            if (refEl) refEl.innerHTML = origRefText(rO);
            updateLiveCompRows();
        } else {
            grid.innerHTML=[1,2,3,4,5,6].map(m=>{
                const rw=[w1,p2,p3,w4,w5,w6][m-1];
                const rv=[s1,s2,s3,s4,ptsM5,s6][m-1];
                const gap=getGap(m,rv);
                return `<tr>
                    <td>${m}. ${mNames[m-1]}</td>
                    <td class="center mono">${zahlDE(rw)}</td>
                    <td class="center mono">${rv}</td>
                    <td class="center"><span class="gap-badge ${gap.cls}">${gap.t}</span></td>
                </tr>`;
            }).join('');
        }
    }

    const next=naechstePgSchwelle(total);   // ohne Toleranz, wie bisher an dieser Stelle
    const footEl=document.getElementById('gap-footer-'+pref);
    if(footEl){
        footEl.style.display='block';
        if(next){
            footEl.className='gap-footer danger';
            footEl.innerText=`Noch ${(next.schwelle-total).toFixed(2).replace('.',',')} Pkt. bis Pflegegrad ${next.pg}`;
        } else {
            footEl.className='gap-footer success';
            footEl.innerText='✓ Maximaler Pflegegrad erreicht';
        }
    }
    // Prognose und Analysen mitziehen (js/prognose.js) – sie rechnen mit denselben Werten
    if (pref === 'own' && typeof renderAnalyseBereich === 'function') renderAnalyseBereich();
}

/* Sagt an Ort und Stelle, was die Kontinenzangabe gerade bewirkt. Ohne diesen Satz
   sähe es aus, als verschluckte die App Punkte – oder als zählte sie welche, die nach
   den Richtlinien nicht zählen dürfen. */
function kontinenzHinweisText(st) {
    const nicht = nichtGezaehlteInkontinenz(st);
    const offen = offeneKontinenzAngabe(st);
    if (nicht.length) {
        return nicht.map(i => i.nr).join(' und ') + ' ist bewertet, zählt aber nicht mit: '
             + 'Nach den Begutachtungs-Richtlinien gehen diese Kriterien nur in Modul 4 ein, '
             + 'wenn die Person überwiegend oder komplett inkontinent ist oder eine künstliche '
             + 'Ableitung besteht.';
    }
    if (offen.length) {
        return offen.map(i => i.nr).join(' und ') + ' ist bewertet. Solange die Kontinenz nicht '
             + 'angegeben ist, zählt die Bewertung mit. Nach den Richtlinien darf sie das nur bei '
             + 'überwiegender oder kompletter Inkontinenz oder künstlicher Ableitung – bitte '
             + 'die Angabe oben ergänzen.';
    }
    return '';
}

function zeigeKontinenzHinweis(pref, st) {
    const el = document.getElementById('kontinenz-hinweis-' + pref);
    if (!el) return;
    const txt = kontinenzHinweisText(st);
    el.innerText = txt;
    el.style.color = txt ? 'var(--red)' : 'var(--text-secondary)';
}

function updateLiveCompRows() {
    const rO=calculateInternal('orig');
    const rE=calculateInternal('own');
    // Wo Zusammenfassung und Kriterien auseinandergehen, steht es an genau dem Modul,
    // in dem es passiert – nicht nur als Gesamtzahl in der Auswertung (js/bewertung.js).
    const abw = (typeof modulAbweichungen === 'function') ? modulAbweichungen() : [];
    for(let m=1;m<=6;m++){
        const ew=document.getElementById('mod-w-comp-'+m);
        const er=document.getElementById('mod-r-comp-'+m);
        if(ew)ew.innerText=zahlDE(rO.weights[m-1]);
        if(er)er.innerText=rO.raws[m-1];
        const a = abw.find(x => x.modul === m) || null;
        const lab = document.getElementById('mod-comp-label-'+m);
        if (lab) {
            lab.innerText = a ? '↳ laut Vorgutachten (Zusammenfassung – weicht von den Kriterien ab)'
                : (stateOrig.extracted ? '↳ laut Vorgutachten (Zusammenfassung des Gutachtens)'
                                       : '↳ laut Vorgutachten');
        }
        zeigeModulHinweis(m, rO, rE, a);
    }
    // Die Auswertung zeigt dieselbe Abweichung; sie wird bei jedem Wechsel auf den
    // Reiter neu aufgebaut (js/basis.js). Von hier aus wird sie NICHT neu gezeichnet:
    // Das Neuzeichnen würde die Vorschlagsliste und die Stilvorlage im selben Reiter
    // verwerfen, und zwar bei jeder Reglerbewegung.
    // Konflikt-Hinweis unter dem Gutachten-Kopffeld mitziehen (Regel 86).
    if (typeof gutachtenKonfliktZeigen === 'function') gutachtenKonfliktZeigen();
}

/* Fussnote unter „Summe laut Vorgutachten": Gilt die Zusammenfassung des Gutachtens und
   ergeben die Kriterien etwas anderes, muss die Tabelle beide Zahlen nennen. Sonst steht
   dort eine Summe, die zur darüberliegenden Kriterienliste nicht passt. */
function origRefText(rO) {
    const basis = rO.pg > 0 ? 'VORGUTACHTEN: PFLEGEGRAD ' + rO.pg : 'VORGUTACHTEN: KEIN PFLEGEGRAD';
    if (!stateOrig.extracted || typeof vorgutachtenAbweichung !== 'function') return escapeHtml(basis);
    const a = vorgutachtenAbweichung();
    if (!a) return escapeHtml(basis);
    const z = n => Number(n).toFixed(2).replace('.', ',');
    return escapeHtml(basis) + '<span style="color:var(--red);font-weight:600"> · aus den Kriterien '
         + z(a.ausKriterien.total) + ' ('
         + (a.ausKriterien.pg > 0 ? 'Pflegegrad ' + a.ausKriterien.pg : 'kein Pflegegrad')
         + ') – bitte prüfen</span>';
}

/* Erklärt in der Ansicht, warum sich die gewichteten Punkte nicht bewegen, obwohl die
   Einzelpunkte sich geändert haben. Gemeldet wurde genau das: „Ich stelle fest, dass die
   Physiotherapie nicht zu werten ist, gleichzeitig ändern sich die Punkte im Modul 5
   nicht." Die Rechnung ist richtig – die Spannen der Richtlinien sind breit. Ohne diesen
   Satz sieht es wie ein Rechenfehler aus. */
function modulHinweisText(m, rO, rE) {
    const einzelO = rO.raws[m-1], einzelE = rE.raws[m-1];
    const gewO = rO.weights[m-1], gewE = rE.weights[m-1];
    if (einzelO === einzelE || gewO !== gewE) return '';
    const f2 = n => Number(n).toFixed(2).replace('.', ',');
    return 'Die Einzelpunkte ändern sich (' + einzelO + ' → ' + einzelE + '), die gewichteten '
         + 'Punkte bleiben bei ' + f2(gewE) + '. Beide Werte fallen nach den Richtlinien in '
         + 'dieselbe Spanne (' + spannenText(m, einzelE) + '). Das ist richtig gerechnet.';
}

/* a = Abweichung dieses Moduls aus modulAbweichungen() oder null. Die Abweichung steht
   vor der Spannen-Erklärung: Solange Zusammenfassung und Kriterien auseinandergehen,
   ist sie der wichtigere Hinweis. */
function zeigeModulHinweis(m, rO, rE, a) {
    const zeile = document.getElementById('mod-hinweis-row-' + m);
    const zelle = document.getElementById('mod-hinweis-' + m);
    if (!zeile || !zelle) return;
    const spannen = modulHinweisText(m, rO, rE);
    const abwTxt = (a && typeof modulAbweichungSatz === 'function')
        ? modulAbweichungSatz(a) + ' Berichtigen Sie das Kreuz oben in der Zeile „Vorgutachten“ '
          + 'am betroffenen Kriterium („berichtigen“); dann rechnen Kriterienliste, '
          + 'Modulergebnis und Gesamtpunktzahl wieder dasselbe.'
        : '';
    const txt = [abwTxt, spannen].filter(Boolean).join(' ');
    zelle.innerText = txt;
    zelle.classList.toggle('warn', !!abwTxt);
    zeile.style.display = txt ? '' : 'none';
}

