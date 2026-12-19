"use strict";

// ============================================================================
// Amber Studio - Top Header Bar (Frameless Window Controls + Transport + Theme)
// ============================================================================

const HeaderBar = {
    rect: { x: 0, y: 0, w: 0, h: 0 },
    buttons: [],
    volRect: { x: 0, y: 0, w: 0, h: 0 },
    coverRect: { x: 0, y: 0, w: 0, h: 0 },
    hoverId: null,
    draggingVol: false,
    nowPlayingMeta: {
        title: "Amber Studio",
        artist: "foobar2000 v2",
        album: "双击专辑封面或右侧曲目开始播放",
        specs: "",
        artKey: "",
        handle: null
    },

    updateNowPlaying() {
        const h = fb.GetNowPlaying();
        if (!h) {
            this.nowPlayingMeta = {
                title: "Amber Studio",
                artist: "foobar2000 v2",
                album: "双击专辑封面或右侧曲目开始播放",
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

    draw(gr, x, y, w, h) {
        this.rect = { x, y, w, h };
        this.buttons = [];
        const c = Theme.c;

        gr.FillSolidRect(x, y, w, h, c.bgHeader);

        const addBtn = (id, bx, by, bw, bh, tooltip) => {
            this.buttons.push({ id, x: bx, y: by, w: bw, h: bh, tooltip });
        };

        // --- TOP-RIGHT: Frameless Window Controls (— □ ×) ---
        const winBtnW = S(36);
        const winBtnH = S(26);
        const winY = y;
        const closeX = x + w - winBtnW;
        const maxX = closeX - winBtnW;
        const minX = maxX - winBtnW;

        addBtn("win_close", closeX, winY, winBtnW, winBtnH, "关闭");
        addBtn("win_max", maxX, winY, winBtnW, winBtnH, "最大化 / 还原");
        addBtn("win_min", minX, winY, winBtnW, winBtnH, "最小化");

        // Minimize
        if (this.hoverId === "win_min") gr.FillSolidRect(minX, winY, winBtnW, winBtnH, c.bgHover);
        gr.DrawLine(minX + S(13), winY + winBtnH / 2, minX + winBtnW - S(13), winY + winBtnH / 2, Sf(1.3), c.iconMain);

        // Maximize / Restore
        if (this.hoverId === "win_max") gr.FillSolidRect(maxX, winY, winBtnW, winBtnH, c.bgHover);
        const sq = S(9);
        gr.DrawRect(maxX + Math.floor((winBtnW - sq) / 2), winY + Math.floor((winBtnH - sq) / 2), sq, sq, Sf(1.2), c.iconMain);

        // Close
        const closeHover = this.hoverId === "win_close";
        if (closeHover) gr.FillSolidRect(closeX, winY, winBtnW, winBtnH, RGB(232, 17, 35));
        Icons.drawClose(gr, closeX + winBtnW / 2, winY + winBtnH / 2, Sf(4.6), closeHover ? RGB(255, 255, 255) : c.iconMain);

        // --- LEFT: Album Cover + Track Info ---
        const pad = S(14);
        const coverSize = Math.min(S(64), h - S(16));
        const cx = x + pad;
        const cy = y + Math.floor((h - coverSize) / 2);
        this.coverRect = { x: cx, y: cy, w: coverSize, h: coverSize };

        const artImg = this.nowPlayingMeta.handle
            ? ArtCache.get(this.nowPlayingMeta.artKey, this.nowPlayingMeta.handle, Math.max(180, coverSize * 2))
            : null;
        if (artImg) {
            gr.SetInterpolationMode(7);
            gr.DrawImage(artImg, cx, cy, coverSize, coverSize, 0, 0, artImg.Width, artImg.Height);
            gr.DrawRect(cx, cy, coverSize, coverSize, 1, c.border);
        } else {
            Icons.drawCoverPlaceholder(gr, cx, cy, coverSize, coverSize);
            gr.DrawRect(cx, cy, coverSize, coverSize, 1, c.border);
        }

        const centerW = S(280);
        const centerX = Math.floor(x + (w - centerW) / 2);
        const infoX = cx + coverSize + S(12);
        const infoW = Math.max(S(80), centerX - infoX - S(16));

        const m = this.nowPlayingMeta;
        gr.GdiDrawText(m.title, Theme.fonts.titleLg, c.text, infoX, cy - S(2), infoW, S(21), DT_LEFT | DT_VCENTER | DT_SINGLELINE | DT_END_ELLIPSIS | DT_NOPREFIX);
        gr.GdiDrawText(m.artist, Theme.fonts.small, c.textSecondary, infoX, cy + S(19), infoW, S(16), DT_LEFT | DT_VCENTER | DT_SINGLELINE | DT_END_ELLIPSIS | DT_NOPREFIX);
        gr.GdiDrawText(m.album, Theme.fonts.small, c.textMuted, infoX, cy + S(35), infoW, S(15), DT_LEFT | DT_VCENTER | DT_SINGLELINE | DT_END_ELLIPSIS | DT_NOPREFIX);
        if (m.specs) {
            gr.GdiDrawText(m.specs, Theme.fonts.tiny, c.textMuted, infoX, cy + S(50), infoW, S(14), DT_LEFT | DT_VCENTER | DT_SINGLELINE | DT_END_ELLIPSIS | DT_NOPREFIX);
        }

        // --- CENTER: Transport Controls ---
        const midX = x + Math.floor(w / 2);
        const mainBtnY = y + Math.floor(h * 0.42);
        const subBtnY = y + Math.floor(h * 0.80);

        const playR = S(21);
        addBtn("play", midX - playR, mainBtnY - playR, playR * 2, playR * 2, "播放 / 暂停");
        const playHover = this.hoverId === "play";
        gr.SetSmoothingMode(4);
        if (playHover) {
            gr.FillEllipse(midX - playR, mainBtnY - playR, playR * 2, playR * 2, c.accentSoft);
        }
        gr.DrawEllipse(midX - playR, mainBtnY - playR, playR * 2, playR * 2, Sf(2), playHover ? c.accent : c.playCircleStroke);
        const playCol = playHover ? c.accent : c.iconMain;
        if (fb.IsPlaying && !fb.IsPaused) {
            Icons.drawPause(gr, midX, mainBtnY, Sf(9), playCol);
        } else {
            Icons.drawPlay(gr, midX, mainBtnY, Sf(9), playCol);
        }

        const stopX = midX - S(56);
        const sbR = S(16);
        addBtn("stop", stopX - sbR, mainBtnY - sbR, sbR * 2, sbR * 2, "停止");
        if (this.hoverId === "stop") gr.FillEllipse(stopX - sbR, mainBtnY - sbR, sbR * 2, sbR * 2, c.bgHover);
        Icons.drawStop(gr, stopX, mainBtnY, Sf(7), this.hoverId === "stop" ? c.accent : c.iconMain);

        const prevX = midX - S(98);
        addBtn("prev", prevX - sbR, mainBtnY - sbR, sbR * 2, sbR * 2, "上一曲");
        if (this.hoverId === "prev") gr.FillEllipse(prevX - sbR, mainBtnY - sbR, sbR * 2, sbR * 2, c.bgHover);
        Icons.drawPrev(gr, prevX, mainBtnY, Sf(7.5), this.hoverId === "prev" ? c.accent : c.iconMain);

        const nextX = midX + S(56);
        addBtn("next", nextX - sbR, mainBtnY - sbR, sbR * 2, sbR * 2, "下一曲");
        if (this.hoverId === "next") gr.FillEllipse(nextX - sbR, mainBtnY - sbR, sbR * 2, sbR * 2, c.bgHover);
        Icons.drawNext(gr, nextX, mainBtnY, Sf(7.5), this.hoverId === "next" ? c.accent : c.iconMain);

        const order = plman.PlaybackOrder;
        const isRepeat = (order === 1 || order === 2);
        const isShuffle = (order === 3 || order === 4 || order === 5 || order === 6);
        const isSac = fb.StopAfterCurrent;

        const repX = midX - S(48);
        addBtn("repeat", repX - S(15), subBtnY - S(11), S(30), S(22), "循环播放");
        Icons.drawRepeat(gr, repX, subBtnY, Sf(6.5), (isRepeat || this.hoverId === "repeat") ? c.accent : c.iconMuted);
        if (order === 2) {
            gr.GdiDrawText("1", Theme.fonts.tinyBold, c.accent, repX - S(5), subBtnY - S(6), S(10), S(12), DT_CENTER | DT_VCENTER | DT_SINGLELINE);
        }

        addBtn("sac", midX - S(20), subBtnY - S(11), S(40), S(22), "当前曲目后停止");
        gr.GdiDrawText("SAC", Theme.fonts.tinyBold, (isSac || this.hoverId === "sac") ? c.accent : c.iconMuted, midX - S(20), subBtnY - S(11), S(40), S(22), DT_CENTER | DT_VCENTER | DT_SINGLELINE);

        const shufX = midX + S(48);
        addBtn("shuffle", shufX - S(15), subBtnY - S(11), S(30), S(22), "随机播放");
        Icons.drawShuffle(gr, shufX, subBtnY, Sf(6.5), (isShuffle || this.hoverId === "shuffle") ? c.accent : c.iconMuted);

        // --- RIGHT (below window buttons): Volume Slider + Theme Toggle + Menu ---
        const rightEnd = x + w - S(14);
        const ctrlY = y + Math.floor(h * 0.62);

        const menuR = S(14);
        const menuX = rightEnd - menuR;
        addBtn("menu", menuX - menuR, ctrlY - menuR, menuR * 2, menuR * 2, "菜单 / 设置");
        if (this.hoverId === "menu") gr.FillRoundRect(menuX - menuR, ctrlY - menuR, menuR * 2, menuR * 2, S(6), S(6), c.bgHover);
        Icons.drawMenu(gr, menuX, ctrlY, Sf(6.5), this.hoverId === "menu" ? c.accent : c.iconMain);

        const themeBtnW = S(64);
        const themeBtnH = S(26);
        const themeBtnX = menuX - S(22) - themeBtnW;
        const themeBtnY = ctrlY - Math.floor(themeBtnH / 2);
        addBtn("theme", themeBtnX, themeBtnY, themeBtnW, themeBtnH, "切换明暗主题");
        const isDark = Theme.mode === "dark";
        const themeHover = this.hoverId === "theme";
        gr.SetSmoothingMode(4);
        gr.FillRoundRect(themeBtnX, themeBtnY, themeBtnW, themeBtnH, themeBtnH / 2, themeBtnH / 2, themeHover ? c.accentSoft : c.bgSubtle);
        gr.DrawRoundRect(themeBtnX, themeBtnY, themeBtnW, themeBtnH, themeBtnH / 2, themeBtnH / 2, Sf(1), themeHover ? c.accent : c.borderStrong);
        Icons.drawSunMoon(gr, themeBtnX + S(14), ctrlY, Sf(6.2), isDark, themeHover ? c.accent : c.iconMain);
        gr.GdiDrawText(isDark ? "浅色" : "深色", Theme.fonts.tiny, themeHover ? c.accentText : c.textSecondary, themeBtnX + S(25), themeBtnY, S(34), themeBtnH, DT_LEFT | DT_VCENTER | DT_SINGLELINE);

        const volW = S(92);
        const volX = themeBtnX - S(14) - volW;
        this.volRect = { x: volX, y: ctrlY - S(11), w: volW, h: S(22) };

        const muteX = volX - S(18);
        addBtn("mute", muteX - S(13), ctrlY - S(13), S(26), S(26), "静音");
        const muted = fb.Volume <= -99;
        Icons.drawVolume(gr, muteX, ctrlY, Sf(6.8), (muted || this.hoverId === "mute") ? c.accent : c.iconMuted, muted);

        const vLin = this.volToLinear(fb.Volume);
        const trH = Math.max(3, S(4));
        const trackY = ctrlY - Math.floor(trH / 2);
        gr.FillRoundRect(volX, trackY, volW, trH, trH / 2, trH / 2, c.borderStrong);
        const fillW = Math.max(0, Math.round(volW * vLin));
        if (fillW > 0) {
            gr.FillRoundRect(volX, trackY, fillW, trH, trH / 2, trH / 2, c.accent);
        }
        const thumbX = volX + fillW;
        const thumbR = Sf(5.6);
        gr.SetSmoothingMode(4);
        gr.FillEllipse(thumbX - thumbR, ctrlY - thumbR, thumbR * 2, thumbR * 2, c.accent);
        gr.DrawEllipse(thumbX - thumbR, ctrlY - thumbR, thumbR * 2, thumbR * 2, Sf(1.5), c.bgHeader);
    },

    setVolumeAt(x) {
        const ratio = Math.max(0, Math.min(1, (x - this.volRect.x) / Math.max(1, this.volRect.w)));
        fb.Volume = this.linearToVol(ratio);
    },

    openAppMenu(x, y) {
        const menu = window.CreatePopupMenu();

        const seekSub = window.CreatePopupMenu();
        seekSub.AppendMenuItem(WaveformBar.style === "morph" ? 8 : 0, 200, "0. 极简细线 + 悬停展开声波 (默认)");
        seekSub.AppendMenuItem(WaveformBar.style === "soundcloud" ? 8 : 0, 201, "1. SoundCloud 柱状波形 + 倒影");
        seekSub.AppendMenuItem(WaveformBar.style === "aimp" ? 8 : 0, 202, "2. AIMP 经典通栏镜像波形");
        seekSub.AppendMenuItem(WaveformBar.style === "capsule" ? 8 : 0, 203, "3. MusicBee / Spotify 胶囊滑块");
        seekSub.AppendMenuItem(WaveformBar.style === "thin" ? 8 : 0, 204, "4. 超薄极简双色进度线");

        const zoomSub = window.CreatePopupMenu();
        zoomSub.AppendMenuItem(Theme.userZoom === 0.85 ? 8 : 0, 101, "紧凑 (85%)");
        zoomSub.AppendMenuItem(Theme.userZoom === 1.0 ? 8 : 0, 102, "默认匹配系统 DPI (100%)");
        zoomSub.AppendMenuItem(Theme.userZoom === 1.15 ? 8 : 0, 103, "稍大 (115%)");
        zoomSub.AppendMenuItem(Theme.userZoom === 1.3 ? 8 : 0, 104, "超大 (130%)");

        menu.AppendMenuItem(0, 1, "配置媒体库文件夹 (Preferences)...");
        menu.AppendMenuItem(0, 2, "添加音乐文件到当前播放列表...");
        menu.AppendMenuItem(0, 3, "添加音乐文件夹到当前播放列表...");
        menu.AppendMenuSeparator();
        menu.AppendMenuItem(0, 4, Theme.mode === "light" ? "切换到深色主题 (MusicBee 风)" : "切换到浅色主题 (AIMP 风)");
        seekSub.AppendTo(menu, 16, "进度条风格");
        zoomSub.AppendTo(menu, 16, "界面缩放比例");
        menu.AppendMenuItem(0, 5, "刷新媒体库索引");
        menu.AppendMenuSeparator();
        menu.AppendMenuItem(0, 6, "foobar2000 偏好设置 (Preferences)");
        menu.AppendMenuItem(0, 7, "重新加载主题脚本 (Reload)");

        const idx = menu.TrackPopupMenu(x, y);
        switch (idx) {
            case 1: fb.RunMainMenuCommand("File/Preferences"); break;
            case 2: fb.RunMainMenuCommand("File/Add files..."); break;
            case 3: fb.RunMainMenuCommand("File/Add folder..."); break;
            case 4: Theme.toggle(); window.Repaint(); break;
            case 5: Library.rebuild(); PlaylistState.rebuild(); window.Repaint(); break;
            case 6: fb.RunMainMenuCommand("File/Preferences"); break;
            case 7: window.Reload(); break;
            case 101: Theme.setUserZoom(0.85); window.Repaint(); break;
            case 102: Theme.setUserZoom(1.0); window.Repaint(); break;
            case 103: Theme.setUserZoom(1.15); window.Repaint(); break;
            case 104: Theme.setUserZoom(1.3); window.Repaint(); break;
            case 200: WaveformBar.setStyle("morph"); break;
            case 201: WaveformBar.setStyle("soundcloud"); break;
            case 202: WaveformBar.setStyle("aimp"); break;
            case 203: WaveformBar.setStyle("capsule"); break;
            case 204: WaveformBar.setStyle("thin"); break;
        }
    },

    onMouseDown(x, y) {
        if (!pointInRect(x, y, this.rect)) return false;

        if (pointInRect(x, y, this.volRect)) {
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

        // Empty header area: drag to move frameless window
        try {
            if (fb.Window && typeof fb.Window.MoveStart === "function") {
                fb.Window.MoveStart();
            }
        } catch (e) {}
        return true;
    },

    onDoubleClick(x, y) {
        if (!pointInRect(x, y, this.rect)) return false;
        if (pointInRect(x, y, this.volRect) || pointInRect(x, y, this.coverRect)) return false;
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
        if (pointInRect(x, y, this.rect)) {
            for (const b of this.buttons) {
                if (pointInRect(x, y, b)) {
                    nextHover = b.id;
                    break;
                }
            }
        }
        if (nextHover !== this.hoverId) {
            this.hoverId = nextHover;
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
        if (pointInRect(x, y, this.volRect)) {
            const cur = this.volToLinear(fb.Volume);
            const next = Math.max(0, Math.min(1, cur + step * 0.05));
            fb.Volume = this.linearToVol(next);
            return true;
        }
        return false;
    }
};
