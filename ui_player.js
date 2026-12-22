"use strict";

/**
 * Streaming-style bottom player bar.
 *
 * - Top edge hosts the morphing WaveformBar (drawn last in main.js for zero shift).
 * - Left:   now-playing cover, title, and artist (click to open/close Zoetrope view).
 * - Center: [Heart] [Prev] (Play/Pause) [Next] [PlaybackMode].
 * - Right:  minimal mute button + sleek volume slider.
 */

const PlayerBar = {
    rect: { x: 0, y: 0, w: 0, h: 0 },
    coverInfoRect: null,
    volRect: { x: 0, y: 0, w: 0, h: 0 },
    buttons: [], // { id, x, y, w, h, tip }
    hoverId: null,
    draggingVol: false,

    nowPlaying: {
        handle: null,
        key: "",
        title: "Zeotrope",
        artist: "",
        album: "",
        spec: ""
    },

    formatAudioSpec(handle) {
        if (!handle) return "";
        try {
            const codec = (TF.codec ? TF.codec.EvalWithMetadb(handle) : "").trim().toUpperCase();
            const srRaw = parseInt(TF.sampleRate ? TF.sampleRate.EvalWithMetadb(handle) : "", 10) || 0;
            const bits = parseInt(TF.bits ? TF.bits.EvalWithMetadb(handle) : "", 10) || 0;
            const br = parseInt(TF.bitrate ? TF.bitrate.EvalWithMetadb(handle) : "", 10) || 0;
            const parts = [];
            if (codec) parts.push(codec === "MPEG-4 AAC" ? "AAC" : codec);
            if (srRaw > 0) {
                const khz = srRaw / 1000;
                parts.push((khz % 1 === 0 ? khz.toFixed(0) : khz.toFixed(1)) + "kHz");
            }
            if (bits > 0) parts.push(bits + "bit");
            else if (br > 0) parts.push(br + "kbps");
            return parts.join(" · ");
        } catch (e) {
            return "";
        }
    },

    updateNowPlaying() {
        const h = fb.GetNowPlaying();
        if (!h) {
            this.nowPlaying = { handle: null, key: "", title: T("idleTitle"), artist: "", album: "", spec: "" };
            Library.updatePlayingDir(null);
            WaveformBar.loadForHandle(null);
            return;
        }
        const fallback = (h.Path || h.RawPath || "").replace(/^.*[\\\/]/, "").replace(/\.[^.]+$/, "");
        const title = (TF.title.EvalWithMetadb(h) || fallback || "Unknown").trim();
        const artist = (TF.artist.EvalWithMetadb(h) || TF.albumArtist.EvalWithMetadb(h) || "").trim();
        const album = (TF.album.EvalWithMetadb(h) || "").trim();
        const spec = this.formatAudioSpec(h);
        this.nowPlaying = {
            handle: h,
            key: trackKeyOf(h),
            title,
            artist,
            album,
            spec
        };
        Library.updatePlayingDir(h);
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

    setVolumeAt(x) {
        if (!this.volRect || this.volRect.w <= 0) return;
        const ratio = Math.max(0, Math.min(1, (x - this.volRect.x) / this.volRect.w));
        fb.Volume = this.linearToVol(ratio);
    },

    getModeTooltip() {
        const order = plman.PlaybackOrder;
        if (order === 2) return T("tipModeRepeatOne");
        if (order === 3 || order === 4 || order === 5 || order === 6) return T("tipModeShuffle");
        return T("tipModeDefault");
    },

    cyclePlaybackMode() {
        // 3-mode cycle: Sequential/Loop playlist (1) -> Repeat track (2) -> Shuffle (4) -> Sequential/Loop playlist (1)
        const order = plman.PlaybackOrder;
        if (order === 0 || order === 1) plman.PlaybackOrder = 2;
        else if (order === 2) plman.PlaybackOrder = 4;
        else plman.PlaybackOrder = 1;
    },

    draw(gr, x, y, w, h) {
        this.rect = { x, y, w, h };
        this.buttons = [];
        this.coverInfoRect = null;
        const c = Theme.c;

        gr.FillSolidRect(x, y, w, h, c.bgPlayer);

        const midX = x + Math.floor(w / 2);
        const midY = y + Math.floor(h / 2) + S(2);

        // --- CENTER: [Heart] [Prev] (Play/Pause) [Next] [Mode] ---
        const playR = S(21);
        const sideR = S(17);
        this.buttons.push({ id: "play", x: midX - playR, y: midY - playR, w: playR * 2, h: playR * 2, tip: T("tipPlay") });
        const playHover = (this.hoverId === "play");
        gr.SetSmoothingMode(4);
        gr.FillEllipse(midX - playR, midY - playR, playR * 2, playR * 2, playHover ? c.playBtnHover : c.playBtnBg);
        const playFg = playHover ? c.textOnAccent : c.playBtnFg;
        if (fb.IsPlaying && !fb.IsPaused) {
            Icons.drawPause(gr, midX, midY, Sf(9.2), playFg);
        } else {
            Icons.drawPlay(gr, midX, midY, Sf(9.2), playFg);
        }

        // Prev (left of play)
        const prevX = midX - S(54);
        this.buttons.push({ id: "prev", x: prevX - sideR, y: midY - sideR, w: sideR * 2, h: sideR * 2, tip: T("tipPrev") });
        if (this.hoverId === "prev") gr.FillEllipse(prevX - sideR, midY - sideR, sideR * 2, sideR * 2, c.bgHover);
        Icons.drawPrev(gr, prevX, midY, Sf(8.2), this.hoverId === "prev" ? c.text : c.iconMain);

        // Heart (left of prev)
        const heartX = midX - S(104);
        const isFav = this.nowPlaying.handle ? Favorites.has(this.nowPlaying.key) : false;
        this.buttons.push({ id: "heart", x: heartX - sideR, y: midY - sideR, w: sideR * 2, h: sideR * 2, tip: isFav ? T("tipUnfav") : T("tipFav") });
        if (this.hoverId === "heart") gr.FillEllipse(heartX - sideR, midY - sideR, sideR * 2, sideR * 2, c.bgHover);
        Icons.drawHeart(gr, heartX, midY, Sf(7.2), isFav, (isFav || this.hoverId === "heart") ? c.heartActive : c.iconMuted);

        // Next (right of play)
        const nextX = midX + S(54);
        this.buttons.push({ id: "next", x: nextX - sideR, y: midY - sideR, w: sideR * 2, h: sideR * 2, tip: T("tipNext") });
        if (this.hoverId === "next") gr.FillEllipse(nextX - sideR, midY - sideR, sideR * 2, sideR * 2, c.bgHover);
        Icons.drawNext(gr, nextX, midY, Sf(8.2), this.hoverId === "next" ? c.text : c.iconMain);

        // Playback mode (right of next): Sequential (loop playlist) / Repeat track / Shuffle
        const modeX = midX + S(104);
        const order = plman.PlaybackOrder;
        const isShuffle = (order === 3 || order === 4 || order === 5 || order === 6);
        const isSingle = (order === 2);
        const modeActive = isShuffle || isSingle || order === 1;
        const modeCol = (this.hoverId === "mode" || modeActive) ? c.accent : c.iconMuted;
        this.buttons.push({ id: "mode", x: modeX - sideR, y: midY - sideR, w: sideR * 2, h: sideR * 2, tip: this.getModeTooltip() });
        if (this.hoverId === "mode") gr.FillEllipse(modeX - sideR, midY - sideR, sideR * 2, sideR * 2, c.bgHover);
        if (isShuffle) {
            Icons.drawShuffle(gr, modeX, midY, Sf(7.6), modeCol);
        } else if (isSingle) {
            Icons.drawRepeat(gr, modeX, midY, Sf(8.2), modeCol);
        } else {
            Icons.drawSequential(gr, modeX, midY, Sf(8.0), modeCol);
        }

        // --- LEFT: Now-playing cover, title, artist (click to toggle Zoetrope view) ---
        const leftMaxX = heartX - sideR - S(18);
        const covS = Math.min(S(50), h - S(26));
        const covX = x + S(16);
        const covY = midY - Math.floor(covS / 2);
        const infoX = covX + covS + S(12);
        const infoW = Math.max(S(60), leftMaxX - infoX);

        this.coverInfoRect = { x: covX, y: covY - S(4), w: Math.max(covS, Math.min(S(320), leftMaxX - covX)), h: covS + S(8) };
        if (this.hoverId === "cover" && this.nowPlaying.handle) {
            gr.SetSmoothingMode(4);
            gr.FillRoundRect(covX - S(4), covY - S(4), covS + S(8), covS + S(8), S(8), S(8), c.bgHover);
        }

        const img = this.nowPlaying.handle ? ArtCache.get(this.nowPlaying.handle, Math.max(140, covS * 2), "thumb") : null;
        if (img) {
            drawCoverFit(gr, img, covX, covY, covS, covS);
            gr.DrawRect(covX, covY, covS, covS, 1, withAlpha(c.border, 160));
        } else {
            Icons.drawCoverPlaceholder(gr, covX, covY, covS, covS, S(6));
        }

        if (this.nowPlaying.handle && this.hoverId === "cover") {
            gr.FillSolidRect(covX, covY, covS, covS, RGBA(0, 0, 0, 88));
            if (ZoetropeView.isOpen()) {
                Icons.drawChevronDown(gr, covX + covS / 2, covY + covS / 2, Sf(6.5), RGB(255, 255, 255));
            } else {
                Icons.drawChevronUp(gr, covX + covS / 2, covY + covS / 2, Sf(6.5), RGB(255, 255, 255));
            }
        }

        if (!this.nowPlaying.handle) {
            gr.GdiDrawText(this.nowPlaying.title, Theme.fonts.bodyBold, c.textSecondary, infoX, covY, infoW, covS, DT_LEFT | DT_VCENTER | DT_SINGLELINE | DT_END_ELLIPSIS | DT_NOPREFIX);
        } else {
            gr.GdiDrawText(this.nowPlaying.title, Theme.fonts.bodyBold, c.text, infoX, covY + S(4), infoW, S(21), DT_LEFT | DT_VCENTER | DT_SINGLELINE | DT_END_ELLIPSIS | DT_NOPREFIX);
            gr.GdiDrawText(this.nowPlaying.artist || " ", Theme.fonts.small, c.textSecondary, infoX, covY + S(26), infoW, S(18), DT_LEFT | DT_VCENTER | DT_SINGLELINE | DT_END_ELLIPSIS | DT_NOPREFIX);
        }

        // --- RIGHT: Minimal mute toggle + sleek volume slider ---
        const rightEnd = x + w - S(18);
        const volW = S(88);
        const volX = rightEnd - volW;
        const muteX = volX - S(18);
        if (muteX - S(16) > modeX + sideR + S(16)) {
            this.volRect = { x: volX, y: midY - S(12), w: volW, h: S(24) };
            this.buttons.push({ id: "mute", x: muteX - S(13), y: midY - S(13), w: S(26), h: S(26), tip: T("tipMute") });
            const muted = fb.Volume <= -99;
            Icons.drawVolume(gr, muteX, midY, Sf(6.8), (muted || this.hoverId === "mute") ? c.accent : c.iconMuted, muted);

            const vLin = this.volToLinear(fb.Volume);
            const trH = Math.max(3, S(3.5));
            const trackY = midY - Math.floor(trH / 2);
            gr.SetSmoothingMode(4);
            safeFillRoundRect(gr, volX, trackY, volW, trH, trH / 2, trH / 2, c.borderStrong);
            const fillW = Math.max(0, Math.round(volW * vLin));
            if (fillW > 0) {
                safeFillRoundRect(gr, volX, trackY, fillW, trH, trH / 2, trH / 2, c.accent);
            }
            const thumbR = (this.hoverId === "vol" || this.draggingVol) ? Sf(5.8) : Sf(4.6);
            const thumbX = volX + fillW;
            gr.FillEllipse(thumbX - thumbR, midY - thumbR, thumbR * 2, thumbR * 2, c.accent);

            // Subtle clickable audio format readout (shown only when there is plenty of horizontal room)
            if (this.nowPlaying.spec) {
                const specRight = muteX - S(26);
                const specAvail = specRight - (modeX + sideR + S(24));
                if (specAvail >= S(120)) {
                    const specW = Math.min(specAvail, Math.max(S(60), gr.CalcTextWidth(this.nowPlaying.spec, Theme.fonts.tiny, true) + S(8)));
                    const specX = specRight - specW;
                    const specRect = { id: "spec", x: specX, y: midY - S(12), w: specW, h: S(24), tip: T("tipAudioSpec") };
                    this.buttons.push(specRect);
                    gr.GdiDrawText(
                        this.nowPlaying.spec,
                        Theme.fonts.tiny,
                        this.hoverId === "spec" ? c.accent : c.textMuted,
                        specX, specRect.y, specW, specRect.h,
                        DT_RIGHT | DT_VCENTER | DT_SINGLELINE | DT_END_ELLIPSIS | DT_NOPREFIX
                    );
                }
            }
        } else {
            this.volRect = { x: 0, y: 0, w: 0, h: 0 };
        }
    },

    onMouseDown(x, y) {
        if (!pointInRect(x, y, this.rect)) return false;

        if (this.volRect && this.volRect.w > 0 && pointInRect(x, y, this.volRect)) {
            this.draggingVol = true;
            this.setVolumeAt(x);
            return true;
        }

        if (this.coverInfoRect && pointInRect(x, y, this.coverInfoRect)) {
            if (this.nowPlaying.handle) ZoetropeView.toggle();
            return true;
        }

        for (const b of this.buttons) {
            if (pointInRect(x, y, b)) {
                switch (b.id) {
                    case "play": fb.PlayOrPause(); break;
                    case "spec": fb.RunMainMenuCommand("File/Preferences"); break;
                    case "prev":
                        if (typeof ZoetropeView !== "undefined") ZoetropeView.hintDirection(-1);
                        fb.Prev();
                        break;
                    case "next":
                        if (typeof ZoetropeView !== "undefined") ZoetropeView.hintDirection(1);
                        fb.Next();
                        break;
                    case "heart":
                        if (this.nowPlaying.handle) Favorites.toggle(this.nowPlaying.key);
                        break;
                    case "mode":
                        this.cyclePlaybackMode();
                        break;
                    case "mute":
                        fb.VolumeMute();
                        break;
                }
                window.Repaint();
                return true;
            }
        }
        return true;
    },

    onMouseMove(x, y) {
        if (this.draggingVol) {
            this.setVolumeAt(x);
            return true;
        }
        if (!pointInRect(x, y, this.rect)) {
            if (this.hoverId !== null) {
                this.hoverId = null;
                return true;
            }
            return false;
        }
        let nextHover = null;
        let nextTip = "";
        if (this.volRect && this.volRect.w > 0 && pointInRect(x, y, this.volRect)) {
            nextHover = "vol";
        } else if (this.coverInfoRect && pointInRect(x, y, this.coverInfoRect) && this.nowPlaying.handle) {
            nextHover = "cover";
            nextTip = ZoetropeView.isOpen() ? T("tipCloseDetails") : T("tipDetails");
        } else {
            for (const b of this.buttons) {
                if (pointInRect(x, y, b)) {
                    nextHover = b.id;
                    nextTip = b.tip || "";
                    break;
                }
            }
        }
        if (nextHover !== this.hoverId) {
            this.hoverId = nextHover;
            if (typeof setTooltip === "function") setTooltip(nextTip);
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
            fb.Volume = this.linearToVol(Math.max(0, Math.min(1, cur + step * 0.05)));
            return true;
        }
        return false;
    }
};
