// Teil des Pflegegradassistenten für Berater. Diese Datei wurde aus der frueheren
// Einzeldatei index.html herausgeloest; der Inhalt ist unveraendert.
// Wählt die Vorlage nach Vorgangsart: Widerspruch wie bisher, sonst die Antragsvorlage.
function baueDokument(notes, begruendungen, allgemeinText, anamneseZusammenfassung) {
    // Die Anhörung hat eine eigene Vorlage: zwei Gutachtenblöcke, drei Spalten,
    // nur die strittig gebliebenen Kriterien.
    if (typeof appModus !== 'undefined' && appModus === 'anhoerung') {
        return (typeof buildAnhoerung === 'function')
            ? buildAnhoerung(notes, begruendungen, allgemeinText) : null;
    }
    if (typeof appModus !== 'undefined' && appModus !== 'widerspruch'
        && typeof buildHoeherstufung === 'function') {
        return buildHoeherstufung(notes, begruendungen, allgemeinText, anamneseZusammenfassung);
    }
    return buildStellungnahme(notes, begruendungen, allgemeinText);
}

function buildStellungnahme(notesOverride, begruendungen, allgemeinText) {
    const g = id => (document.getElementById(id)?.value || '').trim();
    const esc = escapeHtml;
    const f2 = n => Number(n).toFixed(2).replace('.', ',');
    // Datenfeld im Fließtext: wird beim erneuten Generieren gezielt aktualisiert (Text bleibt erhalten).
    const df = (key, val) => `<span data-f="${key}">${esc(val == null ? '' : String(val))}</span>`;

    // Name immer als "Herr/Frau Vorname Nachname". Liegt noch "Nachname, Vorname" vor,
    // wird umgedreht (Anrede ergänzt die Auslese).
    let name = g('stam-betreffend');
    const cm = name.match(/^([^,]+),\s*(.+)$/);
    if (cm && !/^(herr|frau)/i.test(name)) name = (cm[2] + ' ' + cm[1]).trim();
    if (!name) name = 'Herr/ Frau';
    const geb = formatDE(g('stam-geboren'));
    const kasse = g('stam-kasse');
    const versnr = g('stam-versnr');
    const bescheid = formatDE(g('stam-bescheid'));
    const org = g('stam-organisation') || 'Medizinischer Dienst';
    const begut = formatDE(g('stam-begutachtung'));
    const art = g('stam-art');
    const antrag = formatDE(g('stam-antrag')) || '__.__.____';

    const notesEl = document.getElementById('erstgespraech-notes');
    if (notesEl) erstgespraechNotes = notesEl.value;
    const notes = (typeof notesOverride === 'string' ? notesOverride : (erstgespraechNotes || '')).trim();
    const verf = getVerfasser();

    const rO = calculateInternal('orig');
    const rE = calculateInternal('own');
    // Handeingabe und Einzelkriterien abgleichen – eine Tabellenspalte darf sich nicht widersprechen
    const gaO = gutachtenAngaben(rO, g('stam-pg-manual'), g('stam-pts-manual'));
    const origPG = gaO.pg;
    const origPts = gaO.pts;
    // Ein Pflegegrad 0 existiert nicht – dort heißt es immer „kein Pflegegrad".
    const istKeinPG = v => { const s = String(v == null ? '' : v).trim(); return s === '' || s === '0' || /^kein/i.test(s); };
    // Eingaben wie „Pflegegrad 3" oder „3" gleich behandeln – sonst „Pflegegrad Pflegegrad 3"
    const pgWert = v => { const z = pflegegradZahl(v); return z > 0 ? String(z) : (istKeinPG(v) ? 'kein Pflegegrad' : String(v).trim()); };  // Datenzeile, Tabelle
    const pgSatz = v => { const z = pflegegradZahl(v); return z > 0 ? 'Pflegegrad ' + z : (istKeinPG(v) ? 'kein Pflegegrad' : String(v).trim()); };  // Fließtext
    const origPGTxt = pgWert(origPG);
    const eigPGTxt = pgWert(rE.pg);
    /* Fazit: Ergibt die eigene Einschätzung denselben Pflegegrad wie das Gutachten, hat das
       Gutachten die Einschränkungen „hinreichend" berücksichtigt, und der Pflegegrad gilt
       „weiterhin". Bei einem abweichenden Ergebnis bleibt die bisherige Formulierung. */
    const fazitGleich = gleicherPflegegrad(origPG, rE.pg);
    // Liegt die eigene Einschätzung darunter, wird auf das Risiko einer Rückstufung hingewiesen.
    const fazitNiedriger = niedrigererPflegegrad(origPG, rE.pg);
    const fazitArt = fazitGleich ? 'gleich' : (fazitNiedriger ? 'niedriger' : 'abweichend');

    // Abweichende Einzelkriterien ermitteln
    const diffs = computeDiffs();

    const row = (label, o, e, bold) => `<tr><td${bold ? ' style="font-weight:bold"' : ''}>${esc(label)}</td><td class="num">${o}</td><td class="num">${e}</td></tr>`;
    const tableRows = [
        // Die Modulnummern richten sich nach dem Gutachten: 4.x beim Medizinischen
        // Dienst, 5.x bei Medicproof.
        row(modulNr(1, org) + ' Mobilität', f2(rO.weights[0]), f2(rE.weights[0])),
        row(modulNr(2, org) + ' Kognitive und kommunikative Fähigkeiten', f2(rO.weights[1]), f2(rE.weights[1])),
        row(modulNr(3, org) + ' Verhaltensweisen und psychische Problemlagen', f2(rO.weights[2]), f2(rE.weights[2])),
        row('Höchster Wert aus Modul 2 und Modul 3', f2(Math.max(rO.weights[1], rO.weights[2])), f2(Math.max(rE.weights[1], rE.weights[2])), true),
        row(modulNr(4, org) + ' Selbstversorgung', f2(rO.weights[3]), f2(rE.weights[3])),
        row(modulNr(5, org) + ' Krankheits- und therapiebedingten Anforderungen', f2(rO.weights[4]), f2(rE.weights[4])),
        row(modulNr(6, org) + ' Gestaltung des Alltagslebens und sozialer Kontakte', f2(rO.weights[5]), f2(rE.weights[5])),
        row('Summe der gewichteten Punkte', f2(rO.total), f2(rE.total), true),
        row('Pflegegrad', esc(origPGTxt), esc(eigPGTxt), true)
    ].join('');

    // Je Abweichung: KI-Begründung (BRi-gestützt) verwenden, sonst der bisherige Standardsatz.
    const bg = begruendungen || {};
    const critHtml = diffs.length
        ? diffs.map(d => {
            const txt = (bg[d.nr] || '').trim();
            // Nummern auf die Zählung des Gutachtens umstellen (bei Medicproof 5.x.y).
            const txtAnz = nummernImText(txt, org);
            let body = txtAnz
                ? txtAnz.split(/\n\s*\n/).map(p => `<div>${esc(p.trim()).replace(/\n/g, '<br>')}</div>`).join('')
                : `<div>Laut gutachterlichen Richtlinien SGB XI ist somit eine Wertung mit „${esc(d.e)}“ ableitbar.</div>`;
            // Nicht im BRi belegte Zitate sichtbar machen – sie müssen geprüft oder gestrichen werden.
            // Geprüft wird der ORIGINALTEXT: die BRi kennt nur ihre eigene Nummerierung.
            if (txt) {
                const offen = unbelegteZitate(d.nr, txt);
                if (offen.length) {
                    body += `<div class="zitat-warnung" data-warn="1">⚠ Bitte prüfen: Folgende Passage${offen.length > 1 ? 'n sind' : ' ist'} `
                          + `nicht wörtlich im BRi-Text zu ${esc(zeigeNr(d.nr, org))} belegt – vor dem Versand streichen oder korrigieren: `
                          + offen.map(z => `„${esc(z)}“`).join(' · ') + `</div>`;
                }
            }
            // Modul 5 wird je Gruppe gewertet – ohne diesen Satz sieht es aus, als
            // bewirke die Änderung nichts (oder zu viel).
            const m5 = (d.m === 5 && typeof m5WirkungSatz === 'function')
                ? m5WirkungSatz(d.nr, 'orig', 'own') : '';
            if (m5) body += `<div class="m5-wirkung">${esc(nummernImText(m5, org))}</div>`;
            // Abhängigkeit 4.2.6 <-> 4.6.1 (Regel 85): gerechneter Stützsatz, wenn beide eingeschränkt sind.
            const koppel = (typeof koppelSatz === 'function') ? koppelSatz(d.nr, 'own') : '';
            if (koppel) body += `<div class="m5-wirkung">${esc(nummernImText(koppel, org))}</div>`;
            // Zugeordnete ärztliche Unterlagen („Beigefügt: Anlage 1 …") – wie in der Anhörung
            if (typeof anlagenVerweisHtml === 'function') body += anlagenVerweisHtml(d.nr);
            // data-ai: stammt der Text von der KI? Ersatzbloecke werden beim naechsten Mal nachgeholt.
            return `<div class="crit" data-nr="${esc(d.nr)}" data-vals="${esc(d.o)}|${esc(d.e)}" data-ai="${txt ? '1' : '0'}"><div class="ct">${esc(zeigeNr(d.nr, org))}: ${esc(d.title)}</div><div>Gutachterliche Bewertung: „${esc(d.o)}“</div>${body}</div>`;
        }).join('')
        : `<p>Es wurden keine von der Begutachtung abweichenden Einzelkriterien erfasst.</p>`;

    /* „Allgemeine Angaben": bevorzugt der ausformulierte, fallbezogene Text der KI.
       Fällt die KI aus, stand hier früher die Mitschrift als Stichpunktliste – wörtlich
       und ohne Längengrenze. Stattdessen wird jetzt eine Kurzfassung gebildet
       (js/kurzfassung.js): Fließtext, thematisch gebündelt, höchstens eine halbe Seite. */
    const kiAllgemein = (allgemeinText && allgemeinText.trim())
        ? alsFliesstext(allgemeinText.trim()) : '';
    const ersatzAllgemein = kiAllgemein ? null : kurzfassungAusNotizen(notes, 'widerspruch');
    const notesBullets = kiAllgemein
        ? allgemeinAbsaetzeHtml(nummernImText(kiAllgemein, org))
        : (ersatzAllgemein && ersatzAllgemein.text
            ? allgemeinAbsaetzeHtml(nummernImText(ersatzAllgemein.text, org)) : '');

    // Doppelpunkt direkt hinter der Bezeichnung; die Angaben bleiben in ihrer Spalte
    // (Breite von .k in STELLUNGNAHME_CSS).
    const dataRow = (k, v) => `<div class="data-row"><span class="k">${esc(k)}:</span> <span>${esc(v || '')}</span></div>`;

    return `<div class="stmt" data-vorgang="widerspruch">
    <div class="stmt-head">
      <img class="stmt-logo" src="${FAMILIARA_LOGO}" alt="Familiara">
      <div class="stmt-address">Familiara GmbH<br>Wiesbadener Straße 3<br>12161 Berlin<br><br>Telefon 030 577 015 900<br>Fax 030 577 015 901<br><br>Geschäftsführer: Dr. med. Jörg A. Zimmermann<br><br>HRB 184522 B<br>Amtsgericht Berlin-Charlottenburg<br>Umsatzsteuer-ID: DE311459777<br><br>www.familiara.de<br>kontakt@familiara.de</div>
    </div>

    <div class="stmt-top">
      <div class="left">
        <div>${esc(verf.name)}</div>
        ${verf.zeilen.map(z => `<div>${esc(z)}</div>`).join('')}
      </div>
    </div>

    <h1>Pflegefachliche Stellungnahme</h1>
    <p id="stmt-grundlage">${BRI_GRUNDLAGE_SATZ}</p>

    <div class="data-block" id="stmt-data">
      ${dataRow('Betreffend', name)}
      ${dataRow('geboren am', geb)}
      ${dataRow('Kasse', kasse)}
      ${dataRow('Versicherungs-Nr.', versnr)}
      ${dataRow('Antragsdatum', antrag !== '__.__.____' ? antrag : '')}
      ${dataRow('Bescheiddatum', bescheid)}
      ${dataRow('Gutachtenorganisation', org)}
      ${dataRow('Begutachtungsdatum', begut)}
      ${dataRow('Durchführungsart', art)}
      ${dataRow('Pflegegrad', origPGTxt)}
      ${dataRow('Gesamtpunkte', origPts)}
    </div>

    <p>${df('name', name)} erhebt Widerspruch gegen den Bescheid vom ${df('bescheid', bescheid || '—')} der ${df('kasse', kasse || 'Kasse')}. Diese pflegefachliche Stellungnahme dient der Unterstützung des Rechtsbeistands von ${df('name', name)} bei der Begründung des Widerspruchs. Dazu habe ich ${df('name', name)} persönlich befragt und Befunde erhoben sowie das Gutachten ${df('org', orgGenitiv(org))} vom ${df('begut', begut || '—')} gewürdigt.</p>

    <hr>

    <h2>Allgemeine Angaben</h2>
    <p>Im Gutachten ${df('org', orgGenitiv(org))} vom ${df('begut', begut || '—')} erfolgte die Einstufung mit ${df('opts', origPts)} gewichteten Punkten, woraus sich ${istKeinPG(origPG) ? df('opgsatz', 'kein Pflegegrad') : 'ein ' + df('opgsatz', pgSatz(origPG))} ergeben hat. Die Verteilung der gewichteten Punkte auf die einzelnen Module ist der nachfolgenden Übersicht zu entnehmen.</p>
    <div id="stmt-notes" data-sig="${esc(allgemeinSignature(notes, diffs))}" data-ai="${kiAllgemein ? '1' : '0'}" data-gekuerzt="${ersatzAllgemein ? ersatzAllgemein.ausgelassen : 0}">${notesBullets}</div>
    ${(typeof verfahrenAbsatzHtml === 'function') ? verfahrenAbsatzHtml() : ''}
    ${(typeof belegeAllgemeinHtml === 'function') ? belegeAllgemeinHtml() : ''}
    <p>Ich bin in mehreren dieser Module zu abweichenden Einschätzungen gekommen. Dies ergibt eine höhere Punktzahl in den Modulen und in der Folge eine höhere Gesamtpunktzahl. Die nachfolgende Übersicht stellt die Ergebnisse des Vorgutachtens und meiner Beurteilung einander gegenüber:</p>

    <h2>Gegenüberstellung des Gutachtens und der abweichenden Bepunktung</h2>
    <table class="cmp">
      <thead>
        <tr><th rowspan="2">Modul</th><th>Vorgutachten</th><th>Beurteilung</th></tr>
        <tr><th>Gewichtete Punkte</th><th>Gewichtete Punkte</th></tr>
      </thead>
      <tbody id="stmt-cmp-body">${tableRows}</tbody>
    </table>

    <h2>Befund und Stellungnahme</h2>
    <div id="stmt-crit">${critHtml}</div>

    <hr>

    <h2>Fazit</h2>
    <p id="stmt-fazit" data-art="${fazitArt}">Das vorliegende Gutachten ${df('org', orgGenitiv(org))} vom ${df('begut', begut || '—')} ${istKeinPG(origPG) ? 'mit der Feststellung ' + df('opgfazit', 'keines Pflegegrades') : 'mit einem ' + df('opgfazit', pgSatz(origPG))} und ${df('opts', origPts)} Punkten berücksichtigt die tatsächlichen Einschränkungen von ${df('name', name)} ${fazitGleich ? '' : 'nicht '}hinreichend. ${fazitNiedriger
        ? `Unter Berücksichtigung der oben genannten Korrekturen ergibt sich ein Punktwert von ${df('etotal', f2(rE.total))} Punkten. Es besteht ein geringerer Pflegegrad und das reelle Risiko einer Rückstufung.`
        : `Unter Berücksichtigung der oben genannten Korrekturen ergibt sich ein Punktwert von ${df('etotal', f2(rE.total))} Gesamtpunkten, der gemäß den Richtlinien ${istKeinPG(rE.pg) ? 'weiterhin ' + df('epgfazit', 'keinen Pflegegrad') : (fazitGleich ? 'weiterhin ' : '') + 'den ' + df('epgfazit', pgSatz(rE.pg))} ab dem ${df('antrag', antrag)} (Antragsdatum) rechtfertigt.`}</p>
    ${(typeof anlagenVerzeichnisHtml === 'function') ? anlagenVerzeichnisHtml() : ''}
  </div>`;
}

// Korrigiert ausschließlich Rechtschreibung/Grammatik/Zeichensetzung (Google-Gemini-Code, unverändert genutzt).
async function correctText(text) {
    const systemPrompt = "Du bist ein professioneller Korrektor für deutschsprachige Texte. Korrigiere ausschließlich Rechtschreibung, Grammatik und Zeichensetzung des dir übergebenen Textes. Ändere weder Inhalt, Bedeutung noch Stil; füge nichts hinzu und lasse nichts weg. Behalte vorhandene Zeilenumbrüche exakt bei. Gib ausschließlich den korrigierten Text zurück – ohne Anführungszeichen, ohne Kommentare, ohne Einleitung.";
    const payload = { contents: [{ role: "user", parts: [{ text: text }] }] };
    const result = await callGeminiWithFallback(payload, systemPrompt);
    const { text: out, finish } = kiTextAusAntwort(result);
    if (!out || !out.trim()) throw new Error(finish === 'MAX_TOKENS'
        ? "Die Korrektur von Google wurde abgeschnitten (Text zu lang)." : "Keine Korrektur erhalten.");
    return out.trim();
}

/* Zitatprüfung: Jedes wörtliche Zitat in einer Begründung muss tatsächlich im BRi-Text des
   jeweiligen Kriteriums stehen. Anweisungen allein genügen nicht – erfundene oder aus anderen
   Kriterien zusammengesetzte Zitate werden hier technisch aufgedeckt und im Dokument markiert. */
function normZitat(s) {
    return (s || '')
        .replace(/[„“”‚‘’"']/g, ' ')
        .replace(/\[[^\]]*\]/g, ' ')     // Einschübe wie [kommt] ignorieren
        .replace(/[\s ]+/g, ' ')
        .replace(/\s*…\s*/g, ' ')
        .toLowerCase().trim();
}

// Wortabgleich mit Toleranz: kleine grammatische Anpassungen eines Zitats (eingeschobenes
// „zwar", umgestellte Verbform, Einschub in eckigen Klammern) gelten weiterhin als belegt.
// Erst wenn ein nennenswerter Teil der Wörter im BRi-Text fehlt, liegt eine eigene Zutat vor.
function zitatGedeckt(zitat, quelle) {
    const woerter = zitat.split(' ')
        .map(w => w.replace(/[^\wäöüß]/gi, ''))
        .filter(w => w.length >= 4);
    if (woerter.length < 3) return true;              // zu kurz für eine belastbare Aussage
    let treffer = 0;
    woerter.forEach(w => {
        // Wortstamm-Toleranz: „Durchführung" gilt auch bei „durchführen" als belegt
        const stamm = w.length >= 7 ? w.slice(0, w.length - 2) : w;
        if (quelle.includes(w) || quelle.includes(stamm)) treffer++;
    });
    return (treffer / woerter.length) >= 0.85;
}

// Liefert alle Zitate einer Begründung, die sich NICHT im BRi-Text des Kriteriums finden.
/* ÜBERHOLTE BEGRIFFE. „Pflegestufe" gibt es seit 2017 nicht mehr; im Schriftstück an den
   Widerspruchsausschuss ist das ein peinlicher Fehler. Die KI greift trotz Anweisung
   gelegentlich darauf zurück. Der Begriff wird NICHT still ersetzt – der Berater soll
   sehen, wo er steht und selbst entscheiden, so wie bei den Zitaten.
   Rückgabe: Anzahl der gefundenen Stellen. */
const UEBERHOLTE_BEGRIFFE = [
    { wort: /Pflegestufen?/g, statt: 'Pflegegrad', seit: 'Pflegestufen wurden 2017 durch Pflegegrade ersetzt' },
    /* Alte Fassung der Begutachtungs-Richtlinien. Die KI kennt die Fassung von 2017 und
       beruft sich gelegentlich auf sie. Maßgeblich ist die Fassung vom 21.08.2024. */
    { wort: /(?:Richtlinien|Richtlinie|BRi|Begutachtungsanleitung)[^.\n]{0,40}\b201[5-7]\b/g,
      statt: 'Richtlinien vom ' + BRI_FASSUNG.erlassen,
      seit: 'in Kraft seit ' + BRI_FASSUNG.inkraft + '; die Fassung von 2017 gilt nicht mehr' }
];

function ueberholteBegriffeImText(text) {
    const t = String(text || '');
    const funde = [];
    UEBERHOLTE_BEGRIFFE.forEach(b => {
        const treffer = t.match(b.wort);
        if (treffer) funde.push({ wort: treffer[0], statt: b.statt, seit: b.seit, anzahl: treffer.length });
    });
    return funde;
}

/* KRITERIEN OHNE BEGRÜNDUNG. Ein Ersatzblock (data-ai="0") enthält nur Überschrift,
   gutachterliche Bewertung und Ableitungssatz. Das ging bisher ohne jeden Hinweis in den
   Versand. Jetzt steht im Block ein Arbeitshinweis (nur am Bildschirm, wie die Zitatwarnung;
   ohne data-warn, damit er nicht als unbelegtes Zitat gezählt wird). Rückgabe: Nummern. */
function markiereFehlendeBegruendungen(wurzel, mitKi) {
    if (!wurzel) return [];
    wurzel.querySelectorAll('.begruendung-fehlt').forEach(el => el.remove());
    const nrn = [];
    wurzel.querySelectorAll('.crit[data-nr][data-ai="0"]').forEach(el => {
        const nr = el.getAttribute('data-nr');
        nrn.push(nr);
        const h = document.createElement('div');
        h.className = 'zitat-warnung begruendung-fehlt';
        h.innerText = '⚠ Zu diesem Kriterium fehlt die Begründung – hier steht nur der Ersatztext aus den Wertungen. '
            + (mitKi ? 'Bitte „Stellungnahme erstellen" erneut drücken (die übrigen Texte bleiben erhalten) '
                     + 'oder die Begründung selbst ergänzen.'
                     : 'Ohne API-Schlüssel wird keine Begründung verfasst – bitte Schlüssel eintragen oder selbst ergänzen.');
        el.appendChild(h);
    });
    return nrn;
}

/* Widerspricht der eingetragene Pflegegrad/Punktwert den erfassten Einzelkriterien, steht im
   Schriftstück die Rechnung aus den Kriterien (gutachtenAngaben). Der Berater muss das
   wissen, bevor es hinausgeht – Arbeitshinweis oben im Schriftstück, nur am Bildschirm,
   ohne data-warn (kein Zitatfehler). Rückgabe: die Meldungen. */
function fehlendePflichtangaben() {
    const g = id => (document.getElementById(id)?.value || '').trim();
    const modus = (typeof appModus !== 'undefined') ? appModus : 'widerspruch';
    const f = [];
    if (!g('stam-betreffend')) f.push('Name der versicherten Person');
    if (modus === 'widerspruch' || modus === 'anhoerung') {
        if (!g('stam-begutachtung')) f.push(modus === 'anhoerung' ? 'Begutachtungsdatum des Erstgutachtens' : 'Begutachtungsdatum');
        if (!g('stam-antrag')) f.push('Antragsdatum');
    }
    if (modus === 'anhoerung' && !g('anh-gutachten-datum')) f.push('Datum des Zweitgutachtens');
    return f;
}

function markiereGutachtenWiderspruch(wurzel) {
    if (!wurzel) return [];
    wurzel.querySelectorAll('.angaben-widerspruch').forEach(el => el.remove());
    const l = (typeof gutachtenWidersprueche === 'function') ? gutachtenWidersprueche() : [];
    // Fehlende Pflichtangaben: sonst stehen „Herr/ Frau" und „vom —" im versandfertigen Text
    const fehlt = fehlendePflichtangaben();
    if (fehlt.length) l.push('Es fehlen Angaben, im Schriftstück stehen dafür Platzhalter: ' + fehlt.join(', ') + '.');
    if (!l.length) return l;
    const box = document.createElement('div');
    box.className = 'zitat-warnung angaben-widerspruch';
    box.innerText = '⚠ Bitte prüfen: ' + l.join(' ');
    const erstes = wurzel.querySelector('.stmt');
    if (erstes) erstes.insertBefore(box, erstes.firstChild); else wurzel.insertBefore(box, wurzel.firstChild);
    return l;
}

function markiereUeberholteBegriffe(wurzel) {
    if (!wurzel) return 0;
    // Vorhandene Markierungen zuerst entfernen, damit sie sich beim erneuten Erstellen
    // nicht häufen.
    wurzel.querySelectorAll('.begriff-warnung').forEach(el => el.remove());
    const funde = ueberholteBegriffeImText(wurzel.innerText || '');
    if (!funde.length) return 0;
    const box = document.createElement('div');
    box.className = 'zitat-warnung begriff-warnung';
    box.setAttribute('data-warn', '1');
    box.innerText = '⚠ Bitte prüfen: ' + funde.map(f =>
        '„' + f.wort + '" kommt ' + f.anzahl + '× vor – richtig ist „' + f.statt + '" (' + f.seit + ')'
    ).join(' · ') + '. Bitte im Text ändern, bevor das Schriftstück hinausgeht.';
    const erstes = wurzel.querySelector('.stmt');
    if (erstes) erstes.insertBefore(box, erstes.firstChild); else wurzel.insertBefore(box, wurzel.firstChild);
    return funde.reduce((s, f) => s + f.anzahl, 0);
}

function unbelegteZitate(nr, text) {
    const b = briFor(nr);
    if (!b || !text) return [];
    let quelle = normZitat(b.definition + ' ' + Object.values(b.levels || {}).join(' '));
    const modul = (typeof BRI_MODULE !== 'undefined') ? BRI_MODULE[nr.split('.').slice(0, 2).join('.')] : null;
    if (modul) quelle += ' ' + normZitat(modul.text);   // Modul-Einleitung zählt als Beleg
    // Wörtliche Stellen aus ausgelesenen ärztlichen Unterlagen sind ebenfalls belegt (js/belege.js)
    if (typeof anlagenZitatText === 'function') quelle += ' ' + normZitat(anlagenZitatText());
    const offen = [];
    const re = /[„"]([^„“”"]{25,})[“”"]/g;              // nur längere Passagen prüfen
    let m;
    while ((m = re.exec(text)) !== null) {
        const roh = m[1].trim();
        const z = normZitat(roh);
        if (!z) continue;
        // Stufenbezeichnungen sind Etiketten, keine Zitate
        if (/^(selbständig|überwiegend (un)?selbständig|unselbständig|unbeeinträchtigt|(fähigkeit )?(größtenteils|in geringem maße|nicht) vorhanden|fähigkeit vorhanden|häufig|selten|täglich|nie oder sehr selten)/.test(z)) continue;
        if (quelle.includes(z)) continue;
        // Teilstücke prüfen: lange Zitate dürfen an Satzgrenzen zusammengesetzt sein
        const teile = z.split(/,| und | oder /).map(t => t.trim()).filter(t => t.length > 30);
        if (teile.length && teile.every(t => quelle.includes(t))) continue;
        if (zitatGedeckt(z, quelle)) continue;      // nur grammatisch angepasst -> in Ordnung
        offen.push(roh.length > 160 ? roh.slice(0, 160) + ' …' : roh);
    }
    return offen;
}

// Beim erneuten Generieren: nur die datengetriebenen Teile (Kopfdaten, Vergleichstabelle,
// abweichende Kriterien, Name/Daten/Kennzahlen im Fließtext) aktualisieren – der vom Nutzer
// geschriebene bzw. bearbeitete Text bleibt vollständig erhalten.
// Die Überschrift „Bewertung der Module" vor der Vergleichstabelle (#stmt-cmp-body).
// Grenze für das Einfügen des beschreibenden Tabellenblocks (#stmt-befund) in älteren
// Antragsdokumenten, die den Container noch nicht kennen.
function antragModulUeberschrift(root) {
    const body = root.querySelector('#stmt-cmp-body');
    const tab = body ? body.closest('table') : null;
    if (!tab) return null;
    let p = tab.previousElementSibling;
    while (p && !/^H2$/i.test(p.tagName)) p = p.previousElementSibling;
    return p;
}

// Die Überschrift „Anamnese" vor der Mitschrift (#stmt-notes). Grenze für das Einfügen des
// Vordaten-Blocks (#stmt-vordiag) in älteren Antragsdokumenten ohne Container.
function antragAnamneseUeberschrift(root) {
    const notes = root.querySelector('#stmt-notes');
    if (!notes) return null;
    let p = notes.previousElementSibling;
    while (p && !/^H2$/i.test(p.tagName)) p = p.previousElementSibling;
    return p;
}

// Eine Abschnitts-Überschrift (H2) mit genau diesem Text und die ihr folgende Tabelle
// entfernen – für den Altfall ohne Container, damit nichts doppelt stehen bleibt.
function entferneUeberschriftMitTabelle(root, text) {
    const h = Array.from(root.querySelectorAll('h2')).find(x => x.textContent.trim() === text);
    if (!h) return;
    const t = h.nextElementSibling;
    if (t && /^TABLE$/i.test(t.tagName)) t.remove();
    h.remove();
}

function mergeStellungnahme(existingHtml, freshHtml) {
    const parse = h => { const d = document.createElement('div'); d.innerHTML = h; return d; };
    const cur = parse(existingHtml);
    const fresh = parse(freshHtml);
    /* NICHT über die Vorgangsart hinweg zusammenführen.
       Die Vorlagen formulieren unterschiedlich: Der Widerspruch stellt der eigenen Wertung
       die des Gutachters gegenüber, der Antrag nicht. Beim Zusammenführen bleiben
       unveränderte Kriterienblöcke im WORTLAUT stehen – so wanderte die Gegenüberstellung
       aus einem früheren Widerspruch in einen Höherstufungsantrag und blieb dort stehen.
       Stammt der vorhandene Text aus einer anderen Vorgangsart, wird neu aufgebaut. */
    const fEl = fresh.querySelector('[data-vorgang]');
    const cEl = cur.querySelector('[data-vorgang]');
    const fArt = fEl ? fEl.getAttribute('data-vorgang') : '';
    const cArt = cEl ? cEl.getAttribute('data-vorgang') : '';
    // Nur die Kriterienblöcke neu aufbauen. Von Hand überarbeitete „Allgemeine Angaben"
    // bleiben erhalten – sie tragen die falsche Form nicht.
    const artGewechselt = !!fArt && cArt !== fArt;
    /* Anhörung und Widerspruch sind verschiedene Schriftstücke: Einleitung („erhebt" gegen
       „aufrecht"), Tabelle (zwei gegen drei Spalten), Allgemeine Angaben und Fazit. Blieb die
       Widerspruchs-Stellungnahme nach „Fall laden" im Feld, wanderten ihre Einleitung, ihr
       Tabellenkopf und – wenn die KI ausfiel – ihre Allgemeinen Angaben in die Anhörung.
       Dann wird neu aufgebaut; die alte Stellungnahme ist als Quelle gesondert gemerkt. */
    if (artGewechselt && (fArt === 'anhoerung' || cArt === 'anhoerung')) return fresh.innerHTML;
    if (artGewechselt) cur.querySelectorAll('.crit[data-nr]').forEach(el => el.remove());
    // Inline-Datenfelder (Name, Daten, Kennzahlen) anhand von data-f übernehmen
    const vals = {};
    fresh.querySelectorAll('[data-f]').forEach(el => { const k = el.getAttribute('data-f'); if (!(k in vals)) vals[k] = el.innerHTML; });
    cur.querySelectorAll('[data-f]').forEach(el => { const k = el.getAttribute('data-f'); if (k in vals) el.innerHTML = vals[k]; });
    /* Die Grundlagenzeile unter der Überschrift nennt die Fassung der Richtlinien.
       In früher gespeicherten Schriftstücken steht dort noch die alte Fassung und die
       Zeile trägt noch keine Kennung – sie wird hier nachträglich erkannt, damit sie
       beim Aktualisieren richtiggestellt wird. */
    if (fresh.querySelector('#stmt-grundlage') && !cur.querySelector('#stmt-grundlage')) {
        const h1 = cur.querySelector('.stmt h1') || cur.querySelector('h1');
        const p = h1 && h1.nextElementSibling;
        if (p && /^P$/i.test(p.tagName) && /Richtlinien/.test(p.textContent)) p.id = 'stmt-grundlage';
    }
    /* FAZIT. Sein Wortlaut hängt davon ab, ob die eigene Einschätzung denselben Pflegegrad
       ergibt wie das Gutachten („hinreichend … weiterhin") oder einen anderen („nicht
       hinreichend"). Beim Aktualisieren würden sonst nur die Zahlen darin erneuert – und aus
       „nicht hinreichend" würde nie „hinreichend". Der Absatz wird deshalb ersetzt, sobald
       sich die ART geändert hat; bleibt sie gleich, bleibt auch eine Handkorrektur stehen.
       Ältere Schriftstücke tragen keine Kennung: dort wird der Absatz nach „Fazit" erkannt
       und die Art aus dem Text gelesen. */
    const fFazit = fresh.querySelector('#stmt-fazit');
    if (fFazit) {
        let cFazit = cur.querySelector('#stmt-fazit');
        if (!cFazit) {
            const h = Array.from(cur.querySelectorAll('h2')).find(x => x.textContent.trim() === 'Fazit');
            const p = h && h.nextElementSibling;
            if (p && /^P$/i.test(p.tagName)) { cFazit = p; cFazit.id = 'stmt-fazit'; }
        }
        if (cFazit) {
            const text = cFazit.textContent;
            const artAlt = cFazit.getAttribute('data-art')
                || (/Rückstufung/.test(text) ? 'niedriger'
                    : (/\bhinreichend\b/.test(text) && !/nicht\s+hinreichend/.test(text)) ? 'gleich' : 'abweichend');
            const artNeu = fFazit.getAttribute('data-art');
            if (artAlt !== artNeu) cFazit.innerHTML = fFazit.innerHTML;
            cFazit.setAttribute('data-art', artNeu);
        }
    }
    // Reine Datenblöcke komplett ersetzen (Kopfdaten, Vergleichstabelle, Rechtsgrundlage).
    ['stmt-data', 'stmt-cmp-body', 'stmt-grundlage'].forEach(id => {
        const f = fresh.querySelector('#' + id), c = cur.querySelector('#' + id);
        if (f && c) c.innerHTML = f.innerHTML;
    });
    /* Ärztliche Unterlagen (js/belege.js): der Absatz mit den bestätigten Funden und das
       Anlagenverzeichnis folgen immer dem aktuellen Stand – neu, geändert oder entfallen. */
    ['stmt-verfahren', 'stmt-chronik'].forEach(id => {
        const f = fresh.querySelector('#' + id), c = cur.querySelector('#' + id);
        if (f && c) c.outerHTML = f.outerHTML;
        else if (c && !f) { const h = c.previousElementSibling; if (h && /^H3$/i.test(h.tagName)) h.remove(); c.remove(); }
        else if (f && !c) {
            const anker = cur.querySelector('#stmt-notes');
            const h = f.previousElementSibling;
            if (anker) anker.insertAdjacentHTML('afterend', ((h && /^H3$/i.test(h.tagName)) ? h.outerHTML : '') + f.outerHTML);
        }
    });
    /* BESCHREIBENDER TABELLENBLOCK DES ANTRAGS (#stmt-befund): Hilfsmittel, Körperlicher
       Befund, Kognitionsgitter, Problemlagen und Versorgungstabellen. Rein gerechnet
       (Regel 11), nie von Hand bearbeitet – wird beim Zusammenführen vollständig aus dem
       frischen Dokument übernommen. Vorher übertrug der Merge nur benannte Felder, sodass
       der ganze Block beim erneuten Erzeugen fehlte (gemeldet: Kognitionsgitter fehlte im
       Höherstufungsantrag, obwohl eingeschätzt). */
    const fBef = fresh.querySelector('#stmt-befund'), cBef = cur.querySelector('#stmt-befund');
    if (fBef && cBef) {
        cBef.outerHTML = fBef.outerHTML;
    } else if (fBef && !cBef) {
        // Älteres Antragsdokument ohne Container: den alten, unverpackten Block zwischen
        // „Aktuelle Situation"/Chronik und der Modultabelle entfernen (nur bei gleicher
        // Antragsart, wo er steht) und den frischen Block einsetzen.
        const modulH2 = antragModulUeberschrift(cur);
        if (modulH2) {
            if (!artGewechselt) {
                const start = cur.querySelector('#stmt-chronik') || cur.querySelector('#stmt-notes');
                if (start) { let n = start.nextElementSibling; while (n && n !== modulH2) { const nx = n.nextElementSibling; n.remove(); n = nx; } }
            }
            modulH2.insertAdjacentHTML('beforebegin', fBef.outerHTML);
        }
    } else if (!fBef && cBef) {
        cBef.remove();
    }
    /* VORDATEN-TABELLEN DES ANTRAGS (#stmt-vordiag): Krankenhausaufenthalte und Diagnosen.
       Ebenfalls rein gerechnet (Regel 11) – beim Zusammenführen vollständig aus dem frischen
       Dokument übernommen, sonst blieben sie auf altem Stand (neue Diagnose erschien nicht). */
    const fVd = fresh.querySelector('#stmt-vordiag'), cVd = cur.querySelector('#stmt-vordiag');
    if (fVd && cVd) {
        cVd.outerHTML = fVd.outerHTML;
    } else if (fVd && !cVd) {
        const anamneseH2 = antragAnamneseUeberschrift(cur);
        if (anamneseH2) {
            if (!artGewechselt) {
                entferneUeberschriftMitTabelle(cur, 'Krankenhausaufenthalte');
                entferneUeberschriftMitTabelle(cur, 'Diagnosen');
            }
            // Erneut suchen – das Entfernen kann die Referenz verschoben haben.
            const anker = antragAnamneseUeberschrift(cur);
            if (anker) anker.insertAdjacentHTML('beforebegin', fVd.outerHTML);
        }
    } else if (!fVd && cVd) {
        cVd.remove();
    }
    const fB = fresh.querySelector('#stmt-belege'), cB = cur.querySelector('#stmt-belege');
    if (fB && cB) cB.outerHTML = fB.outerHTML;
    else if (cB && !fB) cB.remove();
    else if (fB && !cB) { const n = cur.querySelector('#stmt-notes'); if (n) n.insertAdjacentHTML('afterend', fB.outerHTML); }
    const fA2 = fresh.querySelector('#stmt-anlagen'), cA2 = cur.querySelector('#stmt-anlagen');
    const anlagenTitel = el => { const h = el && el.previousElementSibling; return (h && /^H2$/i.test(h.tagName)) ? h : null; };
    if (fA2 && cA2) cA2.innerHTML = fA2.innerHTML;
    else if (cA2 && !fA2) {
        const h = anlagenTitel(cA2), hr = h && h.previousElementSibling;
        if (hr && /^HR$/i.test(hr.tagName)) hr.remove();
        if (h) h.remove();
        cA2.remove();
    } else if (fA2 && !cA2) {
        const stmt = cur.querySelector('.stmt') || cur;
        const h = anlagenTitel(fA2), hr = h && h.previousElementSibling;
        stmt.insertAdjacentHTML('beforeend', ((hr && /^HR$/i.test(hr.tagName)) ? hr.outerHTML : '') + (h ? h.outerHTML : '') + fA2.outerHTML);
    }
    // „Allgemeine Angaben": nur ersetzen, wenn sich Notizen oder Abweichungen geändert haben.
    // Sonst bleibt der vorhandene, ggf. überarbeitete Text unangetastet.
    const fN = fresh.querySelector('#stmt-notes'), cN = cur.querySelector('#stmt-notes');
    if (fN && cN) {
        const alt = cN.getAttribute('data-sig'), neu = fN.getAttribute('data-sig');
        const altLeer = !cN.innerHTML.trim();
        // Ersetzen nur, wenn bisher nichts dasteht oder tatsächlich ein neu verfasster
        // KI-Text vorliegt. Scheitert die KI, bleibt der vorhandene Text unangetastet.
        const altNurNotizen = cN.getAttribute('data-ai') === '0';
        /* Rohe Mitschrift aus früheren Fassungen (Stichpunktliste oder ein Block über der
           zulässigen Länge) ist keine Überarbeitung des Beraters, sondern der Ausfall der
           Kurzfassung. Sie wird auch durch die selbst gebildete Kurzfassung ersetzt –
           sonst bliebe die Stichpunktliste für immer im Schriftstück stehen. */
        const istRohnotiz = el => !!el && el.getAttribute('data-ai') !== '1'
            && (!!el.querySelector('ul.aa')
                || zaehleZeichen(el.textContent || '') > allgemeinZeichenGrenze());
        if (altLeer || (fN.getAttribute('data-ai') === '1' && (alt !== neu || altNurNotizen))
                    || (istRohnotiz(cN) && fN.innerHTML.trim())) {
            cN.innerHTML = fN.innerHTML;
            cN.setAttribute('data-sig', neu);
            cN.setAttribute('data-ai', fN.getAttribute('data-ai') || '0');
        }
    }
    /* „Angaben laut Vorgutachten": Der Abschnitt wird nur ersetzt, wenn eine neu erzeugte
       Zusammenfassung vorliegt. Von Hand überarbeitete Fassungen bleiben stehen. */
    const fA = fresh.querySelector('#stmt-anamnese'), cA = cur.querySelector('#stmt-anamnese');
    /* Früher stand hier ersatzweise der ungekürzte Anamnesetext (data-ai="0"). So ein
       Rohtext ist keine Überarbeitung des Beraters, sondern der Ausfall der Kurzfassung –
       er wird ersetzt oder, wenn es noch keine Kurzfassung gibt, entfernt. Eine von Hand
       gekürzte Fassung erkennt man daran, dass sie die Viertelseite nicht sprengt. */
    const rohtext = el => !!el && el.getAttribute('data-ai') !== '1'
        && zaehleZeichen(el.textContent || '') > LAENGE.anamneseZeichenMax * 1.5;
    if (!fA && rohtext(cA)) {
        const titel = cA.previousElementSibling;
        if (titel && /^H3$/i.test(titel.tagName) && /Angaben laut Vorgutachten/.test(titel.textContent)) titel.remove();
        cA.remove();
    } else if (fA && cA) {
        if (!cA.innerHTML.trim() || fA.getAttribute('data-ai') === '1' || rohtext(cA)) {
            cA.innerHTML = fA.innerHTML;
            cA.setAttribute('data-ai', fA.getAttribute('data-ai') || '0');
        }
    } else if (fA && !cA) {
        // Der Abschnitt ist neu hinzugekommen (älteres Schriftstück) – dann mit aufnehmen.
        const anker = cur.querySelector('#stmt-notes');
        if (anker && anker.parentNode) {
            const h = document.createElement('h3'); h.textContent = 'Angaben laut Vorgutachten';
            anker.parentNode.insertBefore(h, anker);
            anker.parentNode.insertBefore(fA.cloneNode(true), anker);
        }
    }
    // Begründungsblock kriteriengenau zusammenführen: bereits vorhandene (ggf. von Hand
    // überarbeitete) Begründungen bleiben erhalten, solange sich die Bewertung nicht geändert
    // hat. Neue Abweichungen kommen hinzu, weggefallene verschwinden.
    const fCrit = fresh.querySelector('#stmt-crit'), cCrit = cur.querySelector('#stmt-crit');
    /* Die Überschrift des Abschnitts folgt der Vorlage: Ein älterer Antrag hieß noch
       „Befund und Stellungnahme", der heutige „Einschränkungen in den Lebensbereichen". */
    const fTitel = fresh.querySelector('#stmt-crit-titel');
    if (fTitel && cCrit) {
        let cTitel = cur.querySelector('#stmt-crit-titel');
        if (!cTitel) {
            const vor = cCrit.previousElementSibling;
            if (vor && /^H2$/i.test(vor.tagName)) { cTitel = vor; cTitel.id = 'stmt-crit-titel'; }
        }
        if (cTitel) cTitel.textContent = fTitel.textContent;
    }
    if (fCrit && cCrit) {
        const alt = {};
        cCrit.querySelectorAll('.crit[data-nr]').forEach(el => { alt[el.getAttribute('data-nr')] = el; });
        const neu = document.createElement('div');
        const frischeBloecke = fCrit.querySelectorAll('.crit[data-nr]');
        if (!frischeBloecke.length) {
            cCrit.innerHTML = fCrit.innerHTML;      // keine Abweichungen mehr -> Hinweistext
        } else {
            frischeBloecke.forEach(f => {
                const nr = f.getAttribute('data-nr');
                const a = alt[nr];
                // Unverändert bewertet -> bestehenden Text behalten, sonst neuen übernehmen.
                // Ausnahme: Der alte Block war nur der Ersatztext (data-ai="0") und jetzt liegt
                // ein von der KI verfasster vor – dann gilt der neue.
                const behalten = a && a.getAttribute('data-vals') === f.getAttribute('data-vals')
                    && !(a.getAttribute('data-ai') === '0' && f.getAttribute('data-ai') === '1');
                neu.appendChild(behalten ? a.cloneNode(true) : f.cloneNode(true));
            });
            cCrit.innerHTML = neu.innerHTML;
        }
    }
    return cur.innerHTML;
}

/* Setzt die geschriebene Stellungnahme an EINER Stelle: Zustand und Anzeige zugleich.
   Beim Fallwechsel ist das entscheidend. „Speichern" liest den Text aus dem Anzeigefeld,
   weil dort die Änderungen von Hand stehen. Blieb beim Laden eines anderen Falls der alte
   Text im Feld stehen, wanderte er in die Datei des neuen Falls – also die Stellungnahme
   einer fremden Person. */
function setzeStellungnahme(html) {
    appealDraft = html || '';
    const el = document.getElementById('appeal-document');
    if (el) el.innerHTML = appealDraft;
    const cont = document.getElementById('appeal-result-container');
    if (cont) cont.style.display = appealDraft.trim() ? 'block' : 'none';
    const warn = document.getElementById('appeal-veraltet');
    if (warn) warn.innerHTML = '';
}

// Erzeugt die Stellungnahme im Familiara-Format (gefüllt aus den App-Daten, mit Rechtschreibkorrektur der Notizen).
async function generateAppealText() {
    try {
        // Was der Berater am bisherigen Text geändert hat, wird zuerst gelernt (js/stillernen.js)
        if (typeof stilLernenPruefen === 'function') stilLernenPruefen(true);
        if (typeof appModus !== 'undefined' && appModus === 'anhoerung' && !hatZweitgutachten()) {
            showToast('Für die Anhörung fehlt noch das Anhörungsgutachten. Bitte zuerst auf Reiter 1 '
                + 'den Widerspruchsfall laden und das Gutachten einlesen.', 'error');
            return;
        }
        injectStellungnahmeCss();

        // Im Anhoerungsverfahren zaehlen die Anmerkungen zum Zweitgutachten; im uebrigen
        // die Mitschrift des Erstgespraechs.
        const istAnh = (typeof appModus !== 'undefined' && appModus === 'anhoerung');
        const notesEl = document.getElementById(istAnh ? 'anh-notizen' : 'erstgespraech-notes');
        if (!istAnh && notesEl) erstgespraechNotes = notesEl.value;
        let notes = (istAnh ? (notesEl ? notesEl.value : '') : (erstgespraechNotes || '')).trim();

        const keyPresent = ((document.getElementById('user-api-key')?.value || '').trim() || userApiKey.trim() || apiKey.trim());
        if (notes && keyPresent) {
            showOverlay("Stellungnahme wird erstellt...", "Rechtschreibung & Grammatik werden geprüft");
            try {
                const corrected = await correctText(notes);
                if (corrected) {
                    notes = corrected;
                    if (!istAnh) erstgespraechNotes = corrected;
                    if (notesEl) notesEl.value = corrected; // korrigierte Fassung auch im Notizfeld übernehmen
                }
            } catch (e) {
                console.warn("Korrektur übersprungen:", e);
                showToast("Rechtschreibprüfung übersprungen – " + ((typeof kiFehlerErklaerung === 'function') ? kiFehlerErklaerung(e) : e.message) + " Stellungnahme wurde mit Originaltext erstellt.", "error");
            } finally {
                hideOverlay();
            }
        }

        // BRi-gestützte Begründungen zu den abweichenden Kriterien (ein KI-Aufruf für alle).
        // Bereits vorhandene, unverändert bewertete Kriterien werden nicht erneut formuliert –
        // ihr (ggf. überarbeiteter) Text bleibt beim Zusammenführen ohnehin erhalten.
        let begruendungen = {};
        // Im Anhoerungsverfahren sind nur die strittig gebliebenen Kriterien zu begruenden.
        const analyse = istAnh ? schwellenAnalyse() : null;
        const diffs = istAnh ? analyse.strittig : computeDiffs();
        /* Im Antrag sind die Einheiten die LEBENSBEREICHE (je Modul ein Absatz), nicht die
           abweichenden Kriterien – der Antrag begründet nicht Kriterium für Kriterium. */
        const istAntrag = !istAnh && typeof istAntragsModus === 'function' && istAntragsModus();
        const einheiten = istAntrag ? antragBereiche() : diffs;
        const schluessel = d => istAnh ? lagenSchluessel(d) : (istAntrag ? d.sig : (d.o + '|' + d.e));
        const vorhandenEl = document.getElementById('appeal-document');
        const vorhandenHtml = (vorhandenEl && vorhandenEl.innerHTML.trim()) ? vorhandenEl.innerHTML : (appealDraft || '');
        // Anhörung: Steht noch die Widerspruchs-Stellungnahme im Feld, wird sie als Quelle
        // gemerkt, BEVOR die Anhörung sie ersetzt (siehe merkeWiderspruchStellungnahme).
        if (istAnh && typeof merkeWiderspruchStellungnahme === 'function') merkeWiderspruchStellungnahme(vorhandenHtml);
        const bereitsDa = {};
        if (vorhandenHtml) {
            const tmp = document.createElement('div'); tmp.innerHTML = vorhandenHtml;
            /* Ein Block, der NICHT von der KI stammt (data-ai="0" – etwa weil sie beim letzten
               Mal im Limit hing), gilt als noch nicht geschrieben. Sonst bliebe der Ersatzsatz
               für immer stehen: Die Bewertung ist ja unverändert. */
            tmp.querySelectorAll('.crit[data-nr]').forEach(el => {
                if (el.getAttribute('data-ai') === '0') return;
                bereitsDa[el.getAttribute('data-nr')] = el.getAttribute('data-vals');
            });
        }
        const zuErzeugen = einheiten.filter(d => bereitsDa[d.nr] !== schluessel(d));
        // „Allgemeine Angaben" nur neu verfassen, wenn sie fehlen oder sich Notizen/Abweichungen änderten
        let allgemeinText = '';
        // Gekürzte Anamnese aus dem Vorgutachten (nur Erstantrag und Höherstufung)
        let anamneseKurz = '';
        let brauchtAllgemein = true;
        if (vorhandenHtml) {
            const tmp2 = document.createElement('div'); tmp2.innerHTML = vorhandenHtml;
            const n = tmp2.querySelector('#stmt-notes');
            const sig = istAnh ? anhoerungSignatur(analyse, notes) : allgemeinSignature(notes, diffs);
            // Nur ein von der KI verfasster Abschnitt gilt als vorhanden – der blosse Notiztext
            // (data-ai="0", KI ausgefallen) wird beim naechsten Mal nachgeholt.
            if (n && n.innerHTML.trim() && n.getAttribute('data-sig') === sig
                && n.getAttribute('data-ai') !== '0') brauchtAllgemein = false;
        }
        if ((zuErzeugen.length || brauchtAllgemein) && keyPresent) {
            const was = [];
            if (zuErzeugen.length) was.push(istAntrag ? `${zuErzeugen.length} Lebensbereich(e)` : `${zuErzeugen.length} Begründung(en)`);
            if (brauchtAllgemein) was.push('Allgemeine Angaben');
            showOverlay("Stellungnahme wird erstellt...", was.join(' und ') + ' werden verfasst');
            try {
                const erg = istAnh
                    ? await generateBegruendungenAnhoerung(zuErzeugen, brauchtAllgemein, analyse)
                    : await generateBegruendungen(zuErzeugen, brauchtAllgemein);
                begruendungen = erg.map || {};
                allgemeinText = erg.allgemein || '';
                anamneseKurz = erg.anamnese || '';
                /* NACHHOLEN. Die KI lässt bei vielen Kriterien gelegentlich eines aus. Dann stand
                   dort still nur Überschrift und Ableitungssatz (gemeldet für 4.4.6). Fehlende
                   Begründungen werden EINMAL gezielt nachgefordert – nur diese, ohne Einleitung. */
                const fehlend = zuErzeugen.filter(d => !(begruendungen[d.nr] || '').trim());
                if (fehlend.length && zuErzeugen.length > 0) {
                    showOverlay("Stellungnahme wird erstellt...", fehlend.length + ' fehlende Begründung(en) werden nachgeholt');
                    try {
                        const nach = istAnh
                            ? await generateBegruendungenAnhoerung(fehlend, false, analyse)
                            : await generateBegruendungen(fehlend, false);
                        Object.keys((nach && nach.map) || {}).forEach(nr => {
                            if ((nach.map[nr] || '').trim() && !(begruendungen[nr] || '').trim()) begruendungen[nr] = nach.map[nr];
                        });
                    } catch (e2) {
                        console.warn("Nachholen fehlgeschlagen:", e2);
                    }
                }
            } catch (e) {
                console.warn("Texterstellung übersprungen:", e);
                showToast("Texte konnten nicht erzeugt werden – " + ((typeof kiFehlerErklaerung === 'function') ? kiFehlerErklaerung(e) : e.message) + " Es werden die Standardtexte verwendet.", "error");
            } finally {
                hideOverlay();
            }
        } else if ((zuErzeugen.length || brauchtAllgemein) && !keyPresent) {
            showToast("Ohne API-Schlüssel werden nur die Standardtexte eingesetzt. Für ausformulierte Begründungen und Allgemeine Angaben bitte oben rechts einen Google-API-Schlüssel eintragen.", "error");
        }

        const fresh = baueDokument(notes, begruendungen, allgemeinText, anamneseKurz);
        /* Antrag ohne Kurzfassung des Vorgutachtens: Der Abschnitt entfällt – früher stand dort
           ersatzweise der ganze Anamnesetext (drei Seiten). Das dem Berater sagen, damit er
           entweder erneut erzeugt oder den Abschnitt bewusst weglässt. */
        const vorhandenKurz = /id="stmt-anamnese"[^>]*data-ai="1"/.test(vorhandenHtml || '');
        const fehltKurzfassung = istAntrag && !!(document.getElementById('stam-anamnese')?.value || '').trim()
            && !anamneseKurz && !vorhandenKurz;
        const hinweisKurzfassung = fehltKurzfassung
            ? ' Der Abschnitt „Angaben laut Vorgutachten" fehlt noch – die Kurzfassung konnte nicht erzeugt '
              + 'werden. Bitte später erneut „Stellungnahme erstellen" (die übrigen Texte bleiben erhalten).'
            : '';
        const docEl = document.getElementById('appeal-document');
        const cont = document.getElementById('appeal-result-container');
        // Vorhandenen (ggf. vom Nutzer bearbeiteten) Stand ermitteln
        const existing = (docEl && docEl.innerHTML.trim()) ? docEl.innerHTML : (appealDraft || '');
        let finalHtml, merged = false;
        // Nur mergen, wenn bereits eine Stellungnahme im neuen Format (mit Markern) vorliegt
        if (existing.trim() && /data-f=|id="stmt-(data|crit|cmp-body)"/.test(existing)) {
            finalHtml = mergeStellungnahme(existing, fresh); // Text erhalten, nur Daten aktualisieren
            merged = true;
        } else {
            finalHtml = fresh;
        }
        appealDraft = finalHtml;
        if (typeof stilStandMerken === 'function') stilStandMerken(finalHtml);
        if (docEl) docEl.innerHTML = finalHtml;
        if (cont) cont.style.display = 'block';
        // Die Stellungnahme gibt jetzt wieder den aktuellen Stand der Bewertungen wieder.
        if (typeof veraltetZuruecksetzen === 'function') veraltetZuruecksetzen();
        // Überholte Begriffe markieren, bevor sie zum Ausschuss gehen.
        if (docEl && typeof markiereUeberholteBegriffe === 'function') markiereUeberholteBegriffe(docEl);
        // Kriterien ohne Begründung sichtbar machen – nie wieder still nur die Überschrift.
        const ohneBegruendung = (docEl && !istAntrag) ? markiereFehlendeBegruendungen(docEl, !!keyPresent) : [];
        // Eingetragener Pflegegrad/Punktwert gegen die Einzelkriterien (gutachtenAngaben)
        const angabenWiderspruch = docEl ? markiereGutachtenWiderspruch(docEl) : [];
        // Auf nicht belegte BRi-Zitate hinweisen – die müssen vor dem Versand geprüft werden.
        const warnAnzahl = (docEl ? docEl.querySelectorAll('.zitat-warnung[data-warn]').length : 0);
        /* SCHLUSSMELDUNG: alle offenen Punkte in EINER Meldung, jeder vollständig. Vorher
           verdrängte der erste Punkt die übrigen – eine fehlende Begründung wurde dann nur
           noch als Anzahl genannt, ohne das Kriterium. */
        const offen = [];
        if (ohneBegruendung.length) {
            const n = ohneBegruendung.length;
            offen.push(`${n === 1 ? 'Zu Kriterium' : 'Zu den Kriterien'} ${ohneBegruendung.map(x => zeigeNr(x, document.getElementById('stam-organisation')?.value || '')).join(', ')} `
                + `fehlt die Begründung – dort steht nur der Ableitungssatz. Die Stelle${n > 1 ? 'n sind' : ' ist'} rot markiert. `
                + (keyPresent ? 'Bitte „Stellungnahme erstellen" erneut drücken.' : 'Ohne API-Schlüssel wird keine Begründung verfasst.'));
        }
        if (warnAnzahl) {
            offen.push(`In ${warnAnzahl} Begründung${warnAnzahl > 1 ? 'en' : ''} steht ein Zitat, das sich nicht wörtlich in den BRi belegen lässt – rot markiert, bitte streichen oder korrigieren.`);
        }
        /* Einleitender Abschnitt ohne KI: Die App hat die Mitschrift selbst zusammengefasst.
           Das ist zu sagen – und ebenso, wenn dafür Angaben weggelassen werden mussten.
           Nie wieder soll die Mitschrift unbemerkt im Rohzustand im Schriftstück stehen. */
        const notizBlock = docEl ? docEl.querySelector('#stmt-notes') : null;
        if (notizBlock && notizBlock.getAttribute('data-ai') === '0' && notizBlock.textContent.trim()) {
            const weg = parseInt(notizBlock.getAttribute('data-gekuerzt') || '0', 10) || 0;
            offen.push('Der einleitende Abschnitt ist eine Kurzfassung Ihrer Mitschrift, die die App selbst '
                + 'gebildet hat (ohne KI). '
                + (weg ? weg + ' Angabe' + (weg > 1 ? 'n haben' : ' hat') + ' nicht mehr in die vorgesehene '
                       + 'Länge gepasst und ' + (weg > 1 ? 'wurden' : 'wurde') + ' weggelassen – bitte prüfen. ' : '')
                + (keyPresent ? 'Mit „Stellungnahme erstellen" wird er ausformuliert nachgeholt.'
                              : 'Für eine ausformulierte Fassung bitte oben rechts einen API-Schlüssel eintragen.'));
        }
        angabenWiderspruch.forEach(t => offen.push(t));
        if (offen.length) {
            showToast('Achtung: ' + offen.join(' ') + (hinweisKurzfassung || ''), "error");
        } else if (hinweisKurzfassung) {
            showToast((merged ? "Aktualisiert." : "Stellungnahme erstellt.") + hinweisKurzfassung, "error");
        } else {
            showToast(merged
                ? "Aktualisiert – Ihre Ergänzungen wurden beibehalten, nur die Falldaten wurden erneuert."
                : (istAntrag ? "Stellungnahme im Familiara-Format erstellt."
                             : "Stellungnahme im Familiara-Format erstellt. Alle BRi-Zitate sind belegt."), "success");
        }
        if (docEl) docEl.scrollIntoView({ behavior: 'smooth', block: 'start' });
    } catch (e) {
        hideOverlay();
        console.warn(e);
        showToast("Fehler bei der Erstellung: " + e.message, "error");
    }
}

function copyAppealText() {
    const docEl = document.getElementById('appeal-document');
    const text = docEl ? docEl.innerText : '';
    if (!text.trim()) { showToast("Bitte zuerst die Stellungnahme erstellen.", "error"); return; }
    const done = () => showToast("Stellungnahme in die Zwischenablage kopiert!", "success");
    const fallback = () => {
        const ta = document.createElement('textarea');
        ta.value = text;
        ta.style.position = 'fixed'; ta.style.left = '-9999px';
        document.body.appendChild(ta); ta.select();
        try { document.execCommand('copy'); done(); }
        catch (e) { showToast("Kopieren nicht möglich. Bitte Text manuell markieren.", "error"); }
        document.body.removeChild(ta);
    };
    if (navigator.clipboard && navigator.clipboard.writeText) {
        navigator.clipboard.writeText(text).then(done).catch(fallback);
    } else { fallback(); }
}

/* Word-Dokument erzeugen: bearbeitbar in Word und in Google Docs (dort hochladen und öffnen).
   Enthält Seitenzahlen in der Fußzeile und weder Erstellungsdatum noch Adresszeile des Browsers. */
function exportAppealWord() {
    if (typeof stilLernenPruefen === 'function') stilLernenPruefen(false);
    const docEl = document.getElementById('appeal-document');
    if (!docEl || !docEl.innerHTML.trim()) { showToast("Bitte zuerst die Stellungnahme erstellen.", "error"); return; }
    // Arbeitshinweise zu ungeprüften Zitaten gehören nicht ins fertige Dokument
    const kopie = docEl.cloneNode(true);
    kopie.querySelectorAll('.zitat-warnung').forEach(el => el.remove());

    // Einheitlich „Nachname, Vorname, Vorgang" – wie die Falldatei (js/auswertung.js).
    const dateiname = (typeof ausgabeDateiname === 'function')
        ? ausgabeDateiname('.doc')
        : 'Pflegefachliche Stellungnahme.doc';

    // Word-eigene Formatvorlagen: Seitenränder, Fußzeile mit Seitenzahl, Calibri als Standard
    const wordCss = `
@page Section1 { size:21cm 29.7cm; margin:2cm 2cm 2cm 2cm; mso-page-numbers:1;
                 mso-footer:f1; mso-footer-margin:1.2cm; }
div.Section1 { page:Section1; }
p.MsoFooter, li.MsoFooter, div.MsoFooter { margin:0cm; font-family:Calibri,sans-serif; font-size:9.0pt; text-align:center; color:#555; }
body { font-family:Calibri,'Segoe UI',sans-serif; font-size:11.0pt; }
${STELLUNGNAHME_CSS.replace(/\.stmt \.zitat-warnung\{[^}]*\}/g, '').replace(/@media print\{\.stmt \.zitat-warnung\{[^}]*\}\}/g, '')}
#appeal-document, .stmt { max-width:none; border:none; border-radius:0; padding:0; margin:0; }
`;
    const html = '<html xmlns:o="urn:schemas-microsoft-com:office:office" '
        + 'xmlns:w="urn:schemas-microsoft-com:office:word" xmlns="http://www.w3.org/TR/REC-html40">'
        + '<head><meta charset="utf-8">'
        + '<title>Pflegefachliche Stellungnahme</title>'
        + '<!--[if gte mso 9]><xml><w:WordDocument><w:View>Print</w:View><w:Zoom>100</w:Zoom>'
        + '<w:DoNotOptimizeForBrowser/></w:WordDocument></xml><![endif]-->'
        + '<style>' + wordCss + '</style></head><body>'
        + '<div class="Section1"><div id="appeal-document">' + kopie.innerHTML + '</div></div>'
        // Fußzeile mit fortlaufender Seitenzahl (Word-Feldfunktion)
        + '<div style="mso-element:footer" id="f1"><p class="MsoFooter">'
        + 'Seite <span style="mso-field-code: PAGE "></span> von <span style="mso-field-code: NUMPAGES "></span>'
        + '</p></div>'
        + '</body></html>';

    const blob = new Blob(['﻿', html], { type: 'application/msword' });
    return speichereDatei(blob, dateiname, 'pflege-stellungnahme',
        'Word-Dokument gespeichert. Es lässt sich in Word bearbeiten oder in Google Drive hochladen und dort als Google-Dokument öffnen.');
}

/* Speichern unter: öffnet den Dateidialog des Betriebssystems, sodass Ordner und
   Dateiname frei gewählt werden können. Der zuletzt genutzte Ordner wird je Kennung
   gemerkt. Kennt der Browser den Dialog nicht, wird wie bisher heruntergeladen. */
async function speichereDatei(blob, dateiname, kennung, erfolgstext, startOrdner) {
    const endung = '.' + (dateiname.split('.').pop() || 'doc').toLowerCase();
    const typen = {
        '.doc': { beschreibung: 'Word-Dokument', mime: 'application/msword' },
        '.json': { beschreibung: 'Fall-Datei', mime: 'application/json' },
        '.pdf': { beschreibung: 'PDF-Dokument', mime: 'application/pdf' }
    }[endung] || { beschreibung: 'Datei', mime: blob.type || 'application/octet-stream' };

    if (typeof window.showSaveFilePicker === 'function') {
        try {
            const griff = await window.showSaveFilePicker({
                suggestedName: dateiname,
                id: kennung,                 // Chrome merkt sich den Ordner je Kennung
                startIn: startOrdner || 'documents',
                types: [{ description: typen.beschreibung, accept: { [typen.mime]: [endung] } }]
            });
            const schreiber = await griff.createWritable();
            await schreiber.write(blob);
            await schreiber.close();
            merkeSpeicherung(griff.name);
            showToast('Gespeichert als „' + griff.name + '". ' + (erfolgstext || ''), 'success');
            return true;
        } catch (e) {
            if (e && e.name === 'AbortError') {
                // Früher geschah hier nichts – der Berater konnte glauben, gespeichert zu haben.
                showToast('Speichern abgebrochen – die Datei wurde NICHT gespeichert.', 'error');
                return false;
            }
            console.warn('Speichern-unter nicht möglich, nutze Download:', e);
        }
    }
    // Rückfall: Herunterladen in den Standardordner des Browsers
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url; a.download = dateiname;
    document.body.appendChild(a); a.click(); document.body.removeChild(a);
    setTimeout(() => URL.revokeObjectURL(url), 4000);
    merkeSpeicherung(dateiname);
    showToast((erfolgstext || 'Datei gespeichert.') + ' Der Speicherort ist der Download-Ordner des Browsers.', 'success');
    return true;
}

/* Nachweis über tatsächlich geschriebene Dateien. Der Browser verrät den vollständigen
   Pfad nicht, wohl aber den Dateinamen – zusammen mit dem Zeitpunkt genügt das, um zu
   sehen, ob und wann gespeichert wurde. Bleibt im Browser dieses Rechners. */
const SPEICHER_PROTOKOLL = 'pflege_speicherungen';

function merkeSpeicherung(dateiname) {
    try {
        const liste = leseSpeicherungen();
        liste.unshift({ name: dateiname, zeit: new Date().toISOString() });
        localStorage.setItem(SPEICHER_PROTOKOLL, JSON.stringify(liste.slice(0, 25)));
    } catch (e) { /* privater Modus o. Ä. – dann eben ohne Nachweis */ }
}

function leseSpeicherungen() {
    try {
        const roh = localStorage.getItem(SPEICHER_PROTOKOLL);
        const l = roh ? JSON.parse(roh) : [];
        return Array.isArray(l) ? l : [];
    } catch (e) { return []; }
}

function speicherungenHtml() {
    const liste = leseSpeicherungen();
    if (!liste.length) {
        return '<p style="font-size:12px;color:var(--text-muted);line-height:1.6">'
             + 'In diesem Browser wurde noch nichts gespeichert.</p>';
    }
    const zeilen = liste.map(e => {
        let z = e.zeit;
        try { z = new Date(e.zeit).toLocaleString('de-DE'); } catch (x) {}
        return `<tr><td style="white-space:nowrap;font-family:var(--font-mono);font-size:11px">${escapeHtml(z)}</td>`
             + `<td style="font-size:12px">${escapeHtml(e.name)}</td></tr>`;
    }).join('');
    return `<div style="overflow-x:auto"><table class="result-table" style="font-size:12px">
        <thead><tr><th>Zeitpunkt</th><th>Datei</th></tr></thead><tbody>${zeilen}</tbody></table></div>`;
}

function printAppealText() {
    const docEl = document.getElementById('appeal-document');
    if (!docEl || !docEl.innerHTML.trim()) { showToast("Bitte zuerst die Stellungnahme erstellen.", "error"); return; }
    druckeStellungnahme();
}

/* Das Druckfenster. Arztberichte werden NICHT hier angehängt, sondern danach als echte
   PDF-Seiten über „PDF mit Anlagen zusammenfügen" (js/anhang.js). */
function druckeStellungnahme() {
    const docEl = document.getElementById('appeal-document');
    if (!docEl || !docEl.innerHTML.trim()) { showToast("Bitte zuerst die Stellungnahme erstellen.", "error"); return; }
    if (typeof stilLernenPruefen === 'function') stilLernenPruefen(false);
    const printWindow = window.open('', '_blank');
    if (!printWindow) {
        showToast("Druckfenster wurde blockiert. Bitte Pop-ups für diese Seite erlauben.", "error");
        return;
    }
    // Der Titel des Druckfensters ist der Dateiname, den „Als PDF speichern" vorschlägt –
    // deshalb dieselbe Form wie bei Falldatei und Word: „Nachname, Vorname, Vorgang".
    const title = escapeHtml((typeof ausgabeDateiname === 'function')
        ? ausgabeDateiname('') : (document.getElementById('stam-betreffend').value || 'Stellungnahme'));
    const kopie = docEl.cloneNode(true);
    kopie.querySelectorAll('.zitat-warnung').forEach(el => el.remove());
    /* KEINE BROWSER-KOPFZEILE IM PDF.
       Datum, Titel, „about:blank" und „1/4" zeichnet der Browser in den SEITENRAND des
       @page-Kastens. Solange dort Platz ist, erscheinen sie – auch in der gespeicherten
       PDF. Deshalb: Seitenrand auf null, und die Ränder selbst erzeugen.
       Der Rand muss auf JEDER Seite stehen, nicht nur auf der ersten. Ein Innenabstand
       am Text leistet das nicht (er greift oben nur auf Seite 1). Eine Tabelle mit
       thead/tfoot leistet es: Der Browser wiederholt beide auf jeder gedruckten Seite,
       und die leeren Zeilen darin wirken als oberer und unterer Rand. */
    printWindow.document.write(`<!DOCTYPE html><html lang="de"><head><meta charset="UTF-8"><title>${title}</title><style>${STELLUNGNAHME_CSS}
${DRUCK_CSS}
    </style></head><body>
      <div id="mess">${kopie.innerHTML}</div>
      <div id="seiten"></div>
      <script>${seitenAufteilen.toString()}
      var gedruckt = false;
      function los(){
        if (gedruckt) return; gedruckt = true;
        try { seitenAufteilen(document.getElementById('mess'), document.getElementById('seiten')); }
        catch (e) { console.warn('Seitenaufteilung fehlgeschlagen', e);
                    document.getElementById('mess').style.display=''; }
        // Erst drucken, wenn alle Bilder (Logo) geladen sind
        Promise.all(Array.from(document.images).map(function(i){ return i.complete ? 1
            : new Promise(function(r){ i.onload = i.onerror = r; }); })).then(function(){ window.print(); });
      }
      // Nach document.open() feuert „load" nicht in jedem Browser erneut
      if (document.readyState === 'complete') setTimeout(los, 200); else window.onload = los;
      <\/script></body></html>`);
    printWindow.document.close();
}

/* DRUCKBILD.
   Zwei Anforderungen der Kollegin: Seitenzahlen, und zusammenhängende Abschnitte sollen
   nicht mitten durchgeschnitten werden („Allgemeine Angaben" allein unten auf der Seite).

   Beides zusammen lässt sich mit reinem CSS nicht lösen: Seitenzahlen könnte nur die
   Kopf-/Fußzeile des Browsers liefern – und die bringt „about:blank" und den Titel mit,
   die ausdrücklich weg sollten. Deshalb setzt die App die Seiten selbst: Sie misst die
   Blöcke, verteilt sie auf A4-Seiten und schreibt in jede Seite eine eigene Fußzeile.
   Das gibt beides – gezählte Seiten und volle Kontrolle über die Umbrüche. */
const DRUCK_CSS = `
        @page{size:A4;margin:0;}
        html,body{margin:0;padding:0;background:#fff;}
        #mess{position:absolute;left:-10000px;top:0;width:170mm;}
        #appeal-document,.stmt{max-width:none;border:none;border-radius:0;padding:0;margin:0;}
        .seite{width:210mm;min-height:296mm;box-sizing:border-box;padding:20mm 20mm 16mm;
               position:relative;break-after:page;page-break-after:always;background:#fff;}
        .seite:last-child{break-after:auto;page-break-after:auto;}
        .seiten-fuss{position:absolute;left:20mm;right:20mm;bottom:8mm;text-align:center;
                     font-family:Arial,Helvetica,sans-serif;font-size:9pt;color:#555;}
        /* Falls die Aufteilung einmal nicht greift, bleibt der Fließtext lesbar. */
        .stmt .crit,.stmt .data-block,.stmt table.cmp{break-inside:avoid;page-break-inside:avoid;}
        .stmt h1,.stmt h2{break-after:avoid;page-break-after:avoid;}
        .stmt p{orphans:3;widows:3;}
`;

/* Verteilt die Blöcke des Schriftstücks auf A4-Seiten und nummeriert sie.
   Wird als Quelltext in das Druckfenster übertragen (siehe printAppealText), damit sie
   sich hier prüfen und dort ausführen lässt. Deshalb steht hier alles in der Funktion
   selbst – im Druckfenster gibt es keine anderen Programmteile.

   Regeln:
   - Ein Block wird nie zerschnitten: ein Kriterium mit seiner Begründung, ein Absatz,
     eine Tabelle, ein Datenblock.
   - Eine Überschrift wandert mit dem folgenden Block zusammen auf die nächste Seite –
     „Allgemeine Angaben" steht sonst allein unten.
   - In Sammelkästen wird HINEINGEGANGEN. Die Begründungen stehen alle zusammen in
     `#stmt-crit`; als ein Stück gemessen war dieser Kasten sechsmal so hoch wie eine
     Seite, galt aber als EINE Seite. Der Browser brach ihn dann selbst um – mitten in
     einer Begründung – und druckte sieben Blätter, während die Fußzeile „von 5" zählte.
     Der Kasten wird auf jeder Seite neu aufgebaut, damit seine Gestaltung erhalten bleibt.
   - Bleibt am Ende doch ein einzelner Block übrig, der höher ist als eine Seite (den
     kann man nicht teilen, ohne ihn zu zerschneiden), zählt die Fußzeile die Blätter
     mit, die er tatsächlich braucht. */
function seitenAufteilen(quelle, ziel, hoeheMm) {
    const proMm = 3.7795275591;                      // 1 mm in px bei 96 dpi
    const nutzbar = (hoeheMm || 253) * proMm;        // 296mm - 20 oben - 16 unten - Fußzeile
    const seitenHoehe = 296 * proMm;                 // Höhe eines .seite-Kastens (DRUCK_CSS)
    const mmZuPx = el => {
        const s = getComputedStyle(el);
        return el.getBoundingClientRect().height
             + parseFloat(s.marginTop || 0) + parseFloat(s.marginBottom || 0);
    };

    /* Einheiten bilden. `kette` ist der Weg der Sammelkästen von der Seitenhülle bis zur
       Einheit; er wird auf einer neuen Seite nachgebaut. Gemessen wird ausschließlich
       hier – vor dem ersten Verschieben, solange alles noch am selben Ort steht. */
    const einheitenAus = (eltern, kette) => {
        const raus = [];
        const kinder = Array.from(eltern.children);
        for (let i = 0; i < kinder.length; i++) {
            const el = kinder[i];
            const hoehe = mmZuPx(el);
            if (/^H[1-6]$/.test(el.tagName) && i + 1 < kinder.length) {
                const zusammen = hoehe + mmZuPx(kinder[i + 1]);
                if (zusammen <= nutzbar) {
                    raus.push({ teile: [el, kinder[i + 1]], hoehe: zusammen, kette: kette });
                    i++;
                    continue;
                }
                // Der folgende Kasten ist größer als eine Seite. Dann bleibt die
                // Überschrift für sich, klebt aber am ersten Stück seines Inhalts.
                raus.push({ teile: [el], hoehe: hoehe, kette: kette, klebt: true });
                continue;
            }
            if (hoehe > nutzbar && el.children.length) {
                raus.push.apply(raus, einheitenAus(el, kette.concat([el])));
                continue;
            }
            raus.push({ teile: [el], hoehe: hoehe, kette: kette });
        }
        return raus;
    };

    const bloecke = [];
    const stmts = Array.from(quelle.querySelectorAll('.stmt'));
    const quellen = stmts.length ? stmts : [quelle];
    quellen.forEach((stmt, idx) => {
        bloecke.push({ stmt: stmt, liste: einheitenAus(stmt, []),
                       eigeneSeite: stmt.classList.contains('deckblatt') || idx > 0 });
    });

    let huelle = null, genutzt = 0, stapel = [];
    const mitId = [];                                // Kennung nur beim ersten Auftreten
    const neueSeite = vorlage => {
        const seite = document.createElement('div');
        seite.className = 'seite';
        huelle = document.createElement('div');
        huelle.className = vorlage ? vorlage.className : 'stmt';
        seite.appendChild(huelle);
        ziel.appendChild(seite);
        genutzt = 0;
        stapel = [];
    };
    // Baut die Sammelkästen der Kette auf der aktuellen Seite nach (oder nutzt die
    // bereits offenen weiter) und liefert den Kasten, in den die Einheit gehört.
    const behaelterFuer = kette => {
        let i = 0;
        while (i < kette.length && i < stapel.length && stapel[i].quelle === kette[i]) i++;
        stapel.length = i;
        let hier = i ? stapel[i - 1].ziel : huelle;
        for (; i < kette.length; i++) {
            const k = kette[i].cloneNode(false);     // nur die Hülle, ohne Inhalt
            if (mitId.indexOf(kette[i]) === -1) mitId.push(kette[i]);
            else k.removeAttribute('id');            // Kennungen nie doppelt vergeben
            hier.appendChild(k);
            stapel.push({ quelle: kette[i], ziel: k });
            hier = k;
        }
        return hier;
    };

    bloecke.forEach((block, bi) => {
        if (bi === 0 || block.eigeneSeite) neueSeite(block.stmt);
        const liste = block.liste;
        let zwang = false;                           // muss auf dieselbe Seite wie die Vorige
        for (let i = 0; i < liste.length; i++) {
            const e = liste[i];
            let braucht = e.hoehe;
            if (e.klebt && liste[i + 1]) braucht += liste[i + 1].hoehe;
            if (!zwang && genutzt > 0 && genutzt + braucht > nutzbar) neueSeite(block.stmt);
            const hier = behaelterFuer(e.kette);
            e.teile.forEach(el => hier.appendChild(el));
            genutzt += e.hoehe;
            zwang = !!e.klebt;                       // sonst bliebe die Überschrift allein
        }
    });

    quelle.remove();
    /* Fußzeile mit Seitenzahl – erst jetzt, weil die Gesamtzahl vorher nicht feststeht.
       Gezählt werden die gedruckten Blätter, nicht die Kästen: Ein Kasten mit einem
       unteilbaren, übergroßen Block belegt mehrere. Seine Fußzeile steht am Kastenende,
       also auf dem letzten dieser Blätter – dort ist die mitgezählte Zahl die richtige. */
    const seiten = Array.from(ziel.children);
    const blaetter = seiten.map(s =>
        Math.max(1, Math.ceil(s.getBoundingClientRect().height / seitenHoehe - 0.005)));
    const gesamt = blaetter.reduce((a, b) => a + b, 0);
    let nr = 0;
    seiten.forEach((s, i) => {
        nr += blaetter[i];
        const f = document.createElement('div');
        f.className = 'seiten-fuss';
        f.textContent = 'Seite ' + nr + ' von ' + gesamt;
        s.appendChild(f);
    });
    return gesamt;
}

