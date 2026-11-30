# nexterm-custom

Extended build of **[Nexterm](https://github.com/gnmyt/Nexterm)** (MIT) – the open-source server manager for SSH, VNC and RDP.
*Erweiterte Variante von Nexterm – Beschreibung auf Deutsch: [custom/LIESMICH.md](../custom/LIESMICH.md)*

**Additions on top of the official release**

- 🎙️ **Microphone for RDP sessions** – forward the browser microphone to the remote desktop (per-server switch)
- 🌐 **Built-in browser** – sidebar button, bookmarks bar, start page, dark mode (site theme / forced / light), stays logged in (persistent cookies & storage)
- 🎨 **Compact look** – smaller base font, slimmer tab bar and server list; sidebar with coloured tiles and quick light/dark toggle
- 🐛 **Fix** – pages such as Grafana stayed empty in the built-in browser (webview started with locale `C`)

Details: [custom/CHANGELOG.md](../custom/CHANGELOG.md) (German)

## Use

```yaml
services:
  nexterm:
    image: ghcr.io/satbandit/nexterm-custom:latest
    # everything else as with the official nexterm/aio image
```

Database-compatible with the official Nexterm of the same version – switch back any time with `nexterm/aio:latest`.

## Credits

All the actual work is [Nexterm](https://github.com/gnmyt/Nexterm) by gnmyt and contributors. The original README is [here](../README.md).
