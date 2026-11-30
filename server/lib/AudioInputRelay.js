/**
 * AudioInputRelay (eigene Erweiterung)
 *
 * guacd nimmt Mikrofon-Streams (Guacamole-Instruktion "audio") nur vom
 * Eigentuemer einer Verbindung an. In Nexterm ist der Eigentuemer der
 * Master-GuacdClient im Node-Server, der Browser ist ein zugeschalteter
 * Benutzer. Dieses Modul faengt deshalb die Audio-Streams des Browsers ab,
 * leitet "audio"/"blob"/"end" ueber die Master-Verbindung an guacd weiter
 * und schickt die "ack"-Antworten von guacd an den Browser zurueck.
 */

const logger = require("../utils/logger");

// guacd erlaubt pro Benutzer nur Stream-Nummern 0..63 (GUAC_USER_MAX_STREAMS).
// Der Master oeffnet selbst keine Eingabe-Streams; wir nutzen den oberen Bereich.
const MASTER_INDEX_MIN = 40;
const MASTER_INDEX_MAX = 63;

const elementLength = (value) => {
    let count = 0;
    for (let i = 0; i < value.length; i++) {
        const c = value.charCodeAt(i);
        if (c >= 0xD800 && c <= 0xDBFF) i++;
        count++;
    }
    return count;
};

const encode = (elements) => elements.map((e) => {
    const str = e === null || e === undefined ? "" : String(e);
    return `${elementLength(str)}.${str}`;
}).join(",") + ";";

/**
 * Zerlegt einen String aus vollstaendigen Guacamole-Instruktionen.
 * Liefert null, wenn der String nicht sauber zerlegbar ist.
 */
const parse = (str) => {
    const out = [];
    let i = 0;
    while (i < str.length) {
        const start = i;
        const elements = [];
        for (;;) {
            const dot = str.indexOf(".", i);
            if (dot === -1) return null;
            const length = Number.parseInt(str.substring(i, dot), 10);
            if (!Number.isFinite(length) || length < 0) return null;
            let j = dot + 1;
            let count = 0;
            while (count < length && j < str.length) {
                const c = str.charCodeAt(j);
                j += (c >= 0xD800 && c <= 0xDBFF) ? 2 : 1;
                count++;
            }
            if (count < length) return null;
            elements.push(str.substring(dot + 1, j));
            const terminator = str[j];
            i = j + 1;
            if (terminator === ";") break;
            if (terminator !== ",") return null;
        }
        out.push({ opcode: elements[0], args: elements.slice(1), raw: str.substring(start, i) });
    }
    return out;
};

const ACK_PATTERN = /(?:^|;)(3\.ack,[^;]*;)/g;

const ensureMasterHook = (masterClient) => {
    if (masterClient._audioRelay) return masterClient._audioRelay;

    const state = { relays: new Set(), byMasterIndex: new Map() };
    const previous = masterClient.onDataCallback;

    masterClient.onDataCallback = (data) => {
        try { previous?.(data); } catch {}
        if (state.byMasterIndex.size === 0 || !data.includes("3.ack,")) return;

        ACK_PATTERN.lastIndex = 0;
        let match;
        while ((match = ACK_PATTERN.exec(data)) !== null) {
            const instructions = parse(match[1]);
            const ack = instructions?.[0];
            if (!ack || ack.args.length < 3) continue;

            const entry = state.byMasterIndex.get(ack.args[0]);
            if (!entry) continue;

            const [, message, status] = ack.args;
            logger.system("Audio input ack from guacd", { message, status });
            entry.relay.sendToBrowser(encode(["ack", entry.clientIndex, message, status]));
            if (status !== "0") {
                // Strom ist auf guacd-Seite beendet (z.B. CLOSED, wenn die Gegenseite
                // das Mikrofon schliesst). Master-Seite sauber beenden und Nachzuegler
                // des Browsers (blob/end mit dieser Nummer) abfangen - sonst landen sie
                // beim Join-Benutzer, dessen Fehler-ack dann den naechsten Strom mit
                // derselben Nummer abbricht.
                try { masterClient.send(encode(["end", ack.args[0]])); } catch {}
                entry.relay.retire(entry.clientIndex);
            }
        }
    };

    masterClient._audioRelay = state;
    return state;
};

const createAudioInputRelay = (masterClient, ws) => {
    const state = ensureMasterHook(masterClient);
    const streams = new Map();
    const retired = new Set();
    let blobCount = 0;

    const relay = {
        sendToBrowser(data) {
            if (ws.readyState === ws.OPEN) ws.send(data);
        },

        forget(clientIndex) {
            const masterIndex = streams.get(clientIndex);
            if (masterIndex === undefined) return;
            streams.delete(clientIndex);
            state.byMasterIndex.delete(masterIndex);
        },

        retire(clientIndex) {
            relay.forget(clientIndex);
            retired.add(clientIndex);
        },

        wants(msgStr) {
            if (msgStr.includes(".audio,")) return true;
            return (streams.size > 0 || retired.size > 0) && (msgStr.includes(".blob,") || msgStr.includes(".end,"));
        },

        /**
         * Verarbeitet eine Browser-Nachricht. Audio-Instruktionen gehen an
         * den Master, alles andere wird als String zurueckgegeben und normal
         * weitergeleitet.
         */
        process(msgStr) {
            const instructions = parse(msgStr);
            if (!instructions) return msgStr;

            let rest = "";
            for (const instruction of instructions) {
                const { opcode, args } = instruction;

                if (opcode === "audio" && args.length >= 2) {
                    const clientIndex = args[0];
                    relay.forget(clientIndex);
                    retired.delete(clientIndex);
                    let masterIndex = null;
                    for (let i = MASTER_INDEX_MIN; i <= MASTER_INDEX_MAX; i++) {
                        if (!state.byMasterIndex.has(String(i))) { masterIndex = String(i); break; }
                    }
                    if (masterIndex === null) {
                        relay.sendToBrowser(encode(["ack", clientIndex, "No free audio stream", "769"]));
                        continue;
                    }
                    streams.set(clientIndex, masterIndex);
                    state.byMasterIndex.set(masterIndex, { relay, clientIndex });
                    masterClient.send(encode(["audio", masterIndex, args[1]]));
                    logger.system("Audio input stream from browser", { mimetype: args[1] });
                    continue;
                }

                if ((opcode === "blob" || opcode === "end") && streams.has(args[0])) {
                    const masterIndex = streams.get(args[0]);
                    masterClient.send(encode([opcode, masterIndex, ...args.slice(1)]));
                    if (opcode === "end") {
                        logger.system("Audio input stream ended", { blobs: blobCount });
                        relay.forget(args[0]);
                    } else blobCount++;
                    continue;
                }

                if ((opcode === "blob" || opcode === "end") && retired.has(args[0])) {
                    if (opcode === "end") retired.delete(args[0]);
                    continue;
                }

                rest += instruction.raw;
            }
            return rest;
        },

        close() {
            for (const [clientIndex, masterIndex] of streams) {
                try { masterClient.send(encode(["end", masterIndex])); } catch {}
                relay.forget(clientIndex);
            }
            state.relays.delete(relay);
        },
    };

    state.relays.add(relay);
    return relay;
};

module.exports = { createAudioInputRelay, parse, encode };
