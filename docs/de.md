# PackLens auf Deutsch

[HTML-Datei herunterladen](https://github.com/pumpingelephant-lang/packlens-mrpack/releases/download/v0.2.0/PackLens-0.2.0.html) · [Am Test teilnehmen](https://github.com/pumpingelephant-lang/packlens-mrpack/issues/1) · [Feedback](https://github.com/pumpingelephant-lang/packlens-mrpack/issues/new?template=pilot.yml) · [Zur Übersicht](../README.md)

## Einstieg

1. Die Datei `dist/PackLens.html` in einem aktuellen Browser öffnen. Die einzelne HTML-Datei funktioniert auch ohne den übrigen Quellcode. Oben rechts **DE** wählen.
2. **Beispiel testen** lädt zwei künstliche Pakete. Zu sehen sind ein Fehler, vier Hinweise und zwei Informationen. Das Beispiel fordert für den Client `vale_base >=2.0.0`, vorhanden ist 1.9.0.
3. In **Änderungen** stehen vier neue, eine entfernte, zwei geänderte und zwei unveränderte Dateien. In **Dateien** lassen sich Pfade und Prüfsummen einsehen.
4. Über **Exportieren** einen Markdown-Bericht, ein Änderungsprotokoll oder JSON auswählen. Filter betreffen nur die Anzeige.

Die Beispieldateien bestehen aus Metadaten. Bitte nicht installieren.

## Eigene Dateien

Für eine Prüfung reicht ein Modrinth-Paket. Die frühere Version ist optional. Bei einer einzelnen `modrinth.index.json` fehlen die Überschreibungen. In **Abhängigkeitsdaten ergänzen** können mehrere JARs aus dem lokalen mods-Ordner ausgewählt werden. Die Zuordnung erfolgt über SHA-512. Bei Bedarf auch die Java-Version einstellen.

Die Abdeckung zählt JAR-Einträge mit einer passenden Fabric-, Forge- oder NeoForge-Beschreibung oder einem passenden Versionsdatensatz. Die meisten Archive verweisen auf externe Mods. Ohne deren Daten bleiben viele Abhängigkeiten offen. Server bezeichnet einen dedizierten Server. Für Forge und NeoForge werden gängige TOML-Felder und einfache numerische Versionsbereiche ausgewertet. Komplexe Bereiche, JarJar und die Laufzeit bleiben offen. Für Quilt stehen vor allem Paket- und Katalogdaten zur Verfügung. Vor der Freigabe eine Sicherung anlegen und den Start in getrennten Instanzen testen.

Wenn der Browser es unterstützt, kann der mods-Ordner direkt ausgewählt werden. Nur JARs auf der obersten Ebene werden gelesen. Der Kurzbericht enthält Zahlen und Regeltexte ohne Paketnamen und Pfade.

Beim Vergleich zuerst „Neu erkannt“ und „Nur aktuell geprüft“ ansehen. „Nicht mehr erkannt“ kann auch durch einen anderen Pfad entstehen. Mit `--previous` und `--only-new` überspringt die Prüfung für den Exitcode nur übernommene Strukturbefunde. Für eine kurze Zusammenfassung `--format summary` wählen.

## Kommandozeile

Die HTML-Datei benötigt keine Installation. Für die Kommandozeile wird Node.js 22.16 oder neuer benötigt.

```sh
node cli.mjs examples/CopperVale-1.3.mrpack --previous examples/CopperVale-1.2.mrpack --catalog examples/versions.json --mods-dir examples --lang de --fail-on never
```

Die App und die Prüfung arbeiten offline. Mit `node versions.mjs current.mrpack` lassen sich lokal die erkannten Versions-IDs anzeigen. Erst mit dem Zusatz `--online --out versions.json` werden die IDs an die Modrinth-API übermittelt. Dabei sieht der Dienst auch die IP-Adresse. Es werden keine Archive oder lokalen Dateipfade übertragen. Bei privaten Paketen die lokalen JARs verwenden. Vor dem Teilen eines Berichts Namen und Pfade prüfen.
