// Teil des Pflegegradassistenten für Berater. Diese Datei wurde aus der frueheren
// Einzeldatei index.html herausgeloest; der Inhalt ist unveraendert.
function briFor(nr) { return (typeof BRI_KRITERIEN !== 'undefined') ? BRI_KRITERIEN[nr] : null; }
// BRi-Ausprägung zum Options-Index (Reihenfolge im BRi = Reihenfolge der Skala)
function briLevel(nr, idx) {
    const b = briFor(nr);
    if (!b || !b.levels) return null;
    const keys = Object.keys(b.levels);
    if (idx == null || idx < 0 || idx >= keys.length) return null;
    return { name: keys[idx], text: b.levels[keys[idx]] };
}

/* ZUORDNUNG ZUM KRITERIUM/MODUL – die fachlich häufigste Fehlerquelle der KI. Gemeldet
   (4.4.7 „Mundgerechtes Zubereiten der Nahrung"): Die KI begründete mit „Tabletten aus dem
   Blister drücken und teilen" – das ist Medikation (Modul 5) und gehört nicht hierher. Eine
   Einschränkung, die zu einem anderen Kriterium gehört, darf höchstens Indiz sein, nie die
   tragende Begründung. Diese Regel steht in ALLEN vier Vorgängen im System-Prompt
   (Widerspruch, Erstantrag, Höherstufung, Anhörung). `einheit` ist „Kriterium" (Widerspruch,
   Anhörung) oder „Lebensbereich" (Antrag). Die Beispiele sind die des Verfassers. */
function kriteriumZuordnungRegel(einheit) {
    const e = einheit || 'Kriterium';
    return `ZUORDNUNG ZUM ${e.toUpperCase()} – FACHLICH ENTSCHEIDEND:
Jede Begründung behandelt AUSSCHLIESSLICH das, was dieses ${e} misst (siehe seine BRi-Definition
bzw. die genannten Kriterien). Ordne jede Angabe aus Notizen, Befund und Arztberichten dem ${e}
zu, zu dem sie fachlich gehört, und begründe hier nur mit dem, was hierher gehört.
Eine Einschränkung, die zu einem ANDEREN ${e} oder Modul gehört, darf NIEMALS die tragende
Begründung sein. Sie darf nur als ergänzendes Indiz vorkommen – und nur mit ausdrücklicher Brücke
zu dem, was dieses ${e} verlangt.
Beispiele für FALSCHE Zuordnung (so nicht):
- „Tabletten aus dem Blister drücken/teilen" ist Medikation (Modul 5) und begründet NICHT das
  mundgerechte Zubereiten der Nahrung bzw. das Eingießen von Getränken (4.4.7); dort trägt etwa,
  dass Flaschen oder Verpackungen nicht geöffnet und Getränke nicht sicher eingegossen werden können.
- „Kompressionsstrümpfe an-/ausziehen" gehört zur Hilfsmittelversorgung; beim An- und Auskleiden
  des Unterkörpers (4.4.6) ist es höchstens ein Indiz, nie die einzige Begründung. Tragend ist, was
  beim Kleiden selbst nicht gelingt, etwa: „Das An- und Ausziehen der Socken gelingt nicht
  selbständig, da die Handkraft reduziert ist und die Sprunggelenke nicht erreicht werden."
- „Treffen von Entscheidungen im Alltagsleben" (4.2.6) misst das selbständige ABWÄGEN und
  AUSWÄHLEN zwischen Handlungsmöglichkeiten des Alltags (z. B. Kleidung nach Wetter wählen,
  Reihenfolge von Tätigkeiten festlegen, in bekannten Routinen sicher, in unbekannten Situationen
  nicht) – NICHT das Verstehen/Verarbeiten von Informationen (das ist 4.2.7) und nicht das
  Erinnern (4.2.4). Begründe 4.2.6 nur mit der Entscheidungsfähigkeit selbst.
- ABHÄNGIGKEIT 4.2.6 <-> 4.6.1: Das Treffen von Entscheidungen im Alltagsleben (4.2.6) und die
  Gestaltung des Tagesablaufs einschließlich der Anpassung an Veränderungen (4.6.1) bedingen
  einander – die Tagesstrukturierung ist selbst eine fortlaufende Alltagsentscheidung. Ist das
  eine eingeschränkt, ist es das andere auch; verweise in der Begründung des einen auf die
  Einschränkung des anderen, wenn beide eingeschränkt gewertet sind.
Trägt das Material zu diesem ${e} nichts Einschlägiges, lasse den Punkt weg – erfinde nichts und
borge keine Begründung aus einem fremden ${e}.
`;
}

/* ============ Weitere Widerspruchspunkte aus Notizen und Befund vorschlagen ============
   Die Anzahl der Widerspruchspunkte hängt daran, wie viele Kriterien abweichend bewertet sind.
   Diese Funktion prüft alle noch NICHT abweichenden Kriterien gegen Notizen, Befund und Anamnese
   und schlägt vor, wo das Material eine höhere Bewertung trägt. Übernommen wird nur, was der
   Nutzer bestätigt.                                                                          */
let vorschlagListe = [];
/* BEGRÜNDUNG ÜBERNOMMENER VORSCHLÄGE, je Kriterium: { stufe, begruendung, fundstelle }.
   Gemeldet: Nach dem Übernehmen eines Vorschlags stand in der Stellungnahme zu diesem
   Kriterium nur die Überschrift. Übernommen wurde bisher allein die Bewertung – Begründung
   und Fundstelle gingen verloren. Die Begründungs-KI wusste danach nicht mehr, warum das
   Kriterium höher bewertet ist, und lieferte oft nichts. Jetzt wird beides gemerkt und bei
   der Begründung mitgegeben – solange die Bewertung noch die übernommene Stufe ist. */
let vorschlagGruende = {};

/* Kriteriumsnummer aus der KI-Antwort auf die angefragte Nummer zurückführen. Die KI gibt
   gelegentlich „F 4.4.6", „4.4.6: An- und Auskleiden …" oder – bei Medicproof-Gutachten, die
   5.x.y zählen – „5.4.6" zurück. Unter so einem Schlüssel fand die App die Begründung nicht
   und setzte still den Ersatzblock ein. Unbekannte Nummern bleiben unberücksichtigt. */
function kiKriteriumNr(nr, erlaubt) {
    const s = String(nr == null ? '' : nr).trim();
    if (erlaubt.has(s)) return s;
    const m = s.match(/(\d)\.(\d)\.(\d{1,2}|B)\b/);
    if (!m) return null;
    const direkt = m[1] + '.' + m[2] + '.' + m[3];
    if (erlaubt.has(direkt)) return direkt;
    const alsVier = '4.' + m[2] + '.' + m[3];              // 5.x.y (Medicproof) -> 4.x.y
    return (m[1] === '5' && erlaubt.has(alsVier)) ? alsVier : null;
}

function vorschlagGrundFuer(d) {
    const g = vorschlagGruende[d.nr];
    return (g && g.stufe === d.eIdx && (g.begruendung || g.fundstelle)) ? g : null;
}

// Alle Kriterien, die aktuell genauso wie im Vorgutachten bewertet sind und noch Luft nach oben haben.
function sammleKandidaten() {
    const out = [];
    ITEMS.forEach(i => {
        if (!i.m || !i.opts) return;
        const vO = stateOrig.values[i.id];
        const vE = stateEigene.values[i.id];
        if (i.m === 5 && i.group !== 'D') return;          // Häufigkeitskriterien hier auslassen
        if (typeof vO !== 'number' || typeof vE !== 'number') return;
        if (vO !== vE) return;                              // weicht bereits ab
        if (vO >= i.opts.length - 1) return;                // schon höchste Stufe
        out.push(i);
    });
    return out;
}

function buildVorschlagPrompt(kand) {
    const cut = (s, n) => (s && s.length > n) ? s.slice(0, n) + ' …' : (s || '');
    const notizen = (erstgespraechNotes || '').trim();
    const befund = (document.getElementById('stam-befund')?.value || '').trim();
    const anam = (document.getElementById('stam-anamnese')?.value || '').trim();
    let p = 'MEINE NOTIZEN AUS DEM ERSTGESPRÄCH (wichtigste Quelle):\n' + (notizen ? cut(notizen, 6000) : '(keine)') + '\n\n';
    if (befund) p += 'BEFUND – EIGENER TEXT DES GUTACHTERS:\n' + cut(befund, 5000) + '\n\n';
    if (anam) p += 'ANAMNESE – EIGENER TEXT DES GUTACHTERS:\n' + cut(anam, 3000) + '\n\n';
    p += 'ZU PRÜFENDE KRITERIEN (aktuell genauso bewertet wie im Gutachten):\n\n';
    kand.forEach(i => {
        const vO = stateOrig.values[i.id];
        const lh = (typeof LAIEN_HINWEISE !== 'undefined') ? LAIEN_HINWEISE[i.nr] : null;
        p += `${i.nr} ${i.title} | derzeit: „${expandLabel(i.opts[vO])}" | mögliche höhere Stufen: `
           + i.opts.slice(vO + 1).map((o, k) => `${vO + 1 + k}=„${expandLabel(o)}"`).join(', ') + '\n';
        if (lh) {
            if (lh.check) p += `   Prüffrage: ${cut(lh.check, 240)}\n`;
            if (lh.hilfsmittel) p += `   Hilfsmittel-Regel: ${cut(lh.hilfsmittel, 240)}\n`;
            if (lh.wichtig) p += `   Achtung: ${cut(lh.wichtig, 300)}\n`;
        }
        p += '\n';
    });
    return p;
}

async function schlageWiderspruchspunkteVor() {
    const keyPresent = ((document.getElementById('user-api-key')?.value || '').trim() || userApiKey.trim() || apiKey.trim());
    if (!keyPresent) { showToast('Dafür wird ein Google-API-Schlüssel benötigt – bitte oben rechts eintragen.', 'error'); return; }
    const notizen = (erstgespraechNotes || '').trim();
    const befund = (document.getElementById('stam-befund')?.value || '').trim();
    if (!notizen && !befund) {
        showToast('Bitte zuerst Notizen aus dem Erstgespräch oder den Befund erfassen – darauf stützt sich die Prüfung.', 'error');
        return;
    }
    const kand = sammleKandidaten();
    if (!kand.length) { showToast('Alle Kriterien weichen bereits ab oder stehen auf der höchsten Stufe.', 'success'); return; }

    const systemPrompt = `Du bist ein erfahrener Pflegeberater und prüfst ein Pflegegutachten (NBA, SGB XI) auf übersehene Einschränkungen.

Dir werden die Notizen des Pflegeberaters aus dem Erstgespräch sowie Befund und Anamnese des Gutachters vorgelegt, dazu eine Liste von Kriterien, die derzeit genauso bewertet sind wie im Gutachten.

Aufgabe: Nenne ausschließlich jene Kriterien, für die das vorgelegte Material eine HÖHERE Bewertung tatsächlich trägt.

Zwingende Regeln:
1. Stütze jeden Vorschlag auf eine konkrete Stelle im Material. Gib diese Stelle im Feld "fundstelle" wörtlich wieder (kurzes Zitat aus Notizen, Befund oder Anamnese). Ohne belegbare Stelle KEIN Vorschlag.
2. Erfinde nichts. Schlussfolgere nur, was das Material hergibt. Lieber wenige belastbare Vorschläge als viele schwache.
3. Beachte die mitgelieferte Hilfsmittel-Regel: Führt ein Hilfsmittel laut Regel zu „selbständig", ist seine bloße Nutzung KEIN Grund für eine höhere Stufe.
4. Beachte die Hinweise unter „Achtung" – sie benennen Abgrenzungen und Ausschlüsse. Ein Vorschlag, der ihnen widerspricht, ist unzulässig.
5. Denke in Zusammenhängen: Belegt das Material eine Einschränkung, wirkt sie sich oft auf mehrere Kriterien aus (etwa Erinnerungsbedarf auf Termine, Tagesstruktur und Medikation). Prüfe solche Ketten, aber nur, wenn sie fachlich tragen.
6. "stufe" ist der Zahlenindex der vorgeschlagenen Stufe aus der Liste der möglichen höheren Stufen. Er muss höher sein als die derzeitige Bewertung.
7. "begruendung" ist ein bis zwei Sätze: warum diese Stufe fachlich zutrifft.`;

    const responseSchema = {
        type: "OBJECT",
        properties: {
            vorschlaege: {
                type: "ARRAY",
                items: {
                    type: "OBJECT",
                    properties: {
                        nr: { type: "STRING" },
                        stufe: { type: "INTEGER" },
                        begruendung: { type: "STRING" },
                        fundstelle: { type: "STRING" }
                    },
                    required: ["nr", "stufe", "begruendung", "fundstelle"]
                }
            }
        },
        required: ["vorschlaege"]
    };

    showOverlay('Widerspruchspunkte werden gesucht...', `${kand.length} Kriterien werden gegen Ihre Notizen und den Befund geprüft`);
    try {
        const payload = {
            contents: [{ role: "user", parts: [{ text: buildVorschlagPrompt(kand) }] }],
            generationConfig: { responseMimeType: "application/json", responseSchema: responseSchema }
        };
        const res = await callGeminiWithFallback(payload, systemPrompt);
        const data = kiJsonAusAntwort(res);
        // Nur plausible Vorschläge behalten: bekanntes Kriterium, echte Höherstufung
        vorschlagListe = (data.vorschlaege || []).map(v => {
            const item = ITEMS.find(i => i.nr === v.nr);
            if (!item || !item.opts) return null;
            const vO = stateOrig.values[item.id];
            const stufe = parseInt(v.stufe, 10);
            if (!(stufe > vO) || stufe > item.opts.length - 1) return null;
            return { item, stufe, alt: vO, begruendung: (v.begruendung || '').trim(), fundstelle: (v.fundstelle || '').trim() };
        }).filter(Boolean);
        hideOverlay();
        renderVorschlaege();
    } catch (e) {
        hideOverlay();
        console.warn('Vorschläge fehlgeschlagen:', e);
        showToast('Die Prüfung ist fehlgeschlagen: ' + ((typeof kiFehlerErklaerung === 'function') ? kiFehlerErklaerung(e) : e.message), 'error');
    }
}

/* Die Auswahlliste wird von mehreren Stellen benutzt (Widerspruchspunkte, Befundvorschläge,
   Übernahme aus dem Vorgutachten). Jede setzt beim Öffnen ihren eigenen Zweck – so kann keine
   Liste mit dem Übernahmeknopf einer anderen stehen bleiben. */
function vorschlagOverlayZweck(titel, aufruf, knopfText) {
    const kopf = document.querySelector('#vorschlag-overlay .rh-title');
    if (kopf) kopf.innerText = titel;
    const knopf = document.querySelector('#vorschlag-overlay .review-header .btn-primary');
    if (knopf) {
        knopf.setAttribute('onclick', aufruf);
        // Beschriftung je Zweck (die Anlagenauswahl vor dem Drucken heißt „PDF erstellen")
        knopf.innerText = knopfText || '✓ Ausgewählte übernehmen';
    }
}

function renderVorschlaege() {
    vorschlagOverlayZweck('Vorgeschlagene Widerspruchspunkte', 'uebernehmeVorschlaege()');
    const box = document.getElementById('vorschlag-body');
    if (!vorschlagListe.length) {
        box.innerHTML = '<div class="vs-leer">Aus den Notizen, dem Befund und der Anamnese lässt sich derzeit keine weitere Höherbewertung belastbar begründen. '
                      + 'Ergänzen Sie gegebenenfalls Ihre Notizen und starten Sie die Prüfung erneut.</div>';
    } else {
        // Nichts ist vorausgewählt: die App aendert von sich aus keine Bewertung.
        // Uebernommen wird ausschliesslich, was der Berater ausdruecklich anhakt.
        box.innerHTML = `<p style="font-size:12px;color:var(--text-secondary);line-height:1.6;margin-bottom:14px">`
            + `${vorschlagListe.length} Vorschlag${vorschlagListe.length > 1 ? 'e' : ''} – bitte fachlich prüfen. `
            + `<b>Nichts ist vorausgewählt.</b> Übernommen wird nur, was Sie anhaken; ohne Haken bleibt jede Bewertung unverändert.</p>`
            + vorschlagListe.map((v, idx) => `
            <label class="vs-item">
                <input type="checkbox" data-idx="${idx}">
                <div style="flex:1">
                    <div class="vs-nr">${escapeHtml(v.item.nr)}</div>
                    <div class="vs-titel">${escapeHtml(v.item.title)}</div>
                    <div class="vs-wert">Gutachten: „${escapeHtml(expandLabel(v.item.opts[v.alt]))}" &nbsp;→&nbsp; Vorschlag: <b>„${escapeHtml(expandLabel(v.item.opts[v.stufe]))}"</b></div>
                    <div class="vs-grund">${escapeHtml(v.begruendung)}</div>
                    ${v.fundstelle ? `<div class="vs-fund">Fundstelle: „${escapeHtml(v.fundstelle)}“</div>` : ''}
                </div>
            </label>`).join('');
    }
    document.getElementById('vorschlag-overlay').classList.add('active');
}

function closeVorschlaege() {
    document.getElementById('vorschlag-overlay').classList.remove('active');
}

function uebernehmeVorschlaege() {
    const boxen = document.querySelectorAll('#vorschlag-body input[type="checkbox"]');
    let n = 0;
    boxen.forEach(cb => {
        if (!cb.checked) return;
        const v = vorschlagListe[parseInt(cb.getAttribute('data-idx'), 10)];
        if (!v) return;
        setzeBewertung('own', v.item.id, v.stufe, 'vorschlag');
        vorschlagGruende[v.item.nr] = { stufe: v.stufe, begruendung: v.begruendung || '', fundstelle: v.fundstelle || '' };
        n++;
    });
    closeVorschlaege();
    if (!n) { showToast('Es wurde nichts ausgewählt – die Bewertungen bleiben unverändert.', 'error'); return; }
    fillTable('own');
    calculate('own');
    showToast(`${n} Bewertung${n > 1 ? 'en' : ''} übernommen. Bitte in der Liste prüfen und anschließend die Stellungnahme neu erstellen.`, 'success');
}

// Kennung für den Abschnitt „Allgemeine Angaben": ändert sich, sobald sich die Notizen oder
// die Abweichungen ändern. Nur dann wird der Abschnitt neu verfasst – sonst bleibt der
// vorhandene (ggf. von Hand überarbeitete) Text erhalten.
function allgemeinSignature(notes, diffs) {
    const basis = (notes || '').trim() + '||' + (diffs || []).map(d => `${d.nr}:${d.o}>${d.e}`).sort().join(',');
    let h = 5381;
    for (let i = 0; i < basis.length; i++) { h = ((h * 33) ^ basis.charCodeAt(i)) >>> 0; }
    return 'a' + h.toString(36);
}

// Modul 5: Die Kriterien 4.5.1 bis 4.5.14 werden über Häufigkeiten erfasst. Wurde keine
// Maßnahme festgestellt, darf im erzeugten Schriftstück NICHT „0x pro Woche" stehen – das
// läse sich wie eine erhobene Bewertung. Nach der BRi entfällt das Kriterium dann oder die
// versicherte Person ist selbständig; genau das wird ausgewiesen.
const M5_KEINE_WERTUNG = 'entfällt oder selbständig';

function m5OhneWertungMoeglich(nr) {
    const t = /^4\.5\.(\d+)$/.exec(nr || '');
    if (!t) return false;
    const n = Number(t[1]);
    return n >= 1 && n <= 14;
}

// Häufigkeit als Text für das Schriftstück. Dezimalwerte (etwa aus „im Quartal")
// werden mit Komma geschrieben, wie im Deutschen üblich.
function m5HaeufigkeitText(nr, wert) {
    const o = (wert && typeof wert === 'object') ? wert : { count: 0, period: 'W' };
    const anzahl = Number(o.count) || 0;
    if (anzahl === 0 && m5OhneWertungMoeglich(nr)) return M5_KEINE_WERTUNG;
    /* Die NBA kennt nur Tag, Woche und Monat. Ein Termin im Quartal steht deshalb als
       0,3333 pro Monat im Datensatz – so wird gerechnet (BRi: vier Nachkommastellen). Ins
       Schriftstück gehört das nicht: Lässt sich der Wert als ganze Zahl im Quartal oder im
       Jahr ausdrücken, wird er so geschrieben – „1x im Quartal" statt „0,3333x pro Monat". */
    if (o.period === 'M' && !Number.isInteger(anzahl)) {
        const quartal = anzahl * 3, jahr = anzahl * 12;
        if (Math.round(quartal) > 0 && Math.abs(quartal - Math.round(quartal)) < 0.01) return Math.round(quartal) + 'x im Quartal';
        if (Math.round(jahr) > 0 && Math.abs(jahr - Math.round(jahr)) < 0.01) return Math.round(jahr) + 'x im Jahr';
    }
    return haeufigkeitDE(anzahl) + 'x pro ' + (o.period === 'D' ? 'Tag' : o.period === 'W' ? 'Woche' : 'Monat');
}

/* WAS EINE ÄNDERUNG IN MODUL 5 TATSÄCHLICH BEWIRKT.
   Modul 5 wird je Gruppe gewertet, nicht je Kriterium, und die gewichteten Punkte
   liegen in breiten Spannen. Deshalb kann ein Kriterium sich ändern, ohne dass die
   Punkte des Moduls sich bewegen. Ohne diese Erklärung liest sich das Schriftstück
   widersprüchlich: Es wird für ein Kriterium argumentiert, und die Punktzahl bleibt
   gleich. Der Satz wird GERECHNET, nicht von der KI verfasst.
   von/nach sind Bewertungsstände ('orig' | 'zweit' | 'own'). */
function m5WirkungSatz(nr, von, nach) {
    const item = ITEMS.find(i => i.nr === nr);
    if (!item || item.m !== 5) return '';
    const stV = zustandZu(von), stN = zustandZu(nach);
    const gV = m5Gruppen(stV), gN = m5Gruppen(stN);
    const f2 = n => Number(n).toFixed(2).replace('.', ',');
    const grp = item.group;
    const einzelV = gV.gesamt, einzelN = gN.gesamt;
    const gewV = m5Gewichtet(einzelV), gewN = m5Gewichtet(einzelN);

    let s = '';
    if (grp !== 'D') {
        s += 'Die Kriterien ' + M5_BEREICHE[grp] + ' werden nach den Begutachtungs-Richtlinien '
           + 'nicht einzeln, sondern als Gruppe gewertet. ';
        if (gV[grp].pkt !== gN[grp].pkt) {
            s += 'Die Gruppe kommt damit auf ' + gN[grp].pkt + ' statt ' + gV[grp].pkt + ' Einzelpunkte. ';
        } else {
            s += 'Die Gruppe bleibt damit bei ' + gN[grp].pkt + ' Einzelpunkten. ';
        }
    }
    if (einzelV !== einzelN) {
        s += 'Modul 5 erreicht ' + einzelN + ' statt ' + einzelV + ' Einzelpunkte';
    } else {
        s += 'Modul 5 bleibt bei ' + einzelN + ' Einzelpunkten';
    }
    if (gewV !== gewN) {
        s += '; die gewichteten Punkte ändern sich damit von ' + f2(gewV) + ' auf ' + f2(gewN) + '.';
    } else {
        // Das ist der Fall, der ohne Erklärung wie ein Rechenfehler aussieht.
        s += '. Die gewichteten Punkte bleiben bei ' + f2(gewN) + ', weil beide Werte in dieselbe '
           + 'Bewertungsspanne der Richtlinien fallen (' + m5SpannenText(einzelN) + ').';
    }
    return s;
}

/* ---- Abhängigkeit 4.2.6 (Treffen von Entscheidungen im Alltagsleben) <-> 4.6.1
   (Gestaltung des Tagesablaufs und Anpassung an Veränderungen) — Regel 85 --------------
   Vorgabe des Verfassers: Die Tagesstrukturierung IST eine fortlaufende Alltagsentscheidung.
   Deshalb können beide Kriterien nicht auseinanderfallen: Ist eines mit einer Einschränkung
   gewertet (Stufe >= 1), muss es das andere auch sein. Fällt genau EINES auf „selbständig/
   unbeeinträchtigt" (Stufe 0) und das andere ist eingeschränkt, ist das widersprüchlich.
   Richtungen (symmetrisch, am Null-Schwellenwert gekoppelt):
     4.6.1 >= 1 (mind. „überwiegend selbständig")  ->  4.2.6 muss >= 1 (mind. „größtenteils vorhanden")
     4.2.6 >= 1 (mind. „größtenteils vorhanden")   ->  4.6.1 muss >= 1 (mind. „überwiegend selbständig")
   Die App erkennt den Widerspruch, schlägt die Anhebung des 0-Kriteriums auf mindestens
   Stufe 1 vor (Regel 11: nur Vorschlag, der Berater übernimmt per Klick) und fügt die
   GERECHNETE Begründung in die Stellungnahme ein. Gilt für ALLE vier Vorgänge.
   Rein gerechnet, keine KI, kein erfundenes BRi-Zitat (Regel 4 – kein Text in „…"). */
const KOPPEL_ENTSCHEIDUNG = { a: '4.2.6', b: '4.6.1' };

function koppelStufe(nr, pref) {
    if (typeof ITEMS === 'undefined') return 0;
    const it = ITEMS.find(i => i.nr === nr);
    if (!it || typeof zustandZu !== 'function') return 0;
    let s = parseInt(zustandZu(pref).values[it.id], 10);
    return isNaN(s) ? 0 : Math.max(0, Math.min(3, s));
}

/* Liefert den Widerspruch oder null. `anheben` ist das Kriterium auf Stufe 0, das auf
   mindestens Stufe 1 angehoben werden müsste; `partner` ist das bereits eingeschränkte. */
function entscheidungKoppelFund(pref) {
    if (typeof ITEMS === 'undefined') return null;
    const sa = koppelStufe(KOPPEL_ENTSCHEIDUNG.a, pref);
    const sb = koppelStufe(KOPPEL_ENTSCHEIDUNG.b, pref);
    if ((sa === 0) === (sb === 0)) return null;      // beide 0 oder beide >=1: konsistent
    const baue = (nr, gegen, gegenStufe) => {
        const it = ITEMS.find(i => i.nr === nr), gi = ITEMS.find(i => i.nr === gegen);
        return { anheben: nr, titel: it ? it.title : nr, zielLabel: it ? it.opts[1] : '',
                 partner: gegen, partnerTitel: gi ? gi.title : gegen,
                 partnerLabel: (gi && gi.opts[gegenStufe]) ? gi.opts[gegenStufe] : '', partnerStufe: gegenStufe };
    };
    return sa === 0 ? baue(KOPPEL_ENTSCHEIDUNG.a, KOPPEL_ENTSCHEIDUNG.b, sb)
                    : baue(KOPPEL_ENTSCHEIDUNG.b, KOPPEL_ENTSCHEIDUNG.a, sa);
}

/* Gerechneter Begründungssatz für die Stellungnahme. Greift NUR, wenn `nr` eines der beiden
   gekoppelten Kriterien ist UND BEIDE eingeschränkt gewertet sind (Stufe >= 1) – dann stützen
   sie sich gegenseitig. Steht nur eines auf Einschränkung, wäre die Kopplung keine Stütze,
   sondern genau der Widerspruch, den die Analyse-Karte anzeigt. „Nr." als Hinweiswort, damit
   die Nummern bei Medicproof korrekt auf 5.x.y umgestellt werden (Regel 14). */
function koppelSatz(nr, pref) {
    if (nr !== KOPPEL_ENTSCHEIDUNG.a && nr !== KOPPEL_ENTSCHEIDUNG.b) return '';
    const sa = koppelStufe(KOPPEL_ENTSCHEIDUNG.a, pref);
    const sb = koppelStufe(KOPPEL_ENTSCHEIDUNG.b, pref);
    if (sa === 0 || sb === 0) return '';
    return 'Nach den Begutachtungs-Richtlinien stehen das Treffen von Entscheidungen im '
         + 'Alltagsleben (Nr. ' + KOPPEL_ENTSCHEIDUNG.a + ') und die Gestaltung des Tagesablaufs '
         + 'einschließlich der Anpassung an Veränderungen (Nr. ' + KOPPEL_ENTSCHEIDUNG.b + ') in '
         + 'untrennbarem Zusammenhang: Die Tagesstrukturierung ist selbst eine fortlaufende '
         + 'Alltagsentscheidung, sodass eine Einschränkung beim einen Kriterium ohne eine '
         + 'entsprechende Einschränkung beim anderen fachlich nicht schlüssig wäre. Beide sind '
         + 'hier übereinstimmend mit einer Einschränkung der Selbständigkeit bewertet und '
         + 'stützen sich damit gegenseitig.';
}

/* Dieselbe Erklärung für den ANTRAG – ohne Gegenüberstellung.
   Im Erstantrag gibt es kein Vorgutachten, gegen das sich etwas abheben ließe, und der
   Höherstufungsantrag beanstandet keine fremde Wertung. Der Satz nennt deshalb nur den
   Stand: Gruppe, Einzelpunkte des Moduls und die daraus folgenden gewichteten Punkte.
   Gerechnet, nicht von der KI verfasst. */
function m5StandSatz(nr, spalte) {
    const item = ITEMS.find(i => i.nr === nr);
    if (!item || item.m !== 5) return '';
    const st = zustandZu(spalte || 'own');
    const g = m5Gruppen(st);
    const f2 = n => Number(n).toFixed(2).replace('.', ',');
    const einzel = g.gesamt;
    let s = '';
    if (item.group !== 'D') {
        s += 'Die Kriterien ' + M5_BEREICHE[item.group] + ' werden nach den Begutachtungs-Richtlinien '
           + 'nicht einzeln, sondern als Gruppe gewertet; die Gruppe erreicht '
           + g[item.group].pkt + (g[item.group].pkt === 1 ? ' Einzelpunkt' : ' Einzelpunkte') + '. ';
    }
    s += 'Modul 5 kommt damit auf ' + einzel + (einzel === 1 ? ' Einzelpunkt' : ' Einzelpunkte')
       + ' und ' + f2(m5Gewichtet(einzel)) + ' gewichtete Punkte.';
    return s;
}

// Alle Abweichungen Vorgutachten <-> eigene Einschätzung ermitteln
function computeDiffs() {
    const diffs = [];
    ITEMS.forEach(i => {
        if (!i.m) return;                       // Sonderbedarf (id 0) auslassen
        const vO = stateOrig.values[i.id];
        const vE = stateEigene.values[i.id];
        if (i.m === 5 && i.group !== 'D') {
            const oO = (vO && typeof vO === 'object') ? vO : { count: 0, period: 'W' };
            const oE = (vE && typeof vE === 'object') ? vE : { count: 0, period: 'W' };
            if (oO.count !== oE.count || oO.period !== oE.period) {
                diffs.push({ id: i.id, m: i.m, nr: i.nr, title: i.title,
                             o: m5HaeufigkeitText(i.nr, oO), e: m5HaeufigkeitText(i.nr, oE),
                             oIdx: null, eIdx: null });
            }
        } else if (i.opts) {
            if (vO !== vE) {
                diffs.push({ id: i.id, m: i.m, nr: i.nr, title: i.title,
                             o: expandLabel(i.opts[vO] || '—'), e: expandLabel(i.opts[vE] || '—'),
                             oIdx: (typeof vO === 'number' ? vO : null), eIdx: (typeof vE === 'number' ? vE : null) });
            }
        }
    });
    return diffs;
}

// Baut die Aufgabenbeschreibung für die KI (BRi-Texte + Quervergleichs-Material + Stil).
// mitAllgemein = zusätzlich den einleitenden Abschnitt "Allgemeine Angaben" verfassen.
/* Aufgabenstellung für den einleitenden Abschnitt. Er hat je nach Vorgangsart einen
   anderen Zweck – und in KEINEM Fall die Aufgabe, die Bewertung zu begründen. Das
   geschieht weiter unten, kriteriumsweise, mit Richtlinienbezug. */
function allgemeinAufgabe(vorgang) {
    const titel = (vorgang === 'widerspruch' || vorgang === 'anhoerung') ? 'Allgemeine Angaben' : 'Anamnese';
    const gemeinsam = `ZUSÄTZLICHE AUFGABE – Abschnitt „${titel}":\n`
        + laengenVorgabeAllgemein(titel) + '\n'
        + `Zusammenhängender Fließtext, 2 bis 3 knappe Absätze (durch Leerzeile getrennt),\n`
        + 'KEINE Aufzählungszeichen, individuell auf diesen Fall bezogen.\n'
        + 'ZWINGEND: Er baut auf MEINEN NOTIZEN auf. Übernimm deren Feststellungen und forme die\n'
        + 'Stichpunkte zu Fließtext aus, ohne Inhalte zu verändern oder hinzuzuerfinden.\n'
        + 'TREUE ZU DEN NOTIZEN: Übernimm die KONKRETEN Angaben – benannte Tätigkeiten, '
        + 'Häufigkeiten („mehrmals täglich", „in der Nacht"), wer wobei und wie oft hilft, '
        + 'konkrete Einschränkungen. VERALLGEMEINERE NICHT zu Floskeln („erheblich eingeschränkt", '
        + '„hoher Unterstützungsbedarf") und lass nichts Wesentliches aus den Notizen weg; bei '
        + 'Platzmangel kürze die unwichtigeren Punkte, nicht die konkreten Beispiele.\n'
        + 'SPRACHE: Korrigiere Rechtschreibung, Grammatik und Ausdruck. Der Text muss fehlerfrei '
        + 'und in sachlichem, gepflegtem pflegefachlichem Deutsch formuliert sein (keine '
        + 'Umgangssprache, keine Stichwort-Reste aus den Notizen).\n';

    // Diese Sperre ist der Kern der Änderung: keine Begründung, keine Richtlinien, keine Stufen.
    // Im Antrag heißt der nachfolgende Abschnitt anders – er ist keine Begründung je Kriterium.
    const antrag = (vorgang === 'erstantrag' || vorgang === 'hoeherstufung');
    const sperre = 'STRENG VERBOTEN in diesem Abschnitt – ' + (antrag
            ? 'die Einschränkungen je Lebensbereich stehen im\nAbschnitt „Einschränkungen in den Lebensbereichen":\n'
            : 'all das gehört ausschließlich in den\nAbschnitt „Befund und Stellungnahme":\n')
        + '- jede Begründung, warum eine andere Wertung richtig wäre\n'
        + '- jeder Bezug auf die Begutachtungs-Richtlinien und jedes Zitat daraus\n'
        + '- jede Stufenbezeichnung („überwiegend selbständig" und dergleichen)\n'
        + '- jeder Ableitungssatz („… ist somit eine Wertung mit … ableitbar")\n'
        + '- das Abzählen einzelner Kriterien und jede Punktzahlen-Zusammenfassung\n'
        + 'Beginne NICHT mit „Im Gutachten des … erfolgte die Einstufung …".\n\n';

    if (vorgang === 'erstantrag' || vorgang === 'hoeherstufung') {
        return gemeinsam
            + `ZWECK: Eine knappe DARSTELLUNG DER AKTUELLEN PFLEGESITUATION. Wer den Abschnitt\n`
            + 'liest, soll in wenigen Sätzen wissen, wie die versicherte Person lebt und wobei sie\n'
            + 'Unterstützung braucht. Nenne thematisch gebündelt:\n'
            + '- die tragenden gesundheitlichen Einschränkungen und ihren Verlauf\n'
            + '- wer wie oft unterstützt (Angehörige, Pflegedienst) und wobei\n'
            + (vorgang === 'hoeherstufung'
                ? '- was sich seit der letzten Begutachtung verschlechtert hat, seit wann und wodurch\n'
                : '- welche Versorgung derzeit sichergestellt ist und wo sie an Grenzen stößt\n')
            + sperre;
    }

    return gemeinsam
        + `ZWECK: Das AUFZEIGEN VON LÜCKEN UND WIDERSPRÜCHEN im Gutachten – mehr nicht.\n`
        + 'Wer den Abschnitt liest, soll in wenigen Sätzen erkennen, wo das Gutachten\n'
        + 'unvollständig oder in sich widersprüchlich ist. Nenne thematisch gebündelt:\n'
        + '- innere Widersprüche: was der Gutachter im Befundtext selbst feststellt, in der\n'
        + '  Bewertung aber nicht berücksichtigt\n'
        + '- Lücken: was nicht erhoben, nicht praktisch erprobt, nicht erfragt wurde – dazu\n'
        + '  eine zu kurze Begutachtungsdauer, wenn sie im Material genannt ist\n'
        + '- übergangene Angaben der versicherten Person oder der Pflegeperson aus meinen Notizen\n'
        + 'Bündele nach Themen (etwa Mobilität, Selbstversorgung, psychische Situation), nicht\n'
        + 'nach Kriterien. Keine meiner Notizen darf unter den Tisch fallen: Was dort steht und\n'
        + 'keinem einzelnen Kriterium zuzuordnen ist, gehört hierher.\n'
        + sperre;
}

/* Die bestätigten Funde aus den ärztlichen Unterlagen setzt die App selbst als eigenen
   Absatz in die Allgemeinen Angaben (belegeAllgemeinHtml). Die KI soll sie deshalb nicht
   ein zweites Mal aufzählen – darf sich aber darauf beziehen. */
function belegeHinweisFuerAllgemein() {
    const f = (typeof bestaetigteBelegFunde === 'function') ? bestaetigteBelegFunde() : [];
    if (!f.length) return '';
    return 'ÄRZTLICHE UNTERLAGEN: Die App setzt unter die Allgemeinen Angaben selbst einen Satz mit diesen von mir '
         + 'bestätigten Abweichungen: ' + f.map(x => x.text + ' (Anlage ' + (x.anlage + 1) + ')').join('; ')
         + '. Zähle sie im Abschnitt „allgemein" NICHT erneut auf; ein kurzer Bezug („wie die beigefügten '
         + 'ärztlichen Unterlagen belegen") ist erlaubt.\n\n';
}

function buildBegruendungPrompt(diffs, mitAllgemein) {
    const cut = (s, n) => (s && s.length > n) ? s.slice(0, n) + ' …' : (s || '');
    let p = '';
    const vName = (document.getElementById('stam-betreffend')?.value || '').trim();
    const vOrg = (document.getElementById('stam-organisation')?.value || '').trim();
    if (vName) p += `VERSICHERTE PERSON: ${vName}\n`;
    if (vOrg) p += `PRÜFORGANISATION: ${vOrg}\n`;
    // Die eigenen Notizen sind die Hauptquelle und stehen deshalb ganz am Anfang.
    const notizen = (document.getElementById('erstgespraech-notes')?.value || '').trim();
    if (notizen) {
        p += '\n==================== HAUPTQUELLE ====================\n'
           + 'MEINE EIGENEN FESTSTELLUNGEN AUS DEM ERSTGESPRÄCH\n'
           + 'Dies ist die inhaltliche Grundlage des gesamten Widerspruchs. Alles Folgende dient nur\n'
           + 'dazu, diese Feststellungen zu stützen. Die Aufzeichnungen sind häufig stichpunktartig –\n'
           + 'forme sie zu vollständigem Fließtext aus, ohne den Inhalt zu verändern:\n\n'
           + cut(notizen, 6000) + '\n'
           + '=====================================================\n\n';
    } else {
        p += '\nHINWEIS: Es liegen keine eigenen Notizen aus dem Erstgespräch vor. Begründe daher\n'
           + 'ausschließlich aus dem Befundtext des Gutachters und den BRi-Texten.\n\n';
    }
    /* Im ANTRAG wird nichts widerlegt. Der Erstantrag hat gar kein Gutachten, und der
       Höherstufungsantrag beschreibt eine Verschlechterung. Wird der KI hier „Bewertung
       des Gutachters" vorgelegt, schreibt sie eine Gegenüberstellung – genau das gehört
       nicht in einen Antrag. */
    const istAntrag = (typeof appModus !== 'undefined')
        && (appModus === 'erstantrag' || appModus === 'hoeherstufung');
    p += istAntrag
        ? 'ZU BEGRÜNDENDE KRITERIEN (hierzu je eine Begründung schreiben):\n\n'
        : 'ABWEICHENDE KRITERIEN (hierzu je eine Begründung schreiben):\n\n';
    diffs.forEach(d => {
        const b = briFor(d.nr);
        p += `--- Kriterium ${d.nr}: ${d.title} (Modul ${d.m}) ---\n`;
        if (istAntrag) {
            p += `Meine Bewertung: „${d.e}"\n`;
            p += `Stufenbezeichnung: verwende ausschließlich „${d.e}" – kein anderes Wort für diese Stufe.\n`;
            p += 'KEINE GEGENÜBERSTELLUNG: Erwähne kein Gutachten und keine andere Wertung, gegen die\n'
               + 'sich diese abhebt. Begründe die Bewertung aus dem Befund, den Notizen und den\n'
               + 'Richtlinien. Kein Satz der Form „statt … ist … ableitbar".\n';
        } else {
            p += `Bewertung des Gutachters: „${d.o}"\nMeine Bewertung: „${d.e}"\n`;
            p += `Stufenbezeichnungen: verwende ausschließlich „${d.o}" und „${d.e}" – keine anderen Wörter für diese Stufen.\n`;
        }
        // Grundlage eines übernommenen Vorschlags – oft steht dazu nichts in den Notizen
        const vg = (typeof vorschlagGrundFuer === 'function') ? vorschlagGrundFuer(d) : null;
        if (vg) {
            p += 'GRUNDLAGE DIESER BEWERTUNG (von mir geprüft und übernommen – baue die Begründung darauf auf):\n';
            if (vg.begruendung) p += `Sachverhalt: ${cut(vg.begruendung, 900)}\n`;
            if (vg.fundstelle) p += `Fundstelle im Gutachten: ${cut(vg.fundstelle, 500)}\n`
                + 'Gib die Fundstelle OHNE Anführungszeichen wieder („Der Gutachter dokumentiert selbst, dass …") –\n'
                + 'Anführungszeichen sind wörtlichen BRi-Zitaten vorbehalten.\n';
        }
        if (d.m === 5) {
            // Ohne diesen Hinweis behauptet die KI regelmäßig einen Punktgewinn, den es
            // wegen der Gruppenwertung gar nicht gibt.
            p += 'ACHTUNG MODUL 5: Dieses Kriterium wird NICHT einzeln bepunktet. Die Häufigkeiten\n'
               + 'der Gruppe werden zuerst zusammengezählt, dann erhält die GRUPPE einen Punktwert.\n'
               + 'Nenne deshalb KEINE Punktzahl und behaupte KEINEN Punktgewinn für dieses Kriterium.\n'
               + 'Begründe ausschließlich fachlich, warum die Maßnahme in dieser Häufigkeit zu werten\n'
               + 'ist oder nicht zu werten ist. Die rechnerische Auswirkung ergänzt die App selbst.\n';
        }
        if (b) {
            p += `BRi-Definition: ${cut(b.definition, 1400)}\n`;
            const lo = briLevel(d.nr, d.oIdx), le = briLevel(d.nr, d.eIdx);
            if (lo) p += `BRi-Text zur Bewertung des Gutachters ("${lo.name}"): ${cut(lo.text, 700)}\n`;
            if (le) p += `BRi-Text zu meiner Bewertung ("${le.name}"): ${cut(le.text, 700)}\n`;
        }
        // Praxishinweise: verhindern typische Bewertungsfehler (Hilfsmittel, Abgrenzung)
        const lh = (typeof LAIEN_HINWEISE !== 'undefined') ? LAIEN_HINWEISE[d.nr] : null;
        if (lh) {
            if (lh.check) p += `Prüffrage zu diesem Kriterium: ${lh.check}\n`;
            if (lh.hilfsmittel) p += `HILFSMITTEL-REGEL (zwingend beachten): ${lh.hilfsmittel}\n`;
            if (lh.wichtig) p += `WICHTIG / FEHLERQUELLE (zwingend beachten): ${lh.wichtig}\n`;
            if (Array.isArray(lh.stufen)) {
                if (d.oIdx != null && lh.stufen[d.oIdx]) p += `Praxisbeschreibung der Bewertung des Gutachters: ${lh.stufen[d.oIdx]}\n`;
                if (d.eIdx != null && lh.stufen[d.eIdx]) p += `Praxisbeschreibung meiner Bewertung: ${lh.stufen[d.eIdx]}\n`;
            }
        }
        // Ärztliche Unterlagen, die diesem Kriterium zugeordnet sind (Widerspruch)
        if (!istAntrag && typeof anlagenFuerPrompt === 'function') p += anlagenFuerPrompt(d.nr);
        p += '\n';
    });
    if (!istAntrag && mitAllgemein) p += belegeHinweisFuerAllgemein();
    if (!istAntrag && typeof verfahrenFuerPrompt === 'function') p += verfahrenFuerPrompt();
    if (typeof stilLernenFuerPrompt === 'function') p += stilLernenFuerPrompt(diffs.map(d => d.nr));
    if (istAntrag && typeof chronikFuerPrompt === 'function') p += chronikFuerPrompt();
    // Quervergleich: Kriterien, in denen der Gutachter selbst schon eine Einschränkung sah
    const diffNrs = new Set(diffs.map(d => d.nr));
    let quer = '';
    ITEMS.forEach(i => {
        if (!i.m || !i.opts || diffNrs.has(i.nr)) return;
        const vO = stateOrig.values[i.id];
        if (typeof vO !== 'number' || vO <= 0) return;   // nur anerkannte Einschränkungen
        const lv = briLevel(i.nr, vO);
        quer += `- ${i.nr} ${i.title}: Gutachter wertet „${expandLabel(i.opts[vO])}"`
             + (lv ? `. BRi-Text dazu: ${cut(lv.text, 450)}` : '') + '\n';
    });
    if (quer) {
        p += 'VOM GUTACHTER BEREITS ANERKANNTE EINSCHRÄNKUNGEN (Material für Quervergleiche –\n'
           + 'nutze diese, um Widersprüche in der Bewertung aufzuzeigen):\n' + quer + '\n';
    }
    const befund = (document.getElementById('stam-befund')?.value || '').trim();
    const anam = (document.getElementById('stam-anamnese')?.value || '').trim();
    if (befund) p += 'BEFUND – EIGENER TEXT DES GUTACHTERS (ergänzende Quelle: hier nach Feststellungen\n'
                   + 'suchen, die meine Notizen bestätigen oder der Bewertung des Gutachters widersprechen):\n'
                   + cut(befund, 5000) + '\n\n';
    if (anam) p += 'ANAMNESE – ebenfalls eigener Text des Gutachters:\n' + cut(anam, 2500) + '\n\n';
    if (mitAllgemein) {
        // Modulweiser Überblick als Grundlage für den einleitenden Abschnitt
        const rO = calculateInternal('orig'), rE = calculateInternal('own');
        const mN = ['Mobilität', 'Kognitive und kommunikative Fähigkeiten', 'Verhaltensweisen und psychische Problemlagen',
                    'Selbstversorgung', 'Krankheits- und therapiebedingte Anforderungen', 'Gestaltung des Alltagslebens'];
        // Als abweichend gilt ein Modul, sobald darin ein Kriterium abweicht – die gewichteten
        // Punkte allein genügen nicht, da sie trotz geänderter Kriterien gleich bleiben können.
        const modMitDiff = new Set(diffs.map(d => d.m));
        let mo = '';
        for (let m = 1; m <= 6; m++) {
            const a = rO.weights[m - 1], b = rE.weights[m - 1];
            const anz = diffs.filter(d => d.m === m).length;
            mo += `- Modul ${m} (${mN[m - 1]}): Gutachten ${zahlDE(a)} / meine Einschätzung ${zahlDE(b)}`
                + (modMitDiff.has(m) ? `  <-- abweichend, ${anz} Kriterium/Kriterien\n` : '\n');
        }
        p += 'MODULÜBERSICHT (gewichtete Punkte):\n' + mo
           + `Gesamt: Gutachten ${zahlDE(rO.total)} (${rO.pg ? 'Pflegegrad ' + rO.pg : 'kein Pflegegrad'}) / meine Einschätzung `
           + `${zahlDE(rE.total)} (${rE.pg ? 'Pflegegrad ' + rE.pg : 'kein Pflegegrad'})\n\n`;
        p += allgemeinAufgabe((typeof appModus !== 'undefined') ? appModus : 'widerspruch');
    }
    return p;
}

/* DER ANTRAG ERSETZT DEN FRAGEBOGEN DES MEDIZINISCHEN DIENSTES – er ist kein Widerspruch.
   Deshalb eine eigene Aufgabe statt der Widerspruchsvorlage: keine Begründung je Kriterium,
   keine BRi-Zitate, kein Ableitungssatz, keine Stilbeispiele aus Widersprüchen (die trugen
   genau diesen Ton hinein). Verfasst werden je Lebensbereich ein dichter Absatz, dazu
   „Aktuelle Situation" und die Kurzfassung des Vorgutachtens – alles in EINEM Aufruf. */

// Die erfassten Versorgungsangaben als knappe Zeilen – Material für die Absätze
function antragVersorgungText() {
    const z = [];
    const zeilen = (tid, fn) => (erfassung[tid] || []).filter(r => Object.keys(r).some(k => k.charAt(0) !== '_' && r[k])).map(fn).filter(Boolean);
    const pp = zeilen('pflegepersonen', r => [r.art, r.name, r.tage ? r.tage + ' Tage/Woche' : '',
        r.wochenstunden ? r.wochenstunden + ' Std./Woche' : '', r.unterstuetzung].filter(Boolean).join(', '));
    if (pp.length) z.push('Pflegepersonen und Pflegedienst:\n- ' + pp.join('\n- '));
    const hm = zeilen('hilfsmittel', r => [r.bezeichnung, r.nutzung, haeufigkeitText(r), r.taetigkeit].filter(Boolean).join(', '));
    if (hm.length) z.push('Hilfsmittel:\n- ' + hm.join('\n- '));
    const ab = zeilen('arztbesuche', r => [r.fach, haeufigkeitText(r), r.begleitung].filter(Boolean).join(', '));
    if (ab.length) z.push('Arzt- und Therapiebesuche:\n- ' + ab.join('\n- '));
    const md = zeilen('medikation', r => [r.applikation, haeufigkeitText(r), medikationHilfe(r)].filter(Boolean).join(', '));
    if (md.length) z.push('Medikation:\n- ' + md.join('\n- '));
    const bp = zeilen('behandlungspflege', r => [r.art, r.beschreibung, haeufigkeitText(r), r.durchfuehrung].filter(Boolean).join(', '));
    if (bp.length) z.push('Behandlungspflege:\n- ' + bp.join('\n- '));
    return z.join('\n');
}

function buildAntragPrompt(bereiche, mitAllgemein) {
    const cut = (s, n) => (s && s.length > n) ? s.slice(0, n) + ' …' : (s || '');
    const hoeher = (typeof appModus !== 'undefined' && appModus === 'hoeherstufung');
    const wert = id => (document.getElementById(id)?.value || '').trim();
    const zeilen = [];
    if (wert('stam-betreffend')) zeilen.push('VERSICHERTE PERSON: ' + wert('stam-betreffend'));
    const vs = (typeof erfassungExtra !== 'undefined' && erfassungExtra.verschlechterung) || '';
    if (hoeher && vs) zeilen.push('VERSCHLECHTERUNG SEIT DER BEGUTACHTUNG (Angabe des Beraters): ' + vs);
    const notizen = wert('erstgespraech-notes');
    zeilen.push('');
    if (notizen) {
        zeilen.push('==================== HAUPTQUELLE ====================');
        zeilen.push('MEINE FESTSTELLUNGEN AUS DEM GESPRÄCH MIT DER VERSICHERTEN PERSON');
        zeilen.push('Grundlage des gesamten Antrags. Stichpunkte zu Fließtext ausformen, nichts hinzuerfinden:');
        zeilen.push(cut(notizen, 6000));
        zeilen.push('=====================================================');
    } else {
        zeilen.push('HINWEIS: Es liegen keine eigenen Notizen vor. Stütze dich auf Befund und Versorgung.');
    }
    zeilen.push('');
    zeilen.push('LEBENSBEREICHE, zu denen je ein Absatz zu schreiben ist (Feld „bereiche", Kennung wie angegeben):');
    bereiche.forEach(b => {
        zeilen.push('--- ' + b.nr + ': ' + b.titel + ' ---');
        b.kriterien.forEach(k => {
            let s = '- ' + k.title + ': heute „' + k.e + '"';
            if (hoeher) s += k.o ? '; laut Vorgutachten „' + k.o + '"' : '; im Vorgutachten ohne Einschränkung';
            if (hoeher && k.geaendert) s += '  <-- VERSCHLECHTERT';
            if (k.bemerkung) s += ' (' + k.bemerkung + ')';
            zeilen.push(s);
        });
    });
    zeilen.push('');
    if (typeof befundZusammenfassung === 'function') {
        const bf = befundZusammenfassung();
        if (bf) { zeilen.push('ERHOBENER BEFUND (heute):'); zeilen.push(bf); zeilen.push(''); }
    }
    const vt = antragVersorgungText();
    if (vt) { zeilen.push('VERSORGUNG (heute):'); zeilen.push(vt); zeilen.push(''); }
    if (hoeher) {
        const befundAlt = wert('stam-befund');
        if (befundAlt) {
            zeilen.push('BEFUND LAUT VORGUTACHTEN (früherer Stand – nur zum Vergleich, nicht wiedergeben):');
            zeilen.push(cut(befundAlt, 3000));
            zeilen.push('');
        }
    }
    let p = zeilen.join('\n') + '\n';
    if (mitAllgemein) p += allgemeinAufgabe((typeof appModus !== 'undefined') ? appModus : 'hoeherstufung') + '\n';
    const anamneseRoh = wert('stam-anamnese');
    if (anamneseRoh) p += anamneseAufgabe(anamneseRoh) + '\n\n';
    return p;
}

// Absätze je Lebensbereich für Höherstufungsantrag und Erstantrag
async function generateBegruendungenAntrag(bereiche, mitAllgemein, vorgang) {
    const hoeher = (vorgang === 'hoeherstufung');
    const systemPrompt = `Du bist ein erfahrener Pflegeberater und verfasst die pflegefachliche Stellungnahme zu ${hoeher
        ? 'einem Antrag auf Höherstufung des Pflegegrades' : 'einem Erstantrag auf einen Pflegegrad'} (NBA, SGB XI).

ZWECK: Die Stellungnahme ersetzt den Fragebogen des Medizinischen Dienstes. Sie zeigt, welche
Einschränkungen der Selbständigkeit heute bestehen${hoeher
        ? ' und was sich seit dem Vorgutachten verschlechtert hat. Das Vorgutachten liegt dem Medizinischen Dienst vor – wiederhole es nicht, sondern beschreibe die VERÄNDERUNG.'
        : '. Es gibt noch kein Gutachten.'}
Sie ist KEIN Widerspruch: Es wird nichts widerlegt und niemand kritisiert.

AUFGABE „bereiche": Zu JEDEM genannten Lebensbereich EIN Absatz, Kennung wie angegeben (M1 bis M6).
${laengenVorgabeBereich()}
Inhalt je Absatz – konkret, alltagsnah, aus Notizen, Befund und Versorgung:
- Was gelingt nicht mehr oder nur noch mit Hilfe? Wer hilft, wobei, wie oft?${hoeher
        ? '\n- Was ist seit dem Vorgutachten schlechter geworden? Die mit VERSCHLECHTERT markierten Punkte zuerst.' : ''}
- Bündle zu einem zusammenhängenden Bild des Bereichs. Zähle die Kriterien NICHT einzeln ab –
  die Einschätzung je Kriterium steht bereits in einer eigenen Zeile unter dem Absatz.

${kriteriumZuordnungRegel('Lebensbereich')}
STRENG VERBOTEN in allen Abschnitten:
- jedes Zitat aus den Begutachtungs-Richtlinien und jeder Verweis „laut Richtlinien"
- jeder Ableitungssatz („… ist somit eine Wertung mit … ableitbar")
- Stufenbezeichnungen („überwiegend unselbständig" und dergleichen) – sie stehen in der Zeile darunter
- Punktzahlen und Pflegegrade
- jede Kritik am Gutachter oder am Vorgutachten
- Erfundenes: keine Befunde, Diagnosen, Zeitangaben oder Vorkommnisse, die nicht im Material stehen

Sachlicher Fließtext in der dritten Person, ohne Aufzählungszeichen und Überschriften.
Gib die Felder „bereiche", ${mitAllgemein ? '„allgemein", ' : ''}und – falls verlangt – „anamnese" zurück.`;

    const responseSchema = {
        type: "OBJECT",
        properties: {
            allgemein: { type: "STRING" },
            anamnese: { type: "STRING" },
            bereiche: { type: "ARRAY", items: { type: "OBJECT",
                properties: { nr: { type: "STRING" }, text: { type: "STRING" } }, required: ["nr", "text"] } }
        },
        required: ["bereiche"]
    };
    const res = await callGeminiWithFallback({
        contents: [{ role: "user", parts: [{ text: buildAntragPrompt(bereiche, mitAllgemein) }] }],
        generationConfig: { responseMimeType: "application/json", responseSchema: responseSchema }
    }, systemPrompt);
    const data = kiJsonAusAntwort(res);
    // Nur Absätze zu Bereichen, die es gibt – ein von der KI erfundener Bereich fällt weg
    const erlaubt = new Set(bereiche.map(b => b.nr));
    const map = {};
    (data.bereiche || []).forEach(b => { if (b && erlaubt.has(b.nr) && b.text) map[b.nr] = b.text.trim(); });
    return await haltenLaengenGrenzen(map, (data.allgemein || '').trim(), (data.anamnese || '').trim());
}

/* Aufgabe: die Anamnese des Vorgutachtens auf eine Viertelseite eindampfen.
   Sie steht im Antrag unter „Angaben laut Vorgutachten" – als knappe Wiedergabe dessen,
   was der Gutachter damals festgehalten hat, NICHT als Bewertung und nicht als Kritik. */
function anamneseAufgabe(roh) {
    const cut = (t, n) => (t && t.length > n) ? t.slice(0, n) + ' …' : (t || '');
    const zeilen = [
        'ZUSÄTZLICHE AUFGABE – Feld „anamnese":',
        laengenVorgabeAnamnese(),
        'Fasse den folgenden Anamnesetext aus dem Vorgutachten SEHR KURZ zusammen. Ein einziger',
        'Absatz, sachlicher Fließtext in der dritten Person, keine Aufzählungszeichen.',
        'Nimm nur auf, was für den Pflegebedarf trägt: Wohn- und Versorgungssituation, wer',
        'unterstützt, die tragenden Erkrankungen und Einschränkungen.',
        'STRENG VERBOTEN: jede Bewertung, jede Stufenbezeichnung, jede Punktzahl, jede Kritik am',
        'Gutachter und jede Aussage über eine Verschlechterung – das gehört in „Aktuelle Situation".',
        'Gib NUR wieder, was im Text steht. Erfinde nichts.',
        '',
        '=== ANAMNESE AUS DEM VORGUTACHTEN ===',
        cut(roh, 6000),
        '====================================='
    ];
    return zeilen.join('\n');
}


// Hält die Längenvorgaben ein: Überschreitet die KI sie, wird einmal gezielt nachgekürzt.
// Bleibt danach etwas zu lang, wird das dem Berater gemeldet statt stillschweigend hingenommen.
async function haltenLaengenGrenzen(map, allgemein, anamnese) {
    const titel = (typeof istAntragsModus === 'function' && istAntragsModus())
        ? 'Aktuelle Situation'
        : ((typeof appModus !== 'undefined' && appModus !== 'widerspruch') ? 'Anamnese' : 'Allgemeine Angaben');
    const vorher = laengenVerstoesse(map, allgemein, anamnese);
    if (!vorher.length) return { map: map, allgemein: allgemein, anamnese: anamnese };
    showOverlay('Stellungnahme wird erstellt...', vorher.length + ' Abschnitt(e) werden gekürzt');
    let e;
    try { e = await kuerzeUeberlaenge(map, allgemein, titel, anamnese); } finally { hideOverlay(); }
    if (e.offen.length) {
        // Absätze der Lebensbereiche heißen M1…M6 – dem Berater den Bereich nennen, nicht die Kennung
        const bereichName = nr => (/^M[1-6]$/.test(nr) && typeof ANTRAG_BEREICHE !== 'undefined')
            ? 'Lebensbereich ' + ANTRAG_BEREICHE[nr.charAt(1)] : nr;
        const namen = e.offen.map(v => v.art === 'allgemein' ? titel
            : v.art === 'anamnese' ? 'Angaben laut Vorgutachten' : bereichName(v.nr)).join(', ');
        showToast('Zu lang geblieben: ' + namen + '. Bitte im Text noch kürzen.', 'error');
    }
    return { map: e.map, allgemein: e.allgemein, anamnese: e.anamnese };
}

/* Begründungen für das Anhörungsverfahren. Anders als im Widerspruch wird nicht das
   Erstgutachten angegriffen, sondern das Zweitgutachten – vor dem Hintergrund, dass der
   Medizinische Dienst in anderen Punkten bereits gefolgt ist. */
async function generateBegruendungenAnhoerung(strittig, mitAllgemein, analyse) {
    const cut = (s, n) => (s && s.length > n) ? s.slice(0, n) + ' …' : (s || '');
    const anmerkungen = (document.getElementById('anh-notizen')?.value || '').trim();
    // Die Mitschrift des Erstgesprächs ist auch in der Anhörung die inhaltliche Grundlage
    // (Vorgabe des Verfassers: die Begründung baut auf den Notizen in der App auf).
    const erstNotizen = (document.getElementById('erstgespraech-notes')?.value || '').trim();
    const kassenbegruendung = (document.getElementById('anh-kassenbegruendung')?.value || '').trim();
    const zweitArt = (document.getElementById('anh-art')?.value || '').trim();

    const systemPrompt = `Du bist ein erfahrener Pflegeberater und Pflegesachverständiger. Du verfasst eine
pflegefachliche Stellungnahme für den WIDERSPRUCHSAUSSCHUSS, nachdem der Widerspruch abgelehnt und
vom Medizinischen Dienst ein Zweitgutachten (Anhörungsgutachten) erstellt wurde.

Schreibe im Aufbau, Ton und in der Wortwahl exakt wie die folgenden Beispiele des Verfassers:

=== STILBEISPIELE DES VERFASSERS ===
${getStilBeispiele()}
=== ENDE STILBEISPIELE ===

DIE LAGE – darum geht es hier:
${analyse && analyse.gefolgt.length
    ? `Der Medizinische Dienst ist der pflegefachlichen Stellungnahme in ${analyse.gefolgt.length} Kriterien GEFOLGT.
Das belegt die Tragfähigkeit der dort erhobenen Befunde. In den übrigen Punkten ist er ihr NICHT
gefolgt. Genau darauf zielt jede Begründung: Warum ist es nicht nachvollziehbar, dass hier an der
Wertung festgehalten wurde, obwohl dieselbe Befundlage anderswo zur Korrektur geführt hat?`
    : `Der Medizinische Dienst ist der pflegefachlichen Stellungnahme in KEINEM beanstandeten Kriterium
vollständig gefolgt. Behaupte NICHT, er sei ihr gefolgt oder habe sie „teilweise berücksichtigt",
wenn das unten nicht ausdrücklich als „teilweise gefolgt" angegeben ist.`}

AUFBAU JE KRITERIUM – vier Felder, die Bezeichnungen setzt die App (schreibe sie NICHT selbst):
  erstgutachten   EIN kurzer Satz: die Wertung des Erstgutachtens und – nur wenn im Befund des
                  Erstgutachtens belegt – worauf sie sich stützte.
  stellungnahme   Ein bis zwei Sätze: was MEINE pflegefachliche Stellungnahme zu diesem Kriterium
                  festgestellt hat (Einschränkung, Hilfebedarf, Befund). Quellen sind „MEINE DAMALIGE
                  BEGRÜNDUNG" UND meine Notizen (Erstgespräch, Anhörungsverfahren) – baue die
                  Stellungnahme darauf auf und greife auf, was dort zu diesem Kriterium steht. Fehlt
                  beides, nur die vertretene Wertung und das Material – nichts erfinden.
  zweitgutachten  Zwei bis drei Sätze: die Wertung des Zweitgutachtens und WARUM sie falsch ist –
                  immer mit Verweis auf den Inhalt der Stellungnahme (die dort dargelegte
                  Einschränkung wird nicht widerlegt, der eigene Befund bestätigt sie, die Begründung
                  bleibt pauschal …). Nutze die angegebenen Erwiderungsmuster.
  richtlinien     Zwei bis drei Sätze: der Maßstab der Begutachtungs-Richtlinien für dieses Kriterium
                  und warum die Stellungnahme danach zutrifft. Letzter Satz genau:
                  „Laut gutachterlichen Richtlinien SGB XI ist somit eine Wertung mit „<Meine Beurteilung>“ ableitbar."
Dem Zweitgutachten darfst du NUR zuschreiben, was unter „BEFUND UND BEGRÜNDUNGEN DES
ZWEITGUTACHTENS" steht. Der Befund des Erstgutachtens ist ein anderes Dokument.

${laengenVorgabeBegruendung()} Die Grenze gilt für alle vier Felder zusammen.

DIE SECHS ERWIDERUNGSMUSTER. Zu jedem Kriterium ist angegeben, welche in Betracht kommen.
Verwende nur die genannten und nur, soweit das Material sie trägt:
A – Der Befund ist im Zweitgutachten bestätigt, die Wertung blieb dennoch unverändert.
    Muster: „Das Zweitgutachten bestätigt im Befund: „…“. Es bleibt unklar, wie … wenn …“
B – Die Wertung stützt sich auf die Selbsteinschätzung der versicherten Person statt auf den Befund.
    Muster: „… wird lediglich mit dem Zusatz „wie kenntlich gemacht“ begründet – eine reine Übernahme
    einer Selbsteinschätzung, die durch die objektive Befundlage widerlegt wird.“
C – Das Zweitgutachten setzt sich mit der Stellungnahme nicht auseinander.
    Muster: „… die in der pflegefachlichen Stellungnahme aufgeführten Einschränkungen kann das
    Zweitgutachten nicht widerlegen.“
D – Entscheidung nach Aktenlage ohne eigene Sachverhaltsaufklärung.
    Muster: „Eine Entscheidung nach Aktenlage, die diesen vorgetragenen Sachverhalt ignoriert, wird
    der Amtsermittlungspflicht nicht gerecht.“
E – Die Schwelle zum nächsten Pflegegrad wurde knapp unterschritten. Nenne die Zahlen, die dir
    unten mitgeteilt werden – erfinde keine.
F – Die Wertung ist inkonsistent zu den Kriterien, in denen der Medizinische Dienst gefolgt ist.
    Muster: „… wirkt fachlich inkonsistent zu den Heraufstufungen bei den übrigen … Kriterien.“

${kriteriumZuordnungRegel('Kriterium')}
ZWINGEND:
- Baue jede Begründung auf MEINEN NOTIZEN (Erstgespräch und Anhörungsverfahren) auf – sie sind die
  inhaltliche Grundlage. Nutze konkret, was dort zum jeweiligen Kriterium steht, ohne etwas zu erfinden.
- Beziehe dich auf die Wertung des ZWEITGUTACHTENS, nicht auf die des Erstgutachtens.
- Erfinde keine Befunde, Zitate, Zahlen oder Vorkommnisse. Zitiere die BRi ausschließlich wörtlich
  aus den mitgelieferten Texten; passt nichts wörtlich, gib es ohne Anführungszeichen sinngemäß wieder.
- Verwende ausschließlich die je Kriterium angegebenen Stufenbezeichnungen.
- Modul 5, Kriterien 4.5.1 bis 4.5.14: Ist keine Maßnahme festgestellt, lautet die Bewertung
  „${M5_KEINE_WERTUNG}". Schreibe dafür niemals „0" oder „0x pro Woche".
- Sachlich-fachlicher Gutachterstil in der dritten Person. Keine Unterstellungen ohne Beleg im Material.
- Gib je Kriterium die vier Felder zurück (und, falls verlangt, „allgemein").`;

    let prompt = '';
    const wertF = id => (document.getElementById(id)?.value || '').trim();
    const vName = wertF('stam-betreffend');
    if (vName) prompt += `VERSICHERTE PERSON: ${vName}\n`;

    /* FAKTEN. Gemeldet: Die Allgemeinen Angaben nannten als Datum des Erstgutachtens das
       Bescheiddatum und „unverändert Pflegegrad 1", obwohl kein Pflegegrad festgestellt war –
       die KI kannte weder Daten noch Pflegegrade und hat geraten. Jetzt erhält sie alles, was
       im Kopf steht, mit denselben Werten wie das Schriftstück (gutachtenAngaben). */
    const rOrig = calculateInternal('orig');
    const gaO = gutachtenAngaben(rOrig, wertF('stam-pg-manual'), wertF('stam-pts-manual'));
    const gaZ = gutachtenAngaben(calculateInternal('zweit'), wertF('anh-pg'), wertF('anh-pts'));
    const rEig = calculateInternal('own');
    const dat = id => formatDE(wertF(id)) || 'nicht angegeben';
    prompt += `FAKTEN (verbindlich – verwende genau diese Angaben, keine anderen):\n`
        + `- Gutachtenorganisation: ${wertF('stam-organisation') || 'Medizinischer Dienst'}\n`
        + `- Erstgutachten: Begutachtung am ${dat('stam-begutachtung')}, ${wertF('stam-art') || 'Durchführungsart nicht angegeben'}, `
        + `${pflegegradWort(gaO.pg)}, ${gaO.pts} Punkte\n`
        + `- Bescheid vom ${dat('stam-bescheid')} (das ist NICHT das Datum eines Gutachtens)\n`
        + `- Meine pflegefachliche Stellungnahme: ${wertF('anh-ps-datum') ? 'vom ' + dat('anh-ps-datum') + ', ' : ''}`
        + `${pflegegradWort(rEig.pg)}, ${punkteDE(rEig.total)} Punkte, ${analyse.lagen.length} beanstandete Kriterien\n`
        + `- Zweitgutachten: vom ${dat('anh-gutachten-datum')}, ${zweitArt || 'Durchführungsart nicht angegeben'}, `
        + `${pflegegradWort(gaZ.pg)}, ${gaZ.pts} Punkte\n`
        + `- Anhörungsschreiben der Kasse vom ${dat('anh-schreiben-datum')}\n\n`;

    prompt += `RECHENERGEBNIS (belastbar, nicht zu verändern):\n`
        + `- Erstgutachten: ${rOrig.total.toFixed(2).replace('.', ',')} Punkte\n`
        + `- Zweitgutachten: ${analyse.basis.total.toFixed(2).replace('.', ',')} Punkte\n`
        + `- Eigene Beurteilung: ${analyse.gesamt.total.toFixed(2).replace('.', ',')} Punkte\n`;
    if (analyse.naechsteSchwelle !== null) {
        prompt += `- Bis zur nächsten Schwelle (${String(analyse.naechsteSchwelle).replace('.', ',')} Punkte) fehlen dem `
                + `Zweitgutachten ${String(analyse.fehlendePunkte).replace('.', ',')} Punkte.\n`;
    }
    if (analyse.gefolgt.length) {
        // Mit TITEL, nicht nur Nummer: In der Vorlage des Verfassers werden zwei bis drei
        // Kriterien beispielhaft benannt („wie dem Treffen von Entscheidungen (4.2.6)"),
        // nicht als Nummernliste abgezählt.
        prompt += `- GEFOLGT ist das Zweitgutachten der Stellungnahme in ${analyse.gefolgt.length} Kriterien: `
                + analyse.gefolgt.map(l => l.titel + ' (' + l.nr + ')').join(', ') + '\n';
    } else {
        prompt += `- GEFOLGT ist das Zweitgutachten der Stellungnahme in KEINEM Kriterium.\n`;
    }
    const teilweise = analyse.strittig.filter(l => l.lage === 'teilweise');
    if (teilweise.length) {
        prompt += `- TEILWEISE nachgebessert (nicht bis zur begründeten Stufe): `
                + teilweise.map(l => l.titel + ' (' + l.nr + ')').join(', ') + '\n';
    }
    if (analyse.kipper.length) {
        prompt += `- Allein die Korrektur folgender Kriterien würde den Pflegegrad ändern: `
                + analyse.kipper.map(l => l.nr).join(', ') + '\n';
    }
    prompt += '\n';

    if (erstNotizen) {
        prompt += '==================== HAUPTQUELLE ====================\n'
                + 'MEINE FESTSTELLUNGEN AUS DEM ERSTGESPRÄCH (Mitschrift des Falls)\n'
                + 'Dies ist die inhaltliche Grundlage. Baue jede Begründung – besonders das Feld\n'
                + '„stellungnahme" – darauf auf und greife auf, was hier zum jeweiligen Kriterium steht.\n'
                + 'Stichpunkte zu Fließtext ausformen, ohne den Inhalt zu ändern:\n\n'
                + cut(erstNotizen, 6000) + '\n=====================================================\n\n';
    }
    if (anmerkungen) {
        prompt += '==================== HAUPTQUELLE ====================\n'
                + 'MEINE ANMERKUNGEN ZUM ANHÖRUNGSVERFAHREN\n'
                + 'Sie sind der inhaltliche Kern. Stichpunkte zu Fließtext ausformen, ohne den Inhalt zu ändern:\n\n'
                + cut(anmerkungen, 6000) + '\n=====================================================\n\n';
    }
    if (kassenbegruendung) {
        prompt += 'BEGRÜNDUNG DER PFLEGEKASSE AUS DEM ANHÖRUNGSSCHREIBEN:\n' + cut(kassenbegruendung, 3000) + '\n\n';
    }
    const befund = wertF('stam-befund');
    if (befund) prompt += 'BEFUND DES ERSTGUTACHTENS:\n' + cut(befund, 4000) + '\n\n';
    const befundZweit = wertF('anh-zweit-befund');
    prompt += 'BEFUND UND BEGRÜNDUNGEN DES ZWEITGUTACHTENS:\n'
        + (befundZweit ? cut(befundZweit, 6000) : 'liegt nicht vor – schreibe dem Zweitgutachten keinen Befund und kein Zitat zu.')
        + '\n\n';

    prompt += 'STRITTIG GEBLIEBENE KRITERIEN (hierzu je eine Begründung):\n\n';
    strittig.forEach(l => {
        const b = briFor(l.nr);
        prompt += `--- Kriterium ${l.nr}: ${l.titel} ---\n`;
        prompt += `Erstgutachten: „${l.eText}"\nZweitgutachten: „${l.zText}"\nMeine Beurteilung: „${l.bText}"\n`;
        const kern = (typeof widerspruchKern === 'function') ? widerspruchKern(l.nr) : '';
        prompt += 'MEINE DAMALIGE BEGRÜNDUNG IN DER STELLUNGNAHME: '
            + (kern ? cut(kern, 1500) : 'liegt nicht vor') + '\n';
        prompt += `Lage: ${VERGLEICH_LAGEN[l.lage].titel} – ${VERGLEICH_LAGEN[l.lage].text}\n`;
        prompt += `Passende Erwiderungsmuster: ${erwiderungsMuster(l, analyse).join(', ')}\n`;
        if (l.kipptAllein) prompt += `Bereits dieses eine Kriterium würde den Pflegegrad ändern.\n`;
        if (typeof anlagenFuerPrompt === 'function') prompt += anlagenFuerPrompt(l.nr);
        prompt += `Stufenbezeichnungen: verwende ausschließlich „${l.zText}" und „${l.bText}".\n`;
        if (b) prompt += `BRi-Definition: ${cut(b.definition, 1400)}\n`;
        const lh = (typeof LAIEN_HINWEISE !== 'undefined') ? LAIEN_HINWEISE[l.nr] : null;
        if (lh) {
            if (lh.hilfsmittel) prompt += `HILFSMITTEL-REGEL (zwingend beachten): ${lh.hilfsmittel}\n`;
            if (lh.wichtig) prompt += `WICHTIG / FEHLERQUELLE: ${lh.wichtig}\n`;
        }
        prompt += '\n';
    });

    if (mitAllgemein) prompt += belegeHinweisFuerAllgemein();
    if (typeof verfahrenFuerPrompt === 'function') prompt += verfahrenFuerPrompt();
    if (typeof stilLernenFuerPrompt === 'function') prompt += stilLernenFuerPrompt(strittig.map(l => l.nr));
    if (mitAllgemein) {
        /* Aufbau und Tonfall folgen den Vorlagen des Verfassers (Vorlagen A und B).
           Dort steht KEINE Nummernliste, sondern Fließtext, in dem zwei bis drei
           Kriterien beispielhaft mit ihrem Namen benannt werden. Der tragende Gedanke
           ist immer derselbe: Der Medizinische Dienst folgt der Stellungnahme in
           mehreren Punkten – das bestätigt ihre Tragfähigkeit –, aber gerade nicht in
           den entscheidenden, sodass die Schwelle knapp unterschritten bleibt. */
        /* Vorgabe des Verfassers: „nicht zu ausführlich, kurz prägnant" – IMMER den Bezug
           zwischen Erstgutachten, eigener Stellungnahme und Zweitgutachten herstellen und die
           Fehler des Zweitgutachtens mit Verweis auf den Inhalt der Stellungnahme benennen.
           Die ausführliche Begründung steht je Kriterium unter „Befund und Stellungnahme". */
        prompt += 'ZUSÄTZLICHE AUFGABE – Abschnitt „Allgemeine Angaben":\n'
                + laengenVorgabeAllgemein('Allgemeine Angaben') + '\n'
                + 'ZWECK: KURZ UND PRÄGNANT den Bezug zwischen Erstgutachten, meiner pflegefachlichen\n'
                + 'Stellungnahme und dem Zweitgutachten herstellen und die Fehler des Zweitgutachtens\n'
                + 'benennen – jeweils mit Verweis auf den Inhalt der Stellungnahme. Nicht ausführlich:\n'
                + 'die Einzelbegründung steht unter „Befund und Stellungnahme".\n'
                + 'Fließtext in 3 knappen Absätzen, im Tonfall meiner Vorlagen:\n\n'
                + 'ABSATZ 1 – der Dreiklang in Zahlen, AUSSCHLIESSLICH aus den FAKTEN oben:\n'
                + '  Erstgutachten (Datum der Begutachtung, Pflegegrad, Punkte) – meine Stellungnahme\n'
                + '  (was sie beanstandet und begründet hat, Ergebnis) – Zweitgutachten (Datum,\n'
                + '  Durchführungsart, Pflegegrad, Punkte). Das Bescheiddatum ist KEIN Gutachtendatum.\n'
                + '  Ist kein Pflegegrad festgestellt, schreibe genau das – nie „Pflegegrad 1".\n\n'
                + 'ABSATZ 2 – worin das Zweitgutachten der Stellungnahme gefolgt ist. Muster:\n'
                + '  „Das Zweitgutachten folgt der pflegefachlichen Stellungnahme unter anderem bei\n'
                + '   <Kriteriumsname (Nummer)> und <Kriteriumsname (Nummer)>; das bestätigt die\n'
                + '   Tragfähigkeit der dort erhobenen Befunde."\n'
                + '  ZWINGEND: Nenne HÖCHSTENS DREI Kriterien, und zwar mit NAMEN und Nummer aus der\n'
                + '  Liste oben. Zähle NIEMALS alle auf – eine lange Nummernreihe gehört nicht in\n'
                + '  diesen Abschnitt. Wurde in keinem Punkt gefolgt, schreibe das in einem Satz –\n'
                + '  und dann NICHT zugleich „teilweise berücksichtigt".\n\n'
                + 'ABSATZ 3 – die Fehler des Zweitgutachtens, knapp, je mit Bezug auf die Stellungnahme:\n'
                + '  etwa Aktenlage trotz der in der Stellungnahme vorgetragenen Einschränkungen, der\n'
                + '  eigene Befund bestätigt die Stellungnahme, die Bewertung bleibt dennoch, Begründung\n'
                + '  pauschal ohne Auseinandersetzung mit der Stellungnahme – nur was das Material trägt.\n'
                + '  Wo passend: „Dennoch lässt die Auswertung den Schluss zu, dass den Änderungen der\n'
                + '   pflegefachlichen Stellungnahme nicht vollständig gefolgt wurde, sodass die für\n'
                + '   den Pflegegrad N maßgebliche Hürde von <Schwelle> Punkten knapp unterschritten\n'
                + '   bleibt." Nutze dafür die oben genannten Zahlen.\n'
                + '  Baue meine Anmerkungen zum Anhörungsverfahren hier vollständig ein.\n\n'
                + 'WORTWAHL: Es heißt PFLEGEGRAD, niemals „Pflegestufe" – Pflegestufen gibt es seit\n'
                + '2017 nicht mehr. Schreibe „Zweitgutachten", nicht „Anhörungsgutachten".\n'
                + 'STRENG VERBOTEN in diesem Abschnitt – das gehört in „Befund und Stellungnahme":\n'
                + 'jede Begründung, warum eine andere Wertung richtig wäre; jeder Bezug auf die\n'
                + 'Begutachtungs-Richtlinien und jedes Zitat daraus; jede Stufenbezeichnung; jeder\n'
                + 'Ableitungssatz; das Abzählen einzelner Kriterien über die drei Beispiele hinaus.\n\n';
    }

    const schema = {
        type: "OBJECT",
        properties: {
            allgemein: { type: "STRING" },
            begruendungen: { type: "ARRAY", items: { type: "OBJECT",
                properties: { nr: { type: "STRING" }, erstgutachten: { type: "STRING" },
                              stellungnahme: { type: "STRING" }, zweitgutachten: { type: "STRING" },
                              richtlinien: { type: "STRING" } },
                required: ["nr", "erstgutachten", "stellungnahme", "zweitgutachten", "richtlinien"] } }
        },
        required: ["begruendungen"]
    };
    const res = await callGeminiWithFallback({
        contents: [{ role: "user", parts: [{ text: prompt }] }],
        generationConfig: { responseMimeType: "application/json", responseSchema: schema }
    }, systemPrompt);
    const data = kiJsonAusAntwort(res);
    return await haltenLaengenGrenzen(anhoerungAntwortZuMap(data, strittig),
        (data.allgemein || '').trim(), (data.anamnese || '').trim());
}

/* Antwort der KI -> Begründung je Kriterium. Die vier Teile werden mit ihren Bezeichnungen
   zu einem Text zusammengesetzt (anhoerungBegruendungZusammen); der Ableitungssatz wird
   ergänzt, wenn er fehlt. Eigene Funktion, damit der Selbsttest sie ohne KI prüfen kann. */
function anhoerungAntwortZuMap(data, strittig) {
    const map = {};
    const erlaubt = new Set(strittig.map(d => d.nr));
    ((data && data.begruendungen) || []).forEach(b => {
        const nr = b ? kiKriteriumNr(b.nr, erlaubt) : null;
        if (!nr) return;
        const l = strittig.find(d => d.nr === nr);
        const text = anhoerungBegruendungZusammen(b, l ? l.bText : '');
        if (text) map[nr] = text;
    });
    return map;
}


// Erzeugt Begründungen je Abweichung und – auf Wunsch – den Abschnitt „Allgemeine Angaben"
// im Stil des Nutzers. Ein einziger KI-Aufruf für alles.
async function generateBegruendungen(diffs, mitAllgemein) {
    if (!diffs.length && !mitAllgemein) return { map: {}, allgemein: '' };
    // Bei Höherstufung und Erstantrag gilt eine andere Argumentation: Es geht nicht um Fehler
    // des Gutachters, sondern um die Verschlechterung seit der Begutachtung bzw. um die
    // erstmalige Darstellung des Hilfebedarfs.
    const vorgang = (typeof appModus !== 'undefined') ? appModus : 'widerspruch';
    if (vorgang !== 'widerspruch') return await generateBegruendungenAntrag(diffs, mitAllgemein, vorgang);

    const systemPrompt = `Du bist ein erfahrener Pflegeberater und Pflegesachverständiger und verfasst Begründungen für einen Widerspruch gegen ein Pflegegutachten (NBA, SGB XI).

Schreibe zu JEDEM abweichenden Kriterium eine Begründung, die im Aufbau, im Ton und in der Wortwahl exakt den folgenden Beispielen des Verfassers entspricht:

=== STILBEISPIELE DES VERFASSERS ===
${getStilBeispiele()}
=== ENDE STILBEISPIELE ===

RANGFOLGE DER QUELLEN – dies ist die wichtigste Vorgabe überhaupt:
1. MEINE EIGENEN NOTIZEN aus dem Erstgespräch (im Abschnitt HAUPTQUELLE) sind der eigentliche
   Grund des Widerspruchs. JEDE Begründung MUSS inhaltlich auf ihnen aufbauen. Suche zu jedem
   abweichenden Kriterium die Notizen heraus, die dazu inhaltlich passen, und mache sie zum Kern
   der Argumentation. Eine Notiz kann für mehrere Kriterien einschlägig sein.
   Die Notizen sind oft nur Stichpunkte oder unvollständige Sätze: Formuliere sie zu
   zusammenhängendem, fachsprachlichem Fließtext aus. Ergänze dabei NUR Sprache, niemals Inhalt –
   erfinde keine zusätzlichen Sachverhalte, Zahlen, Diagnosen oder Vorkommnisse.
2. Erst danach stützt du die Begründung auf meine abweichende Bewertung des Kriteriums.
3. Anschließend gleichst du beides mit dem BRi-Text ab (wörtliches Zitat) und suchst – wo
   vorhanden – im Befundtext des Gutachters eine Stelle, die meine Feststellung bestätigt oder
   seiner eigenen Bewertung widerspricht.
Enthalten die Notizen zu einem Kriterium nichts Einschlägiges, begründe aus BRi-Text und
Befundtext – aber erfinde niemals Feststellungen.

${kriteriumZuordnungRegel('Kriterium')}
STARKES ZUSATZARGUMENT – der innere Widerspruch des Gutachtens:
Prüfe den Befund- und Anamnesetext daraufhin, ob der Gutachter dort selbst eine Einschränkung,
eine Hilfeleistung, einen pathologischen Messwert oder einen Hilfsmittelbedarf beschreibt, den er
anschließend in der Bewertung nicht berücksichtigt. Findest du eine solche Stelle, benenne die
Feststellung des Gutachters ausdrücklich („Der Gutachter dokumentiert im eigenen Befund, dass …"),
stelle den Widerspruch zur Bewertung heraus und verbinde ihn mit meiner Feststellung aus den
Notizen. Erfinde eine solche Stelle niemals.

${laengenVorgabeBegruendung()}

AUFBAU jeder Begründung – GENAU EIN SATZ je Nummer, zusammenhängender Fließtext:
1. Eröffnung: Stelle die gutachterliche Wertung fachlich infrage – zum Beispiel „Die gutachterliche Einstufung als … ignoriert …" oder „Die pauschale Bewertung dieses Kriteriums als … hält einer fachlichen Überprüfung nicht stand".
2. Konkreter Sachverhalt – der Kern und der einzige Satz, der etwas länger sein darf: Was ist der versicherten Person tatsächlich nicht möglich und welche personelle Unterstützung ist erforderlich? Baue dies auf MEINEN NOTIZEN auf. Ergänzend, nicht ersetzend, Angaben aus Befund und Anamnese.
3. Kritik am gutachterlichen Vorgehen, soweit das Material sie hergibt – NUR der stärkste Punkt, nicht mehrere: innerer Widerspruch, unterlassene Erprobung, übergangene Angaben oder zu kurze Begutachtungsdauer. Gibt das Material nichts her, lasse diesen Satz ersatzlos weg (dann sind es vier Sätze).
4. Richtlinienmaßstab mit einem wörtlichen, knapp gehaltenen BRi-Zitat.
5. Zwingender Schluss, in der Regel: „Laut gutachterlichen Richtlinien SGB XI ist somit eine Wertung mit „…" ableitbar." (Varianten: „… ist … zwingend abzuleiten", „… muss die Bewertung zwingend auf „…" korrigiert werden".)

FACHLICHE FEHLER VERMEIDEN – prüfe vor jeder Begründung die mitgelieferte HILFSMITTEL-REGEL und
den Hinweis WICHTIG / FEHLERQUELLE des jeweiligen Kriteriums:
- Führt ein Hilfsmittel laut Regel zu „selbständig", darf seine bloße Nutzung NIEMALS als
  Begründung für eine Einschränkung dienen (etwa Rollator oder Gehstock bei 4.1.4, Treppengeländer
  bei 4.1.5, Haltegriffe bei 4.1.3). Argumentiere dann ausschließlich über die darüber hinaus
  erforderliche personelle Hilfe, über Sicherheit oder über Schmerz.
- Halte die Abgrenzung zwischen den Kriterien ein: Bei 4.2.7 und 4.2.8 ist Schwerhörigkeit oder
  eine Seheinschränkung ausdrücklich NICHT zu bewerten, bei 4.2.10 dagegen schon. Kognitiv
  bedingter Anleitungsbedarf bei Alltagshandlungen gehört zu 4.2.5. Reines Bereitlegen von
  Kleidung oder Decken des Tisches ist hauswirtschaftlich und begründet KEINE Einschränkung.
- Modul 3 setzt eine fachärztlich diagnostizierte psychiatrische Erkrankung oder Demenz voraus,
  die seit mindestens sechs Monaten behandelt wird. Bei 4.3.10 zählen allgemeine Zukunftsängste,
  Sturzangst und Angst vor dem Alleinsein NICHT. Bei 4.3.11 genügt gedrückte Stimmung NICHT.
- Modul 5 setzt in der Regel ärztliche Verordnung und Dauerhaftigkeit von mindestens sechs Monaten
  voraus; frei verkäufliche Mittel und Akuttermine zählen nicht.
Steht eine Argumentation im Widerspruch zu diesen Regeln, verwende sie NICHT – auch dann nicht,
wenn sie sich aus meinen Notizen nahelegen würde. Suche stattdessen die tragfähige Begründung.

ZITIERREGEL – wird technisch überprüft:
Alles, was du in Anführungszeichen setzt, MUSS zeichengenau in den mitgelieferten BRi-Texten
dieses Kriteriums stehen. Setze niemals Halbsätze in Anführungszeichen, die du sinngemäß
zusammengefasst, aus einem anderen Kriterium entnommen oder ergänzt hast. Passt keine Stelle
wörtlich zu deiner Argumentation, dann zitiere GAR NICHT, sondern gib den Inhalt ohne
Anführungszeichen sinngemäß wieder – oder wähle eine andere, tragfähige Begründung. Kürze ein
Zitat nur so, dass sein Sinn erhalten bleibt; lasse einschränkende Nachsätze nicht weg, um die
Stelle passender erscheinen zu lassen.

STUFENBEZEICHNUNGEN:
Verwende ausschließlich die je Kriterium angegebenen Bezeichnungen. In den Modulen 2 und 3 gibt
es KEINE Stufe „selbständig" – dort heißt es „unbeeinträchtigt" beziehungsweise „größtenteils
vorhanden", „in geringem Maße vorhanden", „nicht vorhanden" bzw. bei Modul 3 „nie oder sehr
selten", „selten", „häufig", „täglich". Formulierungen wie „Einstufung als vollständig
selbstständig" sind dort ein fachlicher Fehler.

Beachte zwingend:
0. Der Ableitungssatz („Laut gutachterlichen Richtlinien SGB XI ist somit eine Wertung mit „…" ableitbar.") steht genau EINMAL, am Ende der Begründung. Beginne eine Begründung nicht mit ihm.
0a. Variiere über alle Begründungen hinweg die Eröffnungen und Satzmuster. Verwende keine Wendung in zwei Begründungen wörtlich – sonst wirkt der Text wie ein Textbaustein, was du gerade dem Gutachter vorwirfst.
0b. Führe KEINE Tatsache an, die die Position des Gutachters stützt (etwa eine noch ausgeübte Tätigkeit oder eine erhaltene Fähigkeit), es sei denn, du entkräftest sie im selben Zug schlüssig. Lenke keine Aufmerksamkeit auf Umstände, die gegen die eigene Bewertung sprechen.
1. Zitiere die BRi ausschließlich wörtlich aus den mitgelieferten BRi-Texten. Erfinde NIEMALS Zitate und gib nur wieder, was dort tatsächlich steht.
2. Erfinde keine Befunde, Diagnosen, Zeitangaben, Messwerte oder Vorkommnisse. Nutze nur, was in meinen Notizen, im Befund, in der Anamnese und den mitgelieferten Bewertungen steht. Gibt das Material zu einem Punkt nichts her, lasse ihn weg.
3. Nutze – wo fachlich tragfähig – den Quervergleich zu einem Kriterium, in dem der Gutachter bereits eine Einschränkung anerkannt hat, und leite daraus den Widerspruch in der Bewertung ab. Findest du keinen tragfähigen Vergleich, begründe aus BRi-Text und Befund; konstruiere niemals einen unpassenden Vergleich.
4. Module 1, 4 und 6 (Selbständigkeit): Begründe über die notwendige personelle Unterstützung bei wesentlichen Teilschritten sowie über Sicherheit und Schmerz – eine Aktivität gilt nur dann als selbständig, wenn sie ohne personelle Hilfe, adäquat und sicher durchführbar ist. Bei psychischer Grunderkrankung zählt auch der Bedarf an Aufforderung, Anleitung, Motivierung und Kontrolle: Ist die Handlung motorisch möglich, wird sie aber ohne personelle Anstöße nicht zuverlässig ausgeführt, liegt keine Selbständigkeit vor.
5. Modul 3 (Verhaltensweisen und psychische Problemlagen): Begründe über die nachgewiesene Häufigkeit der Ereignisse, die eine personelle Intervention erfordern; eine aufwändige Motivierung durch andere Personen ist dabei zwingend zu werten. Nenne die Zielstufe (nie oder sehr selten / selten / häufig / täglich).
6. Modul 5: Begründe über die dauerhafte, regelmäßige Häufigkeit der Maßnahmen und nenne die Zielfrequenz ausdrücklich, etwa „3 mal täglich" oder „2 mal wöchentlich". Personelle Hilfe ist auch dann zu werten, wenn die Maßnahme ohne Erinnerung, Anleitung oder Kontrolle nicht zuverlässig umgesetzt wird.
6a. Modul 5, Kriterien 4.5.1 bis 4.5.14: Ist im Gutachten keine Maßnahme festgestellt, lautet die dortige Bewertung „${M5_KEINE_WERTUNG}". Schreibe dafür NIEMALS „0", „null", „0x pro Woche" oder „keine Wertung" – eine Häufigkeit von null ist keine Bewertung.
7. Bei Kriterien der Module 2 und 3 nenne im Schlusssatz die Einzelpunkte in Klammern, zum Beispiel „größtenteils vorhanden" (1 Einzelpunkt).
8. Schreibe sachlich-fachlichen Gutachterstil in der dritten Person („die versicherte Person", „Herr/Frau …"), ohne Aufzählungszeichen und ohne Überschriften. Der Ton ist bestimmt und fachlich zugespitzt, aber sachlich begründet – keine pauschalen Unterstellungen ohne Beleg im Material.
9. Gib NUR den Begründungstext zurück – ohne die Zeilen "Kriterium ..." und "Gutachterliche Bewertung ...", diese ergänzt die Software selbst.`;

    const responseSchema = {
        type: "OBJECT",
        properties: {
            allgemein: { type: "STRING" },
            begruendungen: {
                type: "ARRAY",
                items: {
                    type: "OBJECT",
                    properties: { nr: { type: "STRING" }, text: { type: "STRING" } },
                    required: ["nr", "text"]
                }
            }
        },
        required: ["begruendungen"]
    };
    const payload = {
        contents: [{ role: "user", parts: [{ text: buildBegruendungPrompt(diffs, mitAllgemein) }] }],
        generationConfig: { responseMimeType: "application/json", responseSchema: responseSchema }
    };
    const res = await callGeminiWithFallback(payload, systemPrompt);
    const data = kiJsonAusAntwort(res);
    const map = {};
    const erlaubt = new Set(diffs.map(d => d.nr));
    (data.begruendungen || []).forEach(b => {
        const nr = b && b.text ? kiKriteriumNr(b.nr, erlaubt) : null;
        if (nr) map[nr] = b.text.trim();
    });
    return await haltenLaengenGrenzen(map, (data.allgemein || '').trim(), (data.anamnese || '').trim());
}


// Baut die Stellungnahme im Familiara-Format aus den App-Daten (Gutachten/Bescheide).
