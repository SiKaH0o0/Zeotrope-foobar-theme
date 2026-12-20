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
    author: "Jeluid",
    version: "2.0.0",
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
function setTooltip(text) {
    gTooltipUpdated = true;
    if (!gTooltip) {
        try { gTooltip = window.CreateTooltip("Segoe UI", 12, 0); } catch (e) { return; }
    }
    if (text) {
        if (gTooltip.Text !== text) gTooltip.Text = text;
        gTooltip.Activate();
    } else {
        gTooltip.Deactivate();
    }
}

// Settings menu opened from the sidebar's bottom-left gear icon (or empty-area right-click)
function openSettingsMenu(x, y) {
    const menu = window.CreatePopupMenu();

    menu.AppendMenuItem(0, 1, T("menuAddFolder"));
    menu.AppendMenuItem(0, 2, T("menuAddFiles"));
    menu.AppendMenuSeparator();

    // Favorites shortcut & playlist switcher
    const favCount = Favorites.keys.size;
    menu.AppendMenuItem(favCount > 0 ? 0 : 1, 3, `${T("menuFavoritesToPlaylist")} (${favCount})`);
    menu.AppendMenuItem(0, 4, T("menuNewPlaylist"));

    const plSub = window.CreatePopupMenu();
    const ap = plman.ActivePlaylist;
    for (let i = 0; i < plman.PlaylistCount; i++) {
        const pn = plman.GetPlaylistName(i) || `Playlist ${i + 1}`;
        plSub.AppendMenuItem(i === ap ? 8 : 0, 500 + i, `${pn}  (${plman.PlaylistItemCount(i)})`);
    }
    plSub.AppendTo(menu, 16, T("menuSwitchPlaylist"));

    menu.AppendMenuSeparator();
    menu.AppendMenuItem(0, 5, Theme.mode === "light" ? T("menuToDark") : T("menuToLight"));

    const seekSub = window.CreatePopupMenu();
    seekSub.AppendMenuItem(WaveformBar.style === "morph" ? 8 : 0, 200, T("seekMorph"));
    seekSub.AppendMenuItem(WaveformBar.style === "soundcloud" ? 8 : 0, 201, T("seekSoundCloud"));
    seekSub.AppendMenuItem(WaveformBar.style === "aimp" ? 8 : 0, 202, T("seekAimp"));
    seekSub.AppendMenuItem(WaveformBar.style === "capsule" ? 8 : 0, 203, T("seekCapsule"));
    seekSub.AppendMenuItem(WaveformBar.style === "thin" ? 8 : 0, 204, T("seekThin"));
    seekSub.AppendTo(menu, 16, T("menuSeekbar"));

    const zoomSub = window.CreatePopupMenu();
    zoomSub.AppendMenuItem(Theme.userZoom === 0.85 ? 8 : 0, 101, T("zoomCompact"));
    zoomSub.AppendMenuItem(Theme.userZoom === 1.0 ? 8 : 0, 102, T("zoomDefault"));
    zoomSub.AppendMenuItem(Theme.userZoom === 1.15 ? 8 : 0, 103, T("zoomLarge"));
    zoomSub.AppendMenuItem(Theme.userZoom === 1.3 ? 8 : 0, 104, T("zoomXL"));
    zoomSub.AppendTo(menu, 16, T("menuZoom"));

    const langSub = window.CreatePopupMenu();
    langSub.AppendMenuItem(Theme.lang === "zh" ? 8 : 0, 302, "简体中文");
    langSub.AppendMenuItem(Theme.lang === "en" ? 8 : 0, 301, "English");
    langSub.AppendTo(menu, 16, T("menuLang"));

    menu.AppendMenuItem(0, 6, T("menuRefresh"));
    if (Library.hiddenKeys.size > 0) {
        menu.AppendMenuItem(0, 14, `${T("menuRestoreHidden")} (${Library.hiddenKeys.size})`);
    }
    menu.AppendMenuSeparator();

    const isDui = (window.InstanceType === 1);
    if (isDui) {
        menu.AppendMenuItem(0, 11, T("menuToggleMainMenu"));
        menu.AppendMenuItem(0, 12, T("menuToggleStatusBar"));
    } else {
        menu.AppendMenuItem(0, 8, T("menuToggleToolbars"));
        menu.AppendMenuItem(0, 9, T("menuToggleStatusBar"));
        menu.AppendMenuItem(0, 10, T("menuToggleStatusPane"));
    }
    menu.AppendMenuItem(0, 7, T("menuPrefs"));
    menu.AppendMenuItem(0, 13, T("menuReload"));

    const idx = menu.TrackPopupMenu(x, y);
    if (idx >= 500 && idx < 500 + plman.PlaylistCount) {
        plman.ActivePlaylist = idx - 500;
        PlaylistView.scrollY = 0;
        window.Repaint();
        return;
    }
    switch (idx) {
        case 1: fb.RunMainMenuCommand("File/Add folder..."); break;
        case 2: fb.RunMainMenuCommand("File/Add files..."); break;
        case 3: {
            const favTracks = Library.allTracks.filter(t => Favorites.has(t.key));
            if (favTracks.length > 0) Library.replacePlaylistWithTracks(favTracks, 0);
            break;
        }
        case 4: {
            const np = plman.CreatePlaylist(plman.PlaylistCount, `Playlist ${plman.PlaylistCount + 1}`);
            if (np >= 0) plman.ActivePlaylist = np;
            break;
        }
        case 5: Theme.toggle(); window.Repaint(); break;
        case 6:
            ArtCache.clear();
            Lyrics.clear();
            Library.rebuild(true);
            PlaylistView.rebuild();
            ZoetropeView.syncTrack(fb.GetNowPlaying(), true);
            window.Repaint();
            break;
        case 7: fb.RunMainMenuCommand("File/Preferences"); break;
        case 8: fb.RunMainMenuCommand("View/Show toolbars"); break;
        case 9: fb.RunMainMenuCommand("View/Show status bar"); break;
        case 10: fb.RunMainMenuCommand("View/Show status pane"); break;
        case 11: try { if (fb.Window) fb.Window.MainMenuHidden = !fb.Window.MainMenuHidden; } catch (e) {} break;
        case 12: try { if (fb.Window) fb.Window.StatusBarHidden = !fb.Window.StatusBarHidden; } catch (e) {} break;
        case 13: window.Reload(); break;
        case 14: Library.restoreHidden(); PlaylistView.rebuild(); window.Repaint(); break;
        case 101: Theme.setUserZoom(0.85); window.Repaint(); break;
        case 102: Theme.setUserZoom(1.0); window.Repaint(); break;
        case 103: Theme.setUserZoom(1.15); window.Repaint(); break;
        case 104: Theme.setUserZoom(1.3); window.Repaint(); break;
        case 200: WaveformBar.setStyle("morph"); break;
        case 201: WaveformBar.setStyle("soundcloud"); break;
        case 202: WaveformBar.setStyle("aimp"); break;
        case 203: WaveformBar.setStyle("capsule"); break;
        case 204: WaveformBar.setStyle("thin"); break;
        case 301: Theme.setLang("en"); PlayerBar.updateNowPlaying(); window.Repaint(); break;
        case 302: Theme.setLang("zh"); PlayerBar.updateNowPlaying(); window.Repaint(); break;
    }
}

// Initialize modules
Theme.init();
Favorites.init();
Library.initHidden();
updateWindowSizeLimits();
WaveformBar.init();
Sidebar.init();
Library.rebuild();
PlaylistView.rebuild();
PlayerBar.updateNowPlaying();
ZoetropeView.syncTrack(fb.GetNowPlaying(), true);

// ---------------------------------------------------------------------------
// Painting
// ---------------------------------------------------------------------------

function on_paint(gr) {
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
    if (ContextMenu.active) {
        ContextMenu.onMouseDown(x, y);
        return;
    }
    if (WaveformBar.onMouseDown(x, y)) return;
    if (PlayerBar.onMouseDown(x, y)) return;
    if (ZoetropeView.isOpen()) {
        ZoetropeView.onMouseDown(x, y);
        return;
    }
    if (Sidebar.onMouseDown(x, y)) return;
    if (PlaylistView.onMouseDown(x, y)) return;
}

function on_mouse_lbtn_dblclk(x, y, mask) {
    if (ZoetropeView.isOpen()) {
        ZoetropeView.onDoubleClick(x, y);
        return;
    }
    if (Sidebar.onDoubleClick(x, y)) return;
    if (PlaylistView.onDoubleClick(x, y)) return;
}

function on_mouse_rbtn_up(x, y, mask) {
    // Preserve Shift + right-click for JSplitter native configuration menu.
    if (utils.IsKeyPressed(0x10)) return false;
    if (ContextMenu.active) ContextMenu.close();
    if (!ZoetropeView.isOpen()) {
        if (Sidebar.onRightClick(x, y)) return true;
        if (PlaylistView.onRightClick(x, y)) return true;
    }
    openSettingsMenu(x, y);
    return true;
}

function on_mouse_move(x, y, mask) {
    lastMouseX = x;
    lastMouseY = y;
    gTooltipUpdated = false;

    if (ContextMenu.active) {
        if (ContextMenu.onMouseMove(x, y)) window.Repaint();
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
    const c1 = WaveformBar.onMouseUp(x, y);
    const c2 = PlayerBar.onMouseUp();
    const c3 = Sidebar.onMouseUp();
    const c4 = PlaylistView.onMouseUp(x, y);
    if (c1 || c2 || c3 || c4) window.Repaint();
}

function on_mouse_leave() {
    setTooltip("");
    ContextMenu.hoverIdx = -1;
    WaveformBar.onMouseLeave();
    PlayerBar.hoverId = null;
    Sidebar.hoverTopBtn = null;
    Sidebar.hoverRowIdx = -1;
    Sidebar.hoverActionId = null;
    Sidebar.hoverSettings = false;
    PlaylistView.cancelDrag();
    PlaylistView.hoverTopId = null;
    PlaylistView.hoverPlIdx = -1;
    PlaylistView.hoverAction = null;
    ZoetropeView.hoverBtnId = null;
    ZoetropeView.hoverLyricIdx = -1;
    ZoetropeView.hoverInFrame = false;
    window.Repaint();
}

function on_mouse_wheel(step) {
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
    Sidebar.onChar(code);
}

function on_ime_start() {
    if (!Sidebar.searchOpen) return;
    Sidebar.imeActive = true;
    Sidebar.imeText = "";
    Sidebar.imeCursor = 0;
    window.RepaintRect(Sidebar.rect.x, Sidebar.rect.y, Sidebar.rect.w, S(48));
}

function on_ime_update(text, cursor) {
    if (!Sidebar.searchOpen) return;
    Sidebar.imeActive = true;
    Sidebar.imeText = text || "";
    Sidebar.imeCursor = Math.max(0, Math.min(Sidebar.imeText.length, cursor || 0));
    window.RepaintRect(Sidebar.rect.x, Sidebar.rect.y, Sidebar.rect.w, S(48));
}

function on_ime_end() {
    Sidebar.imeActive = false;
    Sidebar.imeText = "";
    Sidebar.imeCursor = 0;
    window.RepaintRect(Sidebar.rect.x, Sidebar.rect.y, Sidebar.rect.w, S(48));
}

function on_focus(isFocused) {
    if (!isFocused) {
        if (ContextMenu.active) ContextMenu.close();
        if (Sidebar.searchOpen && !Sidebar.searchText) Sidebar.closeSearch(false);
    }
}

// ---------------------------------------------------------------------------
// Album Art & Playback Callbacks
// ---------------------------------------------------------------------------

function on_get_album_art_done(handle, art_id, image, image_path) {
    if (ArtCache.onDone(handle, art_id, image)) {
        window.Repaint();
    }
}

function on_playback_new_track(handle) {
    PlayerBar.updateNowPlaying();
    ZoetropeView.syncTrack(handle, false);
    window.Repaint();
}

function on_playback_starting(cmd, is_paused) {
    window.Repaint();
}

function on_playback_pause(state) {
    window.Repaint();
}

function on_playback_stop(reason) {
    if (reason !== 2) {
        PlayerBar.updateNowPlaying();
        ZoetropeView.syncTrack(null, true);
        if (ZoetropeView.isOpen()) ZoetropeView.close();
    }
    window.Repaint();
}

function on_playback_time(time) {
    WaveformBar.repaintOverlay();
    ZoetropeView.onPlaybackTime();
}

function on_playback_seek(time) {
    WaveformBar.repaintOverlay();
    ZoetropeView.lastActiveLyric = -1;
    ZoetropeView.onPlaybackTime();
}

function on_volume_change(val) {
    window.RepaintRect(PlayerBar.rect.x, PlayerBar.rect.y, PlayerBar.rect.w, PlayerBar.rect.h);
}

function on_playback_order_changed(new_order_index) {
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

function on_library_items_added(handle_list) { scheduleLibraryRebuild(); }
function on_library_items_removed(handle_list) { scheduleLibraryRebuild(); }
function on_library_items_changed(handle_list) { scheduleLibraryRebuild(); }

function on_playlist_switch() {
    PlaylistView.rebuild();
    PlaylistView.scrollY = 0;
    window.Repaint();
}

function on_playlists_changed() {
    schedulePlaylistRebuild();
}

function on_playlist_items_added(playlistIndex) {
    if (playlistIndex === plman.ActivePlaylist) schedulePlaylistRebuild();
    else if (Library.usingPlaylistFallback) scheduleLibraryRebuild();
}

function on_playlist_items_removed(playlistIndex, new_count) {
    if (playlistIndex === plman.ActivePlaylist) {
        PlaylistView.cancelDrag();
        schedulePlaylistRebuild();
    } else if (Library.usingPlaylistFallback) {
        scheduleLibraryRebuild();
    }
}

function on_playlist_items_reordered(playlistIndex) {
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
    PlayerBar.updateNowPlaying();
    ZoetropeView.updateCurrentMeta(handle);
    window.RepaintRect(PlayerBar.rect.x, PlayerBar.rect.y, PlayerBar.rect.w, PlayerBar.rect.h);
    if (ZoetropeView.isOpen()) window.RepaintRect(ZoetropeView.rect.x, ZoetropeView.rect.y, ZoetropeView.rect.w, ZoetropeView.rect.h);
}

function on_script_unload() {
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
