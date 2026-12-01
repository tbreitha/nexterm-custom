import "./styles.sass";
import { mdiCog, mdiLogout, mdiStarOutline, mdiLifebuoy, mdiServerNetwork, mdiPlus, mdiClose, mdiWeatherSunny, mdiWeatherNight, mdiThemeLightDark, mdiWeb, mdiServer, mdiChartBox, mdiCodeBraces, mdiShieldCheck, mdiChevronDoubleLeft, mdiChevronDoubleRight } from "@mdi/js";
import Icon from "@mdi/react";
import { useLocation, useNavigate } from "react-router-dom";
import { useContext, useState, useRef, useEffect } from "react";
import { UserContext } from "@/common/contexts/UserContext.jsx";
import { ActionConfirmDialog } from "@/common/components/ActionConfirmDialog/ActionConfirmDialog.jsx";
import SupportDialog from "@/common/components/SupportDialog";
import Tooltip from "@/common/components/Tooltip";
import LetterAvatar from "@/common/components/LetterAvatar";
import { useTranslation } from "react-i18next";
import { SettingsDialog } from "@/common/components/SettingsDialog/SettingsDialog.jsx";
import { getSidebarNavigation } from "@/common/utils/navigationConfig.jsx";
import { GITHUB_URL } from "@/App.jsx";
import { openExternalUrl } from "@/common/utils/TauriUtil.js";
import { usePreferences } from "@/common/contexts/PreferencesContext.jsx";
import { getServers, getActiveServerId, getServerDisplayName, switchServer, removeServer } from "@/common/utils/ConnectorServers.js";
import { getAvatarLabel } from "@/common/utils/avatar.js";
import { formatDemoTime, isDemoGuest, useDemoCountdown } from "@/common/utils/demo.js";

// eigene Erweiterung: Versionsanzeige unter dem Benutzer (Werte kommen beim Bauen aus custom/VERSION)
const CUSTOM_VERSION = import.meta.env.VITE_CUSTOM_VERSION || "dev";
const CUSTOM_VERSION_INFO = ["nexterm-custom V" + CUSTOM_VERSION,
    import.meta.env.VITE_NEXTERM_BASE ? "Basis: Nexterm " + import.meta.env.VITE_NEXTERM_BASE : null,
    import.meta.env.VITE_CUSTOM_REV ? "Stand: " + import.meta.env.VITE_CUSTOM_REV : null].filter(Boolean).join(" · ");

// eigene Erweiterung: gefuellte Symbole fuer die farbigen Menuekacheln
const NAV_ICONS = { servers: mdiServer, monitoring: mdiChartBox, snippets: mdiCodeBraces, audit: mdiShieldCheck };

export const Sidebar = ({ onToggleCollapse, collapsed = false }) => {
    const { t } = useTranslation();
    const location = useLocation();
    const navigate = useNavigate();
    const { logout, isConnectorMode, user, setAddingServer, hasPermission } = useContext(UserContext);
    const { themeMode, setTheme } = usePreferences();
    // eigene Erweiterung: schneller Umschalter Automatisch -> Hell -> Dunkel
    const THEME_CYCLE = { auto: "light", light: "dark", dark: "auto", oled: "auto" };
    const themeIcon = themeMode === "light" ? mdiWeatherSunny : (themeMode === "dark" || themeMode === "oled") ? mdiWeatherNight : mdiThemeLightDark;
    const themeLabel = t(`common.sidebar.themeMode.${themeMode === "oled" ? "dark" : themeMode}`);
    const cycleTheme = () => setTheme(THEME_CYCLE[themeMode] || "auto");
    // eigene Erweiterung: Browser-Knopf – oeffnet auf der Server-Seite eine Browser-Sitzung
    const openBrowserTab = () => {
        window.__nextermOpenBrowser = true;
        if (!location.pathname.startsWith("/servers")) navigate("/servers");
        window.dispatchEvent(new CustomEvent("nexterm-open-browser"));
    };
    const [settingsDialogOpen, setSettingsDialogOpen] = useState(false);
    const [settingsTab, setSettingsTab] = useState("account");
    const [logoutDialogOpen, setLogoutDialogOpen] = useState(false);
    const [removeServerDialogOpen, setRemoveServerDialogOpen] = useState(false);
    const [serverToRemove, setServerToRemove] = useState(null);
    const [supportDialogOpen, setSupportDialogOpen] = useState(false);
    const [userMenuOpen, setUserMenuOpen] = useState(false);
    const hoverTimeoutRef = useRef(null);

    const servers = isConnectorMode ? getServers() : [];
    const activeServerId = isConnectorMode ? getActiveServerId() : null;

    const handleMouseEnter = () => { clearTimeout(hoverTimeoutRef.current); setUserMenuOpen(true); };
    const handleMouseLeave = () => { hoverTimeoutRef.current = setTimeout(() => setUserMenuOpen(false), 150); };

    useEffect(() => () => clearTimeout(hoverTimeoutRef.current), []);
    useEffect(() => {
        const handleOpenSettings = event => { setSettingsTab(event.detail?.tab || "account"); setSettingsDialogOpen(true); };
        window.addEventListener("openSettings", handleOpenSettings);
        return () => window.removeEventListener("openSettings", handleOpenSettings);
    }, []);

    const demoGuest = isDemoGuest(user);
    const demoMinutes = useDemoCountdown(user?.demoExpiresAt);

    const navigation = getSidebarNavigation(t).filter(item => !item.permission || hasPermission(item.permission));

    return (<>
        <div className="sidebar">
            <ActionConfirmDialog open={logoutDialogOpen} setOpen={setLogoutDialogOpen} onConfirm={logout}
                                 text={demoGuest ? t('common.demo.endConfirmText') : t('common.sidebar.logoutConfirmText', { username: user?.username })} />
            {isConnectorMode && <ActionConfirmDialog open={removeServerDialogOpen} setOpen={setRemoveServerDialogOpen}
                text={t('common.serverSwitcher.removeConfirmText', { server: serverToRemove ? getServerDisplayName(serverToRemove) : '' })}
                onConfirm={() => {
                    if (!serverToRemove) return;
                    if (serverToRemove.id === activeServerId) logout();
                    else { removeServer(serverToRemove.id); setServerToRemove(null); }
                }} />}
            <div className="sidebar-top">
                <Tooltip text={t('common.sidebar.collapseTitle')}>
                    {/* eigene Erweiterung: Kachel im Stil der Navigation statt Nexterm-Logo */}
                    <div role="button" tabIndex={0} aria-label={t('common.sidebar.collapseTitle')} aria-expanded={!collapsed}
                         className="sidebar-logo sidebar-collapse-toggle" onClick={onToggleCollapse}
                         onKeyDown={e => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); onToggleCollapse?.(); } }}>
                        <Icon path={collapsed ? mdiChevronDoubleRight : mdiChevronDoubleLeft} />
                    </div>
                </Tooltip>
                <div className="sidebar-divider" />
                <nav>
                    {navigation.map((item, i) => {
                        const active = location.pathname.startsWith(item.path);
                        return (
                            <Tooltip key={i} text={item.title}>
                                <div role="link" tabIndex={0} aria-current={active ? "page" : undefined}
                                     onClick={() => navigate(item.path)}
                                     onKeyDown={e => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); navigate(item.path); } }}
                                     className={`nav-item nav-${item.key}${active ? " nav-item-active" : ""}`}>
                                    <Icon path={NAV_ICONS[item.key] || item.icon} />
                                </div>
                            </Tooltip>
                        );
                    })}
                    <Tooltip text={t('common.sidebar.openBrowser')}>
                        <div role="button" tabIndex={0} aria-label={t('common.sidebar.openBrowser')} className="nav-item nav-browser"
                             onClick={openBrowserTab}
                             onKeyDown={e => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); openBrowserTab(); } }}>
                            <Icon path={mdiWeb} />
                        </div>
                    </Tooltip>
                </nav>
            </div>
            <div className="sidebar-bottom">
                <Tooltip text={themeLabel}>
                    <div role="button" tabIndex={0} aria-label={themeLabel} className={`theme-toggle theme-toggle-${themeMode === "oled" ? "dark" : themeMode}`}
                         onClick={cycleTheme}
                         onKeyDown={e => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); cycleTheme(); } }}>
                        <Icon path={themeIcon} />
                    </div>
                </Tooltip>
                <div className="user-account-area" onMouseEnter={handleMouseEnter} onMouseLeave={handleMouseLeave}>
                    <Tooltip text={user?.username || t('common.sidebar.account')} disabled={userMenuOpen}>
                        <div className={`user-btn ${userMenuOpen ? 'active' : ''}`} tabIndex={0} role="button" aria-haspopup="menu" aria-expanded={userMenuOpen}
                             onFocus={handleMouseEnter} onClick={() => setUserMenuOpen(open => !open)}>
                            <LetterAvatar user={user} size="md" showTooltip={false} />
                        </div>
                    </Tooltip>
                    <div className={`user-menu ${userMenuOpen ? 'open' : ''}`}>
                        <div className="user-menu-header">
                            <LetterAvatar user={user} size="md" showTooltip={false} />
                            <div className="user-info">
                                <span className="user-name">{getAvatarLabel(user, t('common.sidebar.account'))}</span>
                                <span className="user-username">
                                    {demoGuest ? t('common.demo.timeLeft', { time: formatDemoTime(demoMinutes, t) }) : `@${user?.username}`}
                                </span>
                            </div>
                        </div>
                        {isConnectorMode && servers.length > 0 && (<>
                            <div className="user-menu-separator" />
                            <div className="user-menu-section-label">{t('common.serverSwitcher.title')}</div>
                            {servers.map(server => (
                                <div key={server.id} className={`user-menu-item server-item ${server.id === activeServerId ? 'active' : ''}`}
                                     onClick={() => { if (server.id !== activeServerId) { setUserMenuOpen(false); switchServer(server.id); } }}>
                                    <Icon path={mdiServerNetwork} className="menu-icon" />
                                    <span className="menu-label">{getServerDisplayName(server)}</span>
                                    <button className="server-remove-btn" onClick={(e) => { e.stopPropagation(); setServerToRemove(server); setRemoveServerDialogOpen(true); }}>
                                        <Icon path={mdiClose} size={0.55} />
                                    </button>
                                </div>
                            ))}
                            <div className="user-menu-item add-server" onClick={() => { setUserMenuOpen(false); setAddingServer(true); }}>
                                <Icon path={mdiPlus} className="menu-icon" />
                                <span className="menu-label">{t('common.serverSwitcher.addServer')}</span>
                            </div>
                        </>)}
                        <div className="user-menu-separator" />
                        <div className={`user-menu-item ${settingsDialogOpen ? 'active' : ''}`} onClick={() => { setSettingsDialogOpen(true); setUserMenuOpen(false); }}>
                            <Icon path={mdiCog} className="menu-icon" /><span className="menu-label">{t('common.sidebar.settings')}</span>
                        </div>
                        <div className="user-menu-separator" />
                        <div className="user-menu-item star" onClick={() => { openExternalUrl(GITHUB_URL); setUserMenuOpen(false); }}>
                            <Icon path={mdiStarOutline} className="menu-icon" /><span className="menu-label">{t('common.sidebar.starOnGitHub')}</span>
                        </div>
                        <div className={`user-menu-item support ${supportDialogOpen ? 'active' : ''}`} onClick={() => { setSupportDialogOpen(true); setUserMenuOpen(false); }}>
                            <Icon path={mdiLifebuoy} className="menu-icon" /><span className="menu-label">{t('common.sidebar.support')}</span>
                        </div>
                        <div className="user-menu-separator" />
                        <div className="user-menu-item danger" onClick={() => { setLogoutDialogOpen(true); setUserMenuOpen(false); }}>
                            <Icon path={mdiLogout} className="menu-icon" /><span className="menu-label">{demoGuest ? t('common.demo.end') : t('common.sidebar.logout')}</span>
                        </div>
                    </div>
                </div>
                <Tooltip text={CUSTOM_VERSION_INFO}>
                    <div className="custom-version" aria-label={CUSTOM_VERSION_INFO}>V{CUSTOM_VERSION}</div>
                </Tooltip>
            </div>
        </div>
        <SettingsDialog open={settingsDialogOpen} onClose={() => setSettingsDialogOpen(false)} initialTab={settingsTab} />
        <SupportDialog open={supportDialogOpen} onClose={() => setSupportDialogOpen(false)} />
    </>);
};