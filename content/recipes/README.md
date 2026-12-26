# Rezepte ergänzen

Hier liegt pro Rezept eine JSON-Datei. Eine Vorlage und die Schritt-für-Schritt-Anleitung findest du in `templates/recipe.example.json` und in der README im Hauptordner.

Nur Einträge mit `status: "published"` erzeugen öffentliche Rezeptseiten. Entwürfe gehören in einem öffentlichen Repository ebenfalls nicht mit vertraulichen Informationen in diese Dateien.

Die bestehenden Kategorien sind `low-carb`, `ketogen`, `allgemeine-diaetrezepte`, `snacks`, `sportkueche-fuer-jeden-tag` und `kochen-mit-zeit`. Kategorie-URLs und Filter werden weiterhin zentral in `scripts/build.mjs` erzeugt.

Die Sportrezepte verwenden `wickiTipp` für den persönlichen Küchentipp, `sportHinweis` für die Einordnung der Mahlzeit und `imageCaption` für die Bildlegende. Die Suche berücksichtigt auch die Begriffe aus `tags`.

Redaktionelle Sammlungen verwenden dieselbe Verwaltung mit `type: "article"`. Die Datei `low-carb-snacks-filmabend.json` zeigt das Format: eine Karte, eine Detailseite und `sections` mit eindeutigen Ankern, Zutaten, Schritten, Bildern und Nährwerttext. Die Abschnitte erzeugen keine eigenen Seiten. Solche Sammlungen erhalten `Article`- statt irreführender gemeinsamer `Recipe`-Daten.

Neue Bilder können `imageSmall` und die tatsächliche Pixelbreite `imageSmallWidth` ergänzen. Der Generator erzeugt daraus ein responsives `srcset`. `imageFit: "contain"` erhält das vollständige Motiv, insbesondere bei Bildern mit eingebettetem Text. Bestehende Bilder ohne diese Felder bleiben unverändert.

Die Maple Protein Pancakes zeigen die optionalen Felder `ingredientGroups` für getrennte Zutatenlisten, `detailImage` für ein zusätzliches Bild bei der Zubereitung und `nutritionComparison` für zwei Varianten der Nährwerte pro Rezept. Nährwerte pro Portion werden weiterhin über `nutritionPerServing` erfasst.

Nährwertannahme für die Maple Protein Pancakes vom 21. Dezember 2026: Die ursprünglich geschätzten Gesamtwerte mit Toppings wurden um vier Tranchen Bratspeck (angenommen ca. 50 g) reduziert. [Swissmilk](https://www.swissmilk.ch/de/rezepte-kochideen/rezepte/LM201412_74_A/tagliatelle-boscaiola/) veranschlagt ca. 100 g für acht Tranchen Bratspeck. Die Angaben zu [Coop Bratspeck](https://www.coop.ch/de/lebensmittel/fleisch-fisch/charcuterie-wurstwaren/speck-schinkli/speck/bratspeck-ca/p/3635456) ergeben für 50 g ca. 188 kcal, 6,5 g Eiweiss, 0 g Kohlenhydrate und 18 g Fett. Die aktualisierten Gesamtwerte mit Toppings sind gerundet, die Grundwerte der Pancakes wurden übernommen.

Die Herkunft und Zuordnung der Ergänzungen vom 8. Oktober 2026 sowie die Nährwertannahmen stehen in `docs/2026-10-08-recipe-review.md`.
