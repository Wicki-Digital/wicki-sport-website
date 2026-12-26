# Wicki Sport

Mehrseitige Website von Matthias Wicki. Live-Adresse: https://wickisport.ch  
Domain und E-Mail: Infomaniak. Website: GitHub Pages.

## Seiten

| Seite | Adresse |
| --- | --- |
| Startseite | `/` |
| Philosophie | `/philosophie/` |
| Über mich | `/ueber-mich/` |
| Coaching und Kontakt | `/coaching/`, `/coaching/#preise` und `/coaching/#kontakt` |
| Preisübersicht | `/preise/` |
| Kundenlogin und Einladung | `/kundenlogin/` |
| Trainingsplaner | `/trainingsplan/` |
| Wissen | `/wissen/` |
| Snacks | `/rezepte/snacks/` |
| Sportküche für jeden Tag | `/rezepte/sportkueche-fuer-jeden-tag/` |
| Kochen mit Zeit – Sportlicher Genuss | `/rezepte/kochen-mit-zeit/` |
| Alle Rezepte | `/rezepte/` |
| Low Carb | `/rezepte/low-carb/` |
| Ketogen | `/rezepte/ketogen/` |
| Allgemeine Diätrezepte | `/rezepte/allgemeine-diaetrezepte/` |
| Impressum / Datenschutz | `/impressum/` und `/datenschutz/` |

Die Rezeptübersicht und die Startseite zeigen alle sechs Kategorien. Mehrfachzuordnungen sind möglich.

## Änderungen mit Codex

- Seiteninhalte in `content/pages/` bearbeiten.
- Gemeinsame Navigation, Footer und Metadaten-Vorlage: `templates/layout.html`.
- Seitentitel, Beschreibungen und Rezeptdarstellung: `scripts/build.mjs`.
- Bestehendes Erscheinungsbild: `style.css`; Ergänzungen: `pages.css`.
- Interaktionen: `app.js`.
- Nach Änderungen immer `node scripts/build.mjs` ausführen und die erzeugten HTML-Dateien, Sitemap und `scripts/generated-files.json` mit übernehmen.
- Die erzeugten `index.html`-Dateien nicht direkt bearbeiten: Der nächste Build würde solche Änderungen überschreiben.

Keine npm-Pakete oder neue Hostingdienste sind erforderlich. Die fertigen HTML-Dateien werden im Repository gespeichert und vom bestehenden GitHub-Pages-Deployment ausgeliefert. `CNAME` und die Domain bleiben erhalten. Der Generator wird vor dem Commit lokal oder in Codex ausgeführt, nicht automatisch durch GitHub Pages.

## Preise und Neujahrsaktion

Die Preisübersicht und die Coaching-Seite verwenden dieselben Angebote aus `content/angebote.json`. Der Generator berechnet die Aktionspreise und den Gesamtpreis für die drei Monate Mindestlaufzeit des Komplettcoachings.

Die Startseite, die Preisübersicht und die Coaching-Seite kündigen die Aktion vorab an. Für Buchungen vom 26.12.2026 bis und mit 10.01.2027 gilt ein Rabatt von 15 % auf alle fünf Angebote. Beim Komplettcoaching gilt er für die ersten drei Monate. Danach kostet eine Fortsetzung regulär CHF 189.– pro Monat.

`app.js` schaltet die Anzeige jeweils um Mitternacht Schweizer Zeit um. Ab dem 11.01.2027 verschwinden die Aktionshinweise. Ohne JavaScript bleiben die regulären Preise sichtbar. Buchungen und Abrechnung erfolgen im persönlichen Kontakt.

## Kundenlogin freischalten und zurückstellen

In der Vorschau führen Hauptnavigation, Fusszeile und Coaching-Seite zu `/kundenlogin/`. Dort erfahren Kundinnen und Kunden, wie sie ihre Einladung erhalten und Matthias erreichen. Der [Trainingsplaner](https://wickisport.ch/trainingsplan/) bleibt kostenlos und ohne Anmeldung erreichbar.

Sobald die App unter `https://app.wickisport.ch/` bereit ist und du die Anmeldung mit einer Einladung geprüft hast, schaltest du die Links im Website-Ordner um.

```sh
node scripts/build.mjs --kundenlogin=live
```

Die Links führen dann direkt zur App. Für bestehende Lesezeichen bleibt `/kundenlogin/` mit einem Link zur App erreichbar. Die öffentliche Website nimmt keine Zugangsdaten entgegen.

Mit diesem Befehl stellst du bei Bedarf wieder die Vorschau her.

```sh
node scripts/build.mjs --kundenlogin=vorschau
```

Beide Befehle erzeugen die Website lokal und speichern die Auswahl in `content/kundenlogin.json`. Ein normaler Build mit `node scripts/build.mjs` behält sie bei. Führe nach jedem Wechsel die [Prüfungen](#prüfen) aus und veröffentliche die Konfiguration zusammen mit den erzeugten Dateien über den bestehenden GitHub-Pages-Ablauf. Die Befehle selbst veröffentlichen nichts und ändern den Betrieb der App nicht.

## Übungsvideos im Trainingsplaner ergänzen

Die Übungen und ihre kurzen Anleitungen stehen in `assets/trainingsplan/catalog.mjs`. Hinterlege bei der passenden Übung die elfstellige Video-ID als `youtubeId`, sobald der eigene YouTube-Clip öffentlich oder nicht gelistet ist und Einbettung erlaubt. Die Übungs-ID `id` bleibt dabei gleich. So finden auch lokal gespeicherte Pläne das neue Video.

Nach der Veröffentlichung der Website öffnest du die Übung in einem generierten Plan und prüfst die Wiedergabe ausgeloggt. Der Trainingsplaner lädt den Player erst auf Klick. Der Link «Auf YouTube ansehen» bleibt dabei verfügbar.

## Ein Rezept ergänzen – Schritt für Schritt

1. `templates/recipe.example.json` nach `content/recipes/rezeptname.json` kopieren.
2. `slug` setzen, zum Beispiel `vanillecreme`. Der Slug bildet die Adresse `/rezepte/vanillecreme/`. Nur Kleinbuchstaben, Zahlen und Bindestriche; Kategorienamen sind reserviert.
3. Titel, Beschreibung, Portionen, Vorbereitungs-, Koch-/Back- und Ruhe-/Kühlzeit ausfüllen. Zeiten in ganzen Minuten. Die Gesamtzeit enthält alle drei Zeitangaben.
4. Zutaten mit Mengen und die Zubereitung als einzelne Schritte erfassen.
5. Eine oder mehrere Kategorien wählen: `low-carb`, `ketogen`, `allgemeine-diaetrezepte`, `snacks`, `sportkueche-fuer-jeden-tag`, `kochen-mit-zeit`. Die Einordnung anhand der tatsächlichen Zutaten und Portionen prüfen. Der Generator bewertet die Ernährung nicht selbst.
6. Optional ein eigenes Foto unter `assets/recipes/` speichern. Im Rezept den Pfad ab `/assets/`, einen sachlichen Alternativtext und die tatsächliche Breite/Höhe eintragen. Ohne Foto erscheint eine neutrale Markenfläche.
7. Optionale Hinweise unter `notes` ergänzen. Nährwerte nur mit nachvollziehbarer Berechnung eintragen.
8. Bis zur Freigabe `status: "draft"` belassen. Für die Veröffentlichung `status: "published"` und das tatsächliche `datePublished` im Format `JJJJ-MM-TT` setzen.
9. `node scripts/build.mjs` ausführen. Rezeptseite, Übersichten, Kategorien und Sitemap werden gemeinsam aktualisiert.
10. Prüfen, als Pull Request bereitstellen und nach der Kontrolle zusammenführen.

**Wichtig:** Entwürfe erscheinen nicht als Website-Rezept. Dateien in diesem öffentlichen GitHub-Repository sind trotzdem öffentlich lesbar und eignen sich nicht für vertrauliche Inhalte.

Ein möglicher Auftrag für die nächste Ergänzung:

> Ergänze dieses Rezept in Wicki Sport. Nutze die bestehende JSON-Vorlage, übernimm nur bestätigte Zutaten, Mengen und Angaben, ordne die passenden Kategorien zu und erzeuge die Website neu. Bereite die Änderung als Pull Request vor.

### Optionale Nährwerte

Ohne Berechnung bleibt `nutritionPerServing` auf `null`. Andernfalls ist folgendes Format vorgesehen; die Zahlen hier zeigen nur das Datenformat und sind keine Rezeptwerte:

```json
{
  "kcal": 250,
  "protein": 20,
  "carbs": 8,
  "fat": 15,
  "note": "Berechnungsgrundlage und verwendete Produkte hier konkret angeben."
}
```

Alle Werte beziehen sich auf **eine Portion**, Kohlenhydrate nach den verwendeten Produktangaben. Ballaststoffe nicht nochmals pauschal abziehen. Die Website kennzeichnet Nährwerte als Näherungswerte.

### Fotos und Suchmaschinen

Jedes veröffentlichte Rezept erhält eine eigene Adresse und Metadaten. Rezeptdaten werden als `Recipe`-JSON-LD ausgegeben. Ein tatsächliches Foto des fertigen Gerichts ist laut [Google-Dokumentation](https://developers.google.com/search/docs/appearance/structured-data/recipe) für die dort beschriebenen Rezept-Sucherweiterungen erforderlich. Ohne Foto bleibt das Rezept nutzbar; es wird dafür kein fremdes Gericht als Ersatz ausgegeben. Eine besondere Darstellung in Suchergebnissen ist nicht garantiert.

## Prüfen

```sh
node scripts/build.mjs
node --check app.js
node --test tests/*.test.mjs
python3 scripts/check-links.py
```

Der Linkcheck prüft die erzeugten Seiten, Anker, Bilder, Canonical-URLs und Sitemap anhand der lokal vorhandenen Dateien. Er benötigt einen vollständigen Checkout mit `assets/`.

Vor dem Zusammenführen zusätzlich im Browser kontrollieren: Desktop und Mobilgerät, Navigation, Kontakt, Kategorieauswahl, ein neues Rezept, Suche und Druckansicht. Diese visuelle Kontrolle wird durch die automatischen Prüfungen nicht ersetzt.

## Datenschutz und Sicherheit

Die beiden Webschriften und ihre Lizenztexte liegen in `assets/fonts/`. Lade sie weiterhin lokal. Bei Änderungen an CSS oder JavaScript die Versionsangaben in `templates/layout.html` und für den Planer in `scripts/build.mjs` aktualisieren.

Die Vorlage setzt die Content Security Policy und die Referrer-Regel früh im Kopfbereich. Verzichte auf Inline-Stile und Inline-Skripte. Nur der Planer darf den YouTube-Player nach bewusster Auswahl laden. Neue Einbindungen zuerst auf Datenflüsse und nötige Anpassungen der Datenschutzerklärung prüfen. HSTS, X-Content-Type-Options und frame-ancestors benötigen eine passende HTTP-Antwort des Hostings.

Zum Prüfen ein frisches Browserprofil verwenden. Vor einer bewussten Auswahl sollen nur Zugriffe auf die eigene Domain stattfinden. Einen Beispielplan erstellen, speichern, neu laden, die lokale Kopie löschen und die Ansicht zurücksetzen. Preise, Menüsteuerung per Tab und Escape, Rezeptsuche und Bilder auf schmalen und breiten Bildschirmen prüfen.

## Bestehende Inhalte

- Die Website verwendet das bisherige Bühnenfoto und die bestehenden Rezeptbilder.
- Wissen verweist weiterhin auf bestehende Instagram-Themen; es werden keine Fachartikel vorgetäuscht.
- Impressum und Datenschutz sind eigene, ohne JavaScript erreichbare Seiten. Ihr Inhalt wurde aus den bestehenden Dialogen übernommen.
- Alte Abschnittslinks wie `/#matthias` werden mit JavaScript auf die neue Seite weitergeleitet. `/#kontakt` bleibt auf der Startseite vorhanden.
