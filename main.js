"use strict";

// ============================================================================
// Amber Studio for foobar2000 (JSplitter v4.4+ x64)
// AIMP-inspired Light/Warm-Orange UI + MusicBee-inspired Dark Mode & Drawer
// ============================================================================

window.DefineScript("Amber Studio", {
    author: "Antigravity Custom UI",
    version: "1.0.0",
    features: { grab_focus: true, drag_n_drop: false }
});

// Relative includes resolve from main.js's own directory, so users can clone/place the theme anywhere
include("theme.js");
include("library.js");
include("waveform.js");
include("ui_header.js");
include("ui_body.js");
include("ui_bottom.js");

// Enable keyboard & IME events for Quick Search
window.DlgCode = 0x0004 | 0x0080; // DLGC_WANTALLKEYS | DLGC_WANTCHARS

const LAYOUT = {
    headerH: 112,
    ctrlH: 58,
    bottomH: 34
};

// Frameless window (hide native Windows titlebar while keeping Win11 resize & snap)
try {
    if (fb.Window) {
        fb.Window.FrameStyle = 1; // FrameStyle.NoCaption
        // For Default UI (InstanceType === 1), hide native menu & status bar via fb.Window directly
        if (window.InstanceType === 1) {
            fb.Window.MainMenuHidden = true;
            fb.Window.StatusBarHidden = true;
        }
    }
} catch (e) {}

// One-time auto-hide of native Columns UI toolbars & bottom status bar/pane
if (window.InstanceType === 0) {
    if (!window.GetProperty("AmberStudio.AutoHidNativeBars", false)) {
        window.SetProperty("AmberStudio.AutoHidNativeBars", true);
        setTimeout(() => {
            try { fb.RunMainMenuCommand("View/Show toolbars"); } catch (e) {}
        }, 150);
    }
    if (!window.GetProperty("AmberStudio.AutoHidBottomBarsV2", false)) {
        window.SetProperty("AmberStudio.AutoHidBottomBarsV2", true);
        setTimeout(() => {
            try { fb.RunMainMenuCommand("View/Show status bar"); } catch (e) {}
            try { fb.RunMainMenuCommand("View/Show status pane"); } catch (e) {}
        }, 180);
    }
}

// Initialize modules
Theme.init();
WaveformBar.init();
BodyView.init();
Library.rebuild();
PlaylistState.rebuild();
HeaderBar.updateNowPlaying();

// ============================================================================
// JSplitter Callbacks
// ============================================================================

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
    // Draw WaveformBar LAST in the spacious center slot of the top header
    const ws = HeaderBar.waveSlotRect;
    WaveformBar.draw(gr, ws.x, ws.y, ws.w, ws.h);
}

function on_size(w, h) {
    window.Repaint();
}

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
    if (BodyView.onRightClick(x, y)) return true;
    // Allow Shift+Right-Click to open JSplitter panel settings
    if (utils.IsKeyPressed(0x10)) return false;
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
    // Use last mouse position tracked via global helper or fallback
    if (HeaderBar.onWheel(lastMouseX, lastMouseY, step)) {
        window.Repaint();
        return;
    }
    if (BodyView.onWheel(lastMouseX, lastMouseY, step)) {
        window.Repaint();
        return;
    }
}

// Keyboard & IME
function on_key_down(vkey) {
    if (BottomBar.onKeyDown(vkey)) return;
    if (vkey === 0x20) { // Spacebar -> Play/Pause when search not focused
        fb.PlayOrPause();
        window.Repaint();
    }
}

function on_char(code) {
    BottomBar.onChar(code);
}

function on_ime_start() {
    if (!BottomBar.active) return;
    BottomBar.imeActive = true;
    BottomBar.imeText = "";
    window.RepaintRect(BottomBar.rect.x, BottomBar.rect.y, BottomBar.rect.w, BottomBar.rect.h);
}

function on_ime_update(text, cursor) {
    if (!BottomBar.active) return;
    BottomBar.imeActive = true;
    BottomBar.imeText = text || "";
    window.RepaintRect(BottomBar.rect.x, BottomBar.rect.y, BottomBar.rect.w, BottomBar.rect.h);
}

function on_ime_end() {
    BottomBar.imeActive = false;
    BottomBar.imeText = "";
    window.RepaintRect(BottomBar.rect.x, BottomBar.rect.y, BottomBar.rect.w, BottomBar.rect.h);
}

function on_focus(isFocused) {
    if (!isFocused && BottomBar.active) {
        BottomBar.setFocus(false);
    }
}

// Album art async callback
function on_get_album_art_done(handle, art_id, image, image_path) {
    if (ArtCache.onDone(handle, art_id, image)) {
        window.Repaint();
    }
}

// Playback callbacks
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
    if (reason !== 2) { // not starting another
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

function on_volume_change(val) {
    window.RepaintRect(HeaderBar.rect.x, HeaderBar.rect.y, HeaderBar.rect.w, HeaderBar.rect.h);
}

function on_playback_order_changed(new_order_index) {
    window.RepaintRect(HeaderBar.rect.x, HeaderBar.rect.y, HeaderBar.rect.w, HeaderBar.rect.h);
}

function on_playlist_stop_after_current_changed(state) {
    window.RepaintRect(HeaderBar.rect.x, HeaderBar.rect.y, HeaderBar.rect.w, HeaderBar.rect.h);
}

// Library & Playlist callbacks
function on_library_items_added(handle_list) {
    Library.rebuild();
    window.Repaint();
}

function on_library_items_removed(handle_list) {
    Library.rebuild();
    window.Repaint();
}

function on_library_items_changed(handle_list) {
    Library.rebuild();
    window.Repaint();
}

function on_playlist_switch() {
    PlaylistState.rebuild();
    if (Library.usingPlaylistFallback) Library.rebuild();
    BodyView.rightScroll = 0;
    window.Repaint();
}

function on_playlists_changed() {
    PlaylistState.rebuild();
    window.Repaint();
}

function on_playlist_items_added(playlistIndex) {
    if (playlistIndex === plman.ActivePlaylist) {
        PlaylistState.rebuild();
        if (Library.usingPlaylistFallback) Library.rebuild();
        window.Repaint();
    }
}

function on_playlist_items_removed(playlistIndex, new_count) {
    if (playlistIndex === plman.ActivePlaylist) {
        PlaylistState.rebuild();
        if (Library.usingPlaylistFallback) Library.rebuild();
        window.Repaint();
    }
}

function on_playlist_items_reordered(playlistIndex) {
    if (playlistIndex === plman.ActivePlaylist) {
        PlaylistState.rebuild();
        window.Repaint();
    }
}

function on_script_unload() {
    WaveformBar.stopTimer();
    WaveformBar.stopHoverDelay();
    WaveformBar.stopAnimTimer();
    BottomBar.stopCaret();
}
