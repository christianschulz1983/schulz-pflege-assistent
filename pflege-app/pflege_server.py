# -*- coding: utf-8 -*-
"""
Lokaler Hilfsserver des Pflegegradassistenten fuer Berater

Aufgabe:
- Nimmt ein PDF/Bild von der lokalen HTML-App entgegen (nur localhost).
- Extrahiert den Text lokal (PyMuPDF), bei Bild-Scans optional per OCR (Tesseract).
- Filtert auf die pflegerelevanten Seiten (Module 4.1-4.6 bzw. 5.1-5.6, Diagnosen,
  Anamnese, Befund) und verwirft Briefkopf-/Rechtsbelehrungsseiten.
- Liefert kompakten Text als JSON zurueck -> die App schickt nur noch wenig an Gemini.

Es verlassen KEINE Daten den PC. Start ueber "Pflege-Server starten.bat".
"""

import http.server
import socketserver
import json
import base64
import io
import re
import sys
import os
import mimetypes
import urllib.parse
import time

PORT = 8765

# Basisordner: im normalen Betrieb der Skriptordner, als gepackte .exe der entpackte
# PyInstaller-Ordner (_MEIPASS). So werden App-Datei, tessdata und Tesseract auch in
# der eigenstaendigen .exe gefunden.
if getattr(sys, "frozen", False):
    BASE_DIR = getattr(sys, "_MEIPASS", os.path.dirname(os.path.abspath(sys.executable)))
else:
    BASE_DIR = os.path.dirname(os.path.abspath(__file__))

# --- optionale Abhaengigkeiten robust laden ---
try:
    import fitz  # PyMuPDF
    HAVE_FITZ = True
except Exception:
    HAVE_FITZ = False

# Tesseract-Programm suchen: zuerst die mit der .exe gebuendelte Version, dann System-Pfade.
TESSERACT_CANDIDATES = [
    os.path.join(BASE_DIR, "tesseract", "tesseract.exe"),
    r"C:\Program Files\Tesseract-OCR\tesseract.exe",
    r"C:\Program Files (x86)\Tesseract-OCR\tesseract.exe",
    os.path.join(os.environ.get("LOCALAPPDATA", ""), r"Programs\Tesseract-OCR\tesseract.exe"),
]
TESSDATA_DIR = os.path.join(BASE_DIR, "tessdata")
OCR_LANG = "deu" if os.path.isfile(os.path.join(TESSDATA_DIR, "deu.traineddata")) else "eng"

# Der Ordner der Sprachdatei wird ueber die Umgebungsvariable uebergeben, NICHT ueber
# "--tessdata-dir". Grund: pytesseract zerlegt den Konfigurationstext mit shlex, und das
# zerbricht an Leerzeichen und Backslashes im Pfad. Der Projektordner heisst
# "Pflegegradassistent fuer Berater" - aus dem Pfad wurde dabei
# "C:UsersBenutzerDesktopProjektePflegegradassistent", und die Texterkennung schlug bei
# JEDER gescannten Seite fehl. Ueber die Umgebungsvariable gibt es dieses Problem nicht.
OCR_CONFIG = ""
if os.path.isdir(TESSDATA_DIR):
    os.environ["TESSDATA_PREFIX"] = TESSDATA_DIR

OCR_ERROR = ""   # Klartext, warum die Texterkennung nicht laeuft (fuer /ping und die App)

try:
    import pytesseract
    from PIL import Image
    for _cand in TESSERACT_CANDIDATES:
        if os.path.isfile(_cand):
            pytesseract.pytesseract.tesseract_cmd = _cand
            break
    pytesseract.get_tesseract_version()
    # Nicht nur fragen, ob das Programm da ist, sondern es EINMAL ARBEITEN LASSEN.
    # Nur wenn die Sprachdatei wirklich geladen wird, ist die Texterkennung einsatzbereit.
    # Frueher genuegte die Versionsabfrage - deshalb meldete der Server "Texterkennung
    # vorhanden", waehrend in Wahrheit jede Seite leer zurueckkam.
    _probe = Image.new("RGB", (60, 30), "white")
    pytesseract.image_to_string(_probe, lang=OCR_LANG, config=OCR_CONFIG)
    HAVE_OCR = True
except Exception as _e:
    HAVE_OCR = False
    OCR_ERROR = "%s: %s" % (type(_e).__name__, str(_e)[:400])

# Seiten gelten als pflegerelevant, wenn sie eines dieser Muster enthalten.
MARKER_RE = re.compile(
    r"(4\.[1-6]\.\d|5\.[1-6]\.\d|"
    r"Modul\s*[1-6]|"
    r"Selbst(?:st)?[aä]ndigkeit|"
    r"Mobilit[aä]t|kognitive|Verhaltensweisen|Selbstversorgung|"
    r"krankheits-?\s*und\s*therapiebedingt|Gestaltung\s+des\s+Alltagslebens|"
    r"pflegebegr[uü]ndende\s+Diagnosen|Anamnese|Befund|"
    r"gewichtete\s+Punkte|Pflegegrad)",
    re.IGNORECASE,
)


def page_text_layout(page):
    """Layout-erhaltende Textauslese: rekonstruiert Zeilen/Spalten anhand der
    Wort-Koordinaten, damit Tabellenspalten (z.B. Modul-5-Haeufigkeiten pro
    Tag/Woche/Monat, angekreuzte Spalte) erhalten bleiben."""
    try:
        words = page.get_text("words")  # (x0,y0,x1,y1, wort, block, line, wordno)
    except Exception:
        words = []
    if not words:
        return (page.get_text() or "")
    # Zeilen anhand der y-Position clustern (~3pt Toleranz)
    rows = {}
    for w in words:
        key = round(w[1] / 3.0)
        rows.setdefault(key, []).append(w)
    lines = []
    for key in sorted(rows):
        ws = sorted(rows[key], key=lambda w: w[0])
        line = ""
        prev_x1 = None
        for w in ws:
            if prev_x1 is not None:
                gap = w[0] - prev_x1
                nspaces = max(1, int(gap / 4.0))
                line += " " * min(nspaces, 16)
            line += w[4]
            prev_x1 = w[2]
        lines.append(line.rstrip())
    return "\n".join(lines)


def extract_pages(file_bytes, mime):
    """Liefert Liste von {index, text, ocr} fuer jede Seite."""
    pages = []
    if not HAVE_FITZ:
        return pages, "PyMuPDF (fitz) ist nicht installiert."

    # Bilddateien: direkt OCR (falls verfuegbar)
    if mime and mime.startswith("image/"):
        if HAVE_OCR:
            img = Image.open(io.BytesIO(file_bytes))
            txt = pytesseract.image_to_string(img, lang=OCR_LANG, config=OCR_CONFIG).strip()
            pages.append({"index": 0, "text": txt, "ocr": True})
        else:
            pages.append({"index": 0, "text": "", "ocr": False})
        return pages, None

    doc = fitz.open(stream=file_bytes, filetype="pdf")
    for i, page in enumerate(doc):
        txt = (page_text_layout(page) or "").strip()
        used_ocr = False
        # Seite ohne (nennenswerten) Text -> wahrscheinlich Scan -> OCR versuchen
        if len(txt) < 25 and HAVE_OCR:
            try:
                pix = page.get_pixmap(dpi=200)
                img = Image.open(io.BytesIO(pix.tobytes("png")))
                txt = pytesseract.image_to_string(img, lang=OCR_LANG, config=OCR_CONFIG).strip()
                used_ocr = True
            except Exception as e:
                # Nicht stillschweigend uebergehen. Genau dieses Verschlucken hat dazu
                # gefuehrt, dass ein gescanntes Gutachten wortlos leer blieb.
                global OCR_ERROR
                if not OCR_ERROR:
                    OCR_ERROR = "%s: %s" % (type(e).__name__, str(e)[:400])
                print("[OCR] Seite %d fehlgeschlagen: %s" % (i + 1, str(e)[:200]))
        pages.append({"index": i, "text": txt, "ocr": used_ocr})
    doc.close()
    return pages, None


# Format-unabhaengige Markierungserkennung.
# Bekannte gefuellte / leere Ankreuz-Symbole (verschiedene Schriften/Organisationen):
KNOWN_FILLED = set("¤●◉■◼▪☒⊠✓✔✗✘")
KNOWN_EMPTY = set("¡○◯□☐")
# MEDICPROOF (ProofForms): Die Ankreuzfelder sind keine Sonderzeichen, sondern Zeichen der
# Schrift FontAwesome aus dem privaten Unicode-Bereich. Ohne sie findet der Leser in einem
# Medicproof-Gutachten KEINE einzige Markierung und faellt auf die Heuristik zurueck.
# f192 = ausgefuellter Kreis (angekreuzt), f111 = leerer Kreis (nicht angekreuzt);
# die uebrigen sind die gaengigen Haken- und Kaestchenzeichen derselben Schrift.
KNOWN_FILLED |= {"", "", "", "", "", "", ""}
KNOWN_EMPTY |= {"", "", "", "", "", ""}
PUNCT = set(".,;:!?-–—/()[]{}\"'`*…|_=+")
# Kriteriumsnummer: 4.x.y (Med. Dienst) ODER 5.x.y (MEDICPROOF). Erste Stelle wird zu 4 normalisiert.
CRIT_RE = re.compile(r"^([45])\.([1-6])\.(\d{1,2})$")


def _row_filled_index(roww):
    """Liefert die Position (0-basiert) des angekreuzten Feldes in einer Tabellenzeile
    oder None. Erkennt die Markierung format-unabhaengig:
    1) bekannte Symbole (gefuellt vs. leer),
    2) sonst 'Abweichler': unter mehreren gleichen Symbolen ist das eine andere das Kreuz."""
    toks = [(w[0], w[4].strip()) for w in roww]
    # 1) bekannte Symbole
    marks = [(x, t) for x, t in toks if len(t) == 1 and (t in KNOWN_FILLED or t in KNOWN_EMPTY)]
    if marks:
        marks.sort(key=lambda p: p[0])
        for pos, (x, t) in enumerate(marks):
            if t in KNOWN_FILLED:
                return pos
        return None  # nur leere Felder -> nichts angekreuzt
    # 2) Abweichler-Heuristik ueber Einzelzeichen-Symbole
    syms = [(x, t) for x, t in toks if len(t) == 1 and not t.isalnum() and t not in PUNCT]
    if 2 <= len(syms) <= 6:
        syms.sort(key=lambda p: p[0])
        from collections import Counter
        c = Counter(t for _, t in syms)
        common = c.most_common(1)[0][0]
        diff = [pos for pos, (x, t) in enumerate(syms) if t != common]
        if len(diff) == 1:
            return diff[0]
    return None


def _widget_marken(page):
    """Echte Formularfelder (AcroForm-Checkboxen/Radios) als Markierungen.
    Viele Gutachten sind ausfuellbare Formulare - dort steht das Kreuz nicht im Text."""
    marken = []
    try:
        felder = page.widgets() or []
    except Exception:
        return marken
    check = getattr(fitz, "PDF_WIDGET_TYPE_CHECKBOX", 2)
    radio = getattr(fitz, "PDF_WIDGET_TYPE_RADIOBUTTON", 5)
    for w in felder:
        try:
            if w.field_type not in (check, radio):
                continue
            r = w.rect
            wert = str(w.field_value if w.field_value is not None else "").strip().lower()
            gefuellt = wert not in ("", "off", "none", "aus", "0", "false")
            marken.append(((r.x0 + r.x1) / 2.0, (r.y0 + r.y1) / 2.0, gefuellt))
        except Exception:
            continue
    return marken


def _zeichnungs_marken(page):
    """Ankreuzfelder, die als VEKTORGRAFIK gezeichnet sind – kleine Quadrate oder Kreise.

    Viele Gutachten des Medizinischen Dienstes enthalten weder Formularfelder noch
    Sonderzeichen: Das Kästchen ist ein gezeichnetes Rechteck von rund neun mal neun
    Punkten, schwarz gefüllt bedeutet angekreuzt, weiss gefüllt bedeutet leer. Ohne diese
    Lesart fand der Server in solchen Gutachten KEINE Markierung und musste raten."""
    marken = []
    try:
        zeichnungen = page.get_drawings()
    except Exception:
        return marken
    for d in zeichnungen:
        r = d.get("rect")
        if r is None:
            continue
        b, h = r.width, r.height
        if not (3.5 <= b <= 22 and 3.5 <= h <= 22):
            continue
        if min(b, h) / max(b, h) < 0.6:          # nur annaehernd quadratisch
            continue
        fuellung = d.get("fill")
        if fuellung is None:
            continue                              # nur Umriss -> leeres Kaestchen
        try:
            helligkeit = sum(float(x) for x in fuellung[:3]) / 3.0
        except Exception:
            continue
        marken.append(((r.x0 + r.x1) / 2.0, (r.y0 + r.y1) / 2.0, helligkeit < 0.5))
    return marken


def _text_marken(words):
    """Markierungsfelder aus dem Text: bekannte Symbole, gefuellt oder leer."""
    marken = []
    for x0, y0, x1, y1, wd, *_ in words:
        s = wd.strip()
        if len(s) == 1 and (s in KNOWN_FILLED or s in KNOWN_EMPTY):
            marken.append(((x0 + x1) / 2.0, (y0 + y1) / 2.0, s in KNOWN_FILLED))
    return marken


def _spalten_aus_marken(marken, toleranz=16.0):
    """Die Spaltenmitten einer Tabelle aus den tatsaechlichen Markierungen.

    DER KERN DER ROBUSTHEIT: Die Kreuze sitzen je nach Gutachten (Medizinischer Dienst,
    MEDICPROOF, unterschiedliche Vorlagen und Druckqualitaet) nicht an denselben
    Koordinaten. Feste Positionen scheiden deshalb aus. Auch die blosse Reihenfolge in der
    Zeile traegt nicht: Wird ein leeres Kaestchen nicht erkannt, verschiebt sich der Index
    um eins - aus 'selbstaendig' wird still 'ueberwiegend selbstaendig'.
    Deshalb werden die Spalten aus ALLEN Kriteriumszeilen desselben Moduls auf der Seite
    gebildet; eine einzelne Zeile mit fehlendem Kaestchen aendert daran nichts."""
    xs = sorted(m[0] for m in marken)
    if not xs:
        return []
    gruppen = [[xs[0]]]
    for x in xs[1:]:
        if x - gruppen[-1][-1] <= toleranz:
            gruppen[-1].append(x)
        else:
            gruppen.append([x])
    return [(sum(g) / len(g), len(g)) for g in gruppen]


def _naechste_spalte(x, spalten):
    """(Index, Abstand) der naechstgelegenen Spaltenmitte."""
    best, bestd = None, 1e9
    for i, (mitte, _n) in enumerate(spalten):
        d = abs(x - mitte)
        if d < bestd:
            bestd, best = d, i
    return best, bestd


def extract_values(file_bytes, mime):
    """Liest die angekreuzten Werte aus den Tabellen (Med. Dienst & MEDICPROOF):
    - Module 1/2/3/4/6 + .16: Spalte des angekreuzten Feldes -> idx (0..3)
    - Modul 5 (Haeufigkeiten): Zahl + Spalte (Tag/Woche/Monat)
    Rueckgabe je Kriterium:
      {"idx":0, "count":null, "period":null, "sicher":True, "grund":"", "seite":1, "y":100.0}
    'sicher' sagt, ob der Wert zweifelsfrei gelesen wurde; 'grund' nennt sonst das Problem
    (mehrere Kreuze, kein Kreuz, unvollstaendige Zeile, Notloesung). Die App legt unsichere
    Werte in der Pruefansicht nach oben."""
    res = {}
    if not HAVE_FITZ or (mime and mime.startswith("image/")):
        return res
    try:
        doc = fitz.open(stream=file_bytes, filetype="pdf")
    except Exception:
        return res
    for seite_nr, page in enumerate(doc, start=1):
        try:
            words = page.get_text("words")
        except Exception:
            continue
        cols = {}
        haeufigkeit_x = None
        for x0, y0, x1, y1, wd, b, l, n in words:
            s = wd.strip()
            if s in ("Tag", "Woche", "Monat") and s not in cols:
                cols[s] = (x0 + x1) / 2.0
            # MEDICPROOF fuehrt eine eigene Spalte "Haeufigkeit" ganz rechts; die Spalten
            # "pro Tag/Woche/Monat" enthalten dort nur die Markierung, nicht die Zahl.
            if s.rstrip(":") in ("Häufigkeit", "Haeufigkeit") and haeufigkeit_x is None:
                haeufigkeit_x = (x0 + x1) / 2.0

        marken = _text_marken(words) + _widget_marken(page)
        # Nur wenn es weder Zeichen noch Formularfelder gibt, die gezeichneten Kaestchen
        # heranziehen – sonst stuenden zwei Lesarten derselben Zeile nebeneinander.
        if not marken:
            marken = _zeichnungs_marken(page)

        # Kriteriumszeilen der Seite: Nummer, Hoehe und Modul
        crit_tokens = []
        for x0, y0, x1, y1, wd, b, l, n in words:
            m = CRIT_RE.match(wd.strip())
            if m:
                nr = "4.%s.%s" % (m.group(2), m.group(3))  # 5.x.y -> 4.x.y normalisieren
                crit_tokens.append({"y0": y0, "y1": y1, "nr": nr, "modul": m.group(2)})

        # Wie weit reicht eine Zeile nach unten? Bis zur naechsten Kriteriumsnummer.
        # Zweizeilige Zeilen (Medicproof: „5.5.14 Besuch anderer medizinischer und
        # therapeutischer | Einrichtungen (bis zu drei Stunden)") tragen ihre Markierung
        # neben der ZWEITEN Zeile; mit der engen Zeilentoleranz wurde sie nie gefunden.
        nach_y = sorted(crit_tokens, key=lambda c: c["y0"])
        for i, c in enumerate(nach_y):
            c["y_ende"] = nach_y[i + 1]["y0"] - 2.0 if i + 1 < len(nach_y) else c["y0"] + 40.0

        # Zeilenmarken je Kriterium (Toleranz aus der Zeilenhoehe, nicht fest)
        for c in crit_tokens:
            tol = max(6.0, (c["y1"] - c["y0"]) * 1.1)
            mitte = (c["y0"] + c["y1"]) / 2.0
            c["tol"] = tol
            c["marken"] = sorted([m for m in marken if abs(m[1] - mitte) <= tol], key=lambda m: m[0])
            c["woerter"] = sorted([w for w in words if abs(w[1] - c["y0"]) < tol], key=lambda w: w[0])

        # Spalten JE MODUL auf dieser Seite: Modul 5 hat andere Spalten als Modul 1
        spalten_je_modul = {}
        for modul in set(c["modul"] for c in crit_tokens):
            zeilen = [c for c in crit_tokens if c["modul"] == modul]
            alle = [m for c in zeilen for m in c["marken"]]
            spalten = _spalten_aus_marken(alle)
            # Nur Spalten, die in mindestens 40 % der Zeilen vorkommen (mindestens zwei):
            # Streuung einzelner Zeilen faellt so nicht ins Gewicht.
            mindest = max(2, int(len(zeilen) * 0.4)) if len(zeilen) >= 3 else 1
            spalten_je_modul[modul] = [s for s in spalten if s[1] >= mindest] or spalten

        for c in crit_tokens:
            cnr, roww = c["nr"], c["woerter"]
            spalten = spalten_je_modul.get(c["modul"], [])
            count = None
            period = None
            sicher = True
            grund = ""

            # Haeufigkeiten gibt es NUR in Modul 5. Steht der Modul-5-Kopf auf derselben
            # Seite wie die letzten Zeilen des Moduls 4 (bei Medicproof der Regelfall),
            # wurden 4.4.11 und 4.4.12 sonst als Haeufigkeit statt als Stufe gelesen.
            ist_m5 = (c["modul"] == "5")

            if ist_m5 and cols and haeufigkeit_x is not None:
                # MEDICPROOF: Markierung sagt den Zeitraum, die Zahl steht in "Haeufigkeit".
                gefuellt = [m for m in c["marken"] if m[2]]
                if gefuellt:
                    mx = gefuellt[0][0]
                    best, bestd = None, 1e9
                    for name, hx in cols.items():
                        dd = abs(mx - hx)
                        if dd < bestd:
                            bestd, best = dd, name
                    if best and bestd < 30:
                        period = {"Tag": "D", "Woche": "W", "Monat": "M"}[best]
                        for x0, y0, x1, y1, wd, b, l, n in roww:
                            s = wd.strip()
                            if s.isdigit() and abs((x0 + x1) / 2.0 - haeufigkeit_x) < 40:
                                count = int(s)
                                break
                        if count is None:
                            count = 0
                            sicher = False
                            grund = "zahl"
                    else:
                        # Markierung bei "entfaellt" oder "selbstaendig"
                        period, count = "W", 0
                    if len(gefuellt) > 1:
                        sicher = False
                        grund = "mehrere"
            elif ist_m5 and cols:
                # Medizinischer Dienst: die Zahl steht unmittelbar in der Zeitraumspalte.
                for x0, y0, x1, y1, wd, b, l, n in roww:
                    s = wd.strip()
                    if s.isdigit():
                        cxn = (x0 + x1) / 2.0
                        best = None
                        bestd = 1e9
                        for name, hx in cols.items():
                            dd = abs(cxn - hx)
                            if dd < bestd:
                                bestd = dd
                                best = name
                        if best and bestd < 22:
                            period = {"Tag": "D", "Woche": "W", "Monat": "M"}[best]
                            count = int(s)
                            break

            # Stufenindex: ueber die Spalten der Seite, nicht ueber die Reihenfolge in der Zeile
            idx = None
            gefuellt = [m for m in c["marken"] if m[2]]
            if spalten and gefuellt:
                if len(gefuellt) > 1:
                    sicher = False
                    grund = grund or "mehrere"
                pos, abstand = _naechste_spalte(gefuellt[0][0], spalten)
                if abstand <= 20:
                    idx = pos
                    if len(c["marken"]) != len(spalten):
                        sicher = False
                        grund = grund or "unvollstaendig"
                else:
                    sicher = False
                    grund = grund or "abstand"
            if idx is None and not gefuellt and not c["marken"]:
                # Notloesung: Abweichler unter gleichen Symbolen (aeltere, unsaubere Vorlagen)
                alt = _row_filled_index(roww)
                if alt is not None:
                    idx = alt
                    sicher = False
                    grund = grund or "heuristik"
            if idx is None and c["marken"] and not gefuellt and count is None:
                sicher = False
                grund = grund or "keine"

            # „Beurteilung nicht erforderlich" / „entfaellt": Das Gutachten sagt ausdruecklich,
            # dass hier nichts zu bewerten ist – das ist kein fehlender Wert, sondern die Null.
            # Ohne diese Regel fehlten in einem Medicproof-Gutachten 4.4.13 und 4.5.16 ganz.
            if idx is None and count is None and not gefuellt:
                # Bis zur naechsten Kriteriumsnummer schauen: Der Hinweis und die Markierung
                # stehen bei mehrzeiligen Zeilen in der zweiten Zeile.
                unten = max(c["y_ende"], c["y0"] + 3.0 * c["tol"])
                weit = [m for m in marken if c["y0"] - c["tol"] <= m[1] < unten and m[2]]
                if weit:
                    spalten = spalten_je_modul.get(c["modul"], [])
                    if ist_m5 and cols and haeufigkeit_x is not None:
                        mx = weit[0][0]
                        best, bestd = None, 1e9
                        for nm, hx in cols.items():
                            if abs(mx - hx) < bestd:
                                bestd, best = abs(mx - hx), nm
                        period = {"Tag": "D", "Woche": "W", "Monat": "M"}[best] if (best and bestd < 30) else "W"
                        zahl = [w for w in words if c["y0"] - c["tol"] <= w[1] < unten
                                and w[4].strip().isdigit() and abs((w[0] + w[2]) / 2.0 - haeufigkeit_x) < 40]
                        count = int(zahl[0][4].strip()) if zahl else 0
                        sicher, grund = True, "zweizeilig"
                    elif spalten:
                        pos, abstand = _naechste_spalte(weit[0][0], spalten)
                        if abstand <= 20:
                            idx, sicher, grund = pos, True, "zweizeilig"
                nahe = [w for w in words if c["y0"] - c["tol"] <= w[1] <= unten]
                zeilentext = " ".join(w[4] for w in sorted(nahe, key=lambda w: (w[1], w[0])))
                if re.search(r"nicht\s+erforderlich|entf[aä]llt", zeilentext, re.IGNORECASE):
                    if ist_m5 and not cnr.endswith(".16"):
                        count, period = 0, "W"
                    else:
                        idx = 0
                    sicher = True
                    grund = "entfaellt"
                elif ist_m5 and not cnr.endswith(".16") and any(
                        w[4].strip() in ("-", "–", "—") for w in roww):
                    # Modul 5: Der Strich in der Haeufigkeitsspalte heisst „keine".
                    count, period, sicher, grund = 0, "W", True, "ohne"

            # Bei MEDICPROOF-Modul-5-Zeilen ist die Markierungsposition kein Stufenindex.
            if haeufigkeit_x is not None and count is not None:
                idx = None
            if idx is None and count is None and not c["marken"]:
                continue  # keine erkennbare Markierung -> keine echte Tabellenzeile
            # nicht ueberschreiben, falls eine bessere Zeile schon erkannt wurde
            alt_eintrag = res.get(cnr)
            if alt_eintrag and alt_eintrag.get("idx") is not None and idx is None and count is None:
                continue
            res[cnr] = {"idx": idx, "count": count, "period": period,
                        "sicher": bool(sicher and (idx is not None or count is not None)),
                        "grund": grund, "seite": seite_nr, "y": round(c["y0"], 1)}
    doc.close()
    return res


KASSEN = [
    "AOK", "Barmer", "Techniker Krankenkasse", "DAK", "IKK", "Knappschaft",
    "Pronova", "hkk", "KKH", "vivida", "Bahn-BKK", "SBK", "Securvita", "mhplus",
    # Private Krankenversicherungen – ihre Gutachten erstellt Medicproof, nicht der
    # Medizinische Dienst. Ohne sie blieb bei jedem Medicproof-Fall das Feld „Kasse" leer.
    "HUK-COBURG", "HUK-Coburg", "Debeka", "Allianz", "AXA", "Barmenia", "Continentale",
    "DKV", "Generali", "Gothaer", "HanseMerkur", "LVM", "Nürnberger", "R+V", "SIGNAL IDUNA",
    "Signal Iduna", "Süddeutsche Krankenversicherung", "SDK", "uniVersa", "Universa",
    "Württembergische", "Central Krankenversicherung", "Concordia", "Hallesche",
    "Landeskrankenhilfe", "Mecklenburgische", "Münchener Verein", "Provinzial",
    "Alte Oldenburger", "Bayerische Beamtenkrankenkasse", "UKV", "Postbeamtenkrankenkasse",
    "BKK", "TK",
]

# Woran ein Medicproof-Gutachten zu erkennen ist. WICHTIG: Das Wort „Medicproof" steht in
# vielen Gutachten NUR im Logo und damit nicht in der Textebene. Zugleich steht im
# Anschreiben der privaten Krankenversicherung oft „der medizinische Dienst überprüfte …",
# sodass die Suche nach „Medizinischer Dienst" fälschlich anschlägt. Deshalb wird
# Medicproof zuerst geprüft, und zwar an der Formularsoftware ProofForms.
MEDICPROOF_MARKER = re.compile(
    r"MEDICPROOF|Medicproof|ProofForms|medizinische[rn]?\s+Dienst\s+der\s+Privaten", re.IGNORECASE)

# Wörter, die in der Anschrift eines Kassenbriefs neben „Herrn"/„Frau" stehen, aber kein
# Name sind. Ohne diese Sperre wurde aus dem zweispaltigen Briefkopf „Herr Serviceteam
# Leistung" statt des Versicherten.
NICHT_NAME = {
    "serviceteam", "leistung", "leistungen", "service", "team", "abteilung", "postfach",
    "zentrale", "kundenservice", "sachbearbeitung", "sachbearbeiter", "pflegekasse",
    "pflegeversicherung", "krankenversicherung", "krankenkasse", "gutachter", "gutachterin",
    "vorstand", "geschäftsführer", "personalabteilung", "widerspruchsstelle", "doktor",
}


def ist_medicproof(text):
    """Stammt das Gutachten von der Medicproof GmbH (Gutachter der privaten Versicherer)?"""
    return bool(MEDICPROOF_MARKER.search(text or ""))


def _ohne_wasserzeichen(text):
    """Medicproof druckt „Kopie stimmt mit dem Original überein" quer über die Seite.
    In der Textebene landen die vier Wörter mitten in den Sätzen und zerreißen sie
    (aus „Diagnosen" wurde „4 PFLEGEBEGRÜNDENDE stimmt DIAGNOSE(N)")."""
    ohne = re.sub(r"\s(Kopie|Original|stimmt|überein)(?=\s)", " ", text)
    # Fusszeile jeder Seite: „Signiert von 1762 ProofForms 8 … Seite 3/18 (hash) am TT.MM.JJJJ"
    ohne = re.sub(r"Signiert von[^\n]{0,120}?ProofForms[^\n]{0,120}", " ", ohne)
    return re.sub(r"[ \t]{2,}", " ", ohne)


def _find1(pattern, text, flags=re.IGNORECASE):
    m = re.search(pattern, text, flags)
    return m.group(1).strip() if m else ""


def _grab(text, starts, ends):
    """Abschnitt zwischen erstem 'starts'-Treffer und nächstem 'ends'-Treffer.
    Schneidet NICHT an Seitenumbrüchen ab und entfernt Seitenmarker."""
    s = None
    for p in starts:
        m = re.search(p, text, re.IGNORECASE)
        if m:
            s = m.end()
            break
    if s is None:
        return ""
    rest = text[s:]
    end = len(rest)
    for p in ends:
        m = re.search(p, rest, re.IGNORECASE)
        if m and m.start() < end:
            end = m.start()
    seg = rest[:end]
    seg = re.sub(r"===\s*Seite[^\n]*===", "", seg)   # Seitenmarker raus
    seg = re.sub(r"\n{3,}", "\n\n", seg).strip()
    return seg[:6000]


def extract_diagnoses(text):
    """Diagnosen robust auslesen – auch wenn der ICD-Code rechts steht oder fehlt
    ('Weitere Diagnosen: ...'). Liefert Liste {icd, text}."""
    diags = []
    if ist_medicproof(text):
        text = _ohne_wasserzeichen(text)
    # Die Diagnosen des VORGUTACHTENS stehen bei Medicproof weiter vorne im Dokument
    # („Pflegebegründende Diagnosen aus dem Vorgutachten: …") und sind nicht gemeint.
    # Gesucht ist der eigene Abschnitt („4 PFLEGEBEGRÜNDENDE DIAGNOSE(N)").
    m = None
    for kandidat in re.finditer(r"Pflegebegr[uü]ndende?\s+Diagnose", text, re.IGNORECASE):
        if re.match(r"\s*(?:\(n\)|n)?\s*aus\s+dem\s+Vorgutachten", text[kandidat.end():kandidat.end() + 40], re.IGNORECASE):
            continue
        m = kandidat
        break
    if not m:
        m = re.search(r"\bDiagnose[n]?\b", text, re.IGNORECASE)
    if not m:
        return diags
    seg = text[m.end():]
    em = re.search(r"(Module?\s+des\s+Begutachtung|Begutachtungsinstrument|\bModul\s*1\b|\b4\.1\b|\b5\.1\s+Modul)", seg, re.IGNORECASE)
    if em:
        seg = seg[:em.start()]
    seg = re.sub(r"===\s*Seite[^\n]*===", "", seg)[:3500]
    # Aufzählungen stehen bei Medicproof mit Punkten in EINER Zeile; die angehängte
    # Aufzählung „weitere pflegebegründende Diagnosen: a, b, c" wird zu eigenen Einträgen.
    tail = re.search(r"(?:Beeintr[aä]chtigungen\s+oder\s+)?weitere\s+pflegebegr[uü]ndende?\s+Diagnosen\s*:?\s*(.+)", seg, re.IGNORECASE | re.DOTALL)
    extra = []
    if tail:
        seg = seg[:tail.start()]
        extra = [t.strip() for t in re.split(r"[,;]|\n", tail.group(1)) if t.strip()]
    seg = seg.replace("•", "\n").replace("▪", "\n").replace("·", "\n")
    icd_re = re.compile(r"(?:ICD[\s\-]*10[\s:]*)?\b([A-TV-Z]\d{2}(?:\.\d{1,2})?)\b")
    seen = set()
    for raw in seg.split("\n") + extra:
        line = raw.strip()
        if not line:
            continue
        low = line.lower()
        # Überschriften/Steuerzeilen
        if re.match(r"^(weitere\s+diagnosen|pflegebegr|icd\b|diagnose[n]?\b|\d+\s*$|seite\b|---)", low):
            if low.startswith("weitere diagnosen") and ":" in line:
                line = line.split(":", 1)[1].strip()
                if not line:
                    continue
            else:
                continue
        icd = ""
        mm = icd_re.search(line)
        if mm:
            icd = mm.group(1)
            line = line.replace(mm.group(0), " ", 1)
        desc = re.sub(r"ICD[\s\-]*10", " ", line, flags=re.IGNORECASE)
        desc = re.sub(r"\b[A-TV-Z]\d{2}(?:\.\d{1,2})?\b", " ", desc)
        desc = re.sub(r"\s{2,}", " ", desc).strip(" .;,-–|")
        # genug Buchstaben = echte Diagnose
        if len(re.sub(r"[^A-Za-zÄÖÜäöüß]", "", desc)) >= 4:
            key = desc.lower()
            if key in seen:
                continue
            seen.add(key)
            diags.append({"icd": icd, "text": desc})
        if len(diags) >= 10:
            break
    return diags


def extract_meta(text):
    """Liest Stammdaten, Diagnosen, Anamnese, Befund lokal aus dem Text (auch OCR).
    Best-effort und tolerant – der Nutzer prueft/korrigiert in der Vorschau."""
    meta = {}
    roh = text
    mp = ist_medicproof(text)
    if mp:
        text = _ohne_wasserzeichen(text)
    meta["medicproof"] = mp
    # Anrede aus der Briefanrede – sie steht im Kassenschreiben und ist eindeutig.
    anrede_brief = ""
    ma = re.search(r"Sehr\s+geehrte(?:r)?\s+(Herr|Frau)\s+[A-ZÄÖÜ]", text)
    if ma:
        anrede_brief = ma.group(1)
    # Name (Betreffend) – immer "Herr/Frau Vorname Nachname"
    name = ""
    # 1. Medicproof und viele Kassenbriefe benennen die Person ausdrücklich.
    mv = re.search(r"Versicherte[rn]?\s+Person\s*:?\s*([A-ZÄÖÜ][a-zäöüß\-]+)\s+([A-ZÄÖÜ][a-zäöüß\-]+)", text)
    if mv:
        name = "%s %s %s" % (anrede_brief or "Herr", mv.group(1), mv.group(2))
    if not name:
        # 2. „Herrn/Frau Vorname Nachname" – mit Sperre gegen Abteilungsnamen im Briefkopf
        for m in re.finditer(r"\b(Herrn|Herr|Frau)\s+([A-ZÄÖÜ][a-zäöüß\-]+)\s+([A-ZÄÖÜ][a-zäöüß\-]+)\b", text):
            if m.group(2).lower() in NICHT_NAME or m.group(3).lower() in NICHT_NAME:
                continue
            anrede = "Frau" if m.group(1).lower().startswith("frau") else "Herr"
            name = "%s %s %s" % (anrede, m.group(2), m.group(3))
            break
    if not name:
        m2 = re.search(r"(?:Pflege)?[Gg]utachten\s+f[uü\W]?r\s+([A-ZÄÖÜ][\wÄÖÜäöüß.\-]+)\s*,\s*([A-ZÄÖÜ][\wÄÖÜäöüß.\-]+)", text)
        if m2:
            name = "%s %s" % (m2.group(2), m2.group(1))  # Vorname Nachname (Anrede unbekannt)
    meta["betreffend"] = name
    meta["geboren"] = _find1(r"geb(?:oren)?\.?\s*(?:am)?\s*:?\s*(\d{1,2}\.\d{1,2}\.\d{4})", text)
    # Begutachtungsdatum: NICHT das Datum des Vorgutachtens. „In dem Einstufungsgutachten
    # vom 22.09.2023" hat den Fall eines Medicproof-Gutachtens um drei Jahre zurückdatiert;
    # die Sperre (?<![a-zäöüß]) schliesst Einstufungs- und Vorgutachten aus.
    meta["begutachtung"] = (
        _find1(r"gutachterliche[nr]?\s+Untersuchung\s+vom\s+(\d{1,2}\.\d{1,2}\.\d{4})", text)
        or _find1(r"Begutachtung(?:sdatum)?\s*(?:am|vom)?\s*:?\s*(\d{1,2}\.\d{1,2}\.\d{4})", text)
        or _find1(r"(?<![a-zäöüß])[Gg]utachten\s+vom\s+(\d{1,2}\.\d{1,2}\.\d{4})", text)
        or _find1(r"Hausbesuch\s+(?:am|vom)\s*(\d{1,2}\.\d{1,2}\.\d{4})", text)
    )
    # Antragsdatum: oft "Antrag ... vom TT.MM.JJJJ" (z.B. "Ablehnung Ihres Antrags ... vom ...")
    meta["antrag"] = (
        _find1(r"Antrag(?:s)?datum\s*:?\s*(\d{1,2}\.\d{1,2}\.\d{4})", text)
        or _find1(r"Antrag[^\n]{0,80}?vom\s*(\d{1,2}\.\d{1,2}\.\d{4})", text)
    )
    # Bescheiddatum: "Bescheid vom" oder das Briefdatum ("Datum TT.MM.JJJJ") der Kasse
    meta["bescheid"] = (
        _find1(r"Bescheid(?:datum)?\s*(?:vom)?\s*:?\s*(\d{1,2}\.\d{1,2}\.\d{4})", text)
        or _find1(r"\bDatum\b\s*[:\s]*?(\d{1,2}\.\d{1,2}\.\d{4})", text)
        # Briefkopf der Kasse: „Coburg, 05.09.2026" – nur am Anfang des Schreibens suchen.
        or _find1(r"\b[A-ZÄÖÜ][a-zäöüß\-]{2,},\s*(\d{1,2}\.\d{1,2}\.\d{4})", text[:3000])
    )
    # Versichertennummer: private Versicherer schreiben sie mit Schrägstrich und Buchstaben
    # („VS-Nr. 123/456789-Z"); die alte Regel liess nur Ziffern und Grossbuchstaben zu.
    meta["versnr"] = (
        _find1(r"(?:VS-?Nr\.?|Versicherten(?:nummer|-?Nr\.?)|Versicherungs-?Nr\.?|Pflegeversicherung)\s*[:\-]?\s*([A-Z0-9][A-Z0-9/\-\.]{5,}[A-Z0-9])", text)
        or _find1(r"Versicherten(?:nummer|-?Nr\.?)?\s*[:\-]?\s*([A-Z]?\d[\dA-Z]{6,})", text)
    )
    # Kasse
    kasse = ""
    for k in KASSEN:
        m = re.search(re.escape(k) + r"[\wäöüß\s\-\.]{0,40}", text)
        if m:
            kasse = re.sub(r"\s+", " ", m.group(0)).strip()[:55]
            break
    if not kasse:
        # Private Krankenversicherungen gibt es rund vierzig; sie alle aufzulisten wäre
        # Pflegeaufwand ohne Ende. Ihre Firmierung ist dafür gleichförmig genug.
        kasse = _find1(r"([A-ZÄÖÜ][\wÄÖÜäöüß\-]{2,30}[\- ]Krankenversicherung(?:\s+(?:AG|a\.\s?G\.))?)", text)
    meta["kasse"] = kasse
    # Gutachtenorganisation (konkreter MD inkl. Region). Medicproof wird ZUERST geprüft:
    # sonst gewinnt das „der medizinische Dienst überprüfte …" aus dem Kassenschreiben.
    if mp:
        meta["organisation"] = "Medicproof GmbH"
    else:
        region = r"(?:Baden-?\s*W[uü]rttemberg|Bayern|Nord(?:rhein)?|Westfalen-?Lippe|Rheinland-?Pfalz|Hessen|Niedersachsen|Bremen|Hamburg|Schleswig-?Holstein|Sachsen-?Anhalt|Sachsen|Th[uü]ringen|Berlin-?Brandenburg|Brandenburg|Mecklenburg-?Vorpommern|Saarland)"
        m = re.search(r"Medizinischer?\s+Dienst(?:\s+(?:der\s+Krankenversicherung\s+)?(" + region + r"))?", text, re.IGNORECASE)
        if m:
            org = "Medizinischer Dienst"
            if m.group(1):
                org += " " + re.sub(r"\s+", " ", m.group(1)).strip()
            meta["organisation"] = org[:60]
        else:
            meta["organisation"] = ""
    meta["pg"] = (
        _find1(r"Pflegebed[uü]rftigkeit\s+nach\s+Pflegegrad\s+(\d)\b", text)
        or _find1(r"Pflegegrad(?:es)?\s*:?\s*(\d)\b", text)
    )
    # Gesamtpunkte: Medicproof schreibt „Gesamtpunkte 65" in die Ergebnistabelle. Ohne
    # diesen Anker gewann die letzte Modulzeile („… Alltagslebens 7,5") – 7,5 Punkte
    # ergeben aber gar keinen Pflegegrad, und die App meldete zu Recht einen Widerspruch.
    # „Gesamtpunkte unter 12,5" aus der Schwellentabelle darf nicht greifen: Es muss
    # unmittelbar eine Zahl folgen.
    meta["pts"] = (
        _find1(r"Gesamtpunkte\s*:?\s*(\d{1,3}(?:[,\.]\d{1,2})?)\b", text)
        or _find1(r"(\d{1,3}[,\.]\d{1,2})\s*(?:gewichtete\s*)?(?:Gesamt-?\s*)?[Pp]unkte", text)
    ).replace(".", ",")
    # Diagnosen (robust)
    meta["diagnoses"] = extract_diagnoses(text)
    # Anamnese / Befund – vollständig (über Seitenumbrüche hinweg)
    meta["anamnese"] = _grab(text, [r"Anamnese"],
                             [r"Gutachterlicher\s+Befund", r"\b\d\s+Befund\b", r"\bBefund(?:e)?\b", r"Pflegebegr", r"Module?\s+des\s+Begut"])
    meta["befund"] = _grab(text, [r"Gutachterlicher\s+Befund", r"\b\d\s+Befund\b", r"\bBefund(?:e)?\b"],
                           [r"Pflegebegr[uü]ndende?\s+Diagnose", r"\bModule?\s+des\s+Begut", r"\b4\.1\b\s*Modul"])
    return meta


def build_payload(file_bytes, mime):
    pages, err = extract_pages(file_bytes, mime)
    if err:
        return {"ok": False, "error": err, "fitz": HAVE_FITZ, "ocrAvailable": HAVE_OCR}

    relevant_idx = [p["index"] for p in pages if MARKER_RE.search(p["text"] or "")]
    # Sicherheitsnetz: zu wenig erkannt -> lieber alle Seiten behalten
    if len(relevant_idx) < 2:
        kept = pages
    else:
        lo, hi = min(relevant_idx), max(relevant_idx)
        kept = [p for p in pages if lo <= p["index"] <= hi]

    chunks = []
    for p in kept:
        if (p["text"] or "").strip():
            chunks.append("=== Seite %d%s ===\n%s" % (
                p["index"] + 1, " (OCR)" if p["ocr"] else "", p["text"].strip()))
    text = "\n\n".join(chunks)
    ocr_used = any(p["ocr"] for p in kept)
    # Seiten, die ueberhaupt keinen Text hergaben (Scan ohne verfuegbare Texterkennung).
    # Das ist entscheidend: Ein gescanntes Gutachten mit getipptem Deckblatt liefert
    # Text NUR vom Deckblatt. Dieser Text sieht brauchbar aus, enthaelt aber keine
    # einzige Bewertungstabelle. Die App darf ihn dann nicht fuer das ganze Dokument
    # halten, sonst liest niemand das Gutachten.
    leere = [p["index"] + 1 for p in pages if not (p["text"] or "").strip()]
    # Seiten, die nur ueber die Texterkennung lesbar waren. Sie sind fehleranfaelliger
    # als eine Text-PDF; der Berater soll sie in der Pruefansicht genannt bekommen.
    ocr_seiten = [p["index"] + 1 for p in pages if p["ocr"] and (p["text"] or "").strip()]

    values = extract_values(file_bytes, mime)
    meta = extract_meta(text)

    return {
        "ok": True,
        "text": text,
        "pageCount": len(pages),
        "keptPages": len(kept),
        "ocrUsed": ocr_used,
        "ocrAvailable": HAVE_OCR,
        "ocrError": OCR_ERROR,
        "emptyPages": leere,
        "emptyPageCount": len(leere),
        "ocrPages": ocr_seiten,
        "ocrPageCount": len(ocr_seiten),
        "fitz": HAVE_FITZ,
        "chars": len(text),
        "values": values,
        "valuesCount": len(values),
        "meta": meta,
    }


# ---------------------------------------------------------------------------
# Fallablage (Regel 87): Auftrag aus dem Dashboard -> Unterlagen aus dem
# Download-Ordner -> ein Ordner je Kundennummer. Patientendaten liegen NUR dort,
# ausserhalb des Repositorys (Regel 3). Ordner per pflege_einstellungen.json
# (nicht im Repository) oder Umgebungsvariable einstellbar.
# ---------------------------------------------------------------------------
EINSTELLUNGEN_DATEI = os.path.join(BASE_DIR, "pflege_einstellungen.json")
ART_MODUS = {"HA": "hoeherstufung", "EA": "erstantrag", "PS": "widerspruch"}
KD_RE = re.compile(r"^\d{4,8}$")
# Schreibweisen aus Salesforce und dem Download-Ordner des Verfassers (gezaehlt,
# 18.12.2026): "Bescheid_GA_<Datum>_<Nr>" (haeufigste), "BE_GA_", "Bescheid_",
# "BE_", "Bescheid_<Datum>_GA_", "BE_<Datum>_GA_<Datum>_", "Bescheid_Ga_", "BEGA_",
# "GA_", "GA-". Kopf am Anfang, laengste Form zuerst (Regel 55): "Bescheid" vor
# "BE", sonst bleibt "Bescheid_GA" als "BE" haengen. Nach dem Kopf muss ein Datum,
# eine Nummer oder GA folgen - "BE Arbeitslosengeld_..." ist kein Pflegebescheid.
# "Anhoerungsschreiben_GA_..." beginnt nicht mit dem Kopf und bleibt aussen vor:
# das ist das Zweitgutachten, nicht das Gutachten, gegen das sich der Fall richtet.
UNTERLAGE_RE = re.compile(
    r"^(?:(?P<bega>BE[_\- ]?GA|BEGA)|(?P<be>Bescheid|BE)|(?P<ga>Gutachten|GA))[_\- ]+(?=\d|GA\b|GA[_\- ]|Gutachten)",
    re.IGNORECASE)
# GA als eigenes Wort zwischen Kopf und Kundennummer: "Bescheid_10.11.2026_GA_..."
GA_IM_REST_RE = re.compile(r"(?:^|[_\- ])(GA|Gutachten)(?:[_\- ]|$)", re.IGNORECASE)


def unterlage_art(name, kd):
    """'bega', 'be', 'ga' oder None fuer einen Dateinamen zur Kundennummer."""
    m = UNTERLAGE_RE.match(name)
    if not m:
        return None
    if m.group("bega"):
        return "bega"
    if m.group("ga"):
        return "ga"
    rest = name[m.end():]
    k = re.search(r"(?<!\d)%s(?!\d)" % re.escape(kd), rest)
    vor_kd = rest[:k.start()] if k else rest
    return "bega" if GA_IM_REST_RE.search("_" + vor_kd) else "be"


def einstellungen():
    d = {}
    try:
        with open(EINSTELLUNGEN_DATEI, "r", encoding="utf-8") as fh:
            d = json.load(fh) or {}
    except Exception:
        d = {}
    home = os.path.expanduser("~")
    return {
        "download_ordner": os.environ.get("PFLEGE_DOWNLOADS") or d.get("download_ordner")
                           or os.path.join(home, "Downloads"),
        "faelle_ordner": os.environ.get("PFLEGE_FAELLE") or d.get("faelle_ordner")
                         or os.path.join(home, "Pflegeassistent-Faelle"),
    }


def _kd_im_namen(kd, name):
    return re.search(r"(?<!\d)%s(?!\d)" % re.escape(kd), name) is not None


def unterlagen_finden(ordner, kd):
    """PDFs im Ordner zur Kundennummer, je Art die neueste zuerst."""
    funde = {"bega": [], "be": [], "ga": []}
    try:
        namen = os.listdir(ordner)
    except OSError:
        return {k: [] for k in funde}
    for name in namen:
        if not name.lower().endswith(".pdf"):
            continue
        if not _kd_im_namen(kd, name):
            continue
        art = unterlage_art(name, kd)
        if not art:
            continue
        voll = os.path.join(ordner, name)
        try:
            zeit = os.path.getmtime(voll)
        except OSError:
            continue
        funde[art].append((zeit, voll))
    return {k: [p for _, p in sorted(v, reverse=True)] for k, v in funde.items()}


def nachname_aus_datei(kd, pfad):
    """'BE_GA_01.01.2026_123456_Muster.pdf' -> 'Muster' (Teil hinter der Kundennummer)."""
    name = os.path.basename(pfad)
    m = re.search(r"(?<!\d)%s(?!\d)[_\- ]+(.+?)\.pdf$" % re.escape(kd), name, re.IGNORECASE)
    if not m:
        return ""
    return re.sub(r"[_]+", " ", m.group(1)).strip()


def unterlagen_zusammenfuehren(funde):
    """Liefert (pdf_bytes oder None, verwendete Pfade, Hinweis).
    Reihenfolge bei getrennten Dateien: erst Bescheid, dann Gutachten (wie in 'BE_GA')."""
    if funde["bega"]:
        with open(funde["bega"][0], "rb") as fh:
            return fh.read(), [funde["bega"][0]], ""
    if not funde["ga"]:
        if funde["be"]:
            return None, [funde["be"][0]], "Nur ein Bescheid gefunden, kein Gutachten."
        return None, [], "Keine BE/GA-Datei mit dieser Kundennummer im Download-Ordner."
    teile = ([funde["be"][0]] if funde["be"] else []) + [funde["ga"][0]]
    if len(teile) == 1:
        with open(teile[0], "rb") as fh:
            return fh.read(), teile, "Kein Bescheid gefunden, nur das Gutachten."
    if not HAVE_FITZ:
        return None, teile, "Zusammenfuehren braucht PyMuPDF ('pip install pymupdf')."
    ziel = fitz.open()
    for t in teile:
        with fitz.open(t) as quelle:
            ziel.insert_pdf(quelle)
    daten = ziel.tobytes()
    ziel.close()
    return daten, teile, ""


def _fall_ordner(kd, anlegen=False):
    ordner = os.path.join(einstellungen()["faelle_ordner"], kd)
    if anlegen:
        os.makedirs(ordner, exist_ok=True)
    return ordner


def _json_schreiben(pfad, obj):
    tmp = pfad + ".tmp"
    with open(tmp, "w", encoding="utf-8") as fh:
        json.dump(obj, fh, ensure_ascii=False, indent=1)
    os.replace(tmp, pfad)


def _json_lesen(pfad):
    try:
        with open(pfad, "r", encoding="utf-8") as fh:
            return json.load(fh)
    except Exception:
        return None


def fall_auftrag(kd):
    return _json_lesen(os.path.join(_fall_ordner(kd), "auftrag.json"))


def fall_unterlagen_holen(kd, auftrag):
    """Sucht die Unterlagen erneut und legt die (zusammengefuehrte) PDF im Fallordner ab."""
    funde = unterlagen_finden(einstellungen()["download_ordner"], kd)
    daten, teile, hinweis = unterlagen_zusammenfuehren(funde)
    if not auftrag.get("nachname"):
        for pfad in teile:
            n = nachname_aus_datei(kd, pfad)
            if n:
                auftrag["nachname"] = n
                break
    auftrag["quellen"] = [os.path.basename(p) for p in teile]
    auftrag["hinweis"] = hinweis
    if daten:
        dateiname = "BE_GA_%s_%s.pdf" % (kd, auftrag.get("nachname") or "Fall")
        dateiname = re.sub(r'[\\/:*?"<>|]', "", dateiname)
        ordner = _fall_ordner(kd, anlegen=True)
        alt = auftrag.get("dokument")
        if alt and alt != dateiname and os.path.isfile(os.path.join(ordner, alt)):
            os.remove(os.path.join(ordner, alt))
        with open(os.path.join(ordner, dateiname), "wb") as fh:
            fh.write(daten)
        auftrag["dokument"] = dateiname
    elif not auftrag.get("dokument"):
        auftrag["dokument"] = None
    return auftrag


def fall_status(kd, auftrag):
    if os.path.isfile(os.path.join(_fall_ordner(kd), "fall.json")):
        return "eingelesen"
    if auftrag.get("dokument"):
        return "bereit"
    if auftrag.get("art") == "EA":
        return "ohne_gutachten"   # Erstantrag: es gibt kein Vorgutachten
    return "unterlagen_fehlen"


def fall_anlegen(kd, art):
    """Legt den Fall an (oder aktualisiert ihn) und holt die Unterlagen."""
    if not KD_RE.match(kd or ""):
        raise ValueError("Kundennummer muss 4 bis 8 Ziffern haben.")
    art = (art or "").upper()
    if art not in ART_MODUS:
        raise ValueError("Auftragsart muss HA, EA oder PS sein.")
    ordner = _fall_ordner(kd, anlegen=True)
    pfad = os.path.join(ordner, "auftrag.json")
    auftrag = _json_lesen(pfad) or {"kd": kd, "angelegt": time.strftime("%Y-%m-%dT%H:%M:%S")}
    auftrag["art"] = art
    auftrag["modus"] = ART_MODUS[art]
    if not auftrag.get("dokument") or not os.path.isfile(os.path.join(ordner, auftrag["dokument"])):
        auftrag["dokument"] = None
        fall_unterlagen_holen(kd, auftrag)
    auftrag["status"] = fall_status(kd, auftrag)
    _json_schreiben(pfad, auftrag)
    return auftrag


def faelle_liste():
    wurzel = einstellungen()["faelle_ordner"]
    try:
        namen = sorted(os.listdir(wurzel))
    except OSError:
        return []
    liste = []
    for kd in namen:
        if not KD_RE.match(kd):
            continue
        a = fall_auftrag(kd)
        if not a:
            continue
        a["status"] = fall_status(kd, a)
        liste.append(a)
    liste.sort(key=lambda a: a.get("angelegt", ""), reverse=True)
    return liste


def fall_speichern(kd, daten):
    if not KD_RE.match(kd or ""):
        raise ValueError("Kundennummer muss 4 bis 8 Ziffern haben.")
    if not isinstance(daten, dict) or "stateOrig" not in daten or "stateEigene" not in daten:
        raise ValueError("Keine gueltige Falldatei.")
    pfad = os.path.join(_fall_ordner(kd), "auftrag.json")
    if not os.path.isfile(pfad):
        raise ValueError("Zu dieser Kundennummer gibt es keinen Fall.")
    _json_schreiben(os.path.join(_fall_ordner(kd), "fall.json"), daten)
    auftrag = _json_lesen(pfad) or {}
    auftrag["gespeichert"] = time.strftime("%Y-%m-%dT%H:%M:%S")
    auftrag["status"] = fall_status(kd, auftrag)
    _json_schreiben(pfad, auftrag)
    return auftrag


FALL_HOSTS = ("127.0.0.1:%d" % PORT, "localhost:%d" % PORT)


class Handler(http.server.BaseHTTPRequestHandler):
    # --- Fall-Zugriff: nur die App selbst (gleicher Ursprung), nie eine fremde Webseite ---
    def _fall_erlaubt(self, navigation=False):
        if (self.headers.get("Host") or "") not in FALL_HOSTS:
            return False     # schuetzt gegen DNS-Rebinding
        site = (self.headers.get("Sec-Fetch-Site") or "").lower()
        if navigation:
            # Der Link aus dem Dashboard ist eine normale Seitennavigation.
            return (self.headers.get("Sec-Fetch-Mode") or "navigate").lower() == "navigate"
        return site in ("", "same-origin", "none")

    def _fall_json(self, obj, status=200):
        # Bewusst OHNE CORS-Kopfzeilen: fremde Seiten duerfen Falldaten nicht lesen.
        body = json.dumps(obj, ensure_ascii=False).encode("utf-8")
        self.send_response(status)
        self.send_header("Content-Type", "application/json; charset=utf-8")
        self.send_header("Content-Length", str(len(body)))
        self.send_header("Cache-Control", "no-store")
        self.end_headers()
        self.wfile.write(body)

    def _fall_get(self, path, query):
        kd = (query.get("kd") or [""])[0].strip()
        if path == "/neuer-fall":
            if not self._fall_erlaubt(navigation=True):
                self._fall_json({"ok": False, "error": "nicht erlaubt"}, 403)
                return
            try:
                fall_anlegen(kd, (query.get("art") or [""])[0])
            except Exception as e:
                self._fall_json({"ok": False, "error": str(e)}, 400)
                return
            self.send_response(303)
            self.send_header("Location", "/?fall=" + urllib.parse.quote(kd))
            self.send_header("Cache-Control", "no-store")
            self.end_headers()
            return
        if not self._fall_erlaubt():
            self._fall_json({"ok": False, "error": "nicht erlaubt"}, 403)
            return
        if path == "/faelle":
            self._fall_json({"ok": True, "faelle": faelle_liste()})
            return
        if not KD_RE.match(kd):
            self._fall_json({"ok": False, "error": "Kundennummer fehlt"}, 400)
            return
        auftrag = fall_auftrag(kd)
        if not auftrag:
            self._fall_json({"ok": False, "error": "Fall nicht gefunden"}, 404)
            return
        if path == "/fall":
            auftrag["status"] = fall_status(kd, auftrag)
            fall = _json_lesen(os.path.join(_fall_ordner(kd), "fall.json"))
            self._fall_json({"ok": True, "auftrag": auftrag, "fall": fall})
            return
        if path == "/fall-dokument":
            doc = auftrag.get("dokument")
            voll = os.path.join(_fall_ordner(kd), doc) if doc else ""
            if not doc or not os.path.isfile(voll):
                self._fall_json({"ok": False, "error": "Keine Unterlagen im Fall"}, 404)
                return
            with open(voll, "rb") as fh:
                body = fh.read()
            self.send_response(200)
            self.send_header("Content-Type", "application/pdf")
            self.send_header("Content-Length", str(len(body)))
            self.send_header("Cache-Control", "no-store")
            self.end_headers()
            self.wfile.write(body)
            return
        self._fall_json({"ok": False, "error": "unbekannter Pfad"}, 404)

    def _fall_post(self, path, query, raw):
        if not self._fall_erlaubt():
            self._fall_json({"ok": False, "error": "nicht erlaubt"}, 403)
            return
        kd = (query.get("kd") or [""])[0].strip()
        try:
            if path == "/fall-speichern":
                daten = json.loads(raw.decode("utf-8"))
                self._fall_json({"ok": True, "auftrag": fall_speichern(kd, daten)})
            elif path == "/fall-unterlagen":
                auftrag = fall_auftrag(kd) if KD_RE.match(kd) else None
                if not auftrag:
                    self._fall_json({"ok": False, "error": "Fall nicht gefunden"}, 404)
                    return
                auftrag = fall_unterlagen_holen(kd, auftrag)
                auftrag["status"] = fall_status(kd, auftrag)
                _json_schreiben(os.path.join(_fall_ordner(kd), "auftrag.json"), auftrag)
                self._fall_json({"ok": True, "auftrag": auftrag})
            else:
                self._fall_json({"ok": False, "error": "unbekannter Pfad"}, 404)
        except Exception as e:
            self._fall_json({"ok": False, "error": str(e)}, 400)

    def _cors(self):
        self.send_header("Access-Control-Allow-Origin", "*")
        self.send_header("Access-Control-Allow-Methods", "POST, GET, OPTIONS")
        self.send_header("Access-Control-Allow-Headers", "Content-Type")
        # Erlaubt Aufrufe von file:// bzw. weniger privaten Kontexten auf localhost
        self.send_header("Access-Control-Allow-Private-Network", "true")

    def _json(self, obj, status=200):
        body = json.dumps(obj).encode("utf-8")
        self.send_response(status)
        self._cors()
        self.send_header("Content-Type", "application/json; charset=utf-8")
        self.send_header("Content-Length", str(len(body)))
        self.end_headers()
        self.wfile.write(body)

    def do_OPTIONS(self):
        self.send_response(204)
        self._cors()
        self.end_headers()

    def do_GET(self):
        path, _, qs = self.path.partition("?")
        if path.rstrip("/") == "/ping":
            self._json({"ok": True, "service": "pflege-server", "fitz": HAVE_FITZ, "ocrAvailable": HAVE_OCR,
                        "faelle": True})
            return
        if path.rstrip("/") in ("/neuer-fall", "/faelle", "/fall", "/fall-dokument"):
            self._fall_get(path.rstrip("/"), urllib.parse.parse_qs(qs))
            return
        self._serve_static(path)

    def _serve_static(self, path):
        # Liefert die App-Dateien (index.html etc.) aus dem Server-Ordner aus.
        rel = urllib.parse.unquote(path)
        if rel in ("", "/"):
            rel = "/index.html"
        # Unterordner sind zugelassen (z.B. js/basis.js). Ein Ausbrechen aus dem
        # App-Ordner wird verhindert: der aufgeloeste Pfad muss darin liegen.
        rel = rel.lstrip("/").replace("\\", "/")
        full = os.path.normpath(os.path.join(BASE_DIR, *rel.split("/")))
        wurzel = os.path.abspath(BASE_DIR)
        if not os.path.abspath(full).startswith(wurzel + os.sep):
            self._json({"ok": False, "error": "unzulaessiger Pfad"}, 403)
            return
        if not os.path.isfile(full):
            self._json({"ok": False, "error": "nicht gefunden: " + rel}, 404)
            return
        ctype = mimetypes.guess_type(full)[0] or "application/octet-stream"
        if ctype.startswith("text/") or ctype == "application/javascript":
            ctype += "; charset=utf-8"
        try:
            with open(full, "rb") as fh:
                body = fh.read()
            self.send_response(200)
            self._cors()
            self.send_header("Content-Type", ctype)
            self.send_header("Content-Length", str(len(body)))
            # Kein Caching -> Browser laedt immer die aktuelle App-Version
            self.send_header("Cache-Control", "no-store, no-cache, must-revalidate, max-age=0")
            self.send_header("Pragma", "no-cache")
            self.send_header("Expires", "0")
            self.end_headers()
            self.wfile.write(body)
        except Exception as e:
            self._json({"ok": False, "error": str(e)}, 500)

    def do_POST(self):
        pfad, _, qs = self.path.partition("?")
        if pfad.rstrip("/") in ("/fall-speichern", "/fall-unterlagen"):
            try:
                laenge = int(self.headers.get("Content-Length", 0))
            except ValueError:
                laenge = 0
            raw = self.rfile.read(laenge) if laenge > 0 else b""
            self._fall_post(pfad.rstrip("/"), urllib.parse.parse_qs(qs), raw)
            return
        if self.path.rstrip("/") != "/extract":
            self._json({"ok": False, "error": "unbekannter Pfad"}, 404)
            return
        try:
            length = int(self.headers.get("Content-Length", 0))
            raw = self.rfile.read(length)
            req = json.loads(raw.decode("utf-8"))
            data_b64 = req.get("data", "")
            mime = req.get("mime", "application/pdf")
            if "," in data_b64 and data_b64.strip().startswith("data:"):
                data_b64 = data_b64.split(",", 1)[1]
            file_bytes = base64.b64decode(data_b64)
            self._json(build_payload(file_bytes, mime))
        except Exception as e:
            self._json({"ok": False, "error": str(e)}, 500)

    def log_message(self, *args):
        pass  # ruhig bleiben


def main():
    print("=" * 56)
    print(" Pflegegradassistent für Berater – lokaler Hilfsserver")
    print("=" * 56)
    print(" App im Browser oeffnen:  http://127.0.0.1:%d" % PORT)
    print(" (genau diese Adresse verwenden, NICHT die Datei direkt)")
    print("-" * 56)
    print(" Textauslese  : %s" % ("PyMuPDF aktiv" if HAVE_FITZ else "FEHLT – bitte 'pip install pymupdf'"))
    print(" OCR (Scans)  : %s" % ("Tesseract aktiv" if HAVE_OCR else "nicht verfuegbar (nur Text-PDFs)"))
    print("-" * 56)
    print(" Fenster geoeffnet lassen, solange die App genutzt wird.")
    print(" Zum Beenden dieses Fenster schliessen oder Strg+C druecken.")
    print("=" * 56)
    # Browser nach kurzer Wartezeit automatisch auf die App-Adresse oeffnen.
    try:
        import threading, webbrowser
        threading.Timer(2.0, lambda: webbrowser.open("http://127.0.0.1:%d" % PORT)).start()
    except Exception:
        pass

    # Multi-threaded: eine langsame/haengende Anfrage blockiert nicht mehr alle anderen.
    class Server(socketserver.ThreadingMixIn, socketserver.TCPServer):
        daemon_threads = True
        allow_reuse_address = True

    try:
        with Server(("127.0.0.1", PORT), Handler) as httpd:
            try:
                httpd.serve_forever()
            except KeyboardInterrupt:
                print("\nServer beendet.")
    except OSError as e:
        print("\nServer konnte nicht starten (laeuft er evtl. schon?): %s" % e)
        try:
            input("Mit Enter schliessen...")
        except Exception:
            pass


if __name__ == "__main__":
    main()
