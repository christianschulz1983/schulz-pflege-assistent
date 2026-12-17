// Teil des Pflegegradassistenten für Berater.
// Fallablage (Regel 87): Fälle, die das Arbeitstag-Dashboard über den lokalen Server
// angelegt hat. Der Server sucht Bescheid und Gutachten im Download-Ordner, fügt sie zu
// einer PDF zusammen und legt sie im Fallordner ab (pflege_server.py). Hier werden die
// Fälle aufgelistet und geöffnet: Die Auftragsart setzt den Vorgang, die Kundennummer
// wird eingetragen, und die PDF läuft durch DIESELBE Einlese-Strecke wie ein Upload
// (aiReadGutachten – KI und Koordinatenleser, Gegenproben, Prüfansicht). Es gibt keinen
// zweiten Leseweg. Die App trägt nichts ungefragt ein (Regel 11): Übernommen wird erst
// mit „Werte übernehmen" in der Prüfansicht.
// Nur verfügbar, wenn die App über den lokalen Server läuft – die Online-Fassung kennt
// keine Fallablage, und der Server gibt Falldaten nur an die App selbst heraus.

const FALL_ART_MODUS = { HA: 'hoeherstufung', EA: 'erstantrag', PS: 'widerspruch' };
const FALL_STATUS_TEXT = {
    bereit: 'Unterlagen da – bereit zum Einlesen',
    eingelesen: 'eingelesen und gespeichert',
    unterlagen_fehlen: 'BE/GA fehlt im Download-Ordner',
    ohne_gutachten: 'Erstantrag – kein Gutachten'
};
let aktiverFallKd = '';     // Kundennummer des aus der Fallablage geöffneten Falls
let faelleListe = [];

function fallKdGueltig(kd) {
    return /^\d{4,8}$/.test(String(kd || ''));
}

// Kundennummer aus der Adresse (?fall=123456) – der Server leitet nach /neuer-fall dorthin.
function fallAusAdresse(suche) {
    try {
        const kd = new URLSearchParams(suche || '').get('fall') || '';
        return fallKdGueltig(kd) ? kd : '';
    } catch (e) { return ''; }
}

function faelleVerfuegbar(ort) {
    const l = ort || window.location;
    return (l.hostname === '127.0.0.1' || l.hostname === 'localhost') && String(l.port) === '8765';
}

function fallStatusText(status) {
    return FALL_STATUS_TEXT[status] || 'unbekannt';
}

function fallDatumDE(iso) {
    const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(String(iso || ''));
    return m ? (m[3] + '.' + m[2] + '.' + m[1]) : '';
}

function faelleListeHtml(liste) {
    if (!liste || !liste.length) {
        return '<div style="font-size:12px;color:var(--text-muted)">Noch keine Fälle. Ein Fall entsteht über '
            + '„Erstellen" im Arbeitstag-Dashboard.</div>';
    }
    return liste.map(a => {
        const kd = String(a.kd || '');
        if (!fallKdGueltig(kd)) return '';
        const zeile = [escapeHtml(a.art || ''), escapeHtml(kd), escapeHtml(a.nachname || '')]
            .filter(Boolean).join(' · ');
        const status = a.status || '';
        const knopf = (status === 'unterlagen_fehlen')
            ? '<button class="btn btn-secondary" onclick="fallUnterlagenSuchen(\'' + kd + '\')">Erneut suchen</button>'
            : '<button class="btn btn-primary" onclick="fallOeffnen(\'' + kd + '\')">Öffnen</button>';
        return '<div class="fall-zeile" data-kd="' + escapeHtml(kd) + '" style="display:flex;align-items:center;'
            + 'justify-content:space-between;gap:12px;padding:9px 0;border-top:1px solid var(--border)">'
            + '<div><div style="font-size:13px;font-weight:700;color:var(--text-primary)">' + zeile + '</div>'
            + '<div style="font-size:11px;color:' + (status === 'unterlagen_fehlen' ? 'var(--red)' : 'var(--text-muted)') + '">'
            + escapeHtml(fallStatusText(status))
            + (a.angelegt ? ' · angelegt ' + escapeHtml(fallDatumDE(a.angelegt)) : '')
            + (a.hinweis ? ' · ' + escapeHtml(a.hinweis) : '') + '</div></div>'
            + '<div style="min-width:120px;text-align:right">' + knopf + '</div></div>';
    }).join('');
}

function renderFaelle() {
    const ziel = document.getElementById('faelle-bereich');
    if (!ziel) return;
    const suche = (document.getElementById('faelle-suche') || {}).value || '';
    const gefiltert = suche.trim()
        ? faelleListe.filter(a => String(a.kd).includes(suche.trim())
            || String(a.nachname || '').toLowerCase().includes(suche.trim().toLowerCase()))
        : faelleListe;
    const liste = document.getElementById('faelle-liste');
    if (liste) { liste.innerHTML = faelleListeHtml(gefiltert); return; }
    ziel.innerHTML = '<div class="card">'
        + '<div class="card-header"><div class="dot"></div>Meine Fälle</div>'
        + '<div style="padding:14px 20px">'
        + '<div style="display:flex;gap:8px;margin-bottom:6px">'
        + '<input type="text" id="faelle-suche" class="field-input" placeholder="Kundennummer oder Name" '
        + 'oninput="renderFaelle()" style="flex:1">'
        + '<button class="btn btn-secondary" onclick="faelleLaden()">Aktualisieren</button>'
        + '<button class="btn btn-secondary" onclick="fallAblageSpeichern(false)" '
        + 'title="Den offenen Fall in seinem Fallordner speichern">In Fallablage speichern</button></div>'
        + '<div id="faelle-liste">' + faelleListeHtml(gefiltert) + '</div></div></div>';
}

async function faelleLaden() {
    if (!faelleVerfuegbar()) return;
    try {
        const r = await fetch('/faelle', { cache: 'no-store' });
        const j = await r.json();
        faelleListe = (j && j.ok && Array.isArray(j.faelle)) ? j.faelle : [];
    } catch (e) {
        faelleListe = [];
    }
    renderFaelle();
}

async function fallUnterlagenSuchen(kd) {
    if (!fallKdGueltig(kd)) return;
    try {
        const r = await fetch('/fall-unterlagen?kd=' + encodeURIComponent(kd), { method: 'POST' });
        const j = await r.json();
        if (!j.ok) throw new Error(j.error || 'Fehler');
        showToast(j.auftrag.status === 'unterlagen_fehlen'
            ? 'Immer noch keine BE/GA-Datei mit ' + kd + ' im Download-Ordner.'
            : 'Unterlagen gefunden.', j.auftrag.status === 'unterlagen_fehlen' ? 'error' : 'success');
    } catch (e) {
        showToast('Unterlagen konnten nicht gesucht werden: ' + e.message, 'error');
    }
    faelleLaden();
}

// Steht schon ein ANDERER Fall in der Maske? Dann wird vor dem Öffnen gefragt –
// sonst ginge dessen ungespeicherte Arbeit still verloren.
function fallWechselBraeuchteBestaetigung(kd) {
    const wert = id => String((document.getElementById(id) || {}).value || '').trim();
    const offenKd = wert('stam-kundennummer');
    if (offenKd && offenKd === String(kd)) return false;
    return !!(offenKd || wert('stam-betreffend') || String(erstgespraechNotes || '').trim());
}

// Öffnet einen Fall: gespeicherter Stand → „Fall laden"; sonst Vorgang setzen,
// Kundennummer eintragen und die PDF über den normalen Einleseweg einlesen.
async function fallOeffnen(kd, bestaetigt) {
    if (!fallKdGueltig(kd)) return;
    if (!bestaetigt && fallWechselBraeuchteBestaetigung(kd) && typeof nachImportModal === 'function') {
        nachImportModal('Fall ' + kd + ' öffnen?',
            'Im Moment ist ein anderer Fall geöffnet. Was davon nicht gespeichert ist, geht beim '
            + 'Öffnen verloren.',
            [
                { text: 'Abbrechen', kind: 'btn-secondary', fn: null },
                { text: 'Ja, Fall öffnen', kind: 'btn-primary', fn: function () { fallOeffnen(kd, true); } }
            ]);
        return;
    }
    let j;
    try {
        const r = await fetch('/fall?kd=' + encodeURIComponent(kd), { cache: 'no-store' });
        j = await r.json();
        if (!j.ok) throw new Error(j.error || 'Fall nicht gefunden');
    } catch (e) {
        showToast('Fall ' + kd + ' konnte nicht geöffnet werden: ' + e.message, 'error');
        return;
    }
    const auftrag = j.auftrag || {};
    if (typeof schliesseStart === 'function') schliesseStart();
    if (j.fall) {
        aktiverFallKd = kd;
        const datei = new File([JSON.stringify(j.fall)], kd + '.json', { type: 'application/json' });
        loadCase({ target: { files: [datei], value: '' } });
        return;
    }
    // Ein neuer Fall – nichts vom vorigen darf stehen bleiben (Regel 75: „Neuer Fall" leert).
    if (typeof neuerFallZuruecksetzen === 'function') neuerFallZuruecksetzen();
    setzeModus(FALL_ART_MODUS[auftrag.art] || 'widerspruch', false);
    const feld = document.getElementById('stam-kundennummer');
    if (feld) feld.value = kd;
    aktiverFallKd = kd;
    if (typeof renderZeiterfassung === 'function') renderZeiterfassung();
    if (!auftrag.dokument) {
        showToast(auftrag.art === 'EA'
            ? 'Erstantrag ' + kd + ' geöffnet – den Auftragsbogen über „Upload A1 und S1" einlesen.'
            : 'Zu ' + kd + ' liegt noch keine BE/GA-Datei im Download-Ordner.', auftrag.art === 'EA' ? 'success' : 'error');
        return;
    }
    try {
        const r = await fetch('/fall-dokument?kd=' + encodeURIComponent(kd), { cache: 'no-store' });
        if (!r.ok) throw new Error('Dokument nicht lesbar');
        const blob = await r.blob();
        const datei = new File([blob], auftrag.dokument, { type: 'application/pdf' });
        await aiReadGutachten({ target: { files: [datei], value: '' } }, 'orig');
    } catch (e) {
        showToast('Die Unterlagen von ' + kd + ' konnten nicht eingelesen werden: ' + e.message, 'error');
    }
}

// Speichert den offenen Fall in seinem Fallordner. Nur, wenn die Kundennummer im Feld
// zum geöffneten Fall passt – ein anderer Fall darf nie in diesen Ordner geschrieben werden.
async function fallAblageSpeichern(still) {
    const feld = (document.getElementById('stam-kundennummer') || {}).value || '';
    const kd = aktiverFallKd;
    if (!faelleVerfuegbar() || !fallKdGueltig(kd)) {
        if (!still) showToast('Dieser Fall wurde nicht aus „Meine Fälle" geöffnet.', 'error');
        return false;
    }
    if (String(feld).trim() !== kd) {
        if (!still) showToast('Die Kundennummer im Feld (' + feld + ') passt nicht zum geöffneten Fall ' + kd
            + ' – nicht gespeichert.', 'error');
        return false;
    }
    try {
        const r = await fetch('/fall-speichern?kd=' + encodeURIComponent(kd), {
            method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(fallDaten())
        });
        const j = await r.json();
        if (!j.ok) throw new Error(j.error || 'Fehler');
        if (!still) showToast('Fall ' + kd + ' in der Fallablage gespeichert.', 'success');
        faelleLaden();
        return true;
    } catch (e) {
        showToast('Fall ' + kd + ' konnte nicht in der Fallablage gespeichert werden: ' + e.message, 'error');
        return false;
    }
}

// Nach „Werte übernehmen": den eingelesenen Stand sofort sichern (nur Fälle aus der Ablage).
function fallNachImportSpeichern() {
    if (aktiverFallKd && faelleVerfuegbar()) fallAblageSpeichern(true);
}

// Start: Liste laden; kommt die App über den Dashboard-Link (?fall=…), den Fall öffnen.
function faelleStart() {
    if (!faelleVerfuegbar()) return;
    renderFaelle();
    faelleLaden();
    const kd = fallAusAdresse(window.location.search);
    if (kd) {
        // Die Nummer nicht in der Adresszeile stehen lassen (Verlauf, Neuladen).
        try { history.replaceState(null, '', window.location.pathname); } catch (e) {}
        fallOeffnen(kd);
    }
}
