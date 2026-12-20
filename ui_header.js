"use strict";

/**
 * Header bar and transport strip.
 *
 * Row 1 contains the album cover and track info, the waveform slot, and the
 * theme and window controls. Row 2 holds the centered transport buttons.
 * Hit rectangles are rebuilt by draw() and reused by the mouse handlers.
 */

const HeaderBar = {
    rect: { x: 0, y: 0, w: 0, h: 0 },
    ctrlRect: { x: 0, y: 0, w: 0, h: 0 },
    waveSlotRect: { x: 0, y: 0, w: 0, h: 0 },
    buttons: [], // Hit areas from the last draw.
    coverRect: { x: 0, y: 0, w: 0, h: 0 },
    volRect: { x: 0, y: 0, w: 0, h: 0 },
    draggingVol: false,
    hoverId: null,
    tooltip: null,
    maxArea: null,

    volToLinear(db) {
        if (db <= -100) return 0;
        if (db >= 0) return 1;
        return Math.pow(10, db / 40);
    },

    linearToVol(lin) {
        if (lin <= 0.001) return -100;
        if (lin >= 1) return 0;
        return Math.max(-100, Math.min(0, 40 * Math.log10(lin)));
    },

    setVolumeAt(x) {
        if (!this.volRect || this.volRect.w <= 0) return;
        const ratio = Math.max(0, Math.min(1, (x - this.volRect.x) / this.volRect.w));
        fb.Volume = this.linearToVol(ratio);
    },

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
    // Cached metadata for the current track; the cover lookup keys off artKey.
    nowPlayingMeta: {
        title: "Zeotrope",
        artist: "",
        album: "",
        specs: "",
        artKey: "",
        handle: null
    },

    /** Refresh now-playing metadata and start art and waveform loading. */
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
        const albumArtist = TF.artist.EvalWithMetadb(h) || "";
        const trackArtist = TF.trackArtist.EvalWithMetadb(h) || "";
        const artist = trackArtist || albumArtist || "Unknown Artist";
        const album = TF.album.EvalWithMetadb(h) || "";
        const codec = TF.codec.EvalWithMetadb(h) || "";
        const srNum = parseInt(TF.samplerate.EvalWithMetadb(h), 10) || 0;
        const srStr = srNum ? (Math.round(srNum / 100) / 10) + " kHz" : "";
        const brStr = TF.bitrate.EvalWithMetadb(h) ? TF.bitrate.EvalWithMetadb(h) + " kbps" : "";
        const chStr = TF.channels.EvalWithMetadb(h) || "";
        const specs = [codec, srStr, brStr, chStr].filter(Boolean).join(", ");
        // Use the same album grouping key as the cover grid so artwork is shared.
        const artKey = ((albumArtist || trackArtist || "Unknown Artist").trim().toLowerCase()) +
            "||" + ((album || "Singles / Unknown Album").trim().toLowerCase());

        this.nowPlayingMeta = { title, artist, album, specs, artKey, handle: h };
        WaveformBar.loadForHandle(h);
    },

    draw(gr, x, y, w, headerH, ctrlH) {
        this.rect = { x, y, w, h: headerH };
        this.ctrlRect = { x, y: y + headerH, w, h: ctrlH };
        // Rebuild hit areas so they always match the current window size and scale.
        this.buttons = [];
        const c = Theme.c;

        gr.FillSolidRect(x, y, w, headerH, c.bgHeader);
        gr.FillSolidRect(x, y + headerH, w, ctrlH, c.bgWave);
        gr.DrawLine(x, y + headerH + ctrlH - 1, x + w, y + headerH + ctrlH - 1, 1, c.border);

        const addBtn = (id, bx, by, bw, bh, tooltip) => {
            this.buttons.push({ id, x: bx, y: by, w: bw, h: bh, tooltip });
        };

        // Top-right: theme toggle and frameless window controls.
        const winBtnW = S(46);
        const winBtnH = S(36);
        const winY = y;
        const closeX = x + w - winBtnW;
        const maxX = closeX - winBtnW;
        const minX = maxX - winBtnW;
        const themeX = minX - winBtnW - S(8);

        // Let Windows 11 show its Snap Layouts popup over the script-drawn
        // maximize button. The registration only needs to change with layout.
        if (!this.maxArea || this.maxArea.x !== maxX || this.maxArea.y !== winY ||
            this.maxArea.w !== winBtnW || this.maxArea.h !== winBtnH) {
            try {
                if (fb.Window && typeof fb.Window.SetMaximizeButtonArea === "function") {
                    fb.Window.SetMaximizeButtonArea(maxX, winY, winBtnW, winBtnH);
                    this.maxArea = { x: maxX, y: winY, w: winBtnW, h: winBtnH };
                }
            } catch (e) {}
        }

        addBtn("theme", themeX, winY, winBtnW, winBtnH, T("tipTheme"));
        addBtn("win_close", closeX, winY, winBtnW, winBtnH, T("tipClose"));
        addBtn("win_max", maxX, winY, winBtnW, winBtnH, T("tipMax"));
        addBtn("win_min", minX, winY, winBtnW, winBtnH, T("tipMin"));

        // Sun/moon toggle has no text label.
        const isDark = Theme.mode === "dark";
        const themeHover = this.hoverId === "theme";
        const themeBg = themeHover ? c.bgHover : c.bgHeader;
        if (themeHover) gr.FillSolidRect(themeX, winY, winBtnW, winBtnH, c.bgHover);
        Icons.drawSunMoon(gr, themeX + winBtnW / 2, winY + winBtnH / 2, Sf(9.5), isDark, themeHover ? c.accent : c.iconMain, themeBg);

        // Separator between the theme button and window controls.
        gr.DrawLine(minX - S(4), winY + S(9), minX - S(4), winY + winBtnH - S(9), 1, c.divider);

        if (this.hoverId === "win_min") gr.FillSolidRect(minX, winY, winBtnW, winBtnH, c.bgHover);
        gr.DrawLine(minX + S(16), winY + winBtnH / 2, minX + winBtnW - S(16), winY + winBtnH / 2, Sf(1.6), c.iconMain);

        if (this.hoverId === "win_max") gr.FillSolidRect(maxX, winY, winBtnW, winBtnH, c.bgHover);
        const sq = S(11);
        gr.DrawRect(maxX + Math.floor((winBtnW - sq) / 2), winY + Math.floor((winBtnH - sq) / 2), sq, sq, Sf(1.5), c.iconMain);

        const closeHover = this.hoverId === "win_close";
        if (closeHover) gr.FillSolidRect(closeX, winY, winBtnW, winBtnH, RGB(232, 17, 35));
        Icons.drawClose(gr, closeX + winBtnW / 2, winY + winBtnH / 2, Sf(5.8), closeHover ? RGB(255, 255, 255) : c.iconMain);

        // Left: album cover and now-playing metadata.
        const pad = S(16);
        const coverSize = Math.min(S(84), headerH - S(20));
        const cx = x + pad;
        const cy = y + Math.floor((headerH - coverSize) / 2);
        this.coverRect = { x: cx, y: cy, w: coverSize, h: coverSize };

        const artImg = this.nowPlayingMeta.handle
            ? ArtCache.get(this.nowPlayingMeta.artKey, this.nowPlayingMeta.handle, Math.max(220, coverSize * 2))
            : null;
        if (artImg) {
            drawCoverFit(gr, artImg, cx, cy, coverSize, coverSize);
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

        // Center of row 1: waveform slot. main.js paints the waveform over this area.
        const waveSlotX = x + leftBlockW + S(14);
        const rightReserve = winBtnW * 4 + S(24);
        const waveSlotW = Math.max(0, w - leftBlockW - rightReserve - S(28));
        this.waveSlotRect = { x: waveSlotX, y: y, w: waveSlotW, h: headerH };

        // Row 2: centered transport controls.
        const midX = x + Math.floor(w / 2);
        const sbR = S(20);

        // Large play/pause button in the center.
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

        // Left of play: previous (-62), stop (-114), repeat (-166).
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

        // Right of play: next (+62), shuffle (+114), stop after current (+166).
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

        // Right side of Row 2: compact mute toggle + sleek volume slider (shown when space allows).
        const rightVolEnd = x + w - S(18);
        const volW = S(86);
        const volX = rightVolEnd - volW;
        const muteX = volX - S(18);
        if (muteX - S(14) > sacX + S(32)) {
            this.volRect = { x: volX, y: ctrlMidY - S(12), w: volW, h: S(24) };
            addBtn("mute", muteX - S(13), ctrlMidY - S(13), S(26), S(26), T("tipMute"));
            const muted = fb.Volume <= -99;
            Icons.drawVolume(gr, muteX, ctrlMidY, Sf(7), (muted || this.hoverId === "mute") ? c.accent : c.iconMuted, muted);

            const vLin = this.volToLinear(fb.Volume);
            const trH = Math.max(3, S(4));
            const trackY = ctrlMidY - Math.floor(trH / 2);
            gr.SetSmoothingMode(4);
            gr.FillRoundRect(volX, trackY, volW, trH, trH / 2, trH / 2, c.borderStrong);
            const fillW = Math.max(0, Math.round(volW * vLin));
            if (fillW > 0) {
                gr.FillRoundRect(volX, trackY, fillW, trH, trH / 2, trH / 2, c.accent);
            }
            const thumbX = volX + fillW;
            const thumbR = Sf(5.4);
            gr.FillEllipse(thumbX - thumbR, ctrlMidY - thumbR, thumbR * 2, thumbR * 2, c.accent);
            gr.DrawEllipse(thumbX - thumbR, ctrlMidY - thumbR, thumbR * 2, thumbR * 2, Sf(1.4), c.bgWave);
        } else {
            this.volRect = { x: 0, y: 0, w: 0, h: 0 };
        }
    },

    /** Open the theme menu and execute the selected command. */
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

        menu.AppendMenuItem(0, 2, T("menuAddFiles"));
        menu.AppendMenuItem(0, 3, T("menuAddFolder"));
        menu.AppendMenuSeparator();
        menu.AppendMenuItem(0, 4, Theme.mode === "light" ? T("menuToDark") : T("menuToLight"));
        seekSub.AppendTo(menu, 16, T("menuSeekbar"));
        zoomSub.AppendTo(menu, 16, T("menuZoom"));
        langSub.AppendTo(menu, 16, T("menuLang"));
        menu.AppendMenuItem(0, 5, T("menuRefresh"));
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
        menu.AppendMenuItem(0, 6, T("menuPrefs"));
        menu.AppendMenuItem(0, 7, T("menuReload"));

        const idx = menu.TrackPopupMenu(x, y);
        switch (idx) {
            case 2: fb.RunMainMenuCommand("File/Add files..."); break;
            case 3: fb.RunMainMenuCommand("File/Add folder..."); break;
            case 4: Theme.toggle(); window.Repaint(); break;
            case 5: Library.rebuild(); PlaylistState.rebuild(); window.Repaint(); break;
            case 6: fb.RunMainMenuCommand("File/Preferences"); break;
            case 7: window.Reload(); break;
            case 8: fb.RunMainMenuCommand("View/Show toolbars"); break;
            case 9: fb.RunMainMenuCommand("View/Show status bar"); break;
            case 10: fb.RunMainMenuCommand("View/Show status pane"); break;
            case 11:
                try { if (fb.Window) fb.Window.MainMenuHidden = !fb.Window.MainMenuHidden; } catch (e) {}
                break;
            case 12:
                try { if (fb.Window) fb.Window.StatusBarHidden = !fb.Window.StatusBarHidden; } catch (e) {}
                break;
            // UI scale submenu.
            case 101: Theme.setUserZoom(0.85); window.Repaint(); break;
            case 102: Theme.setUserZoom(1.0); window.Repaint(); break;
            case 103: Theme.setUserZoom(1.15); window.Repaint(); break;
            case 104: Theme.setUserZoom(1.3); window.Repaint(); break;
            // Seekbar style submenu.
            case 200: WaveformBar.setStyle("morph"); break;
            case 201: WaveformBar.setStyle("soundcloud"); break;
            case 202: WaveformBar.setStyle("aimp"); break;
            case 203: WaveformBar.setStyle("capsule"); break;
            case 204: WaveformBar.setStyle("thin"); break;
            // Language submenu.
            case 301: Theme.setLang("en"); this.updateNowPlaying(); window.Repaint(); break;
            case 302: Theme.setLang("zh"); this.updateNowPlaying(); window.Repaint(); break;
        }
    },

    // -----------------------------------------------------------------------
    // Mouse and tooltip handling
    // -----------------------------------------------------------------------

    inHeaderOrCtrl(x, y) {
        return pointInRect(x, y, this.rect) || pointInRect(x, y, this.ctrlRect);
    },

    onMouseDown(x, y) {
        if (!this.inHeaderOrCtrl(x, y)) return false;

        if (this.volRect && this.volRect.w > 0 && pointInRect(x, y, this.volRect)) {
            this.draggingVol = true;
            this.setVolumeAt(x);
            return true;
        }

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
                    case "mute": fb.VolumeMute(); break;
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

        // Buttons take priority; empty header space starts a frameless window move.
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
        if (this.draggingVol) {
            this.setVolumeAt(x);
            return true;
        }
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
        if (this.draggingVol) {
            this.draggingVol = false;
            return true;
        }
        return false;
    },

    onWheel(x, y, step) {
        if (this.volRect && this.volRect.w > 0 && pointInRect(x, y, this.volRect)) {
            const cur = this.volToLinear(fb.Volume);
            const next = Math.max(0, Math.min(1, cur + step * 0.05));
            fb.Volume = this.linearToVol(next);
            return true;
        }
        return false;
    }
};
