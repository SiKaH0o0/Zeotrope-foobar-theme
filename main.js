"use strict";

/**
 * Zeotrope entry point for foobar2000 (JSplitter v4.4+, x64).
 *
 * Loads the UI modules, applies the frameless window style, and forwards
 * JSplitter callbacks to the view objects. Rendering lives in theme.js and
 * the ui_*.js modules.
 */

window.DefineScript("Zeotrope", {
    author: "Jeluid",
    version: "1.0.0",
    features: { grab_focus: true, drag_n_drop: false }
});

// Includes resolve relative to this file, so the theme folder can live anywhere.
include("theme.js");
include("library.js");
include("waveform.js");
include("ui_header.js");
include("ui_body.js");
include("ui_bottom.js");

// Receive keyboard and IME input for the quick-search box.
window.DlgCode = 0x0004 | 0x0080 | 0x0001; // DLGC_WANTALLKEYS | DLGC_WANTCHARS | DLGC_WANTARROWS

// Layout heights in logical 96-DPI pixels. S() converts them to screen pixels.
const LAYOUT = {
    headerH: 112,
    ctrlH: 58,
    bottomH: 34
};

// Keep the three-column layout usable at small window sizes.
function updateWindowSizeLimits() {
    try {
        if (!fb.Window) return;
        fb.Window.MinWidth = Math.max(480, S(760));
        fb.Window.MinHeight = Math.max(360, S(460));
        fb.Window.MinSize = true;
    } catch (e) {}
}

// Hide the native title bar while keeping Windows 11 resize and Snap Layouts.
try {
    if (fb.Window) {
        fb.Window.FrameStyle = 1; // FrameStyle.NoCaption
        // Default UI exposes these flags directly; Columns UI uses Zeotrope.fcl.
        if (window.InstanceType === 1) {
            fb.Window.MainMenuHidden = true;
            fb.Window.StatusBarHidden = true;
        }
    }
} catch (e) {}

// Initialize state once before the first paint.
Theme.init();
updateWindowSizeLimits();
WaveformBar.init();
BodyView.init();
Library.rebuild();
PlaylistState.rebuild();
HeaderBar.updateNowPlaying();

// ---------------------------------------------------------------------------
// Painting and layout
// ---------------------------------------------------------------------------

function on_paint(gr) {
    const w = window.Width;
    const h = window.Height;
    if (w <= 0 || h <= 0) return;

    gr.SetTextRenderingHint(5); // ClearType

    const headerH = S(LAYOUT.headerH);
    const ctrlH = S(LAYOUT.ctrlH);
    const bottomH = S(LAYOUT.bottomH);
    const bodyY = headerH + ctrlH;
    const bodyH = Math.max(0, h - bodyY - bottomH);

    HeaderBar.draw(gr, 0, 0, w, headerH, ctrlH);
    BodyView.draw(gr, 0, bodyY, w, bodyH);
    BottomBar.draw(gr, 0, h - bottomH, w, bottomH);
    // Draw the waveform last: it expands upward over the header.
    const ws = HeaderBar.waveSlotRect;
    if (ws.w >= S(170)) {
        WaveformBar.draw(gr, ws.x, ws.y, ws.w, ws.h);
    } else {
        WaveformBar.rect = { x: ws.x, y: ws.y, w: 0, h: ws.h };
    }
}

function on_size(w, h) {
    // JSplitter repaints after on_size, so no window.Repaint() call is needed here.
}

// ---------------------------------------------------------------------------
// Mouse input
// ---------------------------------------------------------------------------

function on_mouse_lbtn_down(x, y, mask) {
    if (BottomBar.onMouseDown(x, y)) return;
    if (WaveformBar.onMouseDown(x, y)) return;
    if (HeaderBar.onMouseDown(x, y)) return;
    if (BodyView.onMouseDown(x, y)) return;
}

function on_mouse_lbtn_dblclk(x, y, mask) {
    if (HeaderBar.onDoubleClick(x, y)) return;
    if (BodyView.onDoubleClick(x, y)) return;
}

function on_mouse_rbtn_up(x, y, mask) {
    // Leave Shift + right-click to JSplitter everywhere for its panel settings.
    if (utils.IsKeyPressed(0x10)) return false;
    if (BodyView.onRightClick(x, y)) return true;
    HeaderBar.openAppMenu(x, y);
    return true;
}

let lastMouseX = 0;
let lastMouseY = 0;

function on_mouse_move(x, y, mask) {
    lastMouseX = x;
    lastMouseY = y;
    const c1 = HeaderBar.onMouseMove(x, y);
    const c2 = WaveformBar.onMouseMove(x, y);
    const c3 = BodyView.onMouseMove(x, y);
    BottomBar.onMouseMove(x, y);
    if (c1 || c2 || c3) window.Repaint();
}

function on_mouse_lbtn_up(x, y, mask) {
    const c1 = HeaderBar.onMouseUp();
    const c2 = WaveformBar.onMouseUp(x, y);
    const c3 = BodyView.onMouseUp();
    if (c1 || c2 || c3) window.Repaint();
}

function on_mouse_leave() {
    HeaderBar.hoverId = null;
    HeaderBar.updateTooltip("");
    WaveformBar.onMouseLeave();
    BodyView.hoverLeftIdx = -1;
    BodyView.hoverAlbumKey = null;
    BodyView.hoverDrawerTrack = -1;
    BodyView.hoverSort = null;
    BodyView.hoverPlTab = -1;
    PlaylistState.hoverIndex = -1;
    window.Repaint();
}

function on_mouse_wheel(step) {
    // Wheel events carry no coordinates, so reuse the last mouse position.
    if (HeaderBar.onWheel(lastMouseX, lastMouseY, step)) {
        window.Repaint();
        return;
    }
    if (BodyView.onWheel(lastMouseX, lastMouseY, step)) {
        window.Repaint();
        return;
    }
}

// ---------------------------------------------------------------------------
// Keyboard, focus, and IME
// ---------------------------------------------------------------------------

function on_key_down(vkey) {
    // Let the quick-search box consume keys first.
    if (BottomBar.onKeyDown(vkey)) return;
    // While editing search, never let Space fall through to playback.
    if (BottomBar.active) return;
    if (vkey === 0x20) { // Space
        fb.PlayOrPause();
        window.Repaint();
    }
}

function on_char(code) {
    BottomBar.onChar(code);
}

function on_ime_start() {
    if (!BottomBar.active) return;
    // Repaint only the bottom bar while IME composition text changes.
    BottomBar.imeActive = true;
    BottomBar.imeText = "";
    BottomBar.imeCursor = 0;
    window.RepaintRect(BottomBar.rect.x, BottomBar.rect.y, BottomBar.rect.w, BottomBar.rect.h);
}

function on_ime_update(text, cursor) {
    if (!BottomBar.active) return;
    BottomBar.imeActive = true;
    BottomBar.imeText = text || "";
    BottomBar.imeCursor = Math.max(0, Math.min(BottomBar.imeText.length, cursor || 0));
    window.RepaintRect(BottomBar.rect.x, BottomBar.rect.y, BottomBar.rect.w, BottomBar.rect.h);
}

function on_ime_end() {
    BottomBar.imeActive = false;
    BottomBar.imeText = "";
    BottomBar.imeCursor = 0;
    window.RepaintRect(BottomBar.rect.x, BottomBar.rect.y, BottomBar.rect.w, BottomBar.rect.h);
}

function on_focus(isFocused) {
    if (!isFocused && BottomBar.active) {
        BottomBar.setFocus(false);
    }
}

// ---------------------------------------------------------------------------
// Album art
// ---------------------------------------------------------------------------

// Receives the cover requested by ArtCache.get().
function on_get_album_art_done(handle, art_id, image, image_path) {
    if (ArtCache.onDone(handle, art_id, image)) {
        window.Repaint();
    }
}

// ---------------------------------------------------------------------------
// Playback
// ---------------------------------------------------------------------------

function on_playback_new_track(handle) {
    HeaderBar.updateNowPlaying();
    window.Repaint();
}

function on_playback_starting(cmd, is_paused) {
    window.Repaint();
}

function on_playback_pause(state) {
    window.Repaint();
}

function on_playback_stop(reason) {
    if (reason !== 2) { // A reason of 2 means another track is starting.
        HeaderBar.updateNowPlaying();
    }
    window.Repaint();
}

function on_playback_time(time) {
    WaveformBar.repaintOverlay();
}

function on_playback_seek(time) {
    WaveformBar.repaintOverlay();
}

// These callbacks only affect controls in the header.
function on_volume_change(val) {
    window.RepaintRect(HeaderBar.ctrlRect.x, HeaderBar.ctrlRect.y, HeaderBar.ctrlRect.w, HeaderBar.ctrlRect.h);
}

function on_playback_order_changed(new_order_index) {
    window.RepaintRect(HeaderBar.ctrlRect.x, HeaderBar.ctrlRect.y, HeaderBar.ctrlRect.w, HeaderBar.ctrlRect.h);
}

function on_playlist_stop_after_current_changed(state) {
    window.RepaintRect(HeaderBar.ctrlRect.x, HeaderBar.ctrlRect.y, HeaderBar.ctrlRect.w, HeaderBar.ctrlRect.h);
}

// ---------------------------------------------------------------------------
// Library and playlists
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
        PlaylistState.rebuild();
        if (Library.usingPlaylistFallback) Library.rebuild();
        window.Repaint();
    }, 80);
}

function on_library_items_added(handle_list) {
    scheduleLibraryRebuild();
}

function on_library_items_removed(handle_list) {
    scheduleLibraryRebuild();
}

function on_library_items_changed(handle_list) {
    scheduleLibraryRebuild();
}

function on_playlist_switch() {
    PlaylistState.rebuild();
    // The cover grid mirrors the active playlist when it is the data source.
    if (Library.usingPlaylistFallback) Library.rebuild();
    PlaylistState.selectedIndex = -1;
    PlaylistState.hoverIndex = -1;
    BodyView.rightScroll = 0;
    window.Repaint();
}

function on_playlists_changed() {
    schedulePlaylistRebuild();
}

function on_playlist_items_added(playlistIndex) {
    if (playlistIndex === plman.ActivePlaylist) {
        schedulePlaylistRebuild();
    }
}

function on_playlist_items_removed(playlistIndex, new_count) {
    if (playlistIndex === plman.ActivePlaylist) {
        schedulePlaylistRebuild();
    }
}

function on_playlist_items_reordered(playlistIndex) {
    if (playlistIndex === plman.ActivePlaylist) {
        schedulePlaylistRebuild();
    }
}

function on_metadb_changed(handle_list, fromhook) {
    // Refresh now-playing immediately; skip full library rebuilds for hook/stats-only updates.
    HeaderBar.updateNowPlaying();
    if (!fromhook) {
        scheduleLibraryRebuild();
        schedulePlaylistRebuild();
    } else {
        window.RepaintRect(HeaderBar.rect.x, HeaderBar.rect.y, HeaderBar.rect.w, HeaderBar.rect.h);
    }
}

function on_playback_edited(handle) {
    // Avoid rebuilding the entire library index on live stream/metadata edits.
    HeaderBar.updateNowPlaying();
    window.RepaintRect(HeaderBar.rect.x, HeaderBar.rect.y, HeaderBar.rect.w, HeaderBar.rect.h);
}

// ---------------------------------------------------------------------------
// Unload
// ---------------------------------------------------------------------------

function on_script_unload() {
    if (libraryRebuildTimer) {
        clearTimeout(libraryRebuildTimer);
        libraryRebuildTimer = 0;
    }
    if (playlistRebuildTimer) {
        clearTimeout(playlistRebuildTimer);
        playlistRebuildTimer = 0;
    }
    WaveformBar.stopTimer();
    WaveformBar.stopHoverDelay();
    WaveformBar.stopAnimTimer();
    BottomBar.stopSearchTimer();
    BottomBar.stopCaret();
}
