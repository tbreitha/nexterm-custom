# nexterm-custom

Extended build of **[Nexterm](https://github.com/gnmyt/Nexterm)** (MIT) – the open-source server manager for SSH, VNC and RDP.
*Erweiterte Variante von Nexterm – Beschreibung auf Deutsch: [custom/LIESMICH.md](custom/LIESMICH.md)*

## What is Nexterm?

Nexterm is a **self-hosted, web-based remote access client** – all your servers in one browser tab, no client
software needed on the device you sit at:

- 💻 **SSH terminal** in the browser (tabs, snippets, session recordings)
- 🖥️ **Remote desktop via RDP and VNC** – Windows and Linux desktops right in the browser
- 🌐 **Built-in web browser** – open web interfaces that are only reachable from the server's network (router, NAS, Proxmox, Grafana …)
- 📁 **SFTP file manager** – upload, download and edit files
- 🐳 **Docker app deployment** and **Proxmox** LXC/QEMU management
- 📊 Server monitoring, Wake-on-LAN
- 🔐 Users and organizations, two-factor authentication, OIDC single sign-on; credentials stored encrypted

Typical use: one Nexterm container in the home lab or on a VPS, reachable via HTTPS – then every server, desktop
and web interface is available from any browser, even on a locked-down work PC or a tablet.

**Additions on top of the official release**

- 🎙️ **Microphone for RDP sessions** – forward the browser microphone to the remote desktop (per-server switch)
- 🌐 **Built-in browser** – sidebar button, bookmarks bar, start page, dark mode (site theme / forced / light), stays logged in (persistent cookies & storage)
- 🖼️ **Images in the terminal** – SIXEL and iTerm inline images, e.g. fastfetch logos (`fastfetch --logo-type iterm --logo image.png`), chafa, img2sixel
- 🎨 **Compact look** – smaller base font, slimmer tab bar and server list; sidebar with coloured tiles and quick light/dark toggle
- 🐛 **Fix** – pages such as Grafana stayed empty in the built-in browser (webview started with locale `C`)

Details: [custom/CHANGELOG.md](custom/CHANGELOG.md) (German)

## Use

1. Generate an encryption key (once – keep it, Nexterm needs the same key on every start):

   ```sh
   openssl rand -hex 32
   ```

2. Create a `compose.yaml` and start it with `docker compose up -d`:

   **Host network (recommended – needed for Wake-on-LAN and servers on `localhost`)**

   ```yaml
   services:
     nexterm:
       image: ghcr.io/tbreitha/nexterm-custom:latest
       container_name: nexterm
       environment:
         ENCRYPTION_KEY: "<your generated key>"
       network_mode: host
       restart: always
       volumes:
         - nexterm:/app/data
   volumes:
     nexterm:
   ```

   **Bridge network (port 6989)**

   ```yaml
   services:
     nexterm:
       image: ghcr.io/tbreitha/nexterm-custom:latest
       container_name: nexterm
       environment:
         ENCRYPTION_KEY: "<your generated key>"
       ports:
         - "6989:6989"
       restart: always
       volumes:
         - nexterm:/app/data
   volumes:
     nexterm:
   ```

3. Open `http://<host>:6989` and create the first account.

Notes:

- The microphone needs HTTPS in the browser (put Nexterm behind a reverse proxy with a certificate).
  Enable it per RDP server: *Edit server → Show settings → Microphone*.
- Logins in the built-in browser are stored in `browser/` inside the data volume.
- Already running the official Nexterm? Just replace the `image:` line and keep your `ENCRYPTION_KEY` and volume.
- **Copy & paste in Firefox:** Firefox does not let web pages read the clipboard by default, so pasting into Nexterm
  does not work at first. Open `about:config`, set **`dom.events.testing.asyncClipboard`** to **`true`** and restart
  Firefox completely. Requires HTTPS; `privacy.resistFingerprinting` must be off. (Chrome/Edge just ask once.)
  Note: the setting applies to all websites in that Firefox profile.

Database-compatible with the official Nexterm of the same version – switch back any time with `nexterm/aio:latest`.

## Credits

All the actual work is [Nexterm](https://github.com/gnmyt/Nexterm) by gnmyt and contributors. The original README is [here](https://github.com/gnmyt/Nexterm#readme).
