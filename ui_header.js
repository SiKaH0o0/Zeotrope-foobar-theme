"use strict";

// ============================================================================
// Zeotrope - Top Header Bar & Control Strip
// Row 1 (HeaderBar): Left Cover+Info | Center Progress/Waveform Slot | Right Window & Theme/Menu (No Volume)
// Row 2 (ControlStrip): Centered symmetric transport controls
// ============================================================================

const HeaderBar = {
    rect: { x: 0, y: 0, w: 0, h: 0 },
    ctrlRect: { x: 0, y: 0, w: 0, h: 0 },
    waveSlotRect: { x: 0, y: 0, w: 0, h: 0 },
    buttons: [],
    coverRect: { x: 0, y: 0, w: 0, h: 0 },
    hoverId: null,
    tooltip: null,

    updateTooltip(text) {
        if (!this.tooltip) {
            try { this.tooltip = window.CreateTooltip("Segoe UI", 12, 0); } catch (e) { return; }
        }
        if (text) {
            if (this.tooltip.Text !== text) this.tooltip.Text = text;
            this.tooltip.Activate();
        } else {
            this.tooltip.Deactivate();
        }
    },
    nowPlayingMeta: {
        title: "Zeotrope",
        artist: "",
        album: "",
        specs: "",
        artKey: "",
        handle: null
    },

    updateNowPlaying() {
        const h = fb.GetNowPlaying();
        if (!h) {
            this.nowPlayingMeta = {
                title: "Zeotrope",
                artist: "",
                album: "",
                specs: "",
                artKey: "",
                handle: null
            };
            WaveformBar.loadForHandle(null);
            return;
        }

        const title = TF.title.EvalWithMetadb(h) || h.RawPath.replace(/^.*[\\\/]/, "");
        const artist = TF.trackArtist.EvalWithMetadb(h) || TF.artist.EvalWithMetadb(h) || "Unknown Artist";
        const album = TF.album.EvalWithMetadb(h) || "";
        const codec = TF.codec.EvalWithMetadb(h) || "";
        const srNum = parseInt(TF.samplerate.EvalWithMetadb(h), 10) || 0;
        const srStr = srNum ? (Math.round(srNum / 100) / 10) + " kHz" : "";
        const brStr = TF.bitrate.EvalWithMetadb(h) ? TF.bitrate.EvalWithMetadb(h) + " kbps" : "";
        const chStr = TF.channels.EvalWithMetadb(h) || "";
        const specs = [codec, srStr, brStr, chStr].filter(Boolean).join(", ");
        const artKey = "np||" + h.RawPath + "|" + h.SubSong;

        this.nowPlayingMeta = { title, artist, album, specs, artKey, handle: h };
        WaveformBar.loadForHandle(h);
    },

    draw(gr, x, y, w, headerH, ctrlH) {
        this.rect = { x, y, w, h: headerH };
        this.ctrlRect = { x, y: y + headerH, w, h: ctrlH };
        this.buttons = [];
        const c = Theme.c;

        gr.FillSolidRect(x, y, w, headerH, c.bgHeader);
        gr.FillSolidRect(x, y + headerH, w, ctrlH, c.bgWave);
        gr.DrawLine(x, y + headerH + ctrlH - 1, x + w, y + headerH + ctrlH - 1, 1, c.border);

        const addBtn = (id, bx, by, bw, bh, tooltip) => {
            this.buttons.push({ id, x: bx, y: by, w: bw, h: bh, tooltip });
        };

        // --- TOP-RIGHT: Theme Icon (Sun/Moon) + Frameless Window Controls (— □ ×) ---
        const winBtnW = S(46);
        const winBtnH = S(36);
        const winY = y;
        const closeX = x + w - winBtnW;
        const maxX = closeX - winBtnW;
        const minX = maxX - winBtnW;
        const themeX = minX - winBtnW - S(8);

        addBtn("theme", themeX, winY, winBtnW, winBtnH, T("tipTheme"));
        addBtn("win_close", closeX, winY, winBtnW, winBtnH, T("tipClose"));
        addBtn("win_max", maxX, winY, winBtnW, winBtnH, T("tipMax"));
        addBtn("win_min", minX, winY, winBtnW, winBtnH, T("tipMin"));

        // Icon-only Sun / Moon theme toggle
        const isDark = Theme.mode === "dark";
        const themeHover = this.hoverId === "theme";
        const themeBg = themeHover ? c.bgHover : c.bgHeader;
        if (themeHover) gr.FillSolidRect(themeX, winY, winBtnW, winBtnH, c.bgHover);
        Icons.drawSunMoon(gr, themeX + winBtnW / 2, winY + winBtnH / 2, Sf(9.5), isDark, themeHover ? c.accent : c.iconMain, themeBg);

        // Subtle divider between theme icon and window controls
        gr.DrawLine(minX - S(4), winY + S(9), minX - S(4), winY + winBtnH - S(9), 1, c.divider);

        if (this.hoverId === "win_min") gr.FillSolidRect(minX, winY, winBtnW, winBtnH, c.bgHover);
        gr.DrawLine(minX + S(16), winY + winBtnH / 2, minX + winBtnW - S(16), winY + winBtnH / 2, Sf(1.6), c.iconMain);

        if (this.hoverId === "win_max") gr.FillSolidRect(maxX, winY, winBtnW, winBtnH, c.bgHover);
        const sq = S(11);
        gr.DrawRect(maxX + Math.floor((winBtnW - sq) / 2), winY + Math.floor((winBtnH - sq) / 2), sq, sq, Sf(1.5), c.iconMain);

        const closeHover = this.hoverId === "win_close";
        if (closeHover) gr.FillSolidRect(closeX, winY, winBtnW, winBtnH, RGB(232, 17, 35));
        Icons.drawClose(gr, closeX + winBtnW / 2, winY + winBtnH / 2, Sf(5.8), closeHover ? RGB(255, 255, 255) : c.iconMain);

        // --- LEFT: Album Cover + Track Info (enlarged) ---
        const pad = S(16);
        const coverSize = Math.min(S(84), headerH - S(20));
        const cx = x + pad;
        const cy = y + Math.floor((headerH - coverSize) / 2);
        this.coverRect = { x: cx, y: cy, w: coverSize, h: coverSize };

        const artImg = this.nowPlayingMeta.handle
            ? ArtCache.get(this.nowPlayingMeta.artKey, this.nowPlayingMeta.handle, Math.max(220, coverSize * 2))
            : null;
        if (artImg) {
            gr.SetInterpolationMode(7);
            gr.DrawImage(artImg, cx, cy, coverSize, coverSize, 0, 0, artImg.Width, artImg.Height);
            gr.DrawRect(cx, cy, coverSize, coverSize, 1, c.border);
        } else {
            Icons.drawCoverPlaceholder(gr, cx, cy, coverSize, coverSize);
            gr.DrawRect(cx, cy, coverSize, coverSize, 1, c.border);
        }

        const leftBlockW = Math.min(S(350), Math.max(S(250), Math.floor(w * 0.26)));
        const infoX = cx + coverSize + S(14);
        const infoW = Math.max(S(100), leftBlockW - coverSize - S(30));

        const m = this.nowPlayingMeta;
        if (!m.handle) {
            gr.GdiDrawText(m.title, Theme.fonts.titleXl, c.text, infoX, cy, infoW, coverSize, DT_LEFT | DT_VCENTER | DT_SINGLELINE | DT_END_ELLIPSIS | DT_NOPREFIX);
        } else {
            gr.GdiDrawText(m.title, Theme.fonts.titleXl, c.text, infoX, cy + S(2), infoW, S(26), DT_LEFT | DT_VCENTER | DT_SINGLELINE | DT_END_ELLIPSIS | DT_NOPREFIX);
            if (m.artist) gr.GdiDrawText(m.artist, Theme.fonts.body, c.textSecondary, infoX, cy + S(29), infoW, S(19), DT_LEFT | DT_VCENTER | DT_SINGLELINE | DT_END_ELLIPSIS | DT_NOPREFIX);
            if (m.album) gr.GdiDrawText(m.album, Theme.fonts.body, c.textMuted, infoX, cy + S(48), infoW, S(18), DT_LEFT | DT_VCENTER | DT_SINGLELINE | DT_END_ELLIPSIS | DT_NOPREFIX);
            if (m.specs) gr.GdiDrawText(m.specs, Theme.fonts.small, c.textMuted, infoX, cy + S(67), infoW, S(16), DT_LEFT | DT_VCENTER | DT_SINGLELINE | DT_END_ELLIPSIS | DT_NOPREFIX);
        }

        const ctrlMidY = y + headerH + Math.floor(ctrlH / 2);

        // --- CENTER OF ROW 1: Reserved slot for Morphing Progress / Waveform Bar ---
        const waveSlotX = x + leftBlockW + S(14);
        const rightReserve = winBtnW * 4 + S(24);
        const waveSlotW = Math.max(S(200), w - leftBlockW - rightReserve - S(28));
        this.waveSlotRect = { x: waveSlotX, y: y, w: waveSlotW, h: headerH };

        // --- ROW 2 (ControlStrip): Centered Symmetric Transport Controls (enlarged) ---
        const midX = x + Math.floor(w / 2);
        const sbR = S(20);

        // Big Play/Pause Circle (center)
        const playR = S(23);
        addBtn("play", midX - playR, ctrlMidY - playR, playR * 2, playR * 2, T("tipPlay"));
        const playHover = this.hoverId === "play";
        gr.SetSmoothingMode(4);
        if (playHover) {
            gr.FillEllipse(midX - playR, ctrlMidY - playR, playR * 2, playR * 2, c.accentSoft);
        }
        gr.DrawEllipse(midX - playR, ctrlMidY - playR, playR * 2, playR * 2, Sf(2.2), playHover ? c.accent : c.playCircleStroke);
        const playCol = playHover ? c.accent : c.iconMain;
        if (fb.IsPlaying && !fb.IsPaused) {
            Icons.drawPause(gr, midX, ctrlMidY, Sf(10.5), playCol);
        } else {
            Icons.drawPlay(gr, midX, ctrlMidY, Sf(10.5), playCol);
        }

        // Left side of Play: Prev (-62), Stop (-114), Repeat (-166)
        const prevX = midX - S(62);
        addBtn("prev", prevX - sbR, ctrlMidY - sbR, sbR * 2, sbR * 2, T("tipPrev"));
        if (this.hoverId === "prev") gr.FillEllipse(prevX - sbR, ctrlMidY - sbR, sbR * 2, sbR * 2, c.bgHover);
        Icons.drawPrev(gr, prevX, ctrlMidY, Sf(9), this.hoverId === "prev" ? c.accent : c.iconMain);

        const stopX = midX - S(114);
        addBtn("stop", stopX - sbR, ctrlMidY - sbR, sbR * 2, sbR * 2, T("tipStop"));
        if (this.hoverId === "stop") gr.FillEllipse(stopX - sbR, ctrlMidY - sbR, sbR * 2, sbR * 2, c.bgHover);
        Icons.drawStop(gr, stopX, ctrlMidY, Sf(8.5), this.hoverId === "stop" ? c.accent : c.iconMain);

        const order = plman.PlaybackOrder;
        const isRepeat = (order === 1 || order === 2);
        const isShuffle = (order === 3 || order === 4 || order === 5 || order === 6);
        const isSac = fb.StopAfterCurrent;

        const repX = midX - S(166);
        addBtn("repeat", repX - sbR, ctrlMidY - sbR, sbR * 2, sbR * 2, T("tipRepeat"));
        if (this.hoverId === "repeat") gr.FillEllipse(repX - sbR, ctrlMidY - sbR, sbR * 2, sbR * 2, c.bgHover);
        Icons.drawRepeat(gr, repX, ctrlMidY, Sf(8.5), (isRepeat || this.hoverId === "repeat") ? c.accent : c.iconMuted);
        if (order === 2) {
            gr.GdiDrawText("1", Theme.fonts.tinyBold, c.accent, repX - S(6), ctrlMidY - S(7), S(12), S(14), DT_CENTER | DT_VCENTER | DT_SINGLELINE);
        }

        // Right side of Play: Next (+62), Shuffle (+114), SAC (+166) — exact mirror spacing!
        const nextX = midX + S(62);
        addBtn("next", nextX - sbR, ctrlMidY - sbR, sbR * 2, sbR * 2, T("tipNext"));
        if (this.hoverId === "next") gr.FillEllipse(nextX - sbR, ctrlMidY - sbR, sbR * 2, sbR * 2, c.bgHover);
        Icons.drawNext(gr, nextX, ctrlMidY, Sf(9), this.hoverId === "next" ? c.accent : c.iconMain);

        const shufX = midX + S(114);
        addBtn("shuffle", shufX - sbR, ctrlMidY - sbR, sbR * 2, sbR * 2, T("tipShuffle"));
        if (this.hoverId === "shuffle") gr.FillEllipse(shufX - sbR, ctrlMidY - sbR, sbR * 2, sbR * 2, c.bgHover);
        Icons.drawShuffle(gr, shufX, ctrlMidY, Sf(8.5), (isShuffle || this.hoverId === "shuffle") ? c.accent : c.iconMuted);

        const sacX = midX + S(166);
        addBtn("sac", sacX - S(22), ctrlMidY - S(14), S(44), S(28), T("tipSac"));
        if (this.hoverId === "sac") gr.FillRoundRect(sacX - S(22), ctrlMidY - S(14), S(44), S(28), S(14), S(14), c.bgHover);
        gr.GdiDrawText("SAC", Theme.fonts.smallBold, (isSac || this.hoverId === "sac") ? c.accent : c.iconMuted, sacX - S(22), ctrlMidY - S(14), S(44), S(28), DT_CENTER | DT_VCENTER | DT_SINGLELINE);
    },

    openAppMenu(x, y) {
        const menu = window.CreatePopupMenu();

        const seekSub = window.CreatePopupMenu();
        seekSub.AppendMenuItem(WaveformBar.style === "morph" ? 8 : 0, 200, T("seekMorph"));
        seekSub.AppendMenuItem(WaveformBar.style === "soundcloud" ? 8 : 0, 201, T("seekSoundCloud"));
        seekSub.AppendMenuItem(WaveformBar.style === "aimp" ? 8 : 0, 202, T("seekAimp"));
        seekSub.AppendMenuItem(WaveformBar.style === "capsule" ? 8 : 0, 203, T("seekCapsule"));
        seekSub.AppendMenuItem(WaveformBar.style === "thin" ? 8 : 0, 204, T("seekThin"));

        const zoomSub = window.CreatePopupMenu();
        zoomSub.AppendMenuItem(Theme.userZoom === 0.85 ? 8 : 0, 101, T("zoomCompact"));
        zoomSub.AppendMenuItem(Theme.userZoom === 1.0 ? 8 : 0, 102, T("zoomDefault"));
        zoomSub.AppendMenuItem(Theme.userZoom === 1.15 ? 8 : 0, 103, T("zoomLarge"));
        zoomSub.AppendMenuItem(Theme.userZoom === 1.3 ? 8 : 0, 104, T("zoomXL"));

        const langSub = window.CreatePopupMenu();
        langSub.AppendMenuItem(Theme.lang === "en" ? 8 : 0, 301, "English");
        langSub.AppendMenuItem(Theme.lang === "zh" ? 8 : 0, 302, "简体中文");

        menu.AppendMenuItem(0, 1, T("menuMediaLib"));
        menu.AppendMenuItem(0, 2, T("menuAddFiles"));
        menu.AppendMenuItem(0, 3, T("menuAddFolder"));
        menu.AppendMenuSeparator();
        menu.AppendMenuItem(0, 4, Theme.mode === "light" ? T("menuToDark") : T("menuToLight"));
        seekSub.AppendTo(menu, 16, T("menuSeekbar"));
        zoomSub.AppendTo(menu, 16, T("menuZoom"));
        langSub.AppendTo(menu, 16, T("menuLang"));
        menu.AppendMenuItem(0, 5, T("menuRefresh"));
        menu.AppendMenuSeparator();
        menu.AppendMenuItem(0, 8, T("menuToggleToolbars"));
        menu.AppendMenuItem(0, 9, T("menuToggleStatusBar"));
        menu.AppendMenuItem(0, 10, T("menuToggleStatusPane"));
        menu.AppendMenuItem(0, 6, T("menuPrefs"));
        menu.AppendMenuItem(0, 7, T("menuReload"));

        const idx = menu.TrackPopupMenu(x, y);
        switch (idx) {
            case 1: fb.RunMainMenuCommand("File/Preferences"); break;
            case 2: fb.RunMainMenuCommand("File/Add files..."); break;
            case 3: fb.RunMainMenuCommand("File/Add folder..."); break;
            case 4: Theme.toggle(); window.Repaint(); break;
            case 5: Library.rebuild(); PlaylistState.rebuild(); window.Repaint(); break;
            case 6: fb.RunMainMenuCommand("File/Preferences"); break;
            case 7: window.Reload(); break;
            case 8: fb.RunMainMenuCommand("View/Show toolbars"); break;
            case 9: fb.RunMainMenuCommand("View/Show status bar"); break;
            case 10: fb.RunMainMenuCommand("View/Show status pane"); break;
            case 101: Theme.setUserZoom(0.85); window.Repaint(); break;
            case 102: Theme.setUserZoom(1.0); window.Repaint(); break;
            case 103: Theme.setUserZoom(1.15); window.Repaint(); break;
            case 104: Theme.setUserZoom(1.3); window.Repaint(); break;
            case 200: WaveformBar.setStyle("morph"); break;
            case 201: WaveformBar.setStyle("soundcloud"); break;
            case 202: WaveformBar.setStyle("aimp"); break;
            case 203: WaveformBar.setStyle("capsule"); break;
            case 204: WaveformBar.setStyle("thin"); break;
            case 301: Theme.setLang("en"); this.updateNowPlaying(); window.Repaint(); break;
            case 302: Theme.setLang("zh"); this.updateNowPlaying(); window.Repaint(); break;
        }
    },

    inHeaderOrCtrl(x, y) {
        return pointInRect(x, y, this.rect) || pointInRect(x, y, this.ctrlRect);
    },

    onMouseDown(x, y) {
        if (!this.inHeaderOrCtrl(x, y)) return false;

        if (pointInRect(x, y, this.coverRect)) {
            if (fb.IsPlaying) fb.RunMainMenuCommand("Playback/Seek/Jump to playing item");
            return true;
        }

        for (const b of this.buttons) {
            if (pointInRect(x, y, b)) {
                switch (b.id) {
                    case "win_min": try { fb.Window.Minimize(); } catch (e) {} break;
                    case "win_max":
                        try {
                            if (fb.Window.IsMaximized) fb.Window.Restore();
                            else fb.Window.Maximize();
                        } catch (e) {}
                        break;
                    case "win_close": try { fb.Window.Close(); } catch (e) {} break;
                    case "play": fb.PlayOrPause(); break;
                    case "stop": fb.Stop(); break;
                    case "prev": fb.Prev(); break;
                    case "next": fb.Next(); break;
                    case "sac": fb.StopAfterCurrent = !fb.StopAfterCurrent; break;
                    case "repeat":
                        if (plman.PlaybackOrder === 1) plman.PlaybackOrder = 2;
                        else if (plman.PlaybackOrder === 2) plman.PlaybackOrder = 0;
                        else plman.PlaybackOrder = 1;
                        break;
                    case "shuffle":
                        plman.PlaybackOrder = (plman.PlaybackOrder === 4) ? 0 : 4;
                        break;
                    case "theme":
                        Theme.toggle();
                        break;
                    case "menu":
                        this.openAppMenu(b.x, b.y + b.h + S(2));
                        break;
                }
                window.Repaint();
                return true;
            }
        }

        // Drag empty header area to move frameless window
        if (pointInRect(x, y, this.rect)) {
            try {
                if (fb.Window && typeof fb.Window.MoveStart === "function") {
                    fb.Window.MoveStart();
                }
            } catch (e) {}
        }
        return true;
    },

    onDoubleClick(x, y) {
        if (!pointInRect(x, y, this.rect)) return false;
        if (pointInRect(x, y, this.coverRect)) return false;
        for (const b of this.buttons) {
            if (pointInRect(x, y, b)) return false;
        }
        try {
            if (fb.Window.IsMaximized) fb.Window.Restore();
            else fb.Window.Maximize();
        } catch (e) {}
        return true;
    },

    onMouseMove(x, y) {
        let nextHover = null;
        let tipText = "";
        if (this.inHeaderOrCtrl(x, y)) {
            for (const b of this.buttons) {
                if (pointInRect(x, y, b)) {
                    nextHover = b.id;
                    tipText = b.tooltip || "";
                    break;
                }
            }
        }
        if (nextHover !== this.hoverId) {
            this.hoverId = nextHover;
            this.updateTooltip(tipText);
            return true;
        }
        return false;
    },

    onMouseUp() {
        return false;
    },

    onWheel(x, y, step) {
        return false;
    }
};
