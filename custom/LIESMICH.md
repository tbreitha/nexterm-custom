# nexterm-custom

Erweiterte Variante von [Nexterm](https://github.com/gnmyt/Nexterm) (MIT-Lizenz) – dem Open-Source-Server-Manager
für SSH, VNC und RDP. Der Branch **custom** ist das offizielle Nexterm (Version in [`BASIS`](BASIS))
plus einige Erweiterungen:

- **Mikrofon in RDP-Sitzungen** (z. B. für Spracheingabe auf dem entfernten Rechner)
- **Eingebauter Browser:** Knopf in der Seitenleiste, Lesezeichen, Startseite, Nachtmodus, angemeldet bleiben
- **Seitenleiste:** kompakter, farbige Kacheln, Hell/Dunkel-Schnellumschalter
- **Fehlerbehebung:** Grafana und andere Seiten blieben im eingebauten Browser leer

Alle Details: [CHANGELOG.md](CHANGELOG.md)

## Benutzen

Fertige Images liegen in der GitHub Container Registry. Im Compose-File des offiziellen Nexterm
nur das Image austauschen:

```yaml
services:
  nexterm:
    image: ghcr.io/satbandit/nexterm-custom:latest
    restart: always
    ports:
      - "6989:6989"
    environment:
      ENCRYPTION_KEY: "<wie bisher>"
    volumes:
      - ./data:/app/data
```

- Die Datenbank ist mit dem offiziellen Nexterm derselben Version kompatibel. Zurück geht es jederzeit mit `nexterm/aio:latest`.
- Mikrofon: pro RDP-Server einschalten (Server bearbeiten → *Einstellungen anzeigen* → „Mikrofon“).
  Der Browser braucht dafür HTTPS (Mikrofon-Freigabe).
- Browser-Knopf: öffnet den Browser über den zuletzt per Rechtsklick → „Browser öffnen“ benutzten Server.
- Anmeldungen im Browser bleiben erhalten (Ordner `browser/` im Datenverzeichnis, gilt für alle Nexterm-Benutzer gemeinsam).
  Alle Anmeldungen vergessen: bei geschlossenem Browser den Ordner `browser/` löschen.

## Selbst bauen

Voraussetzungen: `git`, die GitHub-CLI `gh` (angemeldet) und ein per SSH erreichbarer Docker-Host.

```bash
cp custom/bauen.conf.beispiel custom/bauen.conf   # Docker-Host eintragen
custom/bauen.sh                                     # neueste Nexterm-Version, oder z. B. custom/bauen.sh v1.2.4-BETA
```

Das Skript überträgt die Erweiterungen per Git-Rebase auf die gewünschte Nexterm-Version, baut auf dem
Docker-Host `nexterm-custom:<version>-<commit>` (+ `:latest`), lädt das Image optional nach ghcr.io hoch,
sichert den Stand auf GitHub und legt ein Release mit Changelog an. Bei Konflikten bricht es ab, ohne etwas zu ändern.

Vor dem Bau einer neuen Version die Nummer in [`VERSION`](VERSION) erhöhen (wird unten in der Seitenleiste angezeigt)
und einen Abschnitt in [CHANGELOG.md](CHANGELOG.md) ergänzen.

## Update-Hinweis per Gotify (optional)

[`nexterm-update-check`](nexterm-update-check) prüft, ob eine neue Nexterm-Version erschienen ist, und meldet sie
einmalig per Gotify. Einstellungen in `/etc/nexterm-update-check.conf` (siehe Kopf des Skripts), z. B. als
täglicher systemd-Timer oder Cron-Job.

## Aufbau

| Commit | Inhalt |
|---|---|
| Mikrofon-Eingang für RDP-Sitzungen | Weiterleitung des Browser-Mikrofons über die Eigentümer-Verbindung von guacd |
| Browser | Lesezeichen, Startseite, Nachtmodus, Browser-Knopf |
| Seitenleiste | kompakter, farbig, Hell/Dunkel-Umschalter |
| Übersetzungen | Deutsch/Englisch |
| Dockerfile.custom | offizielles AIO-Image + eigener Client/Server/Webview, Sprach-Fix |
| custom/ | Bau-Skript, Update-Prüfung, Anleitung, Changelog |

## Lizenz

Wie das Original: MIT – siehe [LICENSE](../LICENSE). Nexterm © gnmyt und Mitwirkende.
