import { useEffect, useRef, useState } from "react";
import Guacamole from "guacamole-common-js";
import Icon from "@mdi/react";
import { mdiArrowLeft, mdiArrowRight, mdiClose, mdiHome, mdiHomeEdit, mdiRefresh, mdiStar, mdiStarOutline, mdiWeatherSunny, mdiWeatherNight, mdiThemeLightDark } from "@mdi/js";
import { useTranslation } from "react-i18next";
import { textToBase64 } from "@/common/utils/base64.js";
import { usePreferences } from "@/common/contexts/PreferencesContext.jsx";
import GuacamoleRenderer from "./GuacamoleRenderer.jsx";
import "./styles/browser.sass";

const CLIPBOARD_POLL_INTERVAL = 500;
const PIPE_NAME = "nexterm-browser";
const BLANK_URIS = ["", "about:blank"];
const MAX_BOOKMARK_NAME = 40;

const normalizeUrl = (url) => (url || "").split("#")[0].replace(/\/+$/, "").toLowerCase();
const sameUrl = (a, b) => normalizeUrl(a) === normalizeUrl(b);

const bookmarkName = (title, uri) => {
    let name = (title || "").trim();
    if (!name) {
        try { name = new URL(uri).host; } catch { name = uri; }
    }
    return name.length > MAX_BOOKMARK_NAME ? `${name.slice(0, MAX_BOOKMARK_NAME - 1)}…` : name;
};

const BrowserRenderer = (props) => {
    const { canControl = true, onPageInfo } = props;
    const { t } = useTranslation();

    const clientRef = useRef(null);
    const inputRef = useRef(null);
    const focusedRef = useRef(false);
    const lastClipboardRef = useRef(null);

    const pageInfoRef = useRef(onPageInfo);
    pageInfoRef.current = onPageInfo;

    const { get, set } = usePreferences();
    const homepage = get("browser.homepage", "") || "";
    const bookmarks = Array.isArray(get("browser.bookmarks", [])) ? get("browser.bookmarks", []) : [];
    // eigene Erweiterung: Nachtmodus fuer Webseiten: light | dark (Seiten-Design) | force (Farben umkehren)
    const DARK_MODES = ["dark", "force", "light"];
    const darkMode = DARK_MODES.includes(get("browser.darkMode", "dark")) ? get("browser.darkMode", "dark") : "dark";
    const darkModeRef = useRef(darkMode);
    darkModeRef.current = darkMode;
    const homepageRef = useRef(homepage);
    homepageRef.current = homepage;
    const startedRef = useRef(false);
    const titleRef = useRef("");

    const [address, setAddress] = useState("");
    const [state, setState] = useState({ uri: "", loading: false, canBack: false, canForward: false });
    // eigene Erweiterung: Lesezeichen per Ziehen sortieren
    const [dragFrom, setDragFrom] = useState(null);
    const [dropAt, setDropAt] = useState(null);

    const handleEvent = (payload) => {
        let message;
        try {
            message = JSON.parse(payload);
        } catch {
            return;
        }

        if (message.event === "clipboard") {
            if (typeof message.text !== "string" || !message.text) return;
            lastClipboardRef.current = message.text;
            navigator.clipboard.writeText(message.text).catch(() => {});
            return;
        }

        if (message.event === "favicon") {
            if (typeof message.data !== "string") return;
            pageInfoRef.current?.({ icon: message.data ? `data:image/png;base64,${message.data}` : null });
            return;
        }

        if (message.event !== "state") return;

        pageInfoRef.current?.({ title: message.title || "" });
        titleRef.current = message.title || "";

        if (!BLANK_URIS.includes(message.uri || "")) startedRef.current = true;

        setState({
            uri: message.uri || "",
            loading: !!message.loading,
            canBack: !!message.canBack,
            canForward: !!message.canForward,
        });
        if (!focusedRef.current) setAddress(message.uri || "");
    };

    const handleClientReady = (client) => {
        clientRef.current = client;

        client.onpipe = (stream, mimetype, name) => {
            if (name !== PIPE_NAME) return;

            const reader = new Guacamole.StringReader(stream);
            let payload = "";
            reader.ontext = (text) => payload += text;
            reader.onend = () => handleEvent(payload);
        };
    };

    // eigene Erweiterung: Die Webview meldet ihren Startzustand, bevor die Oberflaeche
    // verbunden ist. Deshalb die Startseite oeffnen, sobald die Verbindung
    // steht - aber nur fuer einen in diesem Tab neu geoeffneten Browser.
    const applyDarkMode = (mode) => {
        sendCommand(`navigate nexterm:theme ${mode === "light" ? "light" : "dark"}`);
        sendCommand(`navigate nexterm:forcedark ${mode === "force" ? "on" : "off"}`);
    };

    const cycleDarkMode = () => {
        const next = DARK_MODES[(DARK_MODES.indexOf(darkMode) + 1) % DARK_MODES.length];
        set("browser.darkMode", next);
        applyDarkMode(next);
    };

    const handleConnected = (id) => {
        props.markSessionConnected?.(id);
        setTimeout(() => applyDarkMode(darkModeRef.current), 300);
        const key = `nexterm-browser-started-${props.session?.id}`;
        let seen = false;
        try { seen = sessionStorage.getItem(key) === "1"; sessionStorage.setItem(key, "1"); } catch {}
        if (seen || startedRef.current || !homepageRef.current || !canControl) return;
        setTimeout(() => {
            if (startedRef.current || !homepageRef.current) return;
            startedRef.current = true;
            if (!focusedRef.current) setAddress(homepageRef.current);
            sendCommand(`navigate ${homepageRef.current}`);
        }, 800);
    };

    const sendCommand = (command) => {
        const client = clientRef.current;
        if (!client || !canControl) return;

        const writer = new Guacamole.StringWriter(client.createPipeStream("application/json", PIPE_NAME));
        writer.sendText(command);
        writer.sendEnd();
    };

    useEffect(() => {
        if (!canControl) return;

        const syncClipboard = async () => {
            try {
                const text = await navigator.clipboard.readText();
                if (!text || text === lastClipboardRef.current) return;

                const encoded = textToBase64(text);
                lastClipboardRef.current = text;
                sendCommand(`clipboard ${encoded}`);
            } catch {}
        };

        syncClipboard();
        const timer = setInterval(syncClipboard, CLIPBOARD_POLL_INTERVAL);
        return () => clearInterval(timer);
    }, [canControl]);

    const submitAddress = (event) => {
        event.preventDefault();
        if (!address.trim()) return;
        sendCommand(`navigate ${address.trim()}`);
        inputRef.current?.blur();
    };

    const currentUri = BLANK_URIS.includes(state.uri) ? "" : state.uri;
    const currentBookmark = currentUri ? bookmarks.find((b) => sameUrl(b.url, currentUri)) : null;

    const toggleBookmark = () => {
        if (!currentUri) return;
        if (currentBookmark) {
            set("browser.bookmarks", bookmarks.filter((b) => b !== currentBookmark));
        } else {
            set("browser.bookmarks", [...bookmarks, { name: bookmarkName(titleRef.current, currentUri), url: currentUri }]);
        }
    };

    const renameBookmark = (bookmark) => {
        const name = window.prompt(t("servers.browser.bookmarkRename"), bookmark.name);
        if (name === null || !name.trim()) return;
        set("browser.bookmarks", bookmarks.map((b) => b === bookmark ? { ...b, name: name.trim().slice(0, 100) } : b));
    };

    const moveBookmark = (from, to) => {
        if (from === null || to === null || from === to || from + 1 === to) return;
        const list = [...bookmarks];
        const [moved] = list.splice(from, 1);
        list.splice(to > from ? to - 1 : to, 0, moved);
        set("browser.bookmarks", list);
    };

    const dragHandlers = (index) => ({
        draggable: canControl,
        onDragStart: (event) => {
            event.dataTransfer.effectAllowed = "move";
            event.dataTransfer.setData("text/plain", bookmarks[index]?.url || "");
            setDragFrom(index);
        },
        onDragOver: (event) => {
            if (dragFrom === null) return;
            event.preventDefault();
            event.dataTransfer.dropEffect = "move";
            const rect = event.currentTarget.getBoundingClientRect();
            setDropAt(event.clientX < rect.left + rect.width / 2 ? index : index + 1);
        },
        onDrop: (event) => {
            if (dragFrom === null) return;
            event.preventDefault();
            moveBookmark(dragFrom, dropAt);
            setDragFrom(null);
            setDropAt(null);
        },
        onDragEnd: () => {
            setDragFrom(null);
            setDropAt(null);
        },
    });

    const removeBookmark = (bookmark) => {
        set("browser.bookmarks", bookmarks.filter((b) => b !== bookmark));
    };

    const setHomepage = () => {
        if (!currentUri) return;
        set("browser.homepage", sameUrl(homepage, currentUri) ? "" : currentUri);
    };

    return (
        <div className="browser-renderer">
            <form className="browser-toolbar" onSubmit={submitAddress}>
                <button type="button" className="browser-toolbar__action" disabled={!canControl || !state.canBack}
                        aria-label={t("servers.browser.back")} onClick={() => sendCommand("back")}>
                    <Icon path={mdiArrowLeft} size={0.8} />
                </button>
                <button type="button" className="browser-toolbar__action" disabled={!canControl || !state.canForward}
                        aria-label={t("servers.browser.forward")} onClick={() => sendCommand("forward")}>
                    <Icon path={mdiArrowRight} size={0.8} />
                </button>
                <button type="button" className="browser-toolbar__action" disabled={!canControl}
                        aria-label={state.loading ? t("servers.browser.stop") : t("servers.browser.reload")}
                        onClick={() => sendCommand(state.loading ? "stop" : "reload")}>
                    <Icon path={state.loading ? mdiClose : mdiRefresh} size={0.8} />
                </button>
                <div className="browser-toolbar__address">
                    <input ref={inputRef} value={address} spellCheck="false" readOnly={!canControl}
                           placeholder={t("servers.browser.addressPlaceholder")}
                           aria-label={t("servers.browser.address")}
                           onChange={(event) => setAddress(event.target.value)}
                           onFocus={(event) => {
                               focusedRef.current = true;
                               event.target.select();
                           }}
                           onBlur={() => {
                               focusedRef.current = false;
                               setAddress(state.uri);
                           }} />
                    {state.loading && <div className="browser-toolbar__progress" />}
                </div>
                <button type="button" className={`browser-toolbar__action${currentBookmark ? " browser-toolbar__action--active" : ""}`}
                        disabled={!canControl || !currentUri}
                        title={currentBookmark ? t("servers.browser.bookmarkRemove") : t("servers.browser.bookmarkAdd")}
                        aria-label={currentBookmark ? t("servers.browser.bookmarkRemove") : t("servers.browser.bookmarkAdd")}
                        onClick={toggleBookmark}>
                    <Icon path={currentBookmark ? mdiStar : mdiStarOutline} size={0.8} />
                </button>
                <button type="button" className={`browser-toolbar__action browser-toolbar__action--mode-${darkMode}`}
                        disabled={!canControl}
                        title={t(`servers.browser.darkMode.${darkMode}`)} aria-label={t(`servers.browser.darkMode.${darkMode}`)}
                        onClick={cycleDarkMode}>
                    <Icon path={darkMode === "light" ? mdiWeatherSunny : darkMode === "force" ? mdiThemeLightDark : mdiWeatherNight} size={0.8} />
                </button>
                <button type="button" className={`browser-toolbar__action${homepage && sameUrl(homepage, currentUri) ? " browser-toolbar__action--active" : ""}`}
                        disabled={!canControl || !currentUri}
                        title={t("servers.browser.setHomepage")} aria-label={t("servers.browser.setHomepage")}
                        onClick={setHomepage}>
                    <Icon path={mdiHomeEdit} size={0.8} />
                </button>
            </form>
            {(homepage || bookmarks.length > 0) && (
                <div className="browser-bookmarks" role="toolbar" aria-label={t("servers.browser.bookmarks")}>
                    {homepage && (
                        <button type="button" className="browser-bookmarks__item browser-bookmarks__item--home"
                                disabled={!canControl} title={homepage}
                                onClick={() => sendCommand(`navigate ${homepage}`)}>
                            <Icon path={mdiHome} size={0.65} />
                            <span>{t("servers.browser.homepage")}</span>
                        </button>
                    )}
                    {bookmarks.map((bookmark, index) => (
                        <div key={`${bookmark.url}-${index}`} {...dragHandlers(index)}
                             className={`browser-bookmarks__entry${dragFrom === index ? " browser-bookmarks__entry--dragging" : ""}${dragFrom !== null && dropAt === index && dropAt !== dragFrom && dropAt !== dragFrom + 1 ? " browser-bookmarks__entry--drop-before" : ""}${dragFrom !== null && dropAt === index + 1 && index === bookmarks.length - 1 && dropAt !== dragFrom + 1 ? " browser-bookmarks__entry--drop-after" : ""}`}>
                            <button type="button" className="browser-bookmarks__item" disabled={!canControl}
                                    title={`${bookmark.url}\n${t("servers.browser.bookmarkHint")}`}
                                    onClick={() => sendCommand(`navigate ${bookmark.url}`)}
                                    onContextMenu={(event) => {
                                        event.preventDefault();
                                        if (canControl) renameBookmark(bookmark);
                                    }}>
                                <span>{bookmark.name}</span>
                            </button>
                            <button type="button" className="browser-bookmarks__remove" disabled={!canControl}
                                    title={t("servers.browser.bookmarkRemove")} aria-label={t("servers.browser.bookmarkRemove")}
                                    onClick={() => removeBookmark(bookmark)}>
                                <Icon path={mdiClose} size={0.5} />
                            </button>
                        </div>
                    ))}
                </div>
            )}
            <div className="browser-renderer__view">
                <GuacamoleRenderer {...props} interceptPaste={false} sendScancodes={false}
                                   onClientReady={handleClientReady} markSessionConnected={handleConnected} />
            </div>
        </div>
    );
};

export default BrowserRenderer;
