// Teil des Pflegegradassistenten für Berater. Diese Datei wurde aus der frueheren
// Einzeldatei index.html herausgeloest; der Inhalt ist unveraendert.
const LOCAL_SERVER_URL = "http://127.0.0.1:8765";
let lastServerReachable = false; // wurde der lokale Server beim letzten Versuch erreicht?
async function tryLocalExtract(base64Data, mimeType) {
    // 1) Schnelle Erreichbarkeitsprüfung (max 2,5s) – verhindert Hängen, wenn der Server aus ist.
    lastServerReachable = false;
    try {
        const pc = new AbortController();
        const pt = setTimeout(() => pc.abort(), 2500);
        const pr = await fetch(LOCAL_SERVER_URL + "/ping", { signal: pc.signal, cache: "no-store" });
        clearTimeout(pt);
        if (!pr.ok) return null;
        lastServerReachable = true;
    } catch (e) {
        console.info("Lokaler Server nicht erreichbar – Direktweg an Gemini.", e && e.message);
        return null;
    }
    // 2) Eigentliche Extraktion (großzügiges Zeitlimit – gescannte PDFs brauchen OCR-Zeit).
    try {
        const controller = new AbortController();
        const timer = setTimeout(() => controller.abort(), 180000);
        const resp = await fetch(LOCAL_SERVER_URL + "/extract", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ data: base64Data, mime: mimeType }),
            signal: controller.signal
        });
        clearTimeout(timer);
        if (!resp.ok) return null;
        const json = await resp.json();
        return (json && json.ok) ? json : null;
    } catch (e) {
        console.info("Lokale Extraktion fehlgeschlagen – Direktweg an Gemini.", e && e.message);
        return null;
    }
}

// Deckt der lokal ausgelesene Text das GANZE Dokument ab?
//
// Anlass: Ein Medicproof-Gutachten kam als Bescheid mit getipptem Deckblatt und
// gescanntem Gutachten dahinter. Der lokale Server lieferte 4.380 Zeichen – alle
// vom Deckblatt, keine einzige Bewertungstabelle. Weil "Text vorhanden" damals
// genügte, wurde nur dieser Text an die KI geschickt und das Gutachten selbst
// nie gelesen. Ergebnis: Es wurde nichts ausgelesen und nichts eingetragen.
//
// Der Text ersetzt das Dokument deshalb nur, wenn alles drei stimmt:
//   1. Keine Seite blieb ohne Text.
//   2. Keine Seite musste ueber die Texterkennung gelesen werden. In erkanntem Text
//      sind die ANKREUZUNGEN unzuverlaessig: Aus einer Zeile wird "Umsetzen [0X] O1
//      O2 O3", eine andere zerfaellt ganz ("5.1.4 Fortb halb d / Alt fochgusgen mern
//      es oo"). Fuer Namen und Fliesstext taugt der Text, fuer die Bewertungstabellen
//      nicht - die sind nur im Bild sicher zu lesen.
//   3. Die Kriteriumsnummern stehen wirklich darin. Ein Gutachten hat 65; unter 20
//      ist es kein Gutachtentext, sondern bestenfalls ein Deckblatt.
function textDecktDokumentAb(local) {
    if (!local || !local.ok || !local.text || local.text.trim().length <= 40) return false;
    if ((local.emptyPageCount || 0) > 0) return false;
    if ((local.ocrPageCount || 0) > 0) return false;
    return (local.text.match(/\b[45]\.[1-6]\.\d{1,2}\b/g) || []).length >= 20;
}

// Diagnosen vom nicht-diagnostischen Rest trennen. Die lokale Auslese liest manchmal über das
// Diagnosen-Kapitel hinaus und fängt Überschriften und die Modul-Zusammenfassung mit ein
// (gemeldet: „Einschränkungen fanden sich:", „im Modul 2 … mit 3,75 gewichteten Punkten"). Das
// sind KEINE Diagnosen. Ab der ersten solchen Zeile wird abgeschnitten (danach kommt nur noch
// die Zusammenfassung); leere Zeilen fallen weg. Nur Anzeige – die Rechnung bleibt unberührt.
function diagnosenBereinigen(liste) {
    if (!Array.isArray(liste)) return [];
    const istZusammenfassung = t => /einschr[aä]nkungen\s+fanden\s+sich|gewichtete[rn]?\s+punkt|(?:^|[,;]\s*)im\s+modul\s+\d/i.test(t || '');
    // Satzfragmente sind KEINE Diagnosen (Regel 78). Gemeldet nach KI-Abbruch und lokaler
    // Vorab-Füllung: „n wurden Antriebsminderung bei rezidivierende depressive Störung mit"
    // (ein zerrissener Satz, beginnt klein) und „… Generalisierte Angststörung genannt" (ein
    // narrativer Rest). Eine echte Diagnose beginnt groß und endet nicht auf einem Erzählverb.
    // Lieber eine Lücke als eine geratene Angabe (Regeln 35, 45, 66); der Hinweis sagt ohnehin,
    // anhand der PDF zu prüfen. Fragmente werden übersprungen (nicht abgeschnitten – echte
    // Diagnosen können danach noch folgen), die Zusammenfassung beendet die Liste.
    const istFragment = t => /^[a-zäöüß]/.test((t || '').trim())
        || /\b(genannt|festgestellt|beschrieben|angegeben|berichtet)\.?\s*$/i.test(t || '');
    const out = [];
    for (const d of liste) {
        const t = (d && d.text) || '';
        if (istZusammenfassung(t)) break;
        if (!t.trim()) continue;
        if ((!d.icd || !String(d.icd).trim()) && istFragment(t)) continue;
        out.push(d);
    }
    return out;
}

// Lokal ausgelesene Stammdaten/Diagnosen/Texte (vom Server) ins Datenformat der App bringen.
function localMetaToData(local) {
    const m = (local && local.meta) ? local.meta : {};
    // Unplausible Angaben NICHT vorab eintragen (Regel 78). Die lokale Vorab-Füllung greift nur,
    // wenn die KI ausfiel – dann steht Müll aus dem Briefkopf im Namen („Frau Vorgangsnummer
    // Anja") oder in der Versicherungs-Nr. („Hinweis"). Lieber ein leeres Feld, das der Berater
    // aus der PDF füllt, als eine geratene Angabe, die in jeden Schriftsatz wandert.
    const name = m.betreffend || '';
    const nameOk = !(typeof nameUnplausibel === 'function' && nameUnplausibel(name).length);
    const vn = m.versnr || '';
    const vnOk = /\d/.test(vn);   // eine Versicherungsnummer enthält immer Ziffern
    return {
        stam_betreffend: nameOk ? name : '',
        stam_geboren: m.geboren || '',
        stam_kasse: m.kasse || '',
        stam_versnr: vnOk ? vn : '',
        stam_bescheid: m.bescheid || '',
        stam_antrag: m.antrag || '',
        stam_organisation: m.organisation || '',
        stam_begutachtung: m.begutachtung || '',
        stam_pg_manual: m.pg || '',
        stam_pts_manual: m.pts || '',
        anamnese: m.anamnese || '',
        befund: m.befund || '',
        diagnoses: diagnosenBereinigen(m.diagnoses)
    };
}

// Stufe 3: koordinatengenau lokal ausgelesene Werte (vom Server) in das values_orig-Format
// der App umwandeln. Diese haben Vorrang vor der KI-Schätzung der Einzelkriterien.
/* ZWEI QUELLEN JE KRITERIUM: koordinatengenaue Lesung des lokalen Servers und Lesung der KI.
   Gemeldet war das Kernproblem der Übertragung: Ein Lesefehler sah in der Prüfansicht aus wie
   ein sicher gelesener Wert. Jetzt wird verglichen:
     beide      – beide Quellen sagen dasselbe (gesichert)
     konflikt   – die Quellen widersprechen sich (muss geprüft werden)
     lokal / ki – nur eine Quelle hat einen Wert
     fehlt      – keine Quelle hat das Kriterium gefunden (früher still eine 0)
   Rückgabe: { werte: [values_orig-Einträge], quellen: { "4.1.1": {...} } } */
function werteVergleich(lokal, kiListe) {
    const kiMap = {};
    (kiListe || []).forEach(v => { if (v && v.id != null) kiMap[v.id] = v; });
    const quellen = {};
    const werte = [];
    ITEMS.forEach(i => {
        if (!i.m || !i.nr) return;
        const m5 = (i.m === 5 && i.group !== 'D');
        const l = lokal ? lokal[i.nr] : null;
        const k = kiMap[i.id];
        const grenze = v => Math.max(0, Math.min((i.opts ? i.opts.length : 1) - 1, Number(v)));
        const lWert = !l ? null : (m5
            ? ((l.count == null && l.period == null) ? null : { count: Number(l.count) || 0, period: l.period || 'W' })
            : (l.idx == null ? null : grenze(l.idx)));
        const kWert = !k ? null : (m5
            ? ((k.val_obj_count === undefined && k.val_obj_period === undefined) ? null
               : { count: Number(k.val_obj_count) || 0, period: k.val_obj_period || 'W' })
            : (k.val_num === undefined || k.val_num === null ? null : grenze(k.val_num)));
        const gleich = (a, b) => (a == null || b == null) ? false
            : (m5 ? (a.count === b.count && a.period === b.period) : a === b);
        const sicher = l ? (l.sicher !== false) : false;
        const grund = l ? (l.grund || '') : '';
        // Bei einem Konflikt gilt die koordinatengenaue Lesung – sie hat die Markierung auf dem
        // Blatt GEMESSEN, die KI schätzt sie im Bild. Gemeldet (4.1.1/4.1.4, Text-PDF): Der Leser
        // hatte die richtige Spalte, war aber als „unsicher: mehrere Kreuze" markiert (die leeren
        // ○-Kreise werden mitgezählt) – und die App nahm trotzdem den falschen KI-Wert.
        // „mehrere"/„unvollstaendig"/„zahl" sagen nichts über die GEWÄHLTE Spalte; nur „abstand"
        // und „heuristik" sind echte Positions-Unsicherheiten – NUR dann gibt die lokale Lesung
        // dem KI-Wert nach. Der Konflikt bleibt in jedem Fall markiert (Melder/Prüfansicht, Regel 70).
        const posUnsicher = /abstand|heuristik/.test(grund);
        let status, wert;
        if (lWert !== null && kWert !== null) {
            if (gleich(lWert, kWert)) { status = 'beide'; wert = lWert; }
            else {
                status = 'konflikt';
                // In Modul 5 ist die Häufigkeit eine ZAHL in der Spalte „Häufigkeit". Liest der
                // koordinatengenaue Leser dort 0 (= keine Zahl gefunden) und die KI eine echte
                // Häufigkeit, hat der Leser die Zahl verfehlt – dann gilt die KI. Gemeldet:
                // 4.5.1 „Tabelle: 0 pro Woche, KI: 1 pro Woche" und 4.5.7 „Tabelle: 0 pro Woche,
                // KI: 2 pro Tag", in der PDF stehen 1 bzw. 2. Eine gelesene 0 ist dort kein
                // gemessener Wert, sondern „nichts gefunden" – analog zur Positions-Unsicherheit
                // bei den Spaltenmodulen. Umgekehrt (lokal zählt eine Zahl, KI 0) bleibt die
                // gemessene Zahl. Sonst (beide tragen eine Zahl) wie bei den Spaltenmodulen.
                if (m5 && lWert.count === 0 && kWert.count > 0) wert = kWert;
                else if (m5 && kWert.count === 0 && lWert.count > 0) wert = lWert;
                else wert = (sicher || !posUnsicher) ? lWert : kWert;
            }
        } else if (lWert !== null) { status = 'lokal'; wert = lWert; }
        else if (kWert !== null) { status = 'ki'; wert = kWert; }
        else { status = 'fehlt'; wert = null; }
        quellen[i.nr] = { id: i.id, status: status, sicher: sicher, grund: grund,
                          seite: l ? l.seite : null, y: l ? l.y : null, lokal: lWert, ki: kWert };
        if (wert === null) return;
        if (m5) werte.push({ id: i.id, val_obj_count: wert.count, val_obj_period: wert.period });
        else werte.push({ id: i.id, val_num: wert });
    });
    return { werte: werte, quellen: quellen };
}

// Lesbare Fassung eines Wertes für die Prüfansicht
function wertText(item, wert) {
    if (wert === null || wert === undefined) return '–';
    if (item.m === 5 && item.group !== 'D') {
        const p = { D: 'pro Tag', W: 'pro Woche', M: 'pro Monat' }[wert.period] || '';
        return (wert.count || 0) + ' ' + p;
    }
    const o = item.opts ? item.opts[wert] : null;
    return o ? ((typeof expandLabel === 'function') ? expandLabel(o) : o) : String(wert);
}

// Zählt, was zu prüfen ist – Grundlage der Kopfzeile und des Filters
function quellenBilanz(quellen) {
    const b = { gesamt: 0, beide: 0, konflikt: 0, lokal: 0, ki: 0, fehlt: 0, unsicher: 0, korrigiert: 0 };
    Object.keys(quellen || {}).forEach(nr => {
        const q = quellen[nr];
        b.gesamt++;
        b[q.status] = (b[q.status] || 0) + 1;
        // Unsicher ist alles, was nur EINE Quelle hat, beim Lesen Zweifel hinterließ oder in
        // einem Modul steht, dessen Summe von der gedruckten abweicht (Regel 77).
        if (q.status !== 'fehlt' && q.status !== 'korrigiert' && q.status !== 'beide' && (!q.sicher || q.summeStrittig)) b.unsicher++;
        if (q.status === 'lokal' || q.status === 'ki') b.nurEine = (b.nurEine || 0) + 1;
    });
    b.gelesen = b.gesamt - b.fehlt;
    b.zuPruefen = b.konflikt + b.fehlt + b.unsicher;
    return b;
}

// Muss dieses Kriterium geprüft werden?
function quelleZuPruefen(q) {
    if (!q) return false;
    if (q.status === 'konflikt' || q.status === 'fehlt') return true;
    // Modulsumme weicht von der gedruckten „Summe der Einzelpunkte" ab (Regel 77): Dann ist
    // in diesem Modul mindestens eine Zeile falsch gelesen – alle gelten als zu prüfen.
    if (q.summeStrittig) return true;
    if (q.status === 'beide' || q.status === 'korrigiert') return false;
    return !q.sicher;
}

const QUELLE_TEXT = {
    beide: { kurz: '✓ beide Quellen', farbe: 'var(--green)' },
    konflikt: { kurz: '⚠ Quellen widersprechen sich', farbe: 'var(--red)' },
    lokal: { kurz: 'aus der Tabelle gelesen', farbe: 'var(--text-muted)' },
    ki: { kurz: 'von der KI gelesen', farbe: 'var(--text-muted)' },
    fehlt: { kurz: '⚠ nicht gefunden', farbe: 'var(--red)' },
    korrigiert: { kurz: '✎ von Ihnen gesetzt', farbe: 'var(--accent)' }
};
const QUELLE_GRUND = {
    mehrere: 'mehrere Kreuze in der Zeile',
    keine: 'kein Kreuz erkannt',
    unvollstaendig: 'in der Zeile fehlt ein Kästchen',
    abstand: 'Kreuz passt zu keiner Spalte',
    heuristik: 'nur über eine Notlösung erkannt',
    zahl: 'Häufigkeit nicht lesbar',
    spalte: 'Spalte unklar'
};

// Die Zeile in der Prüfansicht: Herkunft, Sicherheit, beide Vorschläge bei Streit
function quelleHinweisHtml(item, q) {
    if (!q) return '';
    const t = QUELLE_TEXT[q.status] || QUELLE_TEXT.lokal;
    const teile = [];
    // Modulsumme weicht ab (Regel 77): laut und vor der Herkunft, damit der Berater sofort
    // sieht, dass dieser Wert NICHT belastbar gelesen wurde – auch wenn „von der KI gelesen".
    if (q.summeStrittig && q.status !== 'korrigiert') {
        const si = q.summeInfo || {};
        const zahlen = (si.ausKriterien != null && si.laut != null)
            ? ' (gelesen ' + Math.round(si.ausKriterien) + ', laut Gutachten ' + Math.round(si.laut) + ')' : '';
        teile.push('<span style="color:var(--red)">⚠ Modulsumme weicht ab' + zahlen + ' – bitte prüfen</span>');
        teile.push('<span style="color:var(--text-muted)">' + escapeHtml(t.kurz) + '</span>');
    } else {
        teile.push(`<span style="color:${t.farbe}">${escapeHtml(t.kurz)}</span>`);
    }
    if (q.status === 'konflikt') {
        teile.push('Tabelle: „' + escapeHtml(wertText(item, q.lokal)) + '“, KI: „' + escapeHtml(wertText(item, q.ki)) + '“');
    }
    if (q.status !== 'fehlt' && q.status !== 'korrigiert' && !q.sicher && q.grund && QUELLE_GRUND[q.grund]) {
        // Bestätigt die KI eine unsichere Tabellenlesung, gehört beides in den Hinweis
        teile.push(escapeHtml(q.status === 'beide' ? 'Tabelle unsicher (' + QUELLE_GRUND[q.grund] + '), von der KI bestätigt'
                                         : QUELLE_GRUND[q.grund]));
    }
    if (q.seite) teile.push('Seite ' + q.seite);
    return `<div class="rev-quelle">${teile.join(' · ')}</div>`;
}

function serverValuesToValuesOrig(sv) {
    const arr = [];
    ITEMS.forEach(i => {
        if (!i.nr) return;
        const v = sv[i.nr];
        if (!v) return;
        if (i.m === 5 && i.group !== 'D') {
            arr.push({ id: i.id, val_obj_count: (v.count != null ? v.count : 0), val_obj_period: (v.period || 'W') });
        } else if (i.opts) {
            let idx = (v.idx != null ? v.idx : 0);
            if (idx < 0) idx = 0;
            if (idx > i.opts.length - 1) idx = i.opts.length - 1;
            arr.push({ id: i.id, val_num: idx });
        }
    });
    return arr;
}

// AI PDF / IMAGE GUTACHTEN PARSER (WITH SYSTEMATIC LOKALISIERUNG FOR SPECIFIED SECTIONS)
// Online gehostet (z.B. GitHub Pages) = NICHT vom lokalen Server (127.0.0.1) ausgeliefert.
// Dann ist der lokale OCR-Server nicht erreichbar und das Einlesen läuft über Google.
function isOnlineHosted() {
    const h = location.hostname;
    return (location.protocol === 'http:' || location.protocol === 'https:') && h !== '127.0.0.1' && h !== 'localhost';
}

// Ziel des naechsten Imports: 'orig' = Vorgutachten (Regelfall),
// 'zweit' = Anhoerungsgutachten aus dem Anhoerungsverfahren.
let importZiel = 'orig';

async function aiReadGutachten(event, ziel) {
    const file = event.target.files[0];
    if (!file) return;
    importZiel = (ziel === 'zweit') ? 'zweit' : 'orig';
    const istZweit = (importZiel === 'zweit');

    showOverlay(istZweit ? "KI liest das Anhoerungsgutachten aus..." : "KI liest Gutachten aus...",
                "Datei wird vorbereitet");

    const reader = new FileReader();
    reader.onerror = () => {
        hideOverlay();
        showToast("Die Datei konnte nicht gelesen werden.", "error");
        event.target.value = '';
    };
    reader.onload = async () => {
        try {
            updateOverlay("Inhalt an Gemini übergeben...", 30);
            const base64Data = reader.result.split(',')[1];
            const mimeType = file.type;
            // Für die gezielte Bild-Nachfrage (Stufe 3) die Datei merken, damit strittige
            // Module später erneut aus dem Bild gelesen werden können.
            letzterUpload = { base64: base64Data, mime: mimeType };

            const systemPrompt = `Du bist ein hochqualifizierter KI-Assistent für das deutsche Pflegerecht (SGB XI) und das Neue Begutachtungsassessment (NBA).
            Deine Aufgabe ist es, aus dem übermittelten Dokument (Pflegegutachten des MD, MEDICPROOF etc.) alle relevanten Stammdaten, ICD-10 Diagnosen, Anamnesedaten, Befunddaten sowie die exakten Modulbewertungen des VORGUTACHTENS (Originalgutachten) zu extrahieren.

            EXAKTE LOKALISIERUNGS- UND EXTRAKTIONSREGELN FÜR DIE STAMMDATEN:
            1. Name (stam_betreffend): IMMER im Format "Herr Vorname Nachname" bzw. "Frau Vorname Nachname" (Anrede + Vorname + Nachname). Die Anrede (Herr/Frau) aus dem Adress-/Briefkopf übernehmen (z.B. "Herrn Max Mustermann" -> "Herr Max Mustermann"). NICHT als "Nachname, Vorname" zurückgeben.
            1a. BUCHSTABENGENAUIGKEIT BEIM NAMEN – höchste Sorgfalt: Der Name steht im Dokument mehrfach (Anschrift, Kopfzeile, Fließtext). Vergleiche diese Stellen miteinander und übernimm die Schreibweise, die dort übereinstimmend steht. Achte besonders auf Zeichen, die leicht verwechselt werden: kleines l gegen großes I gegen i gegen die Ziffer 1; rn gegen m; cl gegen d; 0 gegen O; 5 gegen S; 8 gegen B; ü gegen u. Beispiel: "Mahl" (mit kleinem L am Ende) darf nicht zu "Mahi" werden. Rate nie – im Zweifel die Schreibweise aus der Anschrift des Bescheids nehmen.
            2. Geburtsdatum (stam_geboren): MUSS immer ausgelesen werden. IMMER im Format tt.mm.jjjj zurückgeben (z.B. "01.01.1950"). Das gilt für ALLE Datumsfelder (geboren, Antrag, Bescheid, Begutachtung).
            3. Kundennummer (stam_kundennummer): MUSS immer zwingend leer bzw. ein leerer String sein (""). Sie wird nicht automatisch befüllt, da sie für das händische Ausfüllen freigelassen wird.
            4. Kasse (stam_kasse): Extrahiere die zuständige Pflegekasse/Krankenkasse.
            5. Versicherungs-Nr. (stam_versnr): Extrahiere die Versichertennummer des Patienten.
            6. Bescheiddatum (stam_bescheid): MUSS immer von der ersten Seite des Bescheids der jeweiligen Krankenkasse ausgelesen werden.
            7. Antragsdatum (stam_antrag): MUSS auf den ersten paar Seiten des Gutachtens des Medizinischen Dienstes (MD) gesucht werden. Wichtig: Bei Medicproof-Gutachten ist das Antragsdatum nicht vorhanden – in diesem Fall MUSS es zwingend leer gelassen werden ("").
            8. Gutachtenorganisation (stam_organisation): MUSS die tatsächliche Prüforganisation sein, NICHT die Krankenkasse/Pflegekasse (wie "AOK"). IMMER kanonisch formatieren als entweder "Medizinischer Dienst <Region>" (z.B. "Medizinischer Dienst Berlin-Brandenburg", "Medizinischer Dienst Baden-Württemberg") ODER "Medicproof GmbH". Suche im Briefkopf/Stempel/Logo der ersten Seiten.
            9. Begutachtungsdatum (stam_begutachtung): Steht immer relativ am Anfang des Gutachtens und MUSS von dort ausgelesen werden.
            9a. Durchführungsart (stam_art): MUSS ZWINGEND exakt einer dieser drei Formulierungen entsprechen – andere Schreibweisen sind unzulässig:
                - "Begutachtung im Hausbesuch mit persönlicher Befunderhebung" (bei Hausbesuch bzw. persönlicher Befunderhebung im häuslichen Wohnumfeld)
                - "Begutachtung per Aktenlage" (bei Begutachtung nach Aktenlage ohne persönlichen Kontakt)
                - "Begutachtung in Form eines strukturierten Telefoninterviews" (bei telefonischer Begutachtung)
                Ordne die im Gutachten gefundene Formulierung einer dieser drei Varianten zu und gib ausschließlich die zugeordnete Variante wörtlich zurück.
            10. Pflegegrad (stam_pg_manual): MUSS automatisch aus dem Gutachtenergebnis (z.B. "Pflegegrad 3" oder "Ergebnis: Pflegegrad 2") als einfache Zahl (0-5) extrahiert werden. Darf nicht leer gelassen werden!
            11. Gesamtpunkte (stam_pts_manual): MUSS automatisch aus dem Gutachten extrahiert werden (z.B. die Gesamtpunktzahl wie "62.50" oder "37.5"). Darf nicht leer gelassen werden!
            12. Diagnosen (diagnoses): Diese sind immer im Gutachten unter "Punkt 3. Pflegebegründende Diagnosen" (oder ähnlich formuliert) eingetragen. Extrahiere alle dort genannten Diagnosen. Falls im Text kein expliziter ICD-10-Code dabeisteht, recherchiere oder ergänze den passenden ICD-10-Code medizinisch korrekt (z.B. M16.9 bei Coxarthrose, G20 bei Parkinson, F32.9 bei Depression, G62.1 bei Alkohol-Polyneuropathie, M54.5 bei Rückenschmerzen). Liefere ein Array von Objekten mit "icd" (z.B. "M16.9") und "text" (z.B. "Koxarthrose, beidseitig") zurück.
            13. Anamnese (anamnese): MUSS immer vollständig unter "Punkt 1.2" (Anamnese) aus den Gutachten des medizinischen Dienstes ausgelesen und als Fließtext übergeben werden.
            14. Befund (befund): MUSS vollständig aus dem Gutachten ausgelesen werden. Lies alle Seiten des Gutachtens vollständig durch. Der gutachterliche Befund beginnt unter Kapitel "2." (Befunde zur Beeinträchtigung der Selbstständigkeit..." oder "Erhobene Befunde" oder "Befunde zur Beeinträchtigung" oder "Befunde zur Beeinträchtigung der Selbstständigkeit/Fähigkeiten") und endet erst dort, wo Kapitel "3." (Diagnosen) anfängt. Extrahiere alle strukturierten medizinischen und funktionellen Erhebungen vollständig dazwischen lückenlos (oft über 2-3 Seiten gehend) mit allen Stichpunkten, Zeilenumbrüchen (\\n) und Stichpunkten. Höre niemals am Ende der ersten Befundseite auf! Lese den Befund wortwörtlich und ungekürzt aus.
            15. Modulwertungen (Modul-Ergebnisse):
                Suche nach der Tabelle "Anlage: Berechnungs- und Bewertungsregeln zur Ermittlung der Pflegegrade" oder der Zusammenfassung der Modulwertungen des Originalgutachtens.
                Extrahiere die exakten Einzelpunkte ("raw") and gewichteten Punkte ("weight") für jedes der 6 Module:
                - Modul 1 (modul_1_raw, modul_1_weight)
                - Modul 2 (modul_2_raw, modul_2_weight)
                - Modul 3 (modul_3_raw, modul_3_weight)
                - Modul 4 (modul_4_raw, modul_4_weight)
                - Modul 5 (modul_5_raw, modul_5_weight)
                - Modul 6 (modul_6_raw, modul_6_weight)
                - Gesamtpunkte (total_weight)
                - Pflegegrad (pflegegrad)

            EXTRAKTIONSREGELN FÜR DIE MODULBEWERTUNGEN (values_orig):
            Lies systematisch alle Kriterien-Bewertungen aus dem Originalgutachten aus.
            - Beim Medizinischen Dienst (MD) findest du diese unter den Abschnitten "4.1" (Modul 1), "4.2" (Modul 2), "4.3" (Modul 3), "4.4" (Modul 4), "4.5" (Modul 5), "4.6" (Modul 6).
            - Bei MEDICPROOF findest du diese unter den Abschnitten "5.1" (Modul 1), "5.2" (Modul 2), "5.3" (Modul 3), "5.4" (Modul 4), "5.5" (Modul 5), "5.6" (Modul 6).
            Extrahiere die Einzelbewertung für jedes Kriterium und ordne sie der entsprechenden ID (0-64) in values_orig zu.

            SEHR WICHTIG – SPALTENGENAUES LESEN DER ANKREUZTABELLEN:
            Der übergebene Text ist layoutgetreu aufbereitet: Spalten sind durch mehrere Leerzeichen voneinander getrennt und stehen untereinander. Jede Kriterienzeile (z.B. "4.1.1 Positionswechsel im Bett") hat mehrere Bewertungsspalten. Nur EINE Spalte ist markiert.
            - Module 1, 2, 4, 6: Spalten sind "selbständig | überwiegend selbständig | überwiegend unselbständig | unselbständig" (Modul 2: "unbeeinträchtigt | größtenteils vorhanden | gering vorhanden | nicht vorhanden"). Bestimme anhand der horizontalen Position der Markierung GENAU, welche Spalte angekreuzt ist. Eine Markierung ist ein gefülltes Feld/Kreis/Kreuz (z.B. ●, ⊙, ⊠, X, ☒, "1"); leere Felder (○, ☐, "0") bedeuten NICHT markiert. Wähle val_num = Spaltenindex 0..3.
            - Modul 3 (4.3.x): Spalten "nie/selten=0 | selten=1 | häufig=2 | täglich=3"; val_num entsprechend 0..3.
            - Modul 5 (4.5.1–4.5.15): Hier zählt die HÄUFIGKEIT. In den Spalten "pro Tag | pro Woche | pro Monat" steht eine ZAHL. Lies die Zahl UND die zugehörige Spalte: val_obj_count = die Zahl, val_obj_period = "D" (pro Tag), "W" (pro Woche) oder "M" (pro Monat). Steht nichts/entfällt -> count 0. Ordne die Zahl exakt der Spalte zu, unter der sie steht.
            - Modul 5: 4.5.16 (Diät) ist KEINE Häufigkeit, sondern selbständig..unselbständig -> val_num 0..3.
            Verwechsle Spalten niemals: die horizontale Ausrichtung im Text entscheidet. Erfinde keine Werte; wenn eine Zeile leer/entfällt ist, gib 0 bzw. count 0 an.

            ============================================================
            SONDERFALL MEDICPROOF – anderes Formular, gleiche Rechenlogik
            ============================================================
            Erkennungsmerkmale: Logo/Wort „Medicproof", Kopfzeile jeder Seite mit Kasse,
            VS-Nr., Name und Geburtsdatum, Fußzeile „Signiert von … am …" und „Seite n/m",
            Abschnittsnummern 5.1 bis 5.6 statt 4.1 bis 4.6, Überschrift
            „6 ERGEBNIS DER BEGUTACHTUNG".

            M1. Es gibt KEIN Antragsdatum. stam_antrag MUSS leer bleiben ("").
            M2. stam_organisation ist „Medicproof GmbH". Die Kasse steht in der Kopfzeile
                (z. B. „PBeaKK" = Postbeamtenkrankenkasse) oder im beiliegenden Bescheid.
            M3. Auf der Seite „ZUSAMMENFASSUNG" stehen: „Begutachtung am" (stam_begutachtung),
                „Besondere Bedarfskonstellation" (ja/nein -> special_orig), „Pflegebedürftigkeit:
                Pflegegrad n seit …" (pflegegrad) und „Gesamtpunkte" (total_weight).
            M4. ACHTUNG – DER HÄUFIGSTE FEHLER: In den Tabellen der Module 1, 2, 3, 4 und 6 steht
                NEBEN JEDER OPTION IHR PUNKTWERT, zum Beispiel „○0  ⊙1  ○2  ○3". Der Punktwert ist
                NICHT der gesuchte val_num. Gesucht ist die SPALTENPOSITION 0..3, also
                0 = erste Spalte („selbständig" bzw. „unbeeinträchtigt"), 1 = zweite, 2 = dritte,
                3 = vierte Spalte. Das fällt besonders bei diesen Zeilen auseinander:
                - 5.4.8 Essen: die Punktwerte lauten 0, 3, 6, 9 -> val_num bleibt 0, 1, 2 oder 3
                - 5.4.9 Trinken und 5.4.10 Toilette: Punktwerte 0, 2, 4, 6 -> val_num 0..3
                - Modul 3 (5.3.x): Punktwerte 0, 1, 3, 5 -> val_num 0..3
                Ist also bei 5.4.8 die zweite Spalte mit dem Punktwert 3 angekreuzt, lautet
                val_num 1 und NICHT 3.
            M5. MODUL 5 (5.5.1 bis 5.5.15) hat bei Medicproof ein ANDERES Format als beim
                Medizinischen Dienst. Die Spalten lauten:
                „entfällt | selbständig | mit Hilfe: pro Tag | mit Hilfe: pro Woche | mit Hilfe: pro Monat | Häufigkeit"
                Die Markierung steht in einer der fünf ersten Spalten, die ZAHL steht ganz rechts
                in der eigenen Spalte „Häufigkeit". Lies beides zusammen:
                - Markierung bei „mit Hilfe: pro Tag"   -> val_obj_period = "D"
                - Markierung bei „mit Hilfe: pro Woche" -> val_obj_period = "W"
                - Markierung bei „mit Hilfe: pro Monat" -> val_obj_period = "M"
                - val_obj_count = die Zahl aus der Spalte „Häufigkeit" derselben Zeile
                - Markierung bei „entfällt" oder „selbständig" -> val_obj_count = 0
                Beispiel: „5.5.1 Medikation" mit Markierung bei „mit Hilfe: pro Tag" und der Zahl 1
                in der Spalte Häufigkeit ergibt count 1 und period "D".
            M6. 5.5.16 (Diät) steht bei Medicproof NICHT in einer Tabelle, sondern als Fließtext
                („entfällt/nicht erforderlich" oder eine Stufenbezeichnung). Ordne den Text der
                Stufe zu: entfällt/nicht erforderlich/selbständig -> val_num 0.
            M7. Zeilen mit dem Hinweis „Beurteilung nicht erforderlich, da …" sind nicht bewertet
                -> val_num 0 bzw. count 0. Erfinde dort nichts.
            M8. Unter jeder Modultabelle stehen „Summe der Einzelpunkte: n" und „Gewichtete
                Punkte: x". Übernimm diese Werte als modul_<n>_raw und modul_<n>_weight. Die
                Tabelle unter „6 ERGEBNIS DER BEGUTACHTUNG" wiederholt die gewichteten Punkte je
                Modul und nennt die Gesamtpunkte – nutze sie zur Gegenprobe.
            M9. Die Zuordnung der Abschnitte: 5.1 = Modul 1, 5.2 = Modul 2, 5.3 = Modul 3,
                5.4 = Modul 4, 5.5 = Modul 5, 5.6 = Modul 6. Die IDs in values_orig richten sich
                weiterhin nach der App-Nummerierung (4.1.1 = id 1 und so fort).

            Liefere alle Ergebnisse strictly als valides JSON-Objekt zurück.`
            + (istZweit ? `

            BESONDERHEIT – ANHÖRUNGSVERFAHREN:
            Das übermittelte Material stammt aus einem Anhörungsverfahren. Es kann aus zwei Teilen
            bestehen, die auch in EINER Datei stehen können:
            (a) dem Anhörungsschreiben der Pflegekasse und
            (b) dem beigefügten Zweitgutachten (auch "Anhörungsgutachten" genannt).
            Die oben beschriebenen Stammdaten, Diagnosen und Modulbewertungen liest du AUS DEM
            ZWEITGUTACHTEN – nicht aus einem etwaigen älteren Gutachten, das darin zitiert wird.
            Zusätzlich extrahierst du aus dem Anhörungsschreiben:
            - anh_schreiben_datum: Datum des Anhörungsschreibens (tt.mm.jjjj)
            - anh_frist: genannte Frist zur Stellungnahme (Datum tt.mm.jjjj oder Angabe wie "zwei Wochen"); sonst leer
            - anh_kassenbegruendung: die Begründung der Pflegekasse, warum dem Widerspruch nicht
              abgeholfen wird, möglichst wörtlich und vollständig; sonst leer
            - anh_gutachten_datum: Erstellungsdatum des Zweitgutachtens (tt.mm.jjjj)
            - anh_art: Durchführungsart des Zweitgutachtens, wörtlich wie im Dokument
            Erfinde nichts. Findest du eine Angabe nicht, gib einen leeren String zurück.` : '')
            ;
            // Höherstufungsantrag: Die Versorgung (Regel 21) wird NICHT mehr in diesen großen
            // Hauptaufruf gepackt, sondern danach in einem EIGENEN, best-effort Aufruf geholt –
            // der kombinierte Aufruf brach am Token-Limit ab („Das kommt beim HA").
            const haVorbefund = (typeof vorbefundImportAktiv === 'function' && vorbefundImportAktiv());

            const responseSchema = {
                type: "OBJECT",
                properties: {
                    stam_betreffend: { type: "STRING" },
                    stam_geboren: { type: "STRING" },
                    stam_kundennummer: { type: "STRING" },
                    stam_kasse: { type: "STRING" },
                    stam_versnr: { type: "STRING" },
                    stam_bescheid: { type: "STRING" },
                    stam_antrag: { type: "STRING" },
                    stam_organisation: { type: "STRING" },
                    stam_begutachtung: { type: "STRING" },
                    stam_art: { type: "STRING" },
                    stam_pg_manual: { type: "STRING" },
                    stam_pts_manual: { type: "STRING" },
                    modul_1_raw: { type: "INTEGER" },
                    modul_1_weight: { type: "NUMBER" },
                    modul_2_raw: { type: "INTEGER" },
                    modul_2_weight: { type: "NUMBER" },
                    modul_3_raw: { type: "INTEGER" },
                    modul_3_weight: { type: "NUMBER" },
                    modul_4_raw: { type: "INTEGER" },
                    modul_4_weight: { type: "NUMBER" },
                    modul_5_raw: { type: "INTEGER" },
                    modul_5_weight: { type: "NUMBER" },
                    modul_6_raw: { type: "INTEGER" },
                    modul_6_weight: { type: "NUMBER" },
                    total_weight: { type: "NUMBER" },
                    pflegegrad: { type: "INTEGER" },
                    diagnoses: {
                        type: "ARRAY",
                        items: {
                            type: "OBJECT",
                            properties: {
                                icd: { type: "STRING" },
                                text: { type: "STRING" }
                            },
                            required: ["icd", "text"]
                        }
                    },
                    anamnese: { type: "STRING" },
                    befund: { type: "STRING" },
                    special_orig: { type: "INTEGER" },
                    values_orig: {
                        type: "ARRAY",
                        items: {
                            type: "OBJECT",
                            properties: {
                                id: { type: "INTEGER" },
                                val_num: { type: "INTEGER" },
                                val_obj_count: { type: "INTEGER" },
                                val_obj_period: { type: "STRING" }
                            },
                            required: ["id"]
                        }
                    }
                },
                required: ["diagnoses", "values_orig"]
            };
            // (Versorgung bewusst NICHT hier – eigener Aufruf nach dem Haupt-Einlesen, s. haVorbefund.)
            if (istZweit) {
                responseSchema.properties.anh_schreiben_datum = { type: "STRING" };
                responseSchema.properties.anh_frist = { type: "STRING" };
                responseSchema.properties.anh_kassenbegruendung = { type: "STRING" };
                responseSchema.properties.anh_gutachten_datum = { type: "STRING" };
                responseSchema.properties.anh_art = { type: "STRING" };
            }

            // Stufe 2 (lokaler Server / Alternative B): falls erreichbar, Text lokal extrahieren
            // (inkl. OCR) und nur den Text an Gemini schicken. Die Einzelkriterien liefert der
            // Server koordinatengenau selbst (Stufe 3); die KI übernimmt dann nur noch
            // Stammdaten, Diagnosen, Anamnese, Befund und die Modul-Zusammenfassung.
            // Lokal vorbereiten: Text (inkl. OCR bei Scans) + präzise Kriterien (Text-PDFs).
            updateOverlay("Lokaler Server liest aus (Scans: OCR, ~30 Sek.)...", 25);
            // Online (GitHub Pages) ist der lokale Server nicht erreichbar -> direkt über Google lesen.
            const local = isOnlineHosted() ? null : await tryLocalExtract(base64Data, mimeType);
            const haveLocalText = !!(local && local.ok && local.text && local.text.trim().length > 40);
            const haveLocalValues = !!(local && local.values && Object.keys(local.values).length);

            // Vorhandener Text heisst nicht, dass er das GANZE Dokument abdeckt.
            const leereSeiten = (local && local.emptyPageCount) || 0;
            const kriterienImText = haveLocalText
                ? (local.text.match(/\b[45]\.[1-6]\.\d{1,2}\b/g) || []).length : 0;
            const textVollstaendig = textDecktDokumentAb(local);
            if (haveLocalText && !textVollstaendig) {
                console.info('Lokaler Text deckt das Dokument nicht ab – '
                    + leereSeiten + ' Seite(n) ohne Text, ' + kriterienImText
                    + ' Kriteriumsnummern gefunden. Das Dokument wird zusätzlich mitgeschickt.');
            }

            // Google liest Stammdaten/Diagnosen/Anamnese/Befund (genau). Bei vorhandenem lokalem
            // Text wird nur dieser kleine Text geschickt (statt großes Bild) -> deutlich weniger 429.
            let userParts;
            if (textVollstaendig) {
                userParts = [{ text: "Lies aus folgendem Gutachten-Text die Stammdaten, Diagnosen, Anamnese und Befund vollständig aus."
                    + "\n\n=== GUTACHTEN-TEXT ===\n" + local.text }];
                updateOverlay("Stammdaten/Diagnosen werden gelesen...", 55);
            } else if (haveLocalText) {
                // Gescanntes Dokument: BEIDES schicken. Der Text hilft bei Namen, Daten und
                // Fließtext; die Ankreuzungen sind darin aber unzuverlässig und nur im Bild
                // sicher zu lesen. Deshalb ist das Dokument die maßgebliche Quelle.
                userParts = [
                    { text: "Zu diesem Dokument liegt ein maschinell gelesener Text vor. Er ist "
                        + "UNVOLLSTÄNDIG UND STELLENWEISE FEHLERHAFT: Seiten können fehlen, und "
                        + "Ankreuzungen sind darin oft verstümmelt (etwa „[0X] O1 O2 O3\") oder "
                        + "ganze Zeilen zerfallen. Nutze ihn als Lesehilfe für Namen, Daten, "
                        + "Diagnosen und Fließtext. MAßGEBLICH FÜR ALLE BEWERTUNGEN IST AUSSCHLIEßLICH "
                        + "DAS BEIGEFÜGTE DOKUMENT: Welches Feld angekreuzt ist, entnimmst du dem Bild, "
                        + "niemals dem Text.\n\n=== MASCHINELL GELESENER TEXT (Lesehilfe) ===\n" + local.text },
                    { text: "Hier das vollständige Dokument. Extrahiere alle Daten lückenlos." },
                    { inlineData: { mimeType: mimeType, data: base64Data } }
                ];
                updateOverlay("KI analysiert die gescannten Seiten...", 60);
            } else {
                userParts = [
                    { text: "Hier ist das Gutachten zur Analyse. Extrahiere alle Daten lückenlos." },
                    { inlineData: { mimeType: mimeType, data: base64Data } }
                ];
                updateOverlay("KI analysiert das Dokument...", 60);
            }
            /* ZWEI QUELLEN. Früher lieferte die KI die Kriterien NICHT mehr, sobald der lokale
               Server sie gelesen hatte – ein Lesefehler fiel dann nur auf, wenn zufällig die
               Modulsumme nicht passte. Jetzt liest die KI immer mit; die App vergleicht beide
               Quellen und legt nur die Abweichungen zur Prüfung vor (werteVergleich). */

            const payload = {
                contents: [{ role: "user", parts: userParts }],
                generationConfig: { responseMimeType: "application/json", responseSchema: responseSchema }
            };

            let data = null, aiError = null, knappWegenLaenge = false, versorgungFehlt = false;
            try {
                const response = await callGeminiWithFallback(payload, systemPrompt);
                data = kiJsonAusAntwort(response);
            } catch (e) {
                aiError = e;
                // War die Antwort zu lang (abgeschnitten) ODER kam sie nicht rechtzeitig (Timeout)?
                // Ein zweiter, SCHLANKER Versuch: nur Bewertungen, Stammdaten, Modulsummen und
                // Diagnosen – OHNE die langen Freitexte (Anamnese, Befund, Versorgung). Die kleinere
                // Antwort wird deutlich schneller erzeugt und kommt bei großen Gutachten oft noch
                // durch, wo die volle Anfrage ins Token- oder Zeitlimit lief. So kommen wenigstens die
                // Wertungspunkte und die Berechnung zustande, statt in die lokale Vorab-Füllung zu
                // fallen. Greift NUR nach einem Fehlschlag und kann nichts Funktionierendes stören.
                if (e && /KI_ABGESCHNITTEN|KI_ZEITUEBERSCHREITUNG/.test(e.message || '')) {
                    try {
                        updateOverlay("Volle Antwort kam nicht durch – schlanker Versuch (nur Bewertungen)...", 72);
                        const schemaSchlank = JSON.parse(JSON.stringify(responseSchema));
                        delete schemaSchlank.properties.anamnese;
                        delete schemaSchlank.properties.befund;
                        delete schemaSchlank.properties.versorgung;
                        const partsSchlank = userParts.concat([{ text:
                            "WICHTIG: Der vorige Versuch war zu lang oder zu langsam und kam nicht durch. Gib jetzt NUR "
                            + "die Bewertungen (values_orig), die Stammdaten, die Modulsummen und die Diagnosen "
                            + "zurück – KEINE Anamnese, KEINEN Befund, KEINE Versorgung. Fasse dich knapp." }]);
                        const payloadSchlank = {
                            contents: [{ role: "user", parts: partsSchlank }],
                            generationConfig: { responseMimeType: "application/json", responseSchema: schemaSchlank }
                        };
                        data = kiJsonAusAntwort(await callGeminiWithFallback(payloadSchlank, systemPrompt));
                        aiError = null;
                        knappWegenLaenge = true;
                    } catch (e2) {
                        aiError = e2;
                    }
                }
            }

            // HÖHERSTUFUNGSANTRAG: Versorgung in EINEM eigenen, best-effort Aufruf holen – getrennt
            // vom großen Hauptaufruf, der sonst am Token-Limit abbrach („Das kommt beim HA").
            // Scheitert dieser Aufruf, bleibt die Versorgung leer; Kriterien, Stammdaten und
            // Diagnosen stehen trotzdem. VORBEFUND_SCHEMA liegt in js/vorbefund.js.
            if (data && haVorbefund && !knappWegenLaenge && typeof VORBEFUND_SCHEMA !== 'undefined'
                && typeof vorbefundImportAnweisung === 'function') {
                try {
                    updateOverlay("Versorgung (Hilfsmittel, Pflegepersonen, Arztbesuche) wird gelesen...", 80);
                    const schemaVers = { type: "OBJECT", properties: { versorgung: VORBEFUND_SCHEMA }, required: ["versorgung"] };
                    const promptVers = systemPrompt + "\n\n" + vorbefundImportAnweisung()
                        + "\nGib AUSSCHLIESSLICH das Feld versorgung zurueck, sonst nichts.";
                    const vData = kiJsonAusAntwort(await callGeminiWithFallback(
                        { contents: [{ role: "user", parts: userParts }],
                          generationConfig: { responseMimeType: "application/json", responseSchema: schemaVers } },
                        promptVers));
                    if (vData && vData.versorgung) data.versorgung = vData.versorgung;
                    else versorgungFehlt = true;
                } catch (eV) {
                    // Versorgung ist optional – ein Fehlschlag darf den Import nicht kippen.
                    console.info("Versorgung konnte nicht gelesen werden:", eV && eV.message);
                    versorgungFehlt = true;
                }
            }

            updateOverlay("Ergebnisse aufbereiten...", 85);

            // Hinweis auf gescannte Seiten – der Berater muss wissen, welche Seiten
            // keine Textebene hatten und deshalb nur bildlich gelesen wurden.
            const ocrSeiten = (local && local.ocrPageCount) || 0;
            const scanInfo = (local && local.ok && (leereSeiten > 0 || ocrSeiten > 0))
                ? { seiten: local.emptyPages || [], anzahl: leereSeiten,
                    ocrSeiten: local.ocrPages || [], ocrAnzahl: ocrSeiten,
                    gesamt: local.pageCount || 0, ocrVerfuegbar: !!local.ocrAvailable,
                    ocrFehler: local.ocrError || '' }
                : null;

            if (data) {
                /* Beide Quellen gegeneinander: gleich = gesichert, verschieden = vorlegen.
                   Bei Streit gilt die koordinatengenaue Lesung, sofern sie sicher war;
                   war sie unsicher, gilt die Lesung der KI. */
                const verglichen = werteVergleich(haveLocalValues ? local.values : null, data.values_orig);
                data._quellen = verglichen.quellen;
                if (haveLocalValues) data._localValues = true;
                if (verglichen.werte.length) data.values_orig = verglichen.werte;
                // Den ausgelesenen Text mitgeben: daran wird die Schreibweise des Namens geprüft.
                if (haveLocalText) data._text = local.text;
                if (scanInfo) data._scan = scanInfo;
                openImportReview(file, data, mimeType);
                showToast(knappWegenLaenge
                    ? "Gutachten gelesen ✓ (schlanker Versuch, weil die volle Antwort nicht durchkam): Bewertungen und Diagnosen stehen – Anamnese und Befund bitte aus der PDF ergänzen."
                    : versorgungFehlt
                        ? "Gutachten gelesen ✓ – Bewertungen, Stammdaten und Diagnosen stehen. Die Versorgungstabellen konnten nicht gelesen werden; bitte aus der PDF ergänzen."
                        : "Gutachten gelesen ✓ – bitte prüfen und übernehmen.", "success");
            } else {
                // Google nicht verfügbar (z.B. 429) -> lokale Reserve, damit nichts blockiert
                const fb = (local && local.ok) ? localMetaToData(local) : {};
                if (haveLocalValues) {
                    const nurLokal = werteVergleich(local.values, null);
                    fb.values_orig = nurLokal.werte;
                    fb._quellen = nurLokal.quellen;
                }
                if (haveLocalText) fb._text = local.text;
                if (scanInfo) fb._scan = scanInfo;
                fb._localValues = true;
                openImportReview(file, fb, mimeType);
                const online = isOnlineHosted();
                const keyPresent = !!((document.getElementById('user-api-key')?.value || '').trim() || userApiKey.trim());
                let msg;
                if (!keyPresent) {
                    msg = "Zum Einlesen bitte oben rechts einen kostenlosen Google-API-Schlüssel eintragen (aistudio.google.com)."
                        + (online ? " Das Einlesen läuft online über Google." : " Alternativ den lokalen Server über 'Pflege-Server starten.bat' nutzen.");
                } else {
                    /* Der ECHTE Grund statt pauschal „Google-Limit erreicht" (kiFehlerErklaerung).
                       Gemeldet: Der Schlüssel einer Kollegin „funktionierte nicht" – die App nannte
                       bei jedem Fehler das Limit, auch wenn Google etwas ganz anderes meldete. */
                    const grund = (typeof kiFehlerErklaerung === 'function' && aiError)
                        ? kiFehlerErklaerung(aiError) : 'Google war nicht verfügbar.';
                    const rest = (!online && !lastServerReachable)
                        ? " Der lokale Server ist ebenfalls nicht erreichbar – bitte 'Pflege-Server starten.bat' starten."
                        : " Die Felder wurden lokal vorab gefüllt (ggf. unvollständig) – bitte anhand der PDF prüfen.";
                    msg = "Google-KI nicht verfügbar: " + grund + rest;
                }
                showToast(msg, "error");
            }

        } catch (err) {
            console.warn("Analyse-Fehler abgefangen:", err);
            showToast("Fehler beim Einlesen: " + err.message, "error");
        } finally {
            hideOverlay();
            event.target.value = '';
        }
    };
    reader.readAsDataURL(file);
}

// ===== STUFE 1: HUMAN-IN-THE-LOOP IMPORT-PRÜFUNG =====
let reviewData = null;      // normalisierte Daten des aktuellen Imports (bearbeitbar)
let reviewBlobUrl = null;   // Blob-URL der Original-Datei für die PDF-Vorschau

// Wandelt die rohe KI-Antwort in eine bearbeitbare Struktur + Konfidenz-Info um.
function normalizeImport(data) {
    const valuesMap = {};
    const provided = new Set();
    ITEMS.forEach(i => { valuesMap[i.id] = (i.m === 5 && i.group !== 'D') ? { count: 0, period: 'W' } : 0; });
    if (Array.isArray(data.values_orig)) {
        data.values_orig.forEach(v => {
            const item = ITEMS.find(it => it.id === v.id);
            if (!item) return;
            provided.add(v.id);
            if (item.m === 5 && item.group !== 'D') {
                valuesMap[v.id] = { count: v.val_obj_count !== undefined ? v.val_obj_count : 0, period: v.val_obj_period || 'W' };
            } else {
                valuesMap[v.id] = v.val_num !== undefined ? v.val_num : 0;
            }
        });
    }
    const rev = {
        stam: {
            betreffend: data.stam_betreffend || '', geboren: formatToYYYYMMDD(data.stam_geboren) || '',
            kasse: data.stam_kasse || '', versnr: data.stam_versnr || '',
            bescheid: formatToYYYYMMDD(data.stam_bescheid) || '', antrag: formatToYYYYMMDD(data.stam_antrag) || '',
            organisation: data.stam_organisation || '', begutachtung: formatToYYYYMMDD(data.stam_begutachtung) || '',
            art: normalizeArt(data.stam_art),
            pg: data.stam_pg_manual !== undefined && data.stam_pg_manual !== null ? String(data.stam_pg_manual) : '',
            pts: data.stam_pts_manual !== undefined && data.stam_pts_manual !== null ? String(data.stam_pts_manual) : ''
        },
        // Angaben aus dem Anhörungsverfahren (nur beim Zweitgutachten gefüllt)
        anh: {
            schreiben: formatToYYYYMMDD(data.anh_schreiben_datum) || '',
            frist: data.anh_frist || '',
            kassenbegruendung: data.anh_kassenbegruendung || '',
            gutachten: formatToYYYYMMDD(data.anh_gutachten_datum) || '',
            art: normalizeArt(data.anh_art) || ''
        },
        diagnoses: (Array.isArray(data.diagnoses) ? data.diagnoses : []).map(d => ({ icd: d.icd || '', text: d.text || '' })),
        // Volltext des Dokuments, soweit lokal ausgelesen – Grundlage der Namensprüfung
        text: data._text || '',
        // Welche Seiten waren Scans ohne Textebene? Daran haengt der Warnhinweis.
        scan: data._scan || null,
        anamnese: data.anamnese || '',
        befund: data.befund || '',
        special: data.special_orig || 0,
        // Bei lokal präzise ausgelesenen Kriterien das Vorgutachten-Modulergebnis aus eben
        // diesen Kriterien berechnen (extracted = null), statt aus der KI-Zusammenfassung.
        extracted: data._localValues ? null : {
            raws: [data.modul_1_raw, data.modul_2_raw, data.modul_3_raw, data.modul_4_raw, data.modul_5_raw, data.modul_6_raw].map(x => x !== undefined && x !== null ? x : 0),
            weights: [data.modul_1_weight, data.modul_2_weight, data.modul_3_weight, data.modul_4_weight, data.modul_5_weight, data.modul_6_weight].map(x => x !== undefined && x !== null ? x : 0),
            total: data.total_weight !== undefined && data.total_weight !== null ? data.total_weight : (data.stam_pts_manual ? parseFloat(data.stam_pts_manual) : 0),
            pg: data.pflegegrad !== undefined && data.pflegegrad !== null ? data.pflegegrad : (data.stam_pg_manual ? parseInt(data.stam_pg_manual) : 0)
        },
        valuesMap, provided,
        // Rekonstruktion aus einer alten Stellungnahme: dann werden nur die Kriterien
        // gezeigt und geprüft, nicht Stammdaten, Diagnosen und Modulsummen.
        nurKriterien: !!data._nurKriterien,
        rekonstruiert: data._rekonstruiert || null,
        // Herkunft und Sicherheit je Kriterium (werteVergleich)
        quellen: data._quellen || null,
        nichtZuordenbar: data._nichtZuordenbar || null,
        eigeneSummen: data._eigeneSummen || null,
        // Höherstufungsantrag: Angaben für die Erfassungsmaske, geprüft und an-/abwählbar
        vorbefund: (data.versorgung && typeof vorbefundAusImport === 'function') ? vorbefundAusImport(data.versorgung) : null
    };
    // Modul-Erkenntnis bis auf die Kriteriumszeile tragen (Regel 77).
    if (typeof modulSummeAufQuellen === 'function') modulSummeAufQuellen(rev);
    return rev;
}

// Bearbeitungs-Handler (mutieren reviewData)
function rvStam(k, v) {
    reviewData.stam[k] = v;
    // Pflegegrad und Punkte auch in die Modul-Zusammenfassung spiegeln (siehe rvExtract)
    if (reviewData.extracted) {
        if (k === 'pg')  { reviewData.extracted.pg = parseInt(v, 10) || 0; rvSpiegel('rev-extract-pg', reviewData.extracted.pg); }
        if (k === 'pts') { reviewData.extracted.total = rvZahl(v); rvSpiegel('rev-extract-total', reviewData.extracted.total); }
    }
    if (k === 'pg' || k === 'pts') rvPruefePlausibel();
    if (k === 'betreffend' && typeof nameHinweisAnzeigen === 'function') nameHinweisAnzeigen();
}
function rvDiag(idx, field, v) { if (!reviewData.diagnoses[idx]) reviewData.diagnoses[idx] = { icd: '', text: '' }; reviewData.diagnoses[idx][field] = v; }
// Weitere Diagnosezeile in der Prüfansicht anhängen
function rvAddDiagRow() {
    const box = document.getElementById('rev-diag-rows');
    if (!box) return;
    const idx = box.querySelectorAll('.rev-diag').length;
    const div = document.createElement('div');
    div.className = 'rev-diag';
    div.innerHTML = `<input placeholder="ICD 10" style="width:120px" oninput="rvDiag(${idx},'icd',this.value)">`
                  + `<input placeholder="Diagnose" oninput="rvDiag(${idx},'text',this.value)">`;
    box.appendChild(div);
}
function rvText(k, v) { reviewData[k] = v; }

/* Pflegegrad und Gesamtpunkte des Gutachtens stehen an ZWEI Stellen der Prüfansicht:
   oben unter „Stammdaten" und unten unter „Modul-Ergebnisse laut Gutachten". Bisher
   waren sie voneinander unabhängig – wer unten korrigierte, änderte oben nichts, und
   in die Stellungnahme ging der unkorrigierte Wert von oben ein. Beide werden jetzt
   gespiegelt, gleich welche Stelle der Berater anfasst. */
function rvSpiegel(id, wert) {
    const el = document.getElementById(id);
    if (el && String(el.value) !== String(wert)) el.value = wert;
}

function rvZahl(v) {
    const n = parseFloat(String(v == null ? '' : v).replace(',', '.'));
    return Number.isFinite(n) ? n : 0;
}

function rvExtract(kind, idx, v) {
    if (!reviewData || !reviewData.extracted) return;
    if (kind === 'total') {
        reviewData.extracted.total = rvZahl(v);
        reviewData.stam.pts = String(reviewData.extracted.total).replace('.', ',');
        rvSpiegel('rev-stam-pts', reviewData.stam.pts);
    } else if (kind === 'pg') {
        reviewData.extracted.pg = parseInt(v, 10) || 0;
        // Nie „0" ausweisen – im ganzen Programm heisst das „kein Pflegegrad".
        reviewData.stam.pg = reviewData.extracted.pg > 0
            ? String(reviewData.extracted.pg) : 'kein Pflegegrad';
        rvSpiegel('rev-stam-pg', reviewData.stam.pg);
    } else {
        reviewData.extracted[kind][idx] = rvZahl(v);
        // Beide Prüfungen sofort neu rechnen – so sieht man an der Zeile, ob es jetzt passt.
        if (typeof rvZeigeModulZeilen === 'function') rvZeigeModulZeilen();
        if (typeof rvZeigeModulGegenprobe === 'function') rvZeigeModulGegenprobe();
        if (typeof rvZeigeModulMelder === 'function') rvZeigeModulMelder();
    }
    if (typeof rvZeigeGesamtGegenprobe === 'function') rvZeigeGesamtGegenprobe();
    rvPruefePlausibel();
}

/* Warnt, wenn der angegebene Pflegegrad nicht zu den angegebenen Punkten passt.
   Die Schwellen stehen in PG_SCHWELLEN (js/basis.js) – nicht hier noch einmal. */
function pgAusPunkten(punkte) {
    return pflegegradAus(rvZahl(punkte));
}

/* Modulweise Gegenprobe: Beide Gutachtenarten weisen je Modul die Summe der Einzelpunkte
   aus. Rechnet man die eingelesenen Kriterien zusammen, muss dieselbe Summe herauskommen.
   Tut sie das nicht, wurde in diesem Modul mindestens ein Kriterium falsch gelesen – etwa
   weil bei Medicproof der PUNKTWERT neben der Option mit der Spaltenposition verwechselt
   wurde. Die Prüfung nennt das Modul, damit gezielt nachgesehen werden kann. */
function modulGegenprobe(rev) {
    if (!rev || !rev.extracted || !rev.valuesMap) return [];
    const stand = { special: 0, values: {} };
    ITEMS.forEach(i => {
        const v = rev.valuesMap[i.id];
        stand.values[i.id] = (i.m === 5 && i.group !== 'D')
            ? { count: (v && typeof v === 'object') ? Number(v.count) || 0 : 0,
                period: (v && typeof v === 'object') ? (v.period || 'W') : 'W' }
            : (Number(v) || 0);
    });
    const r = calculateInternal(stand);
    const namen = ['Modul 1 Mobilität', 'Modul 2 Kognition', 'Modul 3 Verhalten',
                   'Modul 4 Selbstversorgung', 'Modul 5 Krankheitsbewältigung', 'Modul 6 Alltag'];
    const abw = [];
    for (let m = 0; m < 6; m++) {
        const laut = Number(rev.extracted.raws[m]);
        if (!Number.isFinite(laut)) continue;
        if (Math.round(r.raws[m]) !== Math.round(laut)) {
            abw.push({ modul: namen[m], ausKriterien: r.raws[m], lautGutachten: laut });
        }
    }
    return abw;
}

/* GESAMT-GEGENPROBE (Regel 83): Ergeben die eingelesenen Kriterien in Summe die vom
   Gutachten AUSGEWIESENE Gesamtpunktzahl? Anlass gemeldet (Medicproof, Fall Dopczynski):
   Das Gutachten wies Modul 5 mit 15 gewichteten Punkten und Gesamt 43,75 aus; beim Einlesen
   fehlten die Besuchszeilen 4.5.13/4.5.14 (Gruppe C blieb 0), Modul 5 kam mit 10 heraus,
   Gesamt 38,75 – und KEINE Prüfung schlug an. Grund: `modulGegenprobe`, `modulSummeAufQuellen`
   und der Melder vergleichen ausschließlich die gedruckten EINZELpunkte je Modul
   (`extracted.raws`); weist das Gutachten (wie viele Medicproof-/MD-Ergebnisblöcke) je Modul
   nur die GEWICHTETEN Punkte und die Gesamtpunktzahl aus, fehlt der Vergleichsmaßstab und das
   Modul rutscht stillschweigend als „gelesen" durch. Die Gesamtpunktzahl (`extracted.total`
   bzw. das Feld „Gesamtpunkte") und die gewichteten Punkte je Modul (`extracted.weights`) sind
   dagegen fast immer gedruckt. Diese Gegenprobe hängt daran: Sie vergleicht die aus den
   Kriterien gerechnete Gesamtpunktzahl mit der ausgewiesenen und benennt – wo gedruckt – das
   Modul, dessen gewichtete Punkte abweichen. REIN ANZEIGE, ändert keine Bewertung (Regel 11). */
function gesamtGegenprobe(rev) {
    if (!rev || !rev.extracted || !rev.valuesMap) return null;
    if (typeof calculateInternal !== 'function') return null;
    const stand = { special: 0, values: {} };
    ITEMS.forEach(i => {
        const v = rev.valuesMap[i.id];
        stand.values[i.id] = (i.m === 5 && i.group !== 'D')
            ? { count: (v && typeof v === 'object') ? Number(v.count) || 0 : 0,
                period: (v && typeof v === 'object') ? (v.period || 'W') : 'W' }
            : (Number(v) || 0);
    });
    const r = calculateInternal(stand);
    // Maßstab ist die vom Gutachten ausgewiesene Gesamtpunktzahl.
    let laut = Number(rev.extracted.total);
    if (!Number.isFinite(laut) && rev.stam && typeof rvZahl === 'function') laut = rvZahl(rev.stam.pts);
    if (!Number.isFinite(laut) || laut <= 0) return null;
    const abweichung = Math.abs(r.total - laut) > 0.001;
    // Welches Modul trägt die Abweichung? Vergleich der gewichteten Punkte, wo gedruckt.
    const module = [];
    if (rev.extracted.weights) {
        for (let m = 0; m < 6; m++) {
            const lw = Number(rev.extracted.weights[m]);
            if (!Number.isFinite(lw)) continue;
            if (Math.abs(Number(r.weights[m]) - lw) > 0.001) {
                module.push({ modul: m + 1, ausKriterien: Number(r.weights[m]), laut: lw });
            }
        }
    }
    return { abweichung: abweichung, ausKriterien: r.total, laut: laut, module: module };
}

/* Trägt die MODUL-Erkenntnis bis auf die Kriteriumszeile (Regel 77). Weicht die aus den
   gelesenen Kriterien gerechnete Modulsumme von der vom Gutachten gedruckten „Summe der
   Einzelpunkte" ab, ist in diesem Modul mindestens eine Zeile falsch gelesen. Dann darf KEINE
   seiner Zeilen als belastbar „gelesen" durchgehen: jede Quelle bekommt summeStrittig=true,
   sodass die Prüfansicht sie als „zu prüfen" zeigt – auch wenn sie „von der KI gelesen" wurde.
   Das war der Kern des gemeldeten Problems: alles „selbständig" (Summe 0), gedruckt aber 9.
   Verändert KEINE Bewertung (Regel 11); bereits vom Berater gesetzte oder beidseitig
   bestätigte Zeilen bleiben unangetastet. */
function modulSummeAufQuellen(rev) {
    if (!rev || !rev.quellen || !rev.extracted || !rev.extracted.raws || !rev.valuesMap) return;
    if (typeof calculateInternal !== 'function') return;
    const stand = { special: 0, values: {} };
    ITEMS.forEach(i => {
        const v = rev.valuesMap[i.id];
        stand.values[i.id] = (i.m === 5 && i.group !== 'D')
            ? { count: (v && typeof v === 'object') ? Number(v.count) || 0 : 0,
                period: (v && typeof v === 'object') ? (v.period || 'W') : 'W' }
            : (Number(v) || 0);
    });
    const r = calculateInternal(stand);
    for (let m = 1; m <= 6; m++) {
        const laut = Number(rev.extracted.raws[m - 1]);
        if (!Number.isFinite(laut)) continue;
        const ausKriterien = r.raws[m - 1];
        if (Math.round(ausKriterien) === Math.round(laut)) continue;   // Summe passt – nichts tun
        ITEMS.filter(i => i.m === m && i.nr).forEach(i => {
            const q = rev.quellen[i.nr];
            // Beidseitig bestätigte oder handkorrigierte Zeilen bleiben, wie sie sind.
            if (!q || q.status === 'korrigiert' || q.status === 'beide') return;
            q.summeStrittig = true;
            q.summeInfo = { ausKriterien: ausKriterien, laut: laut };
        });
    }
}

/* STUFE 2 der Auslese-Verbesserung – der „Melder". Fasst je Modul zu EINEM Urteil zusammen,
   ob die Lesung belastbar ist, und führt dafür zwei unabhängige, layout-UNABHÄNGIGE Prüfungen
   zusammen (die Position der Tabelle auf dem Blatt spielt keine Rolle):
   1. Summenabgleich – stimmt die aus den Kriterien gerechnete Modulsumme mit der vom
      Gutachten gedruckten „Summe der Einzelpunkte" überein (wie `modulGegenprobe`, nur je
      Modul als Urteil, nicht nur als Abweichungsliste)?
   2. Zeilenlage – ist in diesem Modul eine Zeile strittig (Konflikt lokal/KI, fehlend oder
      unsicher, über `quelleZuPruefen`)? Das fängt auch Lesefehler, die sich in der Summe
      gegenseitig aufheben und die der reine Summenabgleich übersieht.
   Urteil je Modul: 'gesichert' (Summe passt bzw. Zeilen gesichert UND keine offene Zeile) ·
   'strittig' (Summe weicht ab ODER offene Zeile) · 'offen' (keine Grundlage: weder gedruckte
   Summe noch Quelleninfo).
   REINES URTEIL – ändert nichts an der Lesung, der Bewertung oder der Rechnung (Regel 11).
   Es ist die Grundlage, auf der Stufe 3 später gezielt NUR die strittigen Module per Bild
   nachliest. Bewusst additiv: `modulGegenprobe` und `modulZeilenPruefung` bleiben unberührt. */
function modulSelbstpruefung(rev) {
    const namen = ['Modul 1 Mobilität', 'Modul 2 Kognition', 'Modul 3 Verhalten',
                   'Modul 4 Selbstversorgung', 'Modul 5 Krankheitsbewältigung', 'Modul 6 Alltag'];
    let r = null;
    if (rev && rev.valuesMap) {
        const stand = { special: 0, values: {} };
        ITEMS.forEach(i => {
            const v = rev.valuesMap[i.id];
            stand.values[i.id] = (i.m === 5 && i.group !== 'D')
                ? { count: (v && typeof v === 'object') ? Number(v.count) || 0 : 0,
                    period: (v && typeof v === 'object') ? (v.period || 'W') : 'W' }
                : (Number(v) || 0);
        });
        r = calculateInternal(stand);
    }
    const urteil = [];
    for (let m = 1; m <= 6; m++) {
        const mi = m - 1;
        const laut = (rev && rev.extracted && rev.extracted.raws) ? Number(rev.extracted.raws[mi]) : NaN;
        const hatSumme = Number.isFinite(laut);
        const ausKriterien = r ? r.raws[mi] : null;
        const summeStimmt = hatSumme && r && Math.round(r.raws[mi]) === Math.round(laut);
        let zeilenOffen = 0, hatQuellen = false;
        ITEMS.filter(i => i.m === m).forEach(i => {
            const q = (rev && rev.quellen) ? rev.quellen[i.nr] : null;
            if (!q) return;
            hatQuellen = true;
            if (typeof quelleZuPruefen === 'function' && quelleZuPruefen(q)) zeilenOffen++;
        });
        let status;
        if (hatSumme && !summeStimmt) status = 'strittig';
        else if (zeilenOffen > 0) status = 'strittig';
        else if (summeStimmt || hatQuellen) status = 'gesichert';
        else status = 'offen';
        urteil.push({ nr: m, modul: namen[mi], status: status, ausKriterien: ausKriterien,
                      lautGutachten: hatSumme ? laut : null, hatSumme: hatSumme, zeilenOffen: zeilenOffen });
    }
    return urteil;
}

/* Prüft die Modul-Zusammenfassung IN SICH: Passen Einzelpunkte und gewichtete Punkte
   derselben Zeile nach den Richtlinien zusammen? Diese Prüfung braucht die
   Einzelkriterien nicht und greift deshalb auch dann, wenn nur die Zusammenfassung
   gelesen wurde. Sie steht vor der Gegenprobe, weil eine falsch gelesene Modulzeile
   sonst alles Weitere verfälscht. */
function rvZeigeModulZeilen() {
    const box = document.getElementById('rev-modul-zeilen');
    if (!box) return;
    const funde = (typeof modulZeilenPruefung === 'function')
        ? modulZeilenPruefung(reviewData && reviewData.extracted) : [];
    if (!funde.length) { box.innerHTML = ''; return; }
    const f2 = n => Number(n).toFixed(2).replace('.', ',');
    box.innerHTML = '<div class="hinweis-warnung"><b>Bitte prüfen – Einzelpunkte und gewichtete '
        + 'Punkte passen nicht zusammen:</b><br>'
        + funde.map(f => escapeHtml(f.modul) + ': ' + f.einzel + ' Einzelpunkte ergeben nach den '
            + 'Richtlinien ' + f2(f.gewichtetZuEinzel) + ' gewichtete Punkte, angegeben sind '
            + f2(f.gewichtet) + '.'
            + (f.einzelZuGewichtet
                ? ' Zu ' + f2(f.gewichtet) + ' gewichteten Punkten gehören '
                  + escapeHtml(f.einzelZuGewichtet) + ' Einzelpunkte.'
                : ' Diese gewichtete Punktzahl gibt es in diesem Modul gar nicht.')
          ).join('<br>')
        + '<br>Eine der beiden Zahlen wurde falsch gelesen. Gleichen Sie die Zeile mit der PDF '
        + 'links ab und korrigieren Sie sie hier – die Gesamtpunktzahl und der Pflegegrad hängen '
        + 'daran.</div>';
}

function rvZeigeModulGegenprobe() {
    const box = document.getElementById('rev-modul-pruefung');
    if (!box) return;
    const abw = modulGegenprobe(reviewData);
    if (!abw.length) { box.innerHTML = ''; return; }
    box.innerHTML = '<div class="hinweis-warnung"><b>Bitte prüfen – die Einzelkriterien passen '
        + 'nicht zu den Modulsummen des Gutachtens:</b><br>'
        + abw.map(a => escapeHtml(a.modul) + ': aus den Kriterien ' + a.ausKriterien
            + ', laut Gutachten ' + a.lautGutachten).join('<br>')
        + '<br>In diesen Modulen wurde mindestens ein Kriterium falsch gelesen. '
        + 'Häufigste Ursache bei Medicproof: der Punktwert neben der Option wurde mit der '
        + 'Spaltenposition verwechselt (etwa bei 4.4.8 Essen mit den Werten 0, 3, 6, 9).</div>';
}

/* Anzeige der GESAMT-Gegenprobe (Regel 83): warnt sichtbar, wenn die eingelesenen Kriterien
   nicht die Gesamtpunktzahl des Gutachtens ergeben, und nennt das betroffene Modul. */
function rvZeigeGesamtGegenprobe() {
    const box = document.getElementById('rev-gesamt-pruefung');
    if (!box) return;
    const g = (typeof gesamtGegenprobe === 'function') ? gesamtGegenprobe(reviewData) : null;
    if (!g || !g.abweichung) { box.innerHTML = ''; return; }
    const f2 = n => Number(n).toFixed(2).replace('.', ',');
    const modNamen = ['Modul 1 Mobilität', 'Modul 2 Kognition', 'Modul 3 Verhalten',
                      'Modul 4 Selbstversorgung', 'Modul 5 Krankheitsbewältigung', 'Modul 6 Alltag'];
    const detail = g.module.length
        ? '<br>Betroffen: ' + g.module.map(m => escapeHtml(modNamen[m.modul - 1])
            + ' (aus den Kriterien ' + f2(m.ausKriterien) + ', laut Gutachten ' + f2(m.laut)
            + ' gewichtete Punkte)').join('; ') + '.'
        : '';
    box.innerHTML = '<div class="hinweis-warnung"><b>Bitte prüfen – die eingelesenen Kriterien '
        + 'ergeben nicht die Gesamtpunktzahl des Gutachtens:</b><br>'
        + 'Aus den Kriterien errechnen sich <b>' + f2(g.ausKriterien) + '</b> Punkte, '
        + 'das Gutachten weist <b>' + f2(g.laut) + '</b> aus.' + detail
        + '<br>In dem/den genannten Modul(en) wurde mindestens ein Kriterium falsch oder gar '
        + 'nicht gelesen (bei Modul 5 häufig eine nicht gelesene Häufigkeitszeile). Gleichen '
        + 'Sie es mit der PDF links ab und korrigieren Sie es hier – Gesamtpunktzahl und '
        + 'Pflegegrad hängen daran.</div>';
}

/* STUFE 2 – Anzeige des Melders: eine kompakte Modul-Ampel über der Prüfansicht. Grün =
   gesichert (das Gutachten bestätigt sich selbst und die Zeilen sind einig), Orange = zu
   prüfen, Grau = offen. So sieht der Berater auf einen Blick, welche wenigen Module er
   überhaupt noch ansehen muss. Reine Anzeige, inline gestaltet (keine neue CSS-Klasse). */
function rvZeigeModulMelder() {
    const box = document.getElementById('rev-modul-melder');
    if (!box) return;
    const u = (typeof modulSelbstpruefung === 'function') ? modulSelbstpruefung(reviewData) : [];
    if (!u.length) { box.innerHTML = ''; return; }
    const farbe = { gesichert: '#1b7f3b', strittig: '#b45309', offen: '#6b7280' };
    const bg = { gesichert: '#e6f4ea', strittig: '#fef3c7', offen: '#f3f4f6' };
    const sym = { gesichert: '✓', strittig: '⚠', offen: '–' };
    const chips = u.map(x =>
        '<span style="display:inline-block;margin:2px 4px 2px 0;padding:2px 8px;border-radius:10px;'
        + 'font-size:12px;color:' + farbe[x.status] + ';background:' + bg[x.status] + '">'
        + sym[x.status] + ' Modul ' + x.nr + '</span>').join('');
    const strittig = u.filter(x => x.status === 'strittig');
    let text;
    if (!strittig.length) {
        text = '<b>Selbstprüfung:</b> Alle Module, zu denen das Gutachten eine Summe ausweist, '
             + 'stimmen mit den gelesenen Kriterien überein und sind in sich einig.';
    } else {
        text = '<b>Selbstprüfung – ' + strittig.length + ' Modul(e) zu prüfen:</b> '
             + strittig.map(x => escapeHtml(x.modul)
                 + (x.hatSumme && Math.round(x.ausKriterien) !== Math.round(x.lautGutachten)
                     ? ' (aus den Kriterien ' + x.ausKriterien + ', laut Gutachten ' + x.lautGutachten + ')'
                     : ' (eine Zeile ist strittig oder unsicher)')).join('; ') + '.';
    }
    // Stufe 3: Knopf, um die strittigen SPALTEN-Module (1,2,3,4,6) gezielt aus dem Bild
    // nachzulesen. Modul 5 (Häufigkeiten) ist noch nicht dabei.
    const spaltenStrittig = strittig.filter(x => x.nr !== 5).length;
    const knopf = (spaltenStrittig && letzterUpload && letzterUpload.base64)
        ? '<div style="margin-top:8px"><button onclick="modulBildNachfrage()">⟳ Strittige Module per Bild nachlesen (KI)</button></div>'
        : '';
    box.innerHTML = '<div style="padding:8px 10px;border-radius:6px;background:'
        + (strittig.length ? '#fffbeb' : '#f0fdf4') + ';border:1px solid '
        + (strittig.length ? '#fcd34d' : '#bbf7d0') + '">' + chips
        + '<div style="margin-top:6px;font-size:13px">' + text + '</div>' + knopf + '</div>';
}

// Gibt es strittige SPALTEN-Module (1,2,3,4,6), die eine Bild-Nachfrage lohnen? Grundlage der
// automatischen Nachfrage nach dem Import (Regel 77). Modul 5 (Häufigkeiten) zählt hier nicht.
function bildNachfrageAutoNoetig(rev) {
    if (typeof modulSelbstpruefung !== 'function') return false;
    return modulSelbstpruefung(rev).some(x => x.status === 'strittig' && x.nr !== 5);
}

/* ---------- STUFE 3 der Auslese-Verbesserung: gezielte Bild-Nachfrage ----------
   Markiert der Melder (Stufe 2) ein Modul als strittig, liest die KI NUR dieses Modul noch
   einmal aus dem Bild – mit einer fokussierten Frage je Kriterium („welche der vier Spalten
   ist angekreuzt?"). Das ist layout-UNABHÄNGIG (das Sehmodell braucht keine Koordinaten) und
   klein (nur die strittigen Kriterien, winzige Antwort → kein Token-Limit, Regel 63). Das
   Ergebnis ist ein VORSCHLAG: nichts wird automatisch eingetragen (Regel 11), der Berater
   übernimmt es mit einem Klick über denselben Weg wie eine Handkorrektur (rvValNum). Geprüft
   wird gegen die gedruckte Modulsumme – Leitplanke: stimmt der Vorschlag trotzdem nicht mit
   der Summe überein, wird das gesagt, nicht gebogen. Nur Spalten-Module (1,2,3,4,6);
   Modul 5 (Häufigkeiten) ist eine andere Frage und folgt später. */
let letzterUpload = { base64: null, mime: null };   // zuletzt eingelesene Datei, für die Bild-Nachfrage
let bildVorschlaege = {};   // nr -> stufe (0..3), nur zur Anzeige und Übernahme

function bildModulKriterien(modulNummern) {
    const set = new Set(modulNummern);
    return ITEMS.filter(i => i.m && i.m !== 5 && set.has(i.m) && Array.isArray(i.opts) && i.opts.length === 4);
}
function bildNachfrageSchema() {
    return { type: "OBJECT", properties: { werte: { type: "ARRAY", items: {
        type: "OBJECT", properties: { nr: { type: "STRING" }, stufe: { type: "INTEGER" } },
        required: ["nr", "stufe"] } } }, required: ["werte"] };
}
function bildNachfragePrompt(kriterien) {
    const zeilen = kriterien.map(i => i.nr + ' ' + i.title + ' — Spalten: '
        + i.opts.map((o, oi) => oi + '=' + o).join(', ')).join('\n');
    return 'Lies AUSSCHLIESSLICH aus dem beigefügten Dokument (dem Bild) für die folgenden '
        + 'Kriterien die EINE angekreuzte Spalte. Gib je Kriterium die Spaltennummer 0 bis 3. '
        + 'Ein angekreuztes Feld ist gefüllt (Haken, Kreuz, ausgefüllter Kreis); leere Felder '
        + 'zählen nicht. Wenn du es nicht sicher erkennst, lass das Kriterium weg – rate nicht. '
        + 'Antworte nur mit JSON {"werte":[{"nr":"4.4.1","stufe":0}, ...]}.\n\nKriterien:\n' + zeilen;
}
function bildNachfrageAuswerten(antwort, erlaubteNrn) {
    const erlaubt = new Set(erlaubteNrn);
    const map = {};
    const liste = (antwort && Array.isArray(antwort.werte)) ? antwort.werte : [];
    liste.forEach(w => {
        if (!w || !erlaubt.has(w.nr)) return;
        const s = Math.round(Number(w.stufe));
        if (Number.isFinite(s) && s >= 0 && s <= 3) map[w.nr] = s;
    });
    return map;
}
/* Prüft je Modul, ob die Modulsumme MIT den Bild-Vorschlägen zur gedruckten Summe passt. */
function bildNachfrageCrosscheck(vorschlagMap) {
    const stand = { special: 0, values: {} };
    ITEMS.forEach(i => {
        const v = reviewData.valuesMap[i.id];
        stand.values[i.id] = (i.m === 5 && i.group !== 'D')
            ? { count: (v && typeof v === 'object') ? Number(v.count) || 0 : 0,
                period: (v && typeof v === 'object') ? (v.period || 'W') : 'W' }
            : (Number(v) || 0);
    });
    Object.keys(vorschlagMap).forEach(nr => {
        const it = ITEMS.find(i => i.nr === nr);
        if (it) stand.values[it.id] = vorschlagMap[nr];
    });
    const r = calculateInternal(stand);
    const ergebnis = {};
    for (let m = 1; m <= 6; m++) {
        const laut = (reviewData.extracted && reviewData.extracted.raws) ? Number(reviewData.extracted.raws[m - 1]) : NaN;
        if (!Number.isFinite(laut)) continue;
        ergebnis[m] = { passt: Math.round(r.raws[m - 1]) === Math.round(laut),
                        summeVorschlag: r.raws[m - 1], summeGutachten: laut };
    }
    return ergebnis;
}
async function modulBildNachfrage() {
    const box = document.getElementById('rev-bild-nachfrage');
    if (!reviewData) return;
    if (!letzterUpload || !letzterUpload.base64) {
        if (box) box.innerHTML = '<div class="hinweis-warnung">Die Gutachten-Datei ist nicht mehr im Speicher – bitte das Gutachten neu einlesen.</div>';
        return;
    }
    const urteil = (typeof modulSelbstpruefung === 'function') ? modulSelbstpruefung(reviewData) : [];
    const strittigeNrn = urteil.filter(x => x.status === 'strittig').map(x => x.nr);
    const spaltenModule = strittigeNrn.filter(m => m !== 5);
    const hatM5 = strittigeNrn.indexOf(5) >= 0;
    if (!spaltenModule.length) {
        if (box) box.innerHTML = '<div class="hinweis-ok" style="color:#6b7280">' + (hatM5
            ? 'Nur Modul 5 (Häufigkeiten) ist strittig – das liest die Bild-Nachfrage noch nicht.'
            : 'Kein strittiges Spalten-Modul – nichts nachzulesen.') + '</div>';
        return;
    }
    const kriterien = bildModulKriterien(spaltenModule);
    if (box) box.innerHTML = '<div style="color:#1d4ed8"><i>Strittige Module (' + spaltenModule.join(', ') + ') werden aus dem Bild nachgelesen …</i></div>';
    try {
        const userParts = [{ text: bildNachfragePrompt(kriterien) },
                           { inlineData: { mimeType: letzterUpload.mime, data: letzterUpload.base64 } }];
        const payload = { contents: [{ role: 'user', parts: userParts }],
                          generationConfig: { responseMimeType: 'application/json', responseSchema: bildNachfrageSchema() } };
        const antwort = kiJsonAusAntwort(await callGeminiWithFallback(payload,
            'Du liest Ankreuzungen aus einem deutschen Pflegegutachten (NBA, SGB XI) exakt aus dem beigefügten Bild.'));
        bildVorschlaege = bildNachfrageAuswerten(antwort, kriterien.map(i => i.nr));
        bildNachfrageAnzeigen(spaltenModule, hatM5);
    } catch (e) {
        const msg = (typeof kiFehlerErklaerung === 'function') ? kiFehlerErklaerung(e) : (e && e.message || 'Fehler');
        if (box) box.innerHTML = '<div class="hinweis-warnung">Bild-Nachfrage nicht möglich: ' + escapeHtml(msg) + '</div>';
    }
}
function bildNachfrageAnzeigen(spaltenModule, hatM5) {
    const box = document.getElementById('rev-bild-nachfrage');
    if (!box) return;
    if (!Object.keys(bildVorschlaege).length) {
        box.innerHTML = '<div class="hinweis-warnung">Die KI konnte im Bild keine eindeutigen Ankreuzungen erkennen. '
            + 'Bitte die Module von Hand mit der PDF links abgleichen.</div>';
        return;
    }
    const cross = bildNachfrageCrosscheck(bildVorschlaege);
    const namen = ['', 'Modul 1', 'Modul 2', 'Modul 3', 'Modul 4', 'Modul 5', 'Modul 6'];
    let html = '<div style="padding:8px 10px;border-radius:6px;background:#eff6ff;border:1px solid #bfdbfe">'
        + '<b>Bild-Nachlesen (KI):</b> Vorschläge – nichts wird automatisch übernommen.';
    spaltenModule.forEach(m => {
        const krit = bildModulKriterien([m]).filter(i => bildVorschlaege[i.nr] !== undefined);
        if (!krit.length) return;
        const c = cross[m];
        html += '<div style="margin-top:8px"><u>' + namen[m] + '</u>'
            + (c ? (c.passt
                ? ' <span style="color:#1b7f3b">✓ Summe stimmt jetzt mit dem Gutachten (' + c.summeGutachten + ')</span>'
                : ' <span style="color:#b45309">⚠ Summe ' + c.summeVorschlag + ' weicht weiter von der gedruckten ' + c.summeGutachten + ' ab – bitte prüfen</span>') : '')
            + '<br>' + krit.map(i => escapeHtml(i.nr + ' ' + i.title) + ': <b>' + escapeHtml(i.opts[bildVorschlaege[i.nr]]) + '</b>').join('<br>')
            + '<br><button style="margin-top:4px" onclick="bildVorschlagUebernehmen(' + m + ')">Modul ' + m + ' übernehmen</button></div>';
    });
    if (hatM5) html += '<div style="margin-top:8px;color:#6b7280">Modul 5 (Häufigkeiten) ist nicht enthalten – bitte von Hand abgleichen.</div>';
    html += '</div>';
    box.innerHTML = html;
}
function bildVorschlagUebernehmen(modulNr) {
    bildModulKriterien([modulNr]).forEach(i => {
        if (bildVorschlaege[i.nr] !== undefined && typeof rvValNum === 'function') rvValNum(i.id, bildVorschlaege[i.nr]);
    });
    rvFormNeu();
    if (typeof showToast === 'function') showToast('Modul ' + modulNr + ' aus dem Bild übernommen – bitte prüfen.', 'info');
}
/* Baut nur das rechte Formular neu auf (nicht die PDF-Vorschau) und zieht die Prüfungen nach –
   nach einer Übernahme aus dem Bild, damit Dropdowns, Melder und Gegenprobe den neuen Stand zeigen. */
function rvFormNeu() {
    const f = document.getElementById('review-form');
    if (!f) return;
    f.innerHTML = buildReviewForm(reviewData);
    if (typeof rvZeigeScanHinweis === 'function') rvZeigeScanHinweis();
    rvPruefePlausibel();
    rvZeigeModulZeilen();
    rvZeigeModulGegenprobe();
    if (typeof rvZeigeModulMelder === 'function') rvZeigeModulMelder();
    if (typeof rvZeigeGesamtGegenprobe === 'function') rvZeigeGesamtGegenprobe();
    if (typeof rvZeigeStellungnahmePruefung === 'function') rvZeigeStellungnahmePruefung();
    if (typeof nameHinweisAnzeigen === 'function') nameHinweisAnzeigen();
}

/* ---------- BILD-ZUERST: „Gründlich per Bild lesen" (Modus auf Knopfdruck) ----------
   Der heutige Standardweg bleibt unberührt: lokaler Koordinatenleser + KI + Gegenproben
   (Regel 45/70/77). Der Verfasser kann jedoch per Knopf die VERLÄSSLICHSTE, layout-
   unabhängige Lesung anstoßen: Jedes Spalten-Modul (1, 2, 3, 4, 6) wird – unabhängig davon,
   ob der Melder es für strittig hält – noch einmal AUS DEM BILD gelesen, Modul für Modul
   mit der fokussierten Frage je Kriterium („welche der vier Spalten ist angekreuzt, 0–3?").
   Damit wird das Bild zum Haupt-Leseweg und der Koordinaten-/Textleser zur Gegenprobe
   (sichtbar als „bisher: …", wenn das Bild abweicht). Je Modul EINE Anfrage: fokussiert,
   robust (ein Modul-Fehler bricht nicht alles ab, die übrigen stehen trotzdem) und mit
   kleiner Antwort (kein Token-Limit, Regel 63). Modul 5 (Häufigkeit/Zeitraum statt Spalte)
   ist eine andere Frage und folgt als eigener Schritt.
   Regel 11 bleibt: nichts wird automatisch eingetragen. Das Ergebnis ist ein VORSCHLAG;
   übernommen wird erst mit Klick, über denselben Weg wie eine Handkorrektur (rvValNum).
   Ehrliche Grenze: Die inhaltliche Trefferquote ist nur mit gültigem Google-Schlüssel im
   echten Betrieb prüfbar – der Selbsttest sichert Aufbau und Bausteine. */
const GRUENDLICH_MODULE = [1, 2, 3, 4, 6];   // Spalten-Module; Modul 5 (Häufigkeiten) vertagt
let gruendlichFehler = {};   // modulNr -> Fehlermeldung, falls ein Modul nicht gelesen werden konnte
let gruendlichLaeuft = false;

// Welche Spalten-Module lassen sich überhaupt per Bild lesen (vier Optionen je Kriterium)?
function gruendlichModule() {
    return GRUENDLICH_MODULE.filter(m => bildModulKriterien([m]).length > 0);
}

async function gruendlichBildLesen() {
    const box = document.getElementById('rev-gruendlich-bild');
    if (!reviewData || gruendlichLaeuft) return;
    if (!letzterUpload || !letzterUpload.base64) {
        if (box) box.innerHTML = '<div class="hinweis-warnung">Die Gutachten-Datei ist nicht mehr im Speicher – bitte das Gutachten neu einlesen.</div>';
        return;
    }
    const module = gruendlichModule();
    if (!module.length) { if (box) box.innerHTML = ''; return; }
    gruendlichLaeuft = true;
    bildVorschlaege = {};          // Store mit der Bild-Nachfrage geteilt (Übernahme nutzt dieselbe)
    gruendlichFehler = {};
    try {
        for (let idx = 0; idx < module.length; idx++) {
            const m = module[idx];
            const kriterien = bildModulKriterien([m]);
            if (box) box.innerHTML = '<div style="padding:8px 10px;border-radius:6px;background:#eff6ff;'
                + 'border:1px solid #bfdbfe;color:#1d4ed8"><i>Gründlich per Bild: Modul ' + m
                + ' wird gelesen … (' + (idx + 1) + ' von ' + module.length + ')</i></div>';
            try {
                const userParts = [{ text: bildNachfragePrompt(kriterien) },
                                   { inlineData: { mimeType: letzterUpload.mime, data: letzterUpload.base64 } }];
                const payload = { contents: [{ role: 'user', parts: userParts }],
                                  generationConfig: { responseMimeType: 'application/json', responseSchema: bildNachfrageSchema() } };
                const antwort = kiJsonAusAntwort(await callGeminiWithFallback(payload,
                    'Du liest Ankreuzungen aus einem deutschen Pflegegutachten (NBA, SGB XI) exakt aus dem beigefügten Bild.'));
                const teil = bildNachfrageAuswerten(antwort, kriterien.map(i => i.nr));
                Object.keys(teil).forEach(nr => { bildVorschlaege[nr] = teil[nr]; });
            } catch (e) {
                // Ein Modul-Fehler bricht den Durchgang NICHT ab – die anderen Module stehen trotzdem.
                gruendlichFehler[m] = (typeof kiFehlerErklaerung === 'function') ? kiFehlerErklaerung(e) : (e && e.message || 'Fehler');
            }
        }
    } finally {
        gruendlichLaeuft = false;
    }
    gruendlichBildAnzeigen(module);
}

function gruendlichBildAnzeigen(module) {
    const box = document.getElementById('rev-gruendlich-bild');
    if (!box) return;
    const namen = ['', 'Modul 1', 'Modul 2', 'Modul 3', 'Modul 4', 'Modul 5', 'Modul 6'];
    const cross = bildNachfrageCrosscheck(bildVorschlaege);
    const gelesen = module.filter(m => bildModulKriterien([m]).some(i => bildVorschlaege[i.nr] !== undefined));
    if (!gelesen.length) {
        box.innerHTML = '<div class="hinweis-warnung">Die KI konnte im Bild keine eindeutigen Ankreuzungen erkennen. '
            + 'Bitte die Module von Hand mit der PDF links abgleichen.'
            + (Object.keys(gruendlichFehler).length ? '<br>' + gruendlichFehlerZeile() : '') + '</div>';
        return;
    }
    let html = '<div style="padding:8px 10px;border-radius:6px;background:#eff6ff;border:1px solid #bfdbfe">'
        + '<b>Gründlich per Bild gelesen (KI):</b> Vorschläge – nichts wird automatisch übernommen (Regel 11). '
        + 'Der bisher gelesene Wert steht als Gegenprobe daneben, wo das Bild abweicht.';
    module.forEach(m => {
        const krit = bildModulKriterien([m]).filter(i => bildVorschlaege[i.nr] !== undefined);
        if (!krit.length) {
            if (gruendlichFehler[m]) html += '<div style="margin-top:8px"><u>' + namen[m]
                + '</u> <span style="color:#b45309">– nicht gelesen (' + escapeHtml(gruendlichFehler[m]) + ')</span></div>';
            return;
        }
        const c = cross[m];
        html += '<div style="margin-top:8px"><u>' + namen[m] + '</u>'
            + (c ? (c.passt
                ? ' <span style="color:#1b7f3b">✓ Summe stimmt mit dem Gutachten (' + c.summeGutachten + ')</span>'
                : ' <span style="color:#b45309">⚠ Summe ' + c.summeVorschlag + ' weicht von der gedruckten ' + c.summeGutachten + ' ab – bitte prüfen</span>') : '')
            + '<br>' + krit.map(i => {
                const bild = bildVorschlaege[i.nr];
                const cur = (typeof reviewData.valuesMap[i.id] === 'number') ? reviewData.valuesMap[i.id] : 0;
                const abw = (cur !== bild)
                    ? ' <span style="color:#6b7280">(bisher: ' + escapeHtml(i.opts[cur] || String(cur)) + ')</span>'
                    : '';
                return escapeHtml(i.nr + ' ' + i.title) + ': <b>' + escapeHtml(i.opts[bild]) + '</b>' + abw;
            }).join('<br>')
            + '<br><button style="margin-top:4px" onclick="bildVorschlagUebernehmen(' + m + ')">Modul ' + m + ' übernehmen</button></div>';
    });
    html += '<div style="margin-top:10px"><button onclick="gruendlichAlleUebernehmen()">Alle gelesenen Spalten-Module übernehmen</button></div>';
    html += '<div style="margin-top:6px;color:#6b7280;font-size:12px">Modul 5 (Häufigkeiten) ist nicht enthalten – '
        + 'bitte von Hand mit der PDF abgleichen. Die inhaltliche Lesequalität bitte stichprobenweise gegen die PDF prüfen.</div>';
    html += '</div>';
    box.innerHTML = html;
}

function gruendlichFehlerZeile() {
    return Object.keys(gruendlichFehler).map(m => 'Modul ' + m + ': ' + escapeHtml(gruendlichFehler[m])).join('<br>');
}

function gruendlichAlleUebernehmen() {
    gruendlichModule().forEach(m => {
        bildModulKriterien([m]).forEach(i => {
            if (bildVorschlaege[i.nr] !== undefined && typeof rvValNum === 'function') rvValNum(i.id, bildVorschlaege[i.nr]);
        });
    });
    rvFormNeu();
    if (typeof showToast === 'function') showToast('Alle gelesenen Spalten-Module aus dem Bild übernommen – bitte prüfen.', 'info');
}

// Seitenliste kurz schreiben: aus 4,5,6,7,9 wird "4–7, 9".
function seitenListe(seiten) {
    const s = (seiten || []).slice().sort((a, b) => a - b);
    if (!s.length) return '';
    const teile = [];
    let von = s[0], bis = s[0];
    for (let i = 1; i <= s.length; i++) {
        if (i < s.length && s[i] === bis + 1) { bis = s[i]; continue; }
        teile.push(von === bis ? String(von) : von + '–' + bis);
        von = bis = s[i];
    }
    return teile.join(', ');
}

// Warnt, wenn Seiten des Dokuments keine Textebene hatten. Genau daran ist ein
// gescanntes Gutachten hinter einem getippten Bescheid-Deckblatt zu erkennen.
function rvZeigeScanHinweis() {
    const box = document.getElementById('rev-scan-hinweis');
    if (!box) return;
    const s = reviewData && reviewData.scan;
    if (!s || (!s.anzahl && !s.ocrAnzahl)) { box.innerHTML = ''; return; }
    let t = '';
    if (s.ocrAnzahl) {
        t += 'Seite ' + escapeHtml(seitenListe(s.ocrSeiten)) + ' von ' + escapeHtml(String(s.gesamt))
            + ' ist ein Scan und wurde per Texterkennung gelesen. Das ist fehleranfälliger '
            + 'als eine Text-PDF – Zahlen und Kreuze bitte besonders genau abgleichen.';
    }
    // Seiten, die gar nicht gelesen werden konnten, sind der ernstere Fall.
    if (s.anzahl && !s.ocrVerfuegbar) {
        if (t) t += '<br>';
        t += 'Seite ' + escapeHtml(seitenListe(s.seiten)) + ' konnte <b>gar nicht</b> gelesen werden: '
            + 'Die Texterkennung läuft auf diesem Rechner nicht'
            + (s.ocrFehler ? ' (' + escapeHtml(s.ocrFehler) + ')' : '')
            + '. Diese Seiten hat allein Google aus dem Bild gelesen.';
    }
    if (!t) { box.innerHTML = ''; return; }
    box.innerHTML = '<div class="hinweis-warnung"><b>Gescannte Seiten – bitte besonders genau prüfen:</b><br>'
        + t + '<br>Gleichen Sie die Werte mit der PDF links ab, bevor Sie übernehmen.</div>';
}

function rvPruefePlausibel() {
    const box = document.getElementById('rev-plausibel');
    if (!box || !reviewData) return;
    const pg = parseInt(reviewData.stam.pg, 10);
    const pts = reviewData.stam.pts;
    if (!reviewData.stam.pg && !pts) { box.innerHTML = ''; return; }
    const erwartet = pgAusPunkten(pts);
    if ((Number.isFinite(pg) ? pg : 0) === erwartet) { box.innerHTML = ''; return; }
    const txt = e => e > 0 ? 'Pflegegrad ' + e : 'kein Pflegegrad';
    box.innerHTML = '<div class="hinweis-warnung"><b>Bitte prüfen:</b> '
        + 'Angegeben sind ' + escapeHtml(String(pts || '0')) + ' Punkte und '
        + escapeHtml(Number.isFinite(pg) && pg > 0 ? 'Pflegegrad ' + pg : 'kein Pflegegrad') + '. '
        + 'Zu dieser Punktzahl gehört nach den Schwellenwerten des SGB XI '
        + escapeHtml(txt(erwartet)) + '. Eines von beidem ist falsch eingelesen.</div>';
}
// Merkt sich, welche Kriterien in der Prüfansicht tatsächlich angefasst wurden. Beim
// Korrigieren wird ausschliesslich das übernommen – nicht angerührte Kriterien bleiben,
// wie sie sind (sonst schriebe die App unbemerkt Nullen in unbewertete Kriterien).
let reviewGeaendert = new Set();
function rvMarkEdited(id) {
    reviewGeaendert.add(id);
    const el = document.getElementById('rev-row-' + id);
    if (el) { el.classList.remove('rev-missing'); el.classList.add('rev-ok'); }
    // Nach jeder Korrektur neu gegenrechnen – so sieht man sofort, ob es jetzt passt.
    if (typeof rvZeigeModulGegenprobe === 'function') rvZeigeModulGegenprobe();
    if (typeof rvZeigeModulMelder === 'function') rvZeigeModulMelder();
    if (typeof rvZeigeGesamtGegenprobe === 'function') rvZeigeGesamtGegenprobe();
    if (typeof rvZeigeStellungnahmePruefung === 'function') rvZeigeStellungnahmePruefung();
}
function rvValNum(id, v) { reviewData.valuesMap[id] = parseInt(v); rvMarkEdited(id); rvQuelleKorrigiert(id); }

/* Ein von Hand gesetzter Wert ist geprüft – die Zeile verliert ihre Warnung. */
function rvQuelleKorrigiert(id) {
    const item = ITEMS.find(i => i.id === id);
    if (!item || !reviewData || !reviewData.quellen || !reviewData.quellen[item.nr]) return;
    const q = reviewData.quellen[item.nr];
    q.status = 'korrigiert'; q.sicher = true;
    const zeile = document.getElementById('rev-row-' + id);
    if (zeile) {
        zeile.classList.remove('rev-pruefen', 'rev-missing');
        zeile.classList.add('rev-ok');
        const hinweis = zeile.querySelector('.rev-quelle');
        if (hinweis) hinweis.outerHTML = quelleHinweisHtml(item, q);
    }
    rvBilanzAktualisieren();
}

// Zeigt nur noch die Kriterien, die zu prüfen sind
function rvNurZuPruefen(an) {
    document.querySelectorAll('#review-form .rev-crit').forEach(el => {
        el.style.display = (an && !el.classList.contains('rev-pruefen')) ? 'none' : '';
    });
    document.querySelectorAll('#review-form .rev-mod-label').forEach(el => {
        if (!an) { el.style.display = ''; return; }
        let sichtbar = false;
        let n = el.nextElementSibling;
        while (n && n.classList && n.classList.contains('rev-crit')) {
            if (n.style.display !== 'none') { sichtbar = true; break; }
            n = n.nextElementSibling;
        }
        el.style.display = sichtbar ? '' : 'none';
    });
}

// Kopfzeile nachziehen, wenn von Hand korrigiert wurde
function rvBilanzAktualisieren() {
    const box = document.querySelector('#review-form .rev-bilanz');
    if (!box || !reviewData || !reviewData.quellen) return;
    const b = quellenBilanz(reviewData.quellen);
    const k = box.querySelector('label');
    if (k) k.lastChild.textContent = ' nur zu prüfende zeigen (' + b.zuPruefen + ')';
}
function rvM5Count(id, v) { if (typeof reviewData.valuesMap[id] !== 'object') reviewData.valuesMap[id] = { count: 0, period: 'W' }; reviewData.valuesMap[id].count = Number(v); rvMarkEdited(id); rvQuelleKorrigiert(id); }
function rvM5Period(id, v) { if (typeof reviewData.valuesMap[id] !== 'object') reviewData.valuesMap[id] = { count: 0, period: 'W' }; reviewData.valuesMap[id].period = v; rvMarkEdited(id); rvQuelleKorrigiert(id); }

// Zeichnet die hochgeladene PDF zuverlässig mit PDF.js in die linke Vorschau.
// Fällt auf ein <iframe> zurück, falls die Bibliothek fehlt oder das Rendern scheitert.
async function renderPdfPreview(file, container) {
    const iframeFallback = () => {
        try { container.innerHTML = `<iframe src="${URL.createObjectURL(file)}" title="Gutachten"></iframe>`; }
        catch (e) { container.innerHTML = '<div style="color:#e5e7eb;font-family:var(--font-mono);font-size:11px;padding:16px;">Vorschau nicht möglich – bitte „In neuem Tab öffnen" nutzen.</div>'; }
    };
    if (typeof pdfjsLib === 'undefined') { iframeFallback(); return; }
    // Zeitsperre: hängt das Zeichnen (z.B. sehr große Datei), wird automatisch auf iframe umgeschaltet.
    let finished = false;
    const guard = setTimeout(() => { if (!finished) { finished = true; iframeFallback(); } }, 12000);
    try {
        const buf = await file.arrayBuffer();
        const pdf = await pdfjsLib.getDocument({ data: buf }).promise;
        if (finished) return; // Zeitsperre hat bereits umgeschaltet
        container.innerHTML = '';
        const maxPages = Math.min(pdf.numPages, 40); // Sicherheitslimit gegen sehr große Dokumente
        for (let i = 1; i <= maxPages; i++) {
            const page = await pdf.getPage(i);
            if (finished) return;
            const viewport = page.getViewport({ scale: 1.5 });
            const canvas = document.createElement('canvas');
            canvas.width = viewport.width;
            canvas.height = viewport.height;
            canvas.style.cssText = 'display:block;margin:0 auto 12px;max-width:100%;height:auto;box-shadow:0 2px 8px rgba(0,0,0,0.35);background:#fff;';
            container.appendChild(canvas);
            await page.render({ canvasContext: canvas.getContext('2d'), viewport }).promise;
        }
        if (pdf.numPages > maxPages) {
            const more = document.createElement('div');
            more.style.cssText = 'color:#cbd5e1;font-family:var(--font-mono);font-size:10px;text-align:center;padding:8px;';
            more.textContent = `… ${pdf.numPages - maxPages} weitere Seite(n) über „In neuem Tab öffnen" einsehen.`;
            container.appendChild(more);
        }
        finished = true;
        clearTimeout(guard);
    } catch (e) {
        finished = true;
        clearTimeout(guard);
        console.warn('PDF.js-Vorschau fehlgeschlagen, nutze iframe:', e);
        iframeFallback();
    }
}

function openImportReview(file, data, mimeType) {
    if (typeof setzeReviewKopfZurueck === 'function') setzeReviewKopfZurueck();
    if (typeof merkeImportDokument === 'function') merkeImportDokument(file, mimeType);
    reviewData = normalizeImport(data);
    if (reviewBlobUrl) { try { URL.revokeObjectURL(reviewBlobUrl); } catch (e) {} }
    reviewBlobUrl = URL.createObjectURL(file);
    const left = document.getElementById('review-pdf');
    left.innerHTML = '';
    // Kopfzeile mit Dateiname + immer verfügbarem Fallback-Link (öffnet die PDF im neuen Tab)
    const bar = document.createElement('div');
    bar.className = 'review-pdf-bar';
    bar.innerHTML = `<span>${escapeHtml(file && file.name ? file.name : 'Dokument')}</span>`
        + `<a href="${reviewBlobUrl}" target="_blank" rel="noopener">In neuem Tab öffnen ↗</a>`;
    left.appendChild(bar);
    const content = document.createElement('div');
    content.className = 'review-pdf-content';
    left.appendChild(content);
    if (mimeType && mimeType.startsWith('image/')) {
        content.innerHTML = `<img src="${reviewBlobUrl}" alt="Gutachten" style="max-width:100%;display:block;margin:0 auto;">`;
    } else {
        renderPdfPreview(file, content);
    }
    document.getElementById('review-form').innerHTML = buildReviewForm(reviewData);
    rvZeigeScanHinweis();
    rvPruefePlausibel();
    rvZeigeModulZeilen();
    rvZeigeModulGegenprobe();
    if (typeof rvZeigeModulMelder === 'function') rvZeigeModulMelder();
    if (typeof rvZeigeGesamtGegenprobe === 'function') rvZeigeGesamtGegenprobe();
    if (typeof rvZeigeStellungnahmePruefung === 'function') rvZeigeStellungnahmePruefung();
    if (typeof nameHinweisAnzeigen === 'function') nameHinweisAnzeigen();
    document.getElementById('review-overlay').classList.add('active');
    // Vorbereitung (Regel 77): strittige Spalten-Module gleich AUTOMATISCH per Bild nachlesen,
    // wenn ein KI-Schlüssel vorliegt – der Berater muss den Knopf nicht erst suchen. Best-effort;
    // ohne Schlüssel oder Datei passiert nichts, der Knopf bleibt. Nichts wird eingetragen (Regel 11).
    if (typeof bildNachfrageAutoNoetig === 'function' && bildNachfrageAutoNoetig(reviewData)
        && letzterUpload && letzterUpload.base64
        && typeof apiSchluesselVorhanden === 'function' && apiSchluesselVorhanden()
        && typeof modulBildNachfrage === 'function') {
        setTimeout(() => { try { modulBildNachfrage(); } catch (e) {} }, 400);
    }
}

function closeReview() {
    document.getElementById('review-overlay').classList.remove('active');
    if (reviewBlobUrl) { try { URL.revokeObjectURL(reviewBlobUrl); } catch (e) {} reviewBlobUrl = null; }
    // Überschrift und Schaltflächen wieder auf das Einlesen stellen, falls die Ansicht
    // zuletzt zum Korrigieren geöffnet war.
    if (typeof setzeReviewKopfZurueck === 'function') setzeReviewKopfZurueck();
}

// Übernimmt die (geprüften/korrigierten) Werte in die App.
function applyImportedData(rev) {
    /* PUNKT 2 (Regel 75): Ein Upload LÖSCHT NICHTS. Vorhandene Angaben – Notizen, Befund,
       Erfassung, Zeiterfassung, Anlagen, die geschriebene Stellungnahme und ausgefüllte
       Stammfelder – bleiben erhalten; das Gutachten ERGÄNZT nur (Vorgabe des Verfassers:
       „nur sinnvoll ergänzt oder ausgetauscht, nie gelöscht"). Früher begann jeder Import
       einen neuen Fall und leerte alles – getätigte Eintragungen waren verschwunden. Ein
       echter neuer Fall läuft jetzt über neuerFallZuruecksetzen() (Knopf „Neuer Fall"). */
    // Stammfelder und Diagnosen sichern, BEVOR init() die Diagnosezeilen neu baut.
    const altStam = {};
    document.querySelectorAll('#tab-1 [id^="stam-"]').forEach(el => { altStam[el.id] = (el.value || '').trim(); });
    // Die Mitschrift des Erstgesprächs sichern (Regel 75, Loch geschlossen). Sie steht NICHT
    // unter „#tab-1 [id^=stam-]", sondern im Reiter „Einschätzung" (#erstgespraech-notes), den
    // init() über innerHTML NEU aufbaut – dabei ging das Feld verloren und wurde nur aus der
    // Variablen erstgespraechNotes wiederhergestellt. War die Variable nicht synchron, standen
    // die Notizen nach einem Upload „wieder vollständig verschwunden" da. Deshalb den LIVE-Wert
    // des Feldes sichern (Vorrang vor der Variablen – er ist, was der Berater sieht) und nach
    // init() in Feld UND Variable zurückschreiben. Die Mitschrift ist die Hauptquelle der
    // erzeugten Texte (Regel 49) und darf durch einen Import nie verloren gehen.
    const altNotizFeld = (document.getElementById('erstgespraech-notes') || {}).value;
    const altNotizen = (typeof altNotizFeld === 'string' && altNotizFeld.trim())
        ? altNotizFeld
        : (typeof erstgespraechNotes === 'string' ? erstgespraechNotes : '');
    const altDiag = [];
    for (let i = 1; document.getElementById('diag-icd-' + i) || document.getElementById('diag-txt-' + i); i++) {
        const ic = ((document.getElementById('diag-icd-' + i) || {}).value || '').trim();
        const tx = ((document.getElementById('diag-txt-' + i) || {}).value || '').trim();
        if (ic || tx) altDiag.push({ icd: ic, text: tx });
    }

    init();
    // Mitschrift nach dem Neuaufbau des Reiters zurückschreiben – in Feld UND Variable, damit
    // beide wieder synchron sind (Regel 75). Ein Upload ergänzt, er löscht nie.
    erstgespraechNotes = altNotizen || '';
    (function () {
        const el = document.getElementById('erstgespraech-notes');
        if (el) { el.value = erstgespraechNotes; if (typeof autoResize === 'function') autoResize(el); }
    })();
    const setVal = (id, val) => { const el = document.getElementById(id); if (el && val !== undefined && val !== null) el.value = val; };
    // Stammfelder: Ausgefülltes bleibt (Handeintrag hat Vorrang), Leeres wird aus dem Gutachten
    // gefüllt. Abweichungen zeigt die Prüfansicht, überschrieben wird nichts (Regel 11).
    const fuelleLeer = (id, val) => {
        const el = document.getElementById(id); if (!el) return;
        if (altStam[id]) el.value = altStam[id];
        else if (val !== undefined && val !== null && String(val) !== '') el.value = val;
    };
    fuelleLeer('stam-betreffend', rev.stam.betreffend);
    fuelleLeer('stam-geboren', rev.stam.geboren);
    // Kundennummer steht nicht im Gutachten – einen Handeintrag behalten.
    const elKunde = document.getElementById('stam-kundennummer');
    if (elKunde && altStam['stam-kundennummer']) elKunde.value = altStam['stam-kundennummer'];
    fuelleLeer('stam-kasse', rev.stam.kasse);
    fuelleLeer('stam-versnr', rev.stam.versnr);
    fuelleLeer('stam-bescheid', rev.stam.bescheid);
    fuelleLeer('stam-antrag', rev.stam.antrag);
    fuelleLeer('stam-organisation', rev.stam.organisation);
    fuelleLeer('stam-begutachtung', rev.stam.begutachtung);
    // Durchführungsart: nur füllen, wenn noch keine gewählt ist.
    (function () {
        const el = document.getElementById('stam-art'); if (!el) return;
        if (altStam['stam-art']) el.value = altStam['stam-art'];
        else if (rev.stam.art) el.value = normalizeArt(rev.stam.art);
    })();
    fuelleLeer('stam-anamnese', rev.anamnese);
    fuelleLeer('stam-befund', rev.befund);
    // GESAMTPUNKTE/PFLEGEGRAD (GUTACHTEN) werden unten aus der Rechnung gesetzt (Regel 67).
    // Geburts- und Begutachtungsdatum stehen jetzt fest – Altersklasse nachziehen.
    if (typeof kinderAnsichtAktualisieren === 'function') kinderAnsichtAktualisieren();
    // Diagnosen zusammenführen: vorhandene behalten, neue aus dem Gutachten ergänzen (ohne Dubletten).
    const diagMerge = altDiag.slice();
    (rev.diagnoses || []).forEach(d => {
        const neu = { icd: (d.icd || '').trim(), text: (d.text || '').trim() };
        if (!neu.icd && !neu.text) return;
        const schon = diagMerge.some(x =>
            (neu.icd && x.icd && x.icd.toUpperCase() === neu.icd.toUpperCase()) ||
            (!neu.icd && !x.icd && x.text && neu.text && x.text.toLowerCase() === neu.text.toLowerCase()));
        if (!schon) diagMerge.push(neu);
    });
    ensureDiagRows(Math.max(DIAG_MIN_ROWS, diagMerge.length));
    diagMerge.forEach((d, idx) => { setVal(`diag-icd-${idx + 1}`, d.icd); setVal(`diag-txt-${idx + 1}`, d.text); });

    // Bewertungen des Gutachtens setzen – das ist der Zweck des Imports („ausgetauscht").
    // Notizen, Befund, Erfassung, Zeiterfassung, Anlagen und die geschriebene Stellungnahme
    // bleiben UNANGETASTET (Regel 75); stateZweit (Anhörung) und die Kontinenzangabe ebenso.
    stateOrig = { special: rev.special || 0, values: {},
                  kontinenz: (stateOrig && stateOrig.kontinenz) || { harn: null, stuhl: null } };
    stateEigene = { special: rev.special || 0, values: {},
                    kontinenz: (stateEigene && stateEigene.kontinenz) || { harn: null, stuhl: null } };
    // extracted nur setzen, wenn es eine KI-Zusammenfassung gibt; sonst wird das
    // Vorgutachten aus den (präzisen) Einzelkriterien berechnet.
    if (rev.extracted) {
        stateOrig.extracted = { raws: rev.extracted.raws.slice(), weights: rev.extracted.weights.slice(), total: rev.extracted.total, pg: rev.extracted.pg };
    }

    ITEMS.forEach(i => {
        const v = rev.valuesMap[i.id];
        if (i.m === 5 && i.group !== 'D') {
            const o = (v && typeof v === 'object') ? { count: Number(v.count) || 0, period: v.period || 'W' } : { count: 0, period: 'W' };
            stateOrig.values[i.id] = { count: o.count, period: o.period };
            stateEigene.values[i.id] = { count: o.count, period: o.period };
        } else {
            const n = Number(v) || 0;
            stateOrig.values[i.id] = n;
            stateEigene.values[i.id] = n;
        }
    });

    // Ab hier gilt: die App traegt von sich aus nichts mehr ein. Alles Weitere sind
    // Vorschlaege, die der Berater ausdruecklich anhaken muss.
    protokolliereImport(ITEMS.filter(i => i.m).length);
    // Merken, welche Kriterien die KI tatsaechlich gelesen hat – die uebrigen sind beim
    // spaeteren Korrigieren die wahrscheinlichsten Kandidaten.
    if (typeof letzteProvided !== 'undefined') letzteProvided = rev.provided || null;
    if (typeof veraltetZuruecksetzen === 'function') veraltetZuruecksetzen();
    fillTable('orig'); fillTable('own'); calculate('orig'); calculate('own'); syncSpecialUI();
    // „Wenn ich Werte übernehme, muss das da aufgeführt werden" (Vorgabe des Verfassers):
    // GESAMTPUNKTE/PFLEGEGRAD (GUTACHTEN) auf die übernommenen Modulwerte setzen, damit
    // Kopffeld und Tabelle „Modulergebnisse laut Gutachten" dasselbe zeigen. Widerspruch,
    // Erstantrag und Höherstufung laufen alle hier durch.
    if (typeof gutachtenFelderAusRechnung === 'function') gutachtenFelderAusRechnung('orig');
    // Höherstufungsantrag: die in der Prüfansicht freigegebenen Angaben eintragen
    if (typeof vorbefundImportUebernehmen === 'function') vorbefundImportUebernehmen(rev);
    if (typeof renderErfassung === 'function') renderErfassung();
    setTimeout(() => { autoResize(document.getElementById('stam-anamnese')); autoResize(document.getElementById('stam-befund')); }, 200);
}

/* Echter neuer Fall: alles zurücksetzen (Regel 75). Das tat früher jeder Gutachten-Import –
   jetzt nur noch dieser Knopf, damit ein Upload keine Angaben mehr löscht. */
function neuerFallZuruecksetzen() {
    init();
    document.querySelectorAll('#tab-1 [id^="stam-"]').forEach(el => {
        if (el.tagName === 'SELECT') el.selectedIndex = 0; else el.value = '';
    });
    ensureDiagRows(DIAG_MIN_ROWS);
    for (let i = 1; document.getElementById('diag-icd-' + i); i++) {
        const ic = document.getElementById('diag-icd-' + i), tx = document.getElementById('diag-txt-' + i);
        if (ic) ic.value = ''; if (tx) tx.value = '';
    }
    stateOrig = { special: 0, values: {}, kontinenz: { harn: null, stuhl: null } };
    stateEigene = { special: 0, values: {}, kontinenz: { harn: null, stuhl: null } };
    stateZweit = { special: 0, values: {}, kontinenz: { harn: null, stuhl: null } };
    if (typeof setzeStellungnahme === 'function') setzeStellungnahme(""); else appealDraft = "";
    erstgespraechNotes = "";
    const notes = document.getElementById('erstgespraech-notes'); if (notes) notes.value = "";
    if (typeof befundLaden === 'function') befundLaden({});
    if (typeof erfassungLaden === 'function') erfassungLaden({});
    if (typeof vorschlagGruende !== 'undefined') vorschlagGruende = {};
    if (typeof zeitReset === 'function') zeitReset();
    if (typeof unterlagenZuruecksetzen === 'function') unterlagenZuruecksetzen(true);
    if (typeof veraltetZuruecksetzen === 'function') veraltetZuruecksetzen();
    if (typeof protokollLeeren === 'function') protokollLeeren();
    fillTable('orig'); fillTable('own'); calculate('orig'); calculate('own'); syncSpecialUI();
    if (typeof kinderAnsichtAktualisieren === 'function') kinderAnsichtAktualisieren();
    if (typeof renderErfassung === 'function') renderErfassung();
    if (typeof renderZeiterfassung === 'function') renderZeiterfassung();
}

// Knopf „Neuer Fall": erst nachfragen, dann zurücksetzen (nutzt das Modal aus js/nachimport.js).
function neuerFallBestaetigen() {
    if (typeof nachImportModal === 'function') {
        nachImportModal('Neuen Fall beginnen?',
            'Alle erfassten Angaben dieses Falls – Notizen, Befund, Erfassung, Zeiterfassung, '
            + 'Anlagen und die geschriebene Stellungnahme – werden zurückgesetzt. Ihr zuletzt '
            + 'gespeicherter Fall bleibt als Datei erhalten.',
            [
                { text: 'Abbrechen', kind: 'btn-secondary', fn: null },
                { text: 'Ja, neuer Fall', kind: 'btn-primary', fn: function () {
                    neuerFallZuruecksetzen();
                    if (typeof showToast === 'function') showToast('Neuer Fall – alle Angaben zurückgesetzt.', 'success');
                } }
            ]);
    } else if (confirm('Neuen Fall beginnen? Alle erfassten Angaben werden zurückgesetzt.')) {
        neuerFallZuruecksetzen();
    }
}

function applyReviewedImport() {
    // Beim Anhörungsverfahren gehen die Werte in die dritte Spalte; der bestehende Fall
    // (Erstgutachten, eigene Bewertung, Notizen, Stellungnahme) bleibt unangetastet.
    // Rekonstruktion aus der damaligen Stellungnahme: Es wird ausschließlich die eigene
    // Beurteilung gesetzt. Erstgutachten, Stammdaten und Notizen bleiben unberührt.
    if (importZiel === 'stellungnahme' && typeof uebernehmeAlteStellungnahme === 'function') {
        uebernehmeAlteStellungnahme(reviewData);
        const ausPS = (reviewData.rekonstruiert || []).length;
        importZiel = 'orig';
        closeReview();
        switchTab(1);
        showToast('Eigene Beurteilung übernommen. ' + ausPS + ' Kriterien stammen aus Ihrer '
            + 'damaligen Stellungnahme, alle übrigen aus dem Erstgutachten. '
            + 'Das Erstgutachten selbst blieb unverändert.', 'success');
        if (typeof nachImportAblauf === 'function') nachImportAblauf('stellungnahme');
        return;
    }
    if (importZiel === 'zweit' && typeof uebernehmeAnhoerung === 'function') {
        uebernehmeAnhoerung(reviewData);
        closeReview();
        switchTab(1);
        showToast("Anhörungsgutachten übernommen. Ihr Widerspruchsfall bleibt unverändert.", "success");
        if (typeof nachImportAblauf === 'function') nachImportAblauf('zweit');
        return;
    }
    applyImportedData(reviewData);
    closeReview();
    switchTab(1);
    showToast("Werte geprüft und übernommen.", "success");
    // Fall aus der Fallablage (Regel 87): den übernommenen Stand sofort in seinem Ordner sichern.
    if (typeof fallNachImportSpeichern === 'function') fallNachImportSpeichern();
    if (typeof nachImportAblauf === 'function') nachImportAblauf('orig');
}

function buildReviewForm(rev) {
    const esc = escapeHtml;
    const modNames = ["Mobilität", "Kognitive Fähigkeiten", "Verhaltensweisen", "Selbstversorgung", "Krankheitsbed. Anforderungen", "Alltagsgestaltung"];
    let html = '';
    html += '<div id="rev-scan-hinweis"></div>';

    // Rekonstruktion aus einer alten Stellungnahme: Hier gibt es keine Stammdaten und
    // keine Modulsummen zu prüfen – nur die Wertungen. Alles andere wegzulassen ist
    // wichtig, sonst sähe es aus, als würde auch der Fallkopf überschrieben.
    if (rev.nurKriterien) {
        const anzahl = (rev.rekonstruiert || []).length;
        const namen = (rev.rekonstruiert || [])
            .map(id => (ITEMS.find(i => i.id === id) || {}).nr).filter(Boolean);
        html += `<div class="rev-section"><div class="rev-sec-title">Aus Ihrer damaligen Stellungnahme gelesen</div>
            <p style="font-size:12px;line-height:1.65;color:var(--text-secondary);padding:0 2px">
              In <b>${anzahl}</b> Kriterien wurde damals widersprochen${namen.length ? ': ' + esc(namen.join(', ')) : ''}.
              Diese Wertungen stehen unten bereits eingetragen. <b>Alle übrigen Kriterien
              entsprechen dem Erstgutachten</b> – so ist der Widerspruch damals entstanden.
              Übernommen wird ausschließlich Ihre eigene Beurteilung; das Erstgutachten und
              die Stammdaten bleiben unberührt.
            </p>`;
        if ((rev.nichtZuordenbar || []).length) {
            html += `<div class="hinweis-warnung" style="margin-top:10px"><b>Nicht zuzuordnen:</b>
                ${esc(rev.nichtZuordenbar.join(' · '))}<br>
                Diese Angaben aus der Stellungnahme passten zu keiner Stufe. Bitte unten von Hand setzen –
                die App trägt hier bewusst nichts ein.</div>`;
        }
        html += `<div id="rev-stellungnahme-pruefung" style="margin-top:10px"></div></div>`;
        html += buildReviewKriterien(rev);
        return html;
    }

    const tf = (label, k, type) => `<label class="rev-field"><span>${label}</span><input type="${type || 'text'}" id="rev-stam-${k}" value="${esc(rev.stam[k] || '')}" oninput="rvStam('${k}',this.value)"></label>`;
    html += `<div class="rev-section"><div class="rev-sec-title">Stammdaten</div><div class="rev-grid">`;
    html += tf('Betreffend', 'betreffend');
    html += `</div><div id="rev-name-pruefung"></div><div class="rev-grid">`;
    html += tf('Geboren am', 'geboren', 'date');
    html += tf('Kasse', 'kasse');
    html += tf('Versicherungs-Nr.', 'versnr');
    html += tf('Bescheiddatum', 'bescheid', 'date');
    html += tf('Antragsdatum', 'antrag', 'date');
    html += tf('Gutachtenorganisation', 'organisation');
    html += tf('Begutachtungsdatum', 'begutachtung', 'date');
    html += `<label class="rev-field"><span>Durchführungsart</span><select onchange="rvStam('art',this.value)">${DURCHFUEHRUNGSARTEN.map(o => `<option ${rev.stam.art === o ? 'selected' : ''}>${escapeHtml(o)}</option>`).join('')}</select></label>`;
    html += tf('Pflegegrad (Gutachten)', 'pg');
    html += tf('Gesamtpunkte (Gutachten)', 'pts');
    html += `</div><div id="rev-plausibel" style="margin-top:10px"></div></div>`;

    html += `<div class="rev-section"><label class="rev-field rev-inline"><input type="checkbox" ${rev.special == 1 ? 'checked' : ''} onchange="reviewData.special=this.checked?1:0; specialGeaendert=true;"> <span>Besondere Bedarfskonstellation (§ 15 Abs. 4) – Gebrauchsunfähigkeit beider Arme und Beine</span></label></div>`;

    // So viele Zeilen wie Diagnosen gefunden wurden, mindestens sechs, plus eine Leerzeile
    html += `<div class="rev-section"><div class="rev-sec-title">Diagnosen</div><div id="rev-diag-rows">`;
    const diagAnzahl = Math.max(6, (rev.diagnoses || []).length + 1);
    for (let idx = 0; idx < diagAnzahl; idx++) {
        const d = rev.diagnoses[idx] || { icd: '', text: '' };
        html += `<div class="rev-diag"><input placeholder="ICD 10" style="width:120px" value="${esc(d.icd || '')}" oninput="rvDiag(${idx},'icd',this.value)"><input placeholder="Diagnose" value="${esc(d.text || '')}" oninput="rvDiag(${idx},'text',this.value)"></div>`;
    }
    html += `</div><button type="button" class="btn btn-secondary" style="margin-top:8px" onclick="rvAddDiagRow()">+ Weitere Diagnose</button></div>`;

    // Modul-Zusammenfassung nur anzeigen, wenn sie von der KI kam. Bei lokal ausgelesenen
    // Kriterien wird das Vorgutachten automatisch aus den Einzelkriterien berechnet.
    if (rev.extracted) {
        html += `<div class="rev-section"><div class="rev-sec-title">Modul-Ergebnisse laut Gutachten</div><div class="rev-mod-grid"><div class="rev-mod-head">Modul</div><div class="rev-mod-head">Einzelpkt</div><div class="rev-mod-head">Gew. Pkt</div>`;
        for (let m = 0; m < 6; m++) {
            html += `<div>${m + 1}. ${modNames[m]}</div><div><input type="number" step="1" value="${rev.extracted.raws[m]}" oninput="rvExtract('raws',${m},this.value)"></div><div><input type="number" step="0.01" value="${rev.extracted.weights[m]}" oninput="rvExtract('weights',${m},this.value)"></div>`;
        }
        html += `<div><b>Gesamt / PG</b></div><div><input type="number" step="1" id="rev-extract-pg" value="${rev.extracted.pg}" oninput="rvExtract('pg',0,this.value)" title="Pflegegrad"></div><div><input type="number" step="0.01" id="rev-extract-total" value="${rev.extracted.total}" oninput="rvExtract('total',0,this.value)" title="Gesamtpunkte"></div>`;
        html += `</div><div id="rev-modul-melder" style="margin-top:10px"></div>`
              + `<div id="rev-bild-nachfrage" style="margin-top:10px"></div>`
              + `<div id="rev-gesamt-pruefung" style="margin-top:10px"></div>`
              + `<div id="rev-modul-zeilen" style="margin-top:10px"></div>`
              + `<div id="rev-modul-pruefung" style="margin-top:10px"></div></div>`;
    }

    html += `<div class="rev-section"><div class="rev-sec-title">Anamnese</div><textarea class="rev-textarea" oninput="rvText('anamnese',this.value)">${esc(rev.anamnese || '')}</textarea></div>`;
    html += `<div class="rev-section"><div class="rev-sec-title">Befund</div><textarea class="rev-textarea" oninput="rvText('befund',this.value)">${esc(rev.befund || '')}</textarea></div>`;
    if (typeof vorbefundReviewHtml === 'function') html += vorbefundReviewHtml(rev);

    html += buildReviewKriterien(rev);
    return html;
}

// Der Kriterienteil der Prüfansicht. Eigene Funktion, weil ihn zwei Wege brauchen:
// der Gutachten-Import und die Rekonstruktion aus einer alten Stellungnahme.
function buildReviewKriterien(rev) {
    const esc = escapeHtml;
    const modNames = ["Mobilität", "Kognitive Fähigkeiten", "Verhaltensweisen", "Selbstversorgung", "Krankheitsbed. Anforderungen", "Alltagsgestaltung"];
    // Bei der Rekonstruktion bedeutet „erkannt" etwas anderes: gemeint sind die
    // Kriterien, die in der Stellungnahme tatsächlich aufgeführt waren.
    const rekon = rev.nurKriterien ? new Set(rev.rekonstruiert || []) : null;
    const kopf = rev.nurKriterien
        ? `Einzelkriterien (NBA) — <span style="color:var(--green)">grün = aus der Stellungnahme gelesen</span> · <span style="color:var(--yellow)">gelb = unverändert aus dem Erstgutachten</span>`
        : `Einzelkriterien (NBA) — <span style="color:var(--green)">grün = erkannt</span> · <span style="color:var(--yellow)">gelb = nicht erkannt</span>`;
    let html = `<div class="rev-section"><div class="rev-sec-title">${kopf}</div>`;
    /* ZWEI QUELLEN: Bilanz und Filter. Nicht gefundene Kriterien werden nicht mehr still
       als „selbständig" (0) übernommen, sondern hier ausgewiesen. */
    if (rev.quellen) {
        const b = quellenBilanz(rev.quellen);
        html += `<div class="rev-bilanz">
            <b>${b.gelesen} von ${b.gesamt} Kriterien gelesen</b> (ohne die besondere Bedarfskonstellation) ·
            <span style="color:var(--green)">${b.beide} von beiden Quellen bestätigt</span> ·
            <span style="color:${b.konflikt ? 'var(--red)' : 'var(--text-muted)'}">${b.konflikt} abweichend</span> ·
            <span style="color:${b.fehlt ? 'var(--red)' : 'var(--text-muted)'}">${b.fehlt} nicht gefunden</span> ·
            <span style="color:${b.unsicher ? 'var(--yellow)' : 'var(--text-muted)'}">${b.unsicher} unsicher oder nur aus einer Quelle</span>
            <label style="margin-left:12px;font-weight:600"><input type="checkbox" id="rev-nur-pruefen"
                onchange="rvNurZuPruefen(this.checked)"> nur zu prüfende zeigen (${b.zuPruefen})</label>
            <div style="font-size:11px;color:var(--text-muted);margin-top:4px;font-weight:400">
                Gelesen wird doppelt: koordinatengenau aus der Tabelle und durch die KI. Stimmen beide
                überein, gilt der Wert als gesichert. Bitte nur die übrigen prüfen.</div>
        </div>`;
    }
    /* BILD-ZUERST auf Knopfdruck (Modus): Nur beim echten Gutachten-Import und nur, solange
       die Datei noch im Speicher liegt. Liest alle Spalten-Module aus dem Bild – der
       verlässlichste, layout-unabhängige Weg; der Koordinaten-/Textleser ist dann die
       Gegenprobe. Nichts wird automatisch übernommen (Regel 11). */
    if (!rev.nurKriterien && letzterUpload && letzterUpload.base64 && gruendlichModule().length) {
        html += `<div class="rev-bild-zuerst" style="margin:6px 0 12px">
            <button type="button" onclick="gruendlichBildLesen()">🖼 Gründlich per Bild lesen (alle Spalten-Module)</button>
            <span style="margin-left:8px;color:var(--text-muted);font-size:12px">Liest Modul 1–4 und 6 neu aus dem Bild;
            der bisher gelesene Wert bleibt als Gegenprobe. Dauert etwas und braucht einen gültigen KI-Schlüssel.</span>
            <div id="rev-gruendlich-bild" style="margin-top:8px"></div>
        </div>`;
    }
    for (let m = 1; m <= 6; m++) {
        html += `<div class="rev-mod-label">Modul ${m}: ${modNames[m - 1]}</div>`;
        ITEMS.filter(i => i.m === m).forEach(i => {
            const ok = rekon ? rekon.has(i.id) : rev.provided.has(i.id);
            const v = rev.valuesMap[i.id];
            let control = '';
            if (i.m === 5 && i.group !== 'D') {
                const noDaily = [55, 56, 57].includes(i.id);
                const cnt = (v && typeof v === 'object') ? v.count : 0;
                const per = (v && typeof v === 'object') ? v.period : 'W';
                control = `<input type="number" min="0" max="60" step="1" value="${cnt}" style="width:60px" oninput="rvM5Count(${i.id},this.value)"><select onchange="rvM5Period(${i.id},this.value)">${(noDaily ? ['W', 'M'] : ['D', 'W', 'M']).map(p => `<option value="${p}" ${per === p ? 'selected' : ''}>${p === 'D' ? 'Tag' : p === 'W' ? 'Woche' : 'Monat'}</option>`).join('')}</select>`;
            } else if (i.opts) {
                const cur = (typeof v === 'number') ? v : 0;
                control = `<select onchange="rvValNum(${i.id},this.value)">${i.opts.map((o, oi) => `<option value="${oi}" ${cur === oi ? 'selected' : ''}>${esc(o)}</option>`).join('')}</select>`;
            }
            const q = rev.quellen ? rev.quellen[i.nr] : null;
            const pruefen = quelleZuPruefen(q);
            const klasse = q ? (q.status === 'beide' ? 'rev-ok' : (pruefen ? 'rev-missing' : 'rev-ok')) : (ok ? 'rev-ok' : 'rev-missing');
            html += `<div class="rev-crit ${klasse}${pruefen ? ' rev-pruefen' : ''}" id="rev-row-${i.id}"` +
                `><span class="rev-crit-nr">${i.nr}</span><span class="rev-crit-title">${esc(i.title)}` +
                `${q ? quelleHinweisHtml(i, q) : ''}</span><span class="rev-crit-ctrl">${control}</span></div>`;
        });
    }
    html += `</div>`;
    return html;
}

// ===== FAMILIARA STELLUNGNAHME (Format 1:1 wie Muster-PDF) =====
