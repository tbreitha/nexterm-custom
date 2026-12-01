// Ergänzt in iTerm-Inline-Image-Sequenzen (OSC 1337 File=…) die Angabe size=<Bytes>, falls sie fehlt.
// @xterm/addon-image verwirft Bilder ohne size= stillschweigend – Programme wie fastfetch
// (--logo-type iterm) senden sie aber nicht. Die Größe ergibt sich genau aus der Länge der Base64-Daten.
// Sequenzen können über mehrere WebSocket-Nachrichten verteilt ankommen; bis zum Abschluss wird gepuffert.

const MARKER = "\x1b]1337;File=";
const MAX_BUFFER = 30 * 1024 * 1024; // größer als das Limit des Addons (20 MB) – danach unverändert durchreichen

const fixSequence = (seq) => {
    const colon = seq.indexOf(":", MARKER.length);
    if (colon < 0) return seq;
    const header = seq.substring(MARKER.length, colon);
    if (/(^|;)size=/.test(header)) return seq;
    const end = seq.endsWith("\x07") ? seq.length - 1 : seq.length - 2;
    const b64 = seq.substring(colon + 1, end).replace(/\s+/g, "");
    if (!b64) return seq;
    const padding = b64.endsWith("==") ? 2 : b64.endsWith("=") ? 1 : 0;
    const size = Math.floor(b64.length * 3 / 4) - padding;
    return MARKER + `size=${size}` + (header ? ";" + header : "") + ":" + b64 + seq.substring(end);
};

const findTerminator = (s, from) => {
    const bel = s.indexOf("\x07", from);
    const st = s.indexOf("\x1b\\", from);
    if (bel < 0) return st < 0 ? -1 : st + 2;
    if (st < 0) return bel + 1;
    return Math.min(bel + 1, st + 2);
};

// Länge des längsten Endstücks von s, das ein Anfang von MARKER ist (Marker über Paketgrenze geteilt)
const partialMarkerTail = (s) => {
    const max = Math.min(MARKER.length - 1, s.length);
    for (let n = max; n > 1; n--) { // ein einzelnes ESC am Ende nicht zurückhalten
        if (MARKER.startsWith(s.substring(s.length - n))) return n;
    }
    return 0;
};

export const createIipSizeFixer = () => {
    let pending = "";

    return (chunk) => {
        let input = pending + chunk;
        pending = "";
        let out = "";

        for (;;) {
            const start = input.indexOf(MARKER);
            if (start < 0) {
                const tail = partialMarkerTail(input);
                pending = input.substring(input.length - tail);
                return out + input.substring(0, input.length - tail);
            }
            out += input.substring(0, start);
            const term = findTerminator(input, start + MARKER.length);
            if (term < 0) {
                if (input.length - start > MAX_BUFFER) return out + input.substring(start);
                pending = input.substring(start);
                return out;
            }
            out += fixSequence(input.substring(start, term));
            input = input.substring(term);
        }
    };
};
