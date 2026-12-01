# nexterm-custom

Erweiterte Variante von [Nexterm](https://github.com/gnmyt/Nexterm) (MIT-Lizenz) – dem Open-Source-Server-Manager
für SSH, VNC und RDP.

## Was ist Nexterm?

Nexterm ist ein **selbst gehosteter, webbasierter Fernzugriffs-Client**: alle Server in einem Browser-Tab, auf dem
Gerät, an dem man sitzt, muss nichts installiert werden.

- 💻 **SSH-Terminal** im Browser (Tabs, Snippets, Sitzungsaufzeichnung)
- 🖥️ **Remote-Desktop per RDP und VNC** – Windows- und Linux-Desktops direkt im Browser
- 🌐 **Eingebauter Web-Browser** – Weboberflächen öffnen, die nur im Netz des Servers erreichbar sind (Router, NAS, Proxmox, Grafana …)
- 📁 **SFTP-Dateimanager** – Dateien hoch- und herunterladen und bearbeiten
- 🐳 **Docker-Apps bereitstellen** und **Proxmox** LXC/QEMU verwalten
- 📊 Server-Überwachung, Wake-on-LAN
- 🔐 Benutzer und Organisationen, Zwei-Faktor-Anmeldung, OIDC-Single-Sign-on; Zugangsdaten verschlüsselt gespeichert

Typischer Einsatz: ein Nexterm-Container im Heimnetz oder auf einem VPS, per HTTPS erreichbar – dann sind alle
Server, Desktops und Weboberflächen aus jedem Browser erreichbar, auch vom gesperrten Firmen-PC oder Tablet.

## Was diese Variante ergänzt

Der Branch **custom** ist das offizielle Nexterm (Version in [`BASIS`](BASIS))
plus einige Erweiterungen:

- **Mikrofon in RDP-Sitzungen** (z. B. für Spracheingabe auf dem entfernten Rechner)
- **Eingebauter Browser:** Knopf in der Seitenleiste, Lesezeichen, Startseite, Nachtmodus, angemeldet bleiben
- **Seitenleiste:** kompakter, farbige Kacheln, Hell/Dunkel-Schnellumschalter
- **Bilder im Terminal:** SIXEL- und iTerm-Grafiken, z. B. Logos von fastfetch (`--logo-type iterm`)
- **Fehlerbehebung:** Grafana und andere Seiten blieben im eingebauten Browser leer

Alle Details: [CHANGELOG.md](CHANGELOG.md)

## Benutzen

Fertige Images liegen in der GitHub Container Registry.

1. Verschlüsselungsschlüssel erzeugen (einmalig – gut aufheben, Nexterm braucht bei jedem Start denselben):

   ```sh
   openssl rand -hex 32
   ```

2. `compose.yaml` anlegen und mit `docker compose up -d` starten:

   **Host-Netzwerk (empfohlen – nötig für Wake-on-LAN und Server auf `localhost`)**

   ```yaml
   services:
     nexterm:
       image: ghcr.io/tbreitha/nexterm-custom:latest
       container_name: nexterm
       environment:
         ENCRYPTION_KEY: "<dein erzeugter Schlüssel>"
       network_mode: host
       restart: always
       volumes:
         - nexterm:/app/data
   volumes:
     nexterm:
   ```

   **Bridge-Netzwerk (Port 6989)**

   ```yaml
   services:
     nexterm:
       image: ghcr.io/tbreitha/nexterm-custom:latest
       container_name: nexterm
       environment:
         ENCRYPTION_KEY: "<dein erzeugter Schlüssel>"
       ports:
         - "6989:6989"
       restart: always
       volumes:
         - nexterm:/app/data
   volumes:
     nexterm:
   ```

3. `http://<host>:6989` öffnen und das erste Konto anlegen.

Wer schon das offizielle Nexterm betreibt, tauscht nur die Zeile `image:` aus und behält `ENCRYPTION_KEY` und Datenordner.

- Die Datenbank ist mit dem offiziellen Nexterm derselben Version kompatibel. Zurück geht es jederzeit mit `nexterm/aio:latest`.
- Mikrofon: pro RDP-Server einschalten (Server bearbeiten → *Einstellungen anzeigen* → „Mikrofon“).
  Der Browser braucht dafür HTTPS (Mikrofon-Freigabe).
- Browser-Knopf: öffnet den Browser über den zuletzt per Rechtsklick → „Browser öffnen“ benutzten Server.
- Anmeldungen im Browser bleiben erhalten (Ordner `browser/` im Datenverzeichnis, gilt für alle Nexterm-Benutzer gemeinsam).
  Alle Anmeldungen vergessen: bei geschlossenem Browser den Ordner `browser/` löschen.

### Kopieren und Einfügen in Firefox

Firefox erlaubt Webseiten standardmäßig nicht, die Zwischenablage zu **lesen**. Deshalb geht Einfügen in Nexterm
(Strg+Umschalt+V, Rechtsklick → Einfügen, Einfügen in RDP/VNC-Sitzungen) in Firefox zunächst nicht. Chrome und Edge
fragen einmal nach und brauchen nichts davon.

1. In der Adresszeile `about:config` eingeben und die Warnung bestätigen („Risiko akzeptieren und fortfahren“).
2. Nach `dom.events.testing.asyncClipboard` suchen.
3. Den Wert per Doppelklick auf **`true`** setzen.
4. Firefox **komplett schließen und neu starten** (alle Fenster).

Danach funktioniert Kopieren und Einfügen in beide Richtungen. Voraussetzung: Nexterm läuft über **HTTPS**
(z. B. hinter einem Reverse-Proxy mit Zertifikat). Ist `privacy.resistFingerprinting` eingeschaltet, kann das die
Zwischenablage zusätzlich blockieren – dann dort auf `false` stellen.

> Hinweis: Die Einstellung gilt für alle Webseiten in diesem Firefox-Profil, nicht nur für Nexterm.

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
