# Übergabe: Investment Arena in ein eigenes Repository übernehmen

Diese Anleitung richtet sich an den Kollegen, der die Investment Arena in seiner eigenen Umgebung betreiben, die Tonspuren von Florian Homm mit ElevenLabs erzeugen und das Glossar sowie den Praxis-Workshop pflegen möchte. Alles Nötige liegt in diesem Repository; es gibt keinen Build-Schritt, keine externe Datenbank und außer `ccxt` und `qrcode` keine Abhängigkeiten.

## 1. Was übernommen wird

```
server/              Node-Server (Node 22, http + node:sqlite, kein Framework)
public/index.html    Die App: eine Datei, alle Texte von Florian (TIPS, LESSONS, ACADEMY, LESSON_DEEP, LESSON_TRY)
public/start.html    Öffentliche Startseite unter /start
public/glossar.json  Glossar: Begriffe, Erklärungen, Verweise auf Lektionen  ← vom Kollegen zu pflegen
public/workshop.json Praxis-Workshop (299 €): Titel, Preis, Link, Module     ← vom Kollegen zu pflegen
public/audio/        Tonspuren (MP3), Aufnahmeliste mit allen 35 Texten      ← vom Kollegen zu erzeugen
public/img/          Bilder (Florian, Vorschaubilder für Links)
scripts/             tts-elevenlabs.js (Tonspuren), snapshot.js (Offline-Kurse), admin.js (Adminrechte)
server/fallback/     Mitgelieferte Daten für Offline-Betrieb und Tests
test/                API-Tests: npm test
docs/KONZEPT.md      Konzept und Produktlogik
Dockerfile, docker-compose.yml, Caddyfile   Betrieb auf einem Server mit automatischem HTTPS
.env.example         Alle Einstellungen mit Erklärung
```

Übernahme in ein eigenes Repository, mit oder ohne Historie:

```bash
# Variante A: Spiegel mit voller Historie
git clone --mirror https://github.com/flashmenandwockman/investment-arena.git
cd investment-arena.git && git push --mirror https://github.com/<kollege>/<neues-repo>.git
```

```bash
# Variante B: nur der aktuelle Stand als Archiv
git clone --depth 1 -b main https://github.com/flashmenandwockman/investment-arena.git
cd investment-arena && git archive --format=zip -o ../investment-arena.zip HEAD
```

Nichts im Repository enthält Geheimnisse. Alle Schlüssel kommen aus der `.env` (siehe Abschnitt 3).

## 2. Schritt für Schritt: Implementierung beim Kollegen

Reihenfolge, mit der die Arena in etwa einer Stunde läuft. Jeder Schritt lässt sich einzeln prüfen.

1. **Repository übernehmen** (Abschnitt 1, Variante A oder B) und auf dem eigenen Rechner `npm ci` ausführen. Node.js 22.13 oder neuer ist Pflicht, weil die Datenbank das eingebaute `node:sqlite` nutzt.
2. **Offline starten:** `npm run dev`, dann http://localhost:8080 öffnen. Es erscheinen mitgelieferte Kurse, Nachrichten und Chancen des Tages aus `server/fallback/`. Damit lässt sich die ganze App ohne einen einzigen Schlüssel ansehen.
3. **Tests laufen lassen:** `npm test`. Erwartet: 23 bestanden.
4. **`.env` anlegen:** `cp .env.example .env`, dann die Werte aus Abschnitt 3 eintragen. Für Live-Kurse reicht zunächst `FINNHUB_KEY` und `BASE_URL`.
5. **Live starten:** `set -a && . ./.env && set +a && npm start`. Danach Abschnitt 2a prüfen: Laden Kurse, Nachrichten und Recherche?
6. **Tonspuren erzeugen** (Abschnitt 4) und in `public/audio/` ablegen.
7. **Glossar und Workshop** (Abschnitte 5 und 6) anpassen: Link zum eigenen Glossar, Buchungsseite des Workshops, Module abgleichen.
8. **Server aufsetzen** (Abschnitt 8): Domain in `Caddyfile`, `.env` auf dem Server, `docker compose up -d --build`.
9. **Free Homes anbinden** (Abschnitt 9): Keycloak-Client und Feed-Zugang, sobald Alex die Daten liefert. Bis dahin läuft die App mit E-Mail-Konten und Demo-Zugang.

### 2a. Prüfen, dass Nachrichten und alle Kursdaten geladen werden

Die App holt ihre Daten selbst, ohne Cron-Jobs von außen. Beim Start und danach in festen Abständen:

| Daten | Quelle | Schlüssel nötig? | Takt | Prüfen mit |
|---|---|---|---|---|
| US-Aktien, ETFs in Echtzeit | Finnhub | `FINNHUB_KEY` (kostenlos) | alle 30 s | `/api/quotes` |
| DAX-Werte, Indizes, Rohstoffe, Devisen, ETFs | Yahoo Finance | nein | alle 30 s | `/api/quotes`, `/api/chart?sym=…` |
| Krypto (BTC, ETH …) | Kraken über `ccxt` | nein | alle 30 s | `/api/quotes` |
| Suche nach beliebigen Titeln | Yahoo Finance, Finnhub | nein | bei Eingabe | Suchfeld in der App |
| Nachrichten „Aktuell“ | RSS (`NEWS_FEEDS`, Standard tagesschau Wirtschaft) und Finnhub | nein | alle 240 min | `/api/news` |
| Stimmen (Fed, EZB, Research) | RSS (`SMART_FEEDS`) | nein | stündlich | `/api/smart` |
| Insider je Titel, Analysten, Quartalstermine | Finnhub | `FINNHUB_KEY` | alle 30 min | `/api/radar` |
| Insider marktweit, Großinvestoren | SEC EDGAR (Form 4, 13F) | `SEC_USER_AGENT` mit Kontakt-E-Mail (Pflicht der SEC) | 30 min / 12 h | `/api/smart`, `/api/discover` |
| Chancen des Tages | Yahoo Screener, Finnhub Fundamentaldaten | `FINNHUB_KEY` für Kennzahlen | täglich 22:40 Berlin, Prüfung alle 15 min | `/api/research` |
| Postings von Florian Homm | Free-Homes-App | `FREEHOMES_FEED_TOKEN` oder Konto | alle 30 min | `/api/homm` |

Schnellprüfung nach dem Start:

```bash
curl -s http://localhost:8080/healthz
```

Die Antwort zeigt `market.live` (Kurse kommen live), `radar` und `news.live` mit `updatedAt`. Steht dort `live: false`, läuft die App mit Fallback-Daten; die Ursache steht im Server-Log (`docker compose logs -f app` bzw. die Konsole bei `npm start`).

```bash
curl -s http://localhost:8080/api/quotes | head -c 600
curl -s http://localhost:8080/api/news | head -c 600
curl -s http://localhost:8080/api/research | head -c 600
```

Typische Ursachen, wenn etwas leer bleibt:

- `MARKET_OFFLINE=1` in der `.env`: schaltet alle externen Abrufe ab. Für den Betrieb auf `0` setzen.
- Kein `FINNHUB_KEY`: US-Kurse kommen dann verzögert über Yahoo, Insider und Analysten fehlen.
- Firewall oder Proxy blockt `finnhub.io`, `query1.finance.yahoo.com`, `query2.finance.yahoo.com`, `fc.yahoo.com`, `api.kraken.com`, `www.sec.gov`, `data.sec.gov`, `api.openfigi.com`, `www.tagesschau.de`, `app.free-homes.de`, `keycloak.free-homes.de` und die Hosts in `SMART_FEEDS` (Fed, EZB, Hussman, Dow Jones). Diese Adressen müssen ausgehend erreichbar sein. Hinter einem Proxy zusätzlich `HTTPS_PROXY` und `NODE_USE_ENV_PROXY=1` setzen.
- Die erste Recherche der Chancen des Tages läuft beim ersten Start ohne Daten sofort, danach täglich um 22:40 Berlin. Vorher werden die Fallback-Kandidaten angezeigt.
- Die redaktionellen Einordnungen („Einordnung der Redaktion“) kommen nicht automatisch. Sie werden mit `RESEARCH_TOKEN` über `POST /api/admin/research/note` gesetzt; in unserem Betrieb macht das eine tägliche Aufgabe um 7:35 Uhr. Ohne diese Aufgabe zeigt die App nur die automatische Einordnung, das ist in Ordnung.

Fallback-Daten auffrischen (optional, damit Offline-Demo und Tests aktuelle Kurse zeigen): `FINNHUB_KEY=... npm run snapshot` schreibt neue Dateien nach `server/fallback/`.

## 2b. Lokal starten und prüfen (Kurzform)

Voraussetzung: Node.js 22.13 oder neuer.

```bash
npm ci
npm run dev          # Offline-Demo mit mitgelieferten Kursen → http://localhost:8080
```

```bash
npm test             # 23 API-Tests, laufen ohne Netz
```

Mit echten Kursen: `.env.example` nach `.env` kopieren, mindestens `FINNHUB_KEY` eintragen, dann `npm start`. Im Sandkasten-Betrieb hinter einem Proxy braucht Node `NODE_USE_ENV_PROXY=1`.

## 3. Einstellungen (`.env`)

Alle Variablen sind in `.env.example` kommentiert. Die wichtigsten für den Start:

| Variable | Wozu | Pflicht? |
|---|---|---|
| `BASE_URL` | Öffentliche Adresse (sichere Cookies, Free-Homes-Login) | ja |
| `FINNHUB_KEY` | US-Kurse, Insider, Analysten, Quartalstermine (kostenloser Schlüssel) | für Live-Kurse |
| `GLOSSARY_URL` | Link-Muster zum externen Glossar, `{slug}` wird je Begriff ersetzt, z. B. `https://app.free-homes.de/glossar#{slug}` | nein |
| `WORKSHOP_URL` | Buchungsseite des Praxis-Workshops (überschreibt `url` in `workshop.json`) | nein |
| `ACADEMY_URL`, `BOERSENBRIEF_URL` | Vertiefungslinks (Academy, Börsenbrief) | nein, mit Standard |
| `FREEHOMES_CLIENT_ID` / `_SECRET` | „Mit Free Homes anmelden“ (Keycloak-Client, siehe README) | für Mitglieder-Login |
| `FREEHOMES_FEED_TOKEN` oder `_USER`/`_PASS` | Postings von Florian aus der Free-Homes-App | für Radar „Florian Homm“ |
| `ADMIN_EMAILS` | Wer beim Free-Homes-Login Admin wird | empfohlen |
| `RESEARCH_TOKEN` | Bearer-Schlüssel für die redaktionelle Einordnung der Chancen des Tages | für Redaktion |
| `SEC_USER_AGENT` | Pflichtkennung der SEC mit Kontakt-E-Mail | für 13F/Form 4 |
| `DATA_DIR` | Ort der SQLite-Datenbank (Docker: `/data`) | nein |

Was fehlt, schaltet den jeweiligen Baustein ab oder nutzt die Fallback-Daten; die App läuft trotzdem.

## 4. Tonspuren mit ElevenLabs erzeugen

Die App spielt zu jeder Erklärung `public/audio/<schlüssel>.mp3`, wenn die Datei vorhanden ist, sonst liest die Browser-Stimme den Text vor. Die 35 Texte und Dateinamen stehen in `public/audio/AUFNAHMELISTE.md`. Die Dateinamen dürfen nicht geändert werden.

```bash
ELEVENLABS_API_KEY=... ELEVENLABS_VOICE_ID=... npm run tts                     # alle fehlenden Dateien
ELEVENLABS_API_KEY=... ELEVENLABS_VOICE_ID=... npm run tts -- --force --only welcomePro,costs   # einzelne neu
npm run tts -- --dry                                                          # nur anzeigen, keine Kosten
```

Einstellungen: Modell `eleven_multilingual_v2`, Ausgabe `mp3_44100_128`, Stimme über `ELEVENLABS_VOICE_ID` (geklonte Stimme von Florian Homm), Feinabstimmung über `ELEVENLABS_STABILITY` (0,55), `ELEVENLABS_SIMILARITY` (0,8), `ELEVENLABS_STYLE` (0,15).

Arbeitsablauf bei Textänderungen:

1. Text in `public/index.html` (Objekt `TIPS`) ändern.
2. Denselben Text in `public/audio/AUFNAHMELISTE.md` ändern (die Datei ist die Quelle für das Skript).
3. `npm run tts -- --force --only <schlüssel>` ausführen.
4. Datei nach `public/audio/` legen bzw. auf dem Server nach `/opt/investment-arena/public/audio/`. Der Ordner ist im Docker-Betrieb eingebunden, ein neuer Build ist nicht nötig.

`scripts/tonspuren-elevenlabs-standalone.js` ist dieselbe Erzeugung ohne Repository (Texte eingebettet), für Zulieferer ohne Zugriff auf den Code.

Zuletzt geänderter Text: `welcomePro` (ergänzt: „bei Devisen bis zweihundert“). Zuletzt hinzugekommen: `costs` und `chancen` (Leitfaden zu den Chancen des Tages). Geändert: `lev` (ohne „Messer“).

## 5. Glossar pflegen und verlinken

`public/glossar.json` enthält die Begriffe. Die App lädt die Datei beim Start und verlinkt in allen Erklärtexten (Tipps im Handelsblatt, Lektionen, Chancen des Tages, Hinweise zu Kosten) je Begriff die erste Fundstelle mit einer gepunkteten Unterstreichung. Ein Tipp öffnet die Erklärung, den Verweis auf die passende Lektion und, wenn `GLOSSARY_URL` gesetzt ist, den Link „Ausführlich im Glossar nachlesen“. Im Bereich Lernen gibt es außerdem das durchsuchbare Glossar.

Format je Begriff:

```json
{"t": "Knock-out", "alt": ["Knock-out-Schwelle", "Knockout"], "slug": "knock-out",
 "d": "Kursschwelle, bei der eine Hebelposition wertlos verfällt. …", "lesson": "lev"}
```

| Feld | Bedeutung |
|---|---|
| `t` | Begriff, wie er angezeigt wird |
| `alt` | Weitere Schreibweisen, die ebenfalls verlinkt werden (Plural, Verb, englische Form) |
| `slug` | Kennung, wird in `GLOSSARY_URL` für `{slug}` eingesetzt; eindeutig, klein, ohne Leerzeichen |
| `d` | Erklärung in zwei bis drei Sätzen |
| `lesson` | optional: Schlüssel der Arena-Lektion (`long, short, lev, call, put, stop, size, crypto, insider, analyst, earnings, volume, forex, costs, fundCreate`) |
| `link` | optional `false`: Begriff wird nicht automatisch verlinkt, erscheint aber im Glossar (für sehr häufige Wörter wie „Long“, „Short“) |

Begriffe werden als ganze Wörter gesucht, Groß- und Kleinschreibung spielt keine Rolle, längere Begriffe haben Vorrang vor kürzeren. Der Test `npm test` prüft, dass jede Kennung eindeutig ist und jeder Eintrag vollständig ist.

Soll das eigene Glossar des Kollegen die Quelle sein, reicht ein Export in dieses Format; die Kennungen (`slug`) müssen zu den Ankern oder Pfaden der Glossarseite passen, damit `GLOSSARY_URL` trifft.

## 6. Praxis-Workshop (299 €) als Vertiefung

`public/workshop.json` beschreibt den Workshop. Die App zeigt ihn an drei Stellen:

- Bereich Lernen: Karte „Praxis-Workshop“ mit Preis, Einleitung, allen Modulen und Buchungslink.
- In jeder Lektion: Kasten „Vertiefung · 299 €“ mit den Modulen, deren `lessons` den Lektionsschlüssel enthalten. Passt kein Modul, erscheint die Einleitung.
- Startseite (`/start`), Abschnitt Lernen, als Hinweis auf die kostenpflichtige Vertiefung.

Die Arena selbst bleibt kostenlos: Lektionen und Tipps erklären das Prinzip, die Vertiefung ist der Workshop (wie bei Academy und Börsenbrief).

```json
{"title": "Praxis-Workshop mit Florian Homm", "price": "299 €", "url": "https://…/workshop",
 "intro": "…", "modules": [{"title": "Short-Strategien in der Praxis", "text": "…", "lessons": ["short", "put", "lev", "costs"]}]}
```

Ohne `url` (und ohne `WORKSHOP_URL`) zeigt die App „Buchung in Kürze über Free Homes“. Die sieben Module in der Datei sind ein Vorschlag aus dem Lehrplan der Arena und sollten mit den tatsächlichen Workshop-Inhalten abgeglichen werden.

## 7. Texte von Florian Homm im Code

Alle Erklärtexte liegen in `public/index.html`:

| Objekt | Inhalt |
|---|---|
| `TIPS` | 35 Kurztexte (Handelsblatt, Coach, Lektionen); identisch mit der Aufnahmeliste |
| `LESSONS` | 15 Lektionen: Schlüssel und Titel |
| `LESSON_DEEP` | Vertiefung je Lektion: Module der Free Homes Academy |
| `LESSON_TRY` | Übungsvorschlag je Lektion („Hebel ausprobieren: NVIDIA“) |
| `ACADEMY` | 9 Module der Free Homes Academy für den Bereich Lernen |

Texte zu den Chancen des Tages (Warum auffällig, Was Sie daraus machen können) schreibt die Redaktion täglich über `POST /api/admin/research/note` mit `RESEARCH_TOKEN`; in der Produktion läuft dafür eine tägliche Aufgabe um 7:35 Uhr (Mo–Sa).

## 8. Betrieb auf einem Server

```bash
git clone https://github.com/<kollege>/<repo>.git /opt/investment-arena
cd /opt/investment-arena && cp .env.example .env    # Werte eintragen
docker compose up -d --build
```

Caddy holt die Zertifikate für die Domain aus `Caddyfile` (dort die eigene Domain eintragen). Die Datenbank liegt im Volume `arena-data`, Tonspuren werden aus `./public/audio` eingebunden. Update:

```bash
cd /opt/investment-arena && git pull && docker compose up -d --build
```

Ist das Repository privat, braucht der Server einen Deploy Key (nur Lesen) in den Repository-Einstellungen.

Datensicherung: Volume `arena-data` (SQLite-Datei) regelmäßig kopieren, z. B. `docker run --rm -v investment-arena_arena-data:/data -v $PWD:/out alpine tar czf /out/arena-$(date +%F).tgz /data`.

## 9. Was Free Homes beisteuern muss

- Keycloak-Client für die Arena (Redirect `BASE_URL/api/auth/freehomes/callback`), Client-ID und Secret.
- Zugang zu den Postings von Florian Homm (Token oder technisches Konto mit Direct Access Grants) oder ein Feed.
- Freigabe der Erklärtexte durch Florian Homm, dann Tonspuren erzeugen.
- Buchungslink des Praxis-Workshops und Adresse des Glossars.

## 10. Offene Punkte vor dem öffentlichen Start

Siehe README, Abschnitt „Vor dem öffentlichen Start“: lizenzierter Kursanbieter statt Yahoo, Impressum und Datenschutz, Freigabe der Texte, Keycloak-Client, Datensicherung.
