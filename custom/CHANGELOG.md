# Changelog – nexterm-custom

Eigene Erweiterungen gegenüber dem offiziellen [Nexterm](https://github.com/gnmyt/Nexterm).
Die Datenbank bleibt mit dem Original derselben Version kompatibel; ein Wechsel zurück zu
`nexterm/aio` ist jederzeit möglich.

## V1.3.3 – Basis: Nexterm v1.2.3-BETA

### Behoben

- **Absturz beim Start auf CPUs ohne AVX** (z. B. Intel Celeron N3450/J3455/J4125, Pentium Silver N6005, Atom):
  Der Server endete sofort mit `Illegal instruction`, die Engine versuchte endlos neu zu verbinden. Ursache ist die
  Grafik-Bibliothek `@napi-rs/canvas` aus dem offiziellen Image 1.2.3-BETA, deren Alpine-Fassung AVX voraussetzt.
  Das Image enthält jetzt die AVX-freie Fassung `@nexterm/canvas` 1.2.1 – dieselbe, die das Original für die nächste
  Version vorsieht (gnmyt/Nexterm#2181). Getestet mit einer emulierten CPU ohne AVX.

## V1.3.2 – Basis: Nexterm v1.2.3-BETA

### Geändert

- **Ein-/Ausklapp-Knopf oben in der Seitenleiste** ist jetzt eine Kachel im Stil der übrigen Symbole (statt des bunten
  Nexterm-Logos). Das Symbol zeigt die Richtung: Doppelpfeil nach links = Serverleiste einklappen, nach rechts = ausklappen.
  Auch per Tastatur bedienbar (Tab, Enter/Leertaste).

## V1.3.1 – Basis: Nexterm v1.2.3-BETA

### Behoben

- **iTerm-Bilder ohne Größenangabe wurden nicht angezeigt** (u. a. `fastfetch --logo-type iterm`): Die Bild-Erweiterung
  verwirft Bilder ohne `size=` stillschweigend. Nexterm ergänzt die Größe jetzt selbst aus den Bilddaten, auch wenn die
  Sequenz auf mehrere Datenpakete verteilt ankommt.

## V1.3 – Basis: Nexterm v1.2.3-BETA

### Neu

- **Bilder im Terminal:** SSH-Terminals zeigen jetzt Grafiken im SIXEL-Format und im iTerm-Format
  (Inline Images Protocol), z. B. Logos und Bilder von **fastfetch**, `chafa`, `img2sixel` oder `timg`.
  - fastfetch mit Bild: `fastfetch --logo-type iterm --logo /pfad/bild.png` (PNG/JPEG, keine Umwandlung nötig)
    oder `fastfetch --logo-type sixel --logo /pfad/bild.png` (fastfetch braucht dafür ImageMagick).
  - Das Kitty-Grafikprotokoll (`--logo-type kitty`) wird nicht unterstützt.
  - Programme können die Pixelgröße des Terminals abfragen (CSI 14/16/18 t), damit Bilder passend skaliert werden.

## V1.2 – Basis: Nexterm v1.2.3-BETA

### Behoben

- **Anmeldungen im eingebauten Browser gingen in weiteren Browser-Tabs verloren:** Jeder gleichzeitig geöffnete
  Browser hatte ein eigenes Profil mit eigenen Cookies. Anmeldungen (Cookies, auch Sitzungs-Cookies) liegen jetzt in
  einem **gemeinsamen Speicher** für alle Profile; parallel laufende Browser führen ihre Änderungen zusammen,
  Abmeldungen werden übernommen. Übrige Webseiten-Daten (Local Storage usw.) bleiben je Profil getrennt.

## V1.1 – Basis: Nexterm v1.2.3-BETA

### Geändert

- **Eingeklappte Serverliste öffnet sich nur noch über das Server-Symbol** in der Seitenleiste – nicht mehr,
  sobald die Maus irgendwo über die Seitenleiste fährt. Sie bleibt offen, solange die Maus über der Liste ist
  (oder auf dem Weg vom Symbol zur Liste).

## V1.0 – Basis: Nexterm v1.2.3-BETA

### Neu

**Mikrofon in RDP-Sitzungen**
- Neuer Schalter „Mikrofon“ beim Bearbeiten eines RDP-Servers (Abschnitt *Einstellungen anzeigen*, unter *Audio aktivieren*).
- Der Browser fragt erst dann nach dem Mikrofon, wenn auf dem entfernten System ein Programm den Audio-Eingang öffnet.
- Funktioniert über beliebig viele Aufnahmen hintereinander (z. B. Push-to-talk in Sprachassistenten).

**Eingebauter Browser**
- Browser-Knopf in der linken Leiste: öffnet sofort einen Browser-Tab über den zuletzt per „Browser öffnen“ benutzten Server (sonst den ersten SSH-Server).
- Lesezeichen: Stern in der Adresszeile speichert/entfernt die Seite; Lesezeichenleiste unter der Adresszeile
  (Klick öffnet, Rechtsklick benennt um, × löscht, mit gedrückter Maustaste an eine andere Stelle ziehen).
- Startseite: Haus-Knopf legt die aktuelle Seite als Startseite fest; neue Browser-Tabs öffnen sie automatisch.
- Nachtmodus mit drei Stufen (Knopf in der Adresszeile):
  - *Dunkel* – Webseiten mit eigenem dunklen Design schalten selbst um (Standard)
  - *Dunkel erzwingen* – Farbumkehr für Seiten ohne dunkles Design, Bilder und Videos bleiben normal
  - *Hell*
- Lesezeichen, Startseite und Nachtmodus werden im Benutzerkonto gespeichert und gelten auf allen Geräten.
- **Angemeldet bleiben:** Der Browser behält Cookies, Local Storage und Anmeldungen dauerhaft
  (Ordner `browser/` im Nexterm-Datenverzeichnis), auch Sitzungs-Cookies ohne Ablaufdatum (z. B. Proxmox).
  Gleichzeitig geöffnete Browser bekommen getrennte Profile (bis zu 8). Hinweis: Die Anmeldungen gelten
  für alle Nexterm-Benutzer gemeinsam, da die Engine dem Browser den Benutzer nicht mitteilt.

**Kompakteres, feineres Erscheinungsbild**
- Grundschrift 14 statt 16 px (die Größeneinstellung XS–XL unter *Darstellung* wirkt weiterhin zusätzlich).
- Flachere Kopfleiste mit kleineren Tabs und Symbolen, feinere Serverliste, Browser- und Lesezeichenleiste.

**Seitenleiste**
- Kompakter (schmaler, kleinere Knöpfe).
- Versionsnummer dieser Variante (z. B. „V1.0“) klein unter dem Benutzer; Maus darüber zeigt Nexterm-Basis und Bau-Stand.
- Farbige Kacheln je Bereich: Server, Monitoring, Snippets, Audit, Browser.
- Schnellumschalter Hell/Dunkel/Automatisch unten in der Leiste.

### Behoben

- **Webseiten im eingebauten Browser blieben teilweise leer** (z. B. Grafana-Dashboards: „Es ist ein
  unerwarteter Fehler aufgetreten“). Ursache: Der Browser startete ohne Spracheinstellung, meldete daher
  `navigator.language = "C"`, und `Intl.NumberFormat("C")` brach ab. Er startet jetzt mit Deutsch (`de_DE.UTF-8`).

### Technik

- Image = offizielles `nexterm/aio` derselben Version + neu gebaute Weboberfläche, Node-Server und Browser-Komponente (Webview).
- Übersetzungen Deutsch/Englisch für alle neuen Texte.
- Dependabot ist in diesem Repository abgeschaltet; neue Nexterm-Versionen werden mit `custom/bauen.sh` übernommen.
