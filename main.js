"use strict";

/**
 * Zeotrope (走马灯) v2 — Immersive single-panel theme for foobar2000 v2 (x64).
 *
 * Layout:
 *   - Left:   Collapsible minimalist Library sidebar (folders A-Z, single tracks below)
 *   - Center: Spacious current playlist (drag-to-reorder, hover heart & remove)
 *   - Bottom: Streaming-style player bar + morphing upward waveform seekbar on top edge
 *   - Overlay: Zoetrope song-detail view (74% cover frame / 26% synced lyrics,
 *              horizontal film-strip sliding transition between tracks)
 */

window.DefineScript("Zeotrope", {
    author: "meelo-shi",
    version: "2.2.0",
    features: { grab_focus: true, drag_n_drop: false }
});

include("theme.js");
include("library.js");
include("waveform.js");
include("ui_sidebar.js");
include("ui_playlist.js");
include("ui_player.js");
include("ui_zoetrope.js");
include("ui_menu.js");

// Compatibility self-check: show a readable notice instead of a red crash screen
// when loaded in an older JSplitter, SMP, JSP3, or 32-bit foobar2000 host.
const __ZEOTROPE_MISSING_APIS = [];
if (typeof fb === "undefined" || !fb.Window) __ZEOTROPE_MISSING_APIS.push("fb.Window");
if (typeof utils === "undefined" || typeof utils.GetWaveformAsync !== "function") __ZEOTROPE_MISSING_APIS.push("utils.GetWaveformAsync");
if (typeof plman === "undefined" || typeof plman.ReorderPlaylistItems !== "function") __ZEOTROPE_MISSING_APIS.push("plman.ReorderPlaylistItems");
if (typeof window === "undefined" || typeof window.SetImePosition !== "function") __ZEOTROPE_MISSING_APIS.push("window.SetImePosition");
const __ZEOTROPE_ENV_OK = (__ZEOTROPE_MISSING_APIS.length === 0);

let __compatTitleFont = null;
let __compatBodyFont = null;
function drawCompatNotice(gr) {
    const w = window.Width || 0;
    const h = window.Height || 0;
    if (w <= 0 || h <= 0) return;
    if (!__compatTitleFont) {
        try {
            const dpiScale = Math.max(1, (window.DPI || 96) / 96);
            __compatTitleFont = gdi.Font("Segoe UI", Math.round(18 * dpiScale), 1);
            __compatBodyFont = gdi.Font("Segoe UI", Math.round(12.5 * dpiScale), 0);
        } catch (e) {}
    }
    gr.FillSolidRect(0, 0, w, h, 0xFFF7F6F3);
    const pad = Math.min(48, Math.max(20, Math.floor(w * 0.06)));
    const boxW = Math.min(620, Math.max(240, w - pad * 2));
    const boxH = Math.min(260, Math.max(160, h - pad * 2));
    const bx = Math.floor((w - boxW) / 2);
    const by = Math.floor((h - boxH) / 2);
    gr.FillSolidRect(bx, by, boxW, boxH, 0xFFFFFFFF);
    gr.DrawRect(bx, by, boxW, boxH, 1, 0xFFE2DFD8);
    gr.FillSolidRect(bx, by, 4, boxH, 0xFFE88A2E);
    const tx = bx + 24;
    const tw = Math.max(120, boxW - 44);
    const missing = __ZEOTROPE_MISSING_APIS.join(", ");
    const flags = 0x00000000 | 0x00000010 | 0x00000800; // DT_LEFT | DT_WORDBREAK | DT_NOPREFIX
    if (__compatTitleFont) {
        gr.GdiDrawText("Zeotrope — Incompatible host", __compatTitleFont, 0xFF1F1F1E, tx, by + 24, tw, 36, flags);
    }
    if (__compatBodyFont) {
        const msg =
            "Zeotrope requires foobar2000 v2.x (x64) + foo_uie_jsplitter v4.4+.\n" +
            "当前运行环境缺少必要接口，请升级至 foobar2000 v2 (64 位) 与 JSplitter v4.4+。\n\n" +
            "Missing APIs: " + missing + "\n" +
            "Download: https://github.com/LUR-2022/JSplitter/releases\n" +
            "Tip: Right-click this panel to open host settings.";
        gr.GdiDrawText(msg, __compatBodyFont, 0xFF5A5650, tx, by + 68, tw, Math.max(80, boxH - 84), flags);
    }
}

window.DlgCode = 0x0004 | 0x0080 | 0x0001; // DLGC_WANTALLKEYS | DLGC_WANTCHARS | DLGC_WANTARROWS

const LAYOUT = {
    playerH: 82
};

function updateWindowSizeLimits() {
    try {
        if (!fb.Window) return;
        fb.Window.MinWidth = Math.max(480, S(760));
        fb.Window.MinHeight = Math.max(360, S(480));
        fb.Window.MinSize = true;
    } catch (e) {}
}

// Frameless window (keeps Win11 rounded corners, edge resize, and Snap Layouts).
try {
    if (fb.Window) {
        fb.Window.FrameStyle = 1; // FrameStyle.NoCaption
        if (window.InstanceType === 1) {
            fb.Window.MainMenuHidden = true;
            fb.Window.StatusBarHidden = true;
        }
    }
} catch (e) {}

// Shared native tooltip with per-move ownership so tooltips never linger across panels
let gTooltip = null;
let gTooltipUpdated = false;
function resetTooltip() {
    if (gTooltip) {
        try { gTooltip.Deactivate(); } catch (e) {}
        gTooltip = null;
    }
}
function setTooltip(text) {
    gTooltipUpdated = true;
    if (!gTooltip) {
        try {
            const fam = (typeof Theme !== "undefined" && typeof Theme.pickFontFamily === "function")
                ? Theme.pickFontFamily()
                : "Segoe UI";
            const sz = (typeof S === "function") ? Math.max(10, S(12)) : 12;
            gTooltip = window.CreateTooltip(fam, sz, 0);
        } catch (e) { return; }
    }
    if (text) {
        if (gTooltip.Text !== text) gTooltip.Text = text;
        gTooltip.Activate();
    } else {
        gTooltip.Deactivate();
    }
}

// Compact quick menu for right-clicking empty areas (keeps appearance/system prefs inside the top-right ⚙ menu)
function openQuickMenu(x, y) {
    const items = [
        { label: T("menuAddFolder"), icon: "folder", onClick: () => fb.RunMainMenuCommand("File/Add folder...") },
        { label: T("menuAddFiles"), icon: "music", onClick: () => fb.RunMainMenuCommand("File/Add files...") },
        { separator: true },
        {
            label: T("menuNewPlaylist"),
            icon: "plus",
            onClick: () => PlaylistView.createNewPlaylist()
        },
        {
            label: T("menuRefresh"),
            icon: "refresh",
            onClick: () => {
                ArtCache.clear();
                Lyrics.clear();
                Library.rebuild(true);
                PlaylistView.rebuild();
                ZoetropeView.syncTrack(fb.GetNowPlaying(), true);
                window.Repaint();
            }
        }
    ];
    if (Library.hiddenKeys.size > 0) {
        items.push({
            label: T("menuRestoreHidden"),
            icon: "restore",
            badge: String(Library.hiddenKeys.size),
            badgePill: true,
            onClick: () => {
                Library.restoreHidden();
                PlaylistView.rebuild();
                window.Repaint();
            }
        });
    }
    ContextMenu.open(x, y, items, { minW: 204 });
}

// Native foobar2000 main menu (File / Edit / View / Playback / Library / Help + Now Playing)
function openNativeMainMenu(x, y) {
    try {
        const base = window.CreatePopupMenu();
        const defs = [
            ["file", "File", 1, 200],
            ["edit", "Edit", 201, 200],
            ["View", "View", 401, 200],
            ["playback", "Playback", 601, 300],
            ["library", "Library", 901, 300],
            ["help", "Help", 1201, 100]
        ];
        const managers = defs.map(([initName, label, start, count]) => {
            const sub = window.CreatePopupMenu();
            const mgr = fb.CreateMainMenuManager();
            mgr.Init(initName);
            mgr.BuildMenu(sub, start, count);
            sub.AppendTo(base, 0, label);
            return { mgr, start, end: start + count };
        });

        let npMgr = null;
        if (fb.GetNowPlaying()) {
            base.AppendMenuSeparator();
            const npSub = window.CreatePopupMenu();
            npMgr = fb.CreateContextMenuManager();
            npMgr.InitNowPlaying();
            npMgr.BuildMenu(npSub, 1301);
            npSub.AppendTo(base, 0, "Now Playing");
        }

        const ret = base.TrackPopupMenu(x, y);
        if (ret <= 0) return;
        for (const m of managers) {
            if (ret >= m.start && ret < m.end) {
                m.mgr.ExecuteByID(ret - m.start);
                return;
            }
        }
        if (npMgr && ret >= 1301) {
            npMgr.ExecuteByID(ret - 1301);
        }
    } catch (e) {}
}

// Settings menu opened from the top-right ⚙ gear button (pure preferences, no quick-action duplication)
function openSettingsMenu(x, y, opts) {
    const widthOptions = [
        ["short", T("rowWidthShort")],
        ["medium", T("rowWidthMedium")],
        ["full", T("rowWidthFull")]
    ];
    const widthSub = widthOptions.map(([key, label]) => ({
        label,
        checked: (PlaylistView.rowWidthMode === key),
        onClick: () => PlaylistView.setRowWidthMode(key)
    }));
    const widthBadge = PlaylistView.rowWidthMode === "short"
        ? T("rowWidthBadgeShort")
        : (PlaylistView.rowWidthMode === "medium" ? T("rowWidthBadgeMedium") : T("rowWidthBadgeFull"));

    const heightOptions = [
        ["short", T("rowHeightShort")],
        ["medium", T("rowHeightMedium")],
        ["tall", T("rowHeightTall")]
    ];
    const heightSub = heightOptions.map(([key, label]) => ({
        label,
        checked: (PlaylistView.rowHeightMode === key),
        onClick: () => PlaylistView.setRowHeightMode(key)
    }));
    const heightBadge = PlaylistView.rowHeightMode === "short"
        ? T("rowHeightBadgeShort")
        : (PlaylistView.rowHeightMode === "tall" ? T("rowHeightBadgeTall") : T("rowHeightBadgeMedium"));

    const tagBadgeText = () => {
        const n = PlaylistView.getEnabledTagCount();
        return n === 0 ? T("tagCountOff") : T("tagCountFmt").replace("{n}", String(n));
    };
    const tagDefs = [
        ["codec", T("tagCodec")],
        ["bits", T("tagBits")],
        ["sampleRate", T("tagSampleRate")],
        ["bitrate", T("tagBitrate")],
        ["channels", T("tagChannels")],
        ["encoding", T("tagEncoding")],
        ["fileSize", T("tagFileSize")],
        ["year", T("tagYear")],
        ["genre", T("tagGenre")]
    ];
    let tagMenuItem = null;
    const tagToggleItems = tagDefs.map(([key, label]) => ({
        label,
        toggle: PlaylistView.isTagEnabled(key),
        keepOpen: true,
        onClick: (item) => {
            item.toggle = PlaylistView.toggleTag(key);
            if (tagMenuItem) tagMenuItem.badge = tagBadgeText();
            ContextMenu.repaintActive();
        }
    }));
    const syncTagToggles = () => {
        for (let i = 0; i < tagDefs.length; i++) {
            tagToggleItems[i].toggle = PlaylistView.isTagEnabled(tagDefs[i][0]);
        }
        if (tagMenuItem) tagMenuItem.badge = tagBadgeText();
        ContextMenu.repaintActive();
    };
    const tagSub = [
        ...tagToggleItems,
        { separator: true },
        { label: T("tagAllOn"), keepOpen: true, onClick: () => { PlaylistView.setAllTags(PlaylistView.TAG_KEYS); syncTagToggles(); } },
        { label: T("tagAllOff"), keepOpen: true, onClick: () => { PlaylistView.setAllTags([]); syncTagToggles(); } },
        { label: T("tagReset"), keepOpen: true, onClick: () => { PlaylistView.resetTags(); syncTagToggles(); } }
    ];

    const zoomLevels = [
        [0.85, T("zoomCompact")],
        [1.0, T("zoomDefault")],
        [1.15, T("zoomLarge")],
        [1.3, T("zoomXL")]
    ];
    const zoomSub = zoomLevels.map(([val, label]) => ({
        label,
        checked: (Math.abs(Theme.userZoom - val) < 0.01),
        onClick: () => { Theme.setUserZoom(val); window.Repaint(); }
    }));

    const langSub = [
        {
            label: "简体中文",
            checked: (Theme.lang === "zh"),
            onClick: () => { Theme.setLang("zh"); PlayerBar.updateNowPlaying(); PlaylistView.rebuild(); window.Repaint(); }
        },
        {
            label: "English",
            checked: (Theme.lang === "en"),
            onClick: () => { Theme.setLang("en"); PlayerBar.updateNowPlaying(); PlaylistView.rebuild(); window.Repaint(); }
        }
    ];

    const isDui = (window.InstanceType === 1);
    const barsSub = isDui ? [
        {
            label: T("barMainMenu"),
            onClick: () => { try { if (fb.Window) fb.Window.MainMenuHidden = !fb.Window.MainMenuHidden; } catch (e) {} }
        },
        {
            label: T("barStatusBar"),
            onClick: () => { try { if (fb.Window) fb.Window.StatusBarHidden = !fb.Window.StatusBarHidden; } catch (e) {} }
        }
    ] : [
        { label: T("barToolbars"), onClick: () => fb.RunMainMenuCommand("View/Show toolbars") },
        { label: T("barStatusBar"), onClick: () => fb.RunMainMenuCommand("View/Show status bar") },
        { label: T("barStatusPane"), onClick: () => fb.RunMainMenuCommand("View/Show status pane") }
    ];

    tagMenuItem = { label: T("menuTrackTags"), icon: "tag", badge: tagBadgeText(), submenu: tagSub };
    const isDark = (Theme.mode === "dark");
    const items = [
        {
            label: T("menuDarkMode"),
            icon: isDark ? "sun" : "moon",
            toggle: isDark,
            keepOpen: true,
            onClick: (item) => {
                Theme.toggle();
                const nowDark = (Theme.mode === "dark");
                item.toggle = nowDark;
                item.icon = nowDark ? "sun" : "moon";
                ContextMenu.repaintActive();
                window.Repaint();
            }
        },
        {
            label: T("menuWaveform"),
            icon: "wave",
            toggle: WaveformBar.waveEnabled,
            keepOpen: true,
            onClick: (item) => {
                WaveformBar.toggleWave();
                item.toggle = WaveformBar.waveEnabled;
                ContextMenu.repaintActive();
            }
        },
        { label: T("menuRowWidth"), icon: "width", badge: widthBadge, submenu: widthSub },
        { label: T("menuRowHeight"), icon: "height", badge: heightBadge, submenu: heightSub },
        tagMenuItem,
        { label: T("menuZoom"), icon: "scale", badge: `${Math.round(Theme.userZoom * 100)}%`, submenu: zoomSub },
        { label: T("menuLang"), icon: "globe", badge: Theme.lang === "zh" ? "中文" : "EN", submenu: langSub },
        { separator: true }
    ];

    if (Library.hiddenKeys.size > 0) {
        items.push({
            label: T("menuRestoreHidden"),
            icon: "restore",
            badge: String(Library.hiddenKeys.size),
            badgePill: true,
            onClick: () => {
                Library.restoreHidden();
                PlaylistView.rebuild();
                window.Repaint();
            }
        });
    }

    items.push(
        { label: T("menuNativeBars"), icon: "layout", submenu: barsSub },
        { label: T("menuMainMenu"), icon: "list", onClick: () => openNativeMainMenu(x, y) },
        { label: T("menuPrefs"), icon: "sliders", onClick: () => fb.RunMainMenuCommand("File/Preferences") },
        { label: T("menuReload"), icon: "restore", onClick: () => window.Reload() }
    );

    const menuOpts = Object.assign({ minW: 236 }, opts || {});
    ContextMenu.open(x, y, items, menuOpts);
}

// Initialize modules
if (__ZEOTROPE_ENV_OK) {
    Theme.init();
    Favorites.init();
    Library.initHidden();
    updateWindowSizeLimits();
    WaveformBar.init();
    Sidebar.init();
    PlaylistView.init();
    Library.rebuild();
    PlaylistView.rebuild();
    PlayerBar.updateNowPlaying();
    ZoetropeView.syncTrack(fb.GetNowPlaying(), true);
}

// ---------------------------------------------------------------------------
// Painting
// ---------------------------------------------------------------------------

function on_paint(gr) {
    if (!__ZEOTROPE_ENV_OK) {
        drawCompatNotice(gr);
        return;
    }
    const w = window.Width;
    const h = window.Height;
    if (w <= 0 || h <= 0) return;

    gr.SetTextRenderingHint(5); // ClearType

    const playerH = S(LAYOUT.playerH);
    const contentH = Math.max(0, h - playerH);
    const sideW = Math.min(Sidebar.getPixelWidth(), Math.floor(w * 0.48));

    // Only paint base shell when Zoetrope overlay isn't fully covering it
    if (ZoetropeView.openProgress < 0.999) {
        Sidebar.draw(gr, 0, 0, sideW, contentH);
        PlaylistView.draw(gr, sideW, 0, Math.max(0, w - sideW), contentH);
    }

    // Zoetrope (走马灯) immersive overlay above the bottom player bar
    if (ZoetropeView.openProgress > 0.005) {
        ZoetropeView.draw(gr, 0, 0, w, contentH);
    }

    // Bottom streaming player bar
    PlayerBar.draw(gr, 0, contentH, w, playerH);

    // Draw morphing waveform LAST over content, then any active floating context menu on top
    WaveformBar.draw(gr, 0, contentH, w);
    ContextMenu.draw(gr);
}

function on_size(w, h) {
    // JSplitter repaints automatically after on_size.
}

// ---------------------------------------------------------------------------
// Mouse & Keyboard Input
// ---------------------------------------------------------------------------

let lastMouseX = 0;
let lastMouseY = 0;

function on_mouse_lbtn_down(x, y, mask) {
    if (!__ZEOTROPE_ENV_OK) return;
    if (ContextMenu.active) {
        ContextMenu.onMouseDown(x, y);
        return;
    }
    if (WaveformBar.onMouseDown(x, y)) {
        if (Sidebar.searchOpen && !Sidebar.searchText) Sidebar.closeSearch(false);
        return;
    }
    if (PlayerBar.onMouseDown(x, y)) {
        if (Sidebar.searchOpen && !Sidebar.searchText) Sidebar.closeSearch(false);
        return;
    }
    if (ZoetropeView.isOpen()) {
        ZoetropeView.onMouseDown(x, y);
        return;
    }
    if (Sidebar.onMouseDown(x, y)) return;
    if (PlaylistView.onMouseDown(x, y)) return;
}

function on_mouse_lbtn_dblclk(x, y, mask) {
    if (!__ZEOTROPE_ENV_OK) return;
    // Windows turns rapid second clicks (<~500ms) into dblclk instead of lbtn_down.
    // Route active menus and icon/toggle buttons straight through onMouseDown so
    // closing Settings, collapsing/expanding the sidebar, and toggling controls feel instant.
    if (ContextMenu.active) {
        ContextMenu.onMouseDown(x, y);
        return;
    }
    if (PlayerBar.buttons.some(b => pointInRect(x, y, b)) ||
        (PlayerBar.coverInfoRect && pointInRect(x, y, PlayerBar.coverInfoRect))) {
        PlayerBar.onMouseDown(x, y);
        return;
    }
    if (ZoetropeView.isOpen()) {
        const hitZoeBtn = ZoetropeView.topButtons.some(b => pointInRect(x, y, b)) ||
            (ZoetropeView.prevArrowRect && pointInRect(x, y, ZoetropeView.prevArrowRect)) ||
            (ZoetropeView.nextArrowRect && pointInRect(x, y, ZoetropeView.nextArrowRect));
        if (hitZoeBtn) {
            ZoetropeView.onMouseDown(x, y);
            return;
        }
        ZoetropeView.onDoubleClick(x, y);
        return;
    }
    if (!Sidebar.collapsed && (
        (Sidebar.collapseBtnRect && pointInRect(x, y, Sidebar.collapseBtnRect)) ||
        (Sidebar.settingsBtnRect && pointInRect(x, y, Sidebar.settingsBtnRect)) ||
        (Sidebar.searchBtnRect && pointInRect(x, y, Sidebar.searchBtnRect)) ||
        (Sidebar.searchClearRect && pointInRect(x, y, Sidebar.searchClearRect)) ||
        Sidebar.rows.some(r => r.actions && r.actions.some(a => pointInRect(x, y, a)))
    )) {
        Sidebar.onMouseDown(x, y);
        return;
    }
    // Ignore rapid double-clicks on playlist tab close buttons so one fast click never deletes two playlists.
    if (PlaylistView.topButtons.some(b => b.id.indexOf("pl_close_") === 0 && pointInRect(x, y, b))) {
        return;
    }
    if (PlaylistView.topButtons.some(b => pointInRect(x, y, b)) ||
        PlaylistView.rows.some(r =>
            PlaylistView.hoverPlIdx === r.plIdx &&
            (pointInRect(x, y, r.heartRect) || pointInRect(x, y, r.removeRect))
        )) {
        PlaylistView.onMouseDown(x, y);
        return;
    }
    if (Sidebar.onDoubleClick(x, y)) return;
    if (PlaylistView.onDoubleClick(x, y)) return;
}

function on_mouse_rbtn_up(x, y, mask) {
    if (!__ZEOTROPE_ENV_OK) return false;
    // Preserve Shift + right-click for JSplitter native configuration menu.
    if (utils.IsKeyPressed(0x10)) return false;
    if (ContextMenu.active) ContextMenu.close();
    if (!ZoetropeView.isOpen()) {
        if (Sidebar.onRightClick(x, y)) return true;
        if (PlaylistView.onRightClick(x, y)) return true;
    }
    openQuickMenu(x, y);
    return true;
}

function on_mouse_move(x, y, mask) {
    if (!__ZEOTROPE_ENV_OK) return;
    lastMouseX = x;
    lastMouseY = y;
    gTooltipUpdated = false;

    if (ContextMenu.active) {
        if (ContextMenu.onMouseMove(x, y)) ContextMenu.repaintActive();
        return;
    }

    // During playlist drag-reordering, do not let edge motion trigger waveform or player hover.
    if (PlaylistView.dragCandidateIdx >= 0) {
        if (PlaylistView.onMouseMove(x, y)) window.Repaint();
        return;
    }

    const c1 = WaveformBar.onMouseMove(x, y);
    const c2 = PlayerBar.onMouseMove(x, y);
    let c3 = false;
    if (ZoetropeView.isOpen()) {
        c3 = ZoetropeView.onMouseMove(x, y);
    } else {
        const cs = Sidebar.onMouseMove(x, y);
        const cp = PlaylistView.onMouseMove(x, y);
        c3 = cs || cp;
    }
    if (!gTooltipUpdated && (c1 || c2 || c3)) {
        setTooltip("");
    }
    if (c1 || c2 || c3) window.Repaint();
}

function on_mouse_lbtn_up(x, y, mask) {
    if (!__ZEOTROPE_ENV_OK) return;
    const c1 = WaveformBar.onMouseUp(x, y);
    const c2 = PlayerBar.onMouseUp();
    const c3 = Sidebar.onMouseUp();
    const c4 = PlaylistView.onMouseUp(x, y);
    if (c1 || c2 || c3 || c4) window.Repaint();
}

function on_mouse_leave() {
    if (!__ZEOTROPE_ENV_OK) return;
    setTooltip("");
    ContextMenu.hoverIdx = -1;
    if (ContextMenu.sub) ContextMenu.sub.hoverIdx = -1;
    WaveformBar.onMouseLeave();
    PlayerBar.hoverId = null;
    Sidebar.hoverTopBtn = null;
    Sidebar.hoverRowIdx = -1;
    Sidebar.hoverActionId = null;
    Sidebar.hoverSettings = false;
    // Keep drag reordering and edge auto-scroll alive if the pointer briefly grazes the window edge.
    if (PlaylistView.dragCandidateIdx < 0 && !PlaylistView.dragging) {
        PlaylistView.hoverTopId = null;
        PlaylistView.hoverPlIdx = -1;
        PlaylistView.hoverAction = null;
        Sidebar.resizeCursorActive = false;
        window.SetCursor(32512);
    }
    ZoetropeView.hoverBtnId = null;
    ZoetropeView.hoverLyricIdx = -1;
    ZoetropeView.hoverInFrame = false;
    window.Repaint();
}

function on_mouse_wheel(step) {
    if (!__ZEOTROPE_ENV_OK) return;
    if (ContextMenu.active) {
        if (ContextMenu.onWheel(lastMouseX, lastMouseY, step)) ContextMenu.repaintActive();
        return;
    }
    if (PlayerBar.onWheel(lastMouseX, lastMouseY, step)) {
        window.Repaint();
        return;
    }
    if (ZoetropeView.isOpen()) {
        if (ZoetropeView.onWheel(lastMouseX, lastMouseY, step)) window.Repaint();
        return;
    }
    if (Sidebar.onWheel(lastMouseX, lastMouseY, step)) {
        window.Repaint();
        return;
    }
    if (PlaylistView.onWheel(lastMouseX, lastMouseY, step)) {
        window.Repaint();
        return;
    }
}

function on_key_down(vkey) {
    if (!__ZEOTROPE_ENV_OK) return;
    if (ContextMenu.active) {
        ContextMenu.onKeyDown(vkey);
        return;
    }
    // When the immersive Zoetrope overlay is open, let it own Esc / Left / Right and block Ctrl+F behind it.
    if (ZoetropeView.isOpen()) {
        if (ZoetropeView.onKeyDown(vkey)) return;
        if (vkey === 0x46 && utils.IsKeyPressed(0x11)) return;
        if (vkey === 0x20) {
            fb.PlayOrPause();
            window.Repaint();
        }
        return;
    }
    if (Sidebar.onKeyDown(vkey)) return;
    if (Sidebar.searchOpen) return;
    if (vkey === 0x20) { // Space
        fb.PlayOrPause();
        window.Repaint();
    }
}

function on_char(code) {
    if (!__ZEOTROPE_ENV_OK) return;
    Sidebar.onChar(code);
}

function on_ime_start() {
    if (!__ZEOTROPE_ENV_OK) return;
    if (!Sidebar.searchOpen) return;
    Sidebar.imeActive = true;
    Sidebar.imeText = "";
    Sidebar.imeCursor = 0;
    window.RepaintRect(Sidebar.rect.x, Sidebar.rect.y, Sidebar.rect.w, S(48));
}

function on_ime_update(text, cursor) {
    if (!__ZEOTROPE_ENV_OK) return;
    if (!Sidebar.searchOpen) return;
    Sidebar.imeActive = true;
    Sidebar.imeText = text || "";
    Sidebar.imeCursor = Math.max(0, Math.min(Sidebar.imeText.length, cursor || 0));
    window.RepaintRect(Sidebar.rect.x, Sidebar.rect.y, Sidebar.rect.w, S(48));
}

function on_ime_end() {
    if (!__ZEOTROPE_ENV_OK) return;
    Sidebar.imeActive = false;
    Sidebar.imeText = "";
    Sidebar.imeCursor = 0;
    window.RepaintRect(Sidebar.rect.x, Sidebar.rect.y, Sidebar.rect.w, S(48));
}

function on_focus(isFocused) {
    if (!__ZEOTROPE_ENV_OK) return;
    if (!isFocused) {
        if (ContextMenu.active) ContextMenu.close();
        // Reset IME composition state on focus loss in case on_ime_end never arrived.
        Sidebar.imeActive = false;
        Sidebar.imeText = "";
        Sidebar.imeCursor = 0;
        if (PlaylistView.dragCandidateIdx >= 0 || PlaylistView.dragging) PlaylistView.cancelDrag();
        if (Sidebar.searchOpen && !Sidebar.searchText) Sidebar.closeSearch(false);
        else if (Sidebar.searchOpen) window.RepaintRect(Sidebar.rect.x, Sidebar.rect.y, Sidebar.rect.w, S(48));
    }
}

// ---------------------------------------------------------------------------
// Album Art & Playback Callbacks
// ---------------------------------------------------------------------------

function on_get_album_art_done(handle, art_id, image, image_path) {
    if (!__ZEOTROPE_ENV_OK) return;
    if (ArtCache.onDone(handle, art_id, image)) {
        window.Repaint();
    }
}

function on_playback_new_track(handle) {
    if (!__ZEOTROPE_ENV_OK) return;
    PlayerBar.updateNowPlaying();
    ZoetropeView.syncTrack(handle, false);
    window.Repaint();
}

function on_playback_starting(cmd, is_paused) {
    if (!__ZEOTROPE_ENV_OK) return;
    window.Repaint();
}

function on_playback_pause(state) {
    if (!__ZEOTROPE_ENV_OK) return;
    window.Repaint();
}

function on_playback_stop(reason) {
    if (!__ZEOTROPE_ENV_OK) return;
    if (reason !== 2) {
        PlayerBar.updateNowPlaying();
        ZoetropeView.syncTrack(null, true);
        if (ZoetropeView.isOpen()) ZoetropeView.close();
    }
    window.Repaint();
}

function on_playback_time(time) {
    if (!__ZEOTROPE_ENV_OK) return;
    WaveformBar.repaintOverlay();
    ZoetropeView.onPlaybackTime();
}

function on_playback_seek(time) {
    if (!__ZEOTROPE_ENV_OK) return;
    WaveformBar.repaintOverlay();
    ZoetropeView.lastActiveLyric = -1;
    ZoetropeView.onPlaybackTime();
}

function on_volume_change(val) {
    if (!__ZEOTROPE_ENV_OK) return;
    window.RepaintRect(PlayerBar.rect.x, PlayerBar.rect.y, PlayerBar.rect.w, PlayerBar.rect.h);
}

function on_playback_order_changed(new_order_index) {
    if (!__ZEOTROPE_ENV_OK) return;
    window.RepaintRect(PlayerBar.rect.x, PlayerBar.rect.y, PlayerBar.rect.w, PlayerBar.rect.h);
}

// ---------------------------------------------------------------------------
// Library & Playlist Callbacks (debounced)
// ---------------------------------------------------------------------------

let libraryRebuildTimer = 0;
let playlistRebuildTimer = 0;

function scheduleLibraryRebuild() {
    if (libraryRebuildTimer) return;
    libraryRebuildTimer = setTimeout(() => {
        libraryRebuildTimer = 0;
        Library.rebuild();
        window.Repaint();
    }, 150);
}

function schedulePlaylistRebuild() {
    if (playlistRebuildTimer) return;
    playlistRebuildTimer = setTimeout(() => {
        playlistRebuildTimer = 0;
        PlaylistView.rebuild();
        if (Library.usingPlaylistFallback) Library.rebuild();
        window.Repaint();
    }, 80);
}

function on_library_items_added(handle_list) { if (!__ZEOTROPE_ENV_OK) return; scheduleLibraryRebuild(); }
function on_library_items_removed(handle_list) { if (!__ZEOTROPE_ENV_OK) return; scheduleLibraryRebuild(); }
function on_library_items_changed(handle_list) { if (!__ZEOTROPE_ENV_OK) return; scheduleLibraryRebuild(); }

function on_playlist_switch() {
    if (!__ZEOTROPE_ENV_OK) return;
    PlaylistView.rebuild();
    PlaylistView.scrollY = 0;
    window.Repaint();
}

function on_playlists_changed() {
    if (!__ZEOTROPE_ENV_OK) return;
    schedulePlaylistRebuild();
}

function on_playlist_items_added(playlistIndex) {
    if (!__ZEOTROPE_ENV_OK) return;
    if (playlistIndex === plman.ActivePlaylist) schedulePlaylistRebuild();
    else if (Library.usingPlaylistFallback) scheduleLibraryRebuild();
}

function on_playlist_items_removed(playlistIndex, new_count) {
    if (!__ZEOTROPE_ENV_OK) return;
    if (playlistIndex === plman.ActivePlaylist) {
        PlaylistView.cancelDrag();
        schedulePlaylistRebuild();
    } else if (Library.usingPlaylistFallback) {
        scheduleLibraryRebuild();
    }
}

function on_playlist_items_reordered(playlistIndex) {
    if (!__ZEOTROPE_ENV_OK) return;
    if (playlistIndex === plman.ActivePlaylist) schedulePlaylistRebuild();
}

function handleListContainsKey(handleList, key) {
    if (!handleList || !key) return false;
    try {
        for (let i = 0; i < handleList.Count; i++) {
            if (trackKeyOf(handleList[i]) === key) return true;
        }
    } catch (e) {}
    return false;
}

function on_metadb_changed(handle_list, fromhook) {
    if (!__ZEOTROPE_ENV_OK) return;
    const npKey = PlayerBar.nowPlaying.key;
    const affectsNowPlaying = !!(npKey && handleList && handleListContainsKey(handle_list, npKey));
    if (affectsNowPlaying) {
        PlayerBar.updateNowPlaying();
        ZoetropeView.updateCurrentMeta(fb.GetNowPlaying());
    }
    if (!fromhook) {
        if (affectsNowPlaying) {
            Lyrics.cache.delete(npKey);
            if (ZoetropeView.currentFrame && ZoetropeView.currentFrame.key === npKey) {
                ZoetropeView.currentFrame.lyrics = ZoetropeView.isOpen() ? Lyrics.get(ZoetropeView.currentFrame.handle) : null;
                ZoetropeView.lastActiveLyric = -1;
            }
        }
        scheduleLibraryRebuild();
        schedulePlaylistRebuild();
    } else if (affectsNowPlaying) {
        window.RepaintRect(PlayerBar.rect.x, PlayerBar.rect.y, PlayerBar.rect.w, PlayerBar.rect.h);
        if (ZoetropeView.isOpen()) window.RepaintRect(ZoetropeView.rect.x, ZoetropeView.rect.y, ZoetropeView.rect.w, ZoetropeView.rect.h);
    }
}

function on_playback_edited(handle) {
    if (!__ZEOTROPE_ENV_OK) return;
    PlayerBar.updateNowPlaying();
    ZoetropeView.updateCurrentMeta(handle);
    window.RepaintRect(PlayerBar.rect.x, PlayerBar.rect.y, PlayerBar.rect.w, PlayerBar.rect.h);
    if (ZoetropeView.isOpen()) window.RepaintRect(ZoetropeView.rect.x, ZoetropeView.rect.y, ZoetropeView.rect.w, ZoetropeView.rect.h);
}

function on_script_unload() {
    if (!__ZEOTROPE_ENV_OK) return;
    if (libraryRebuildTimer) { clearTimeout(libraryRebuildTimer); libraryRebuildTimer = 0; }
    if (playlistRebuildTimer) { clearTimeout(playlistRebuildTimer); playlistRebuildTimer = 0; }
    PlaylistView.stopAutoScroll();
    Sidebar.stopCaret();
    Sidebar.stopSearchTimer();
    WaveformBar.stopTimer();
    WaveformBar.stopHoverDelay();
    WaveformBar.stopAnimTimer();
    ZoetropeView.stopTimers();
    ContextMenu.stopAnim();
}
