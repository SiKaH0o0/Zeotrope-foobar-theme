"use strict";

/**
 * Zoetrope (走马灯) immersive song-detail overlay.
 *
 * Covers the entire area above the bottom player bar:
 * - Left (~74% width): Large illuminated album cover picture frame over a soft
 *   StackBlur ambient backdrop.
 * - Right (~26% width): Calm, synced scrolling lyrics panel (click any synced
 *   lyric line to seek; plain-text lyrics scroll smoothly with wheel).
 * - Track-change transition: Incoming and outgoing frames slide horizontally
 *   across a subtle film gap like a moving zoetrope strip (420ms easeOutCubic).
 */

const ZoetropeView = {
    rect: { x: 0, y: 0, w: 0, h: 0 },
    openTarget: 0,     // 0 = closed, 1 = open
    openProgress: 0,   // animated 0..1
    openTimer: 0,
    openLastMs: 0,

    // Slide animation across tracks (outgoing frame -> incoming frame)
    currentFrame: null, // { handle, key, title, artist, album, lyrics }
    prevFrame: null,
    slideDir: 1,        // 1 = next (slides left), -1 = prev (slides right)
    slideProgress: 1,   // 0..1 (1 = settled)
    slideTimer: 0,
    slideLastMs: 0,
    hintedDir: 0,       // set by Prev/Next buttons or arrow keys
    hintedAt: 0,
    wheelCooldownUntil: 0,

    // Lyrics smooth scroll state
    lyricScrollY: 0,
    lyricTargetScrollY: 0,
    lyricScrollTimer: 0,
    lyricMaxScroll: 0,
    lyricTopOffsets: [],
    lyricLinesRect: [], // hitboxes for click-to-seek
    lastActiveLyric: -1,
    manualLyricUntil: 0,
    hoverLyricIdx: -1,

    // Overlay chrome controls
    topButtons: [],
    prevArrowRect: null,
    nextArrowRect: null,
    hoverBtnId: null,
    hoverInFrame: false,
    maxArea: null,

    isOpen() {
        return this.openTarget === 1 || this.openProgress > 0.01;
    },

    buildFrame(handle, loadLyricsNow) {
        if (!handle) return null;
        const fallback = (handle.Path || handle.RawPath || "").replace(/^.*[\\\/]/, "").replace(/\.[^.]+$/, "");
        return {
            handle,
            key: trackKeyOf(handle),
            title: (TF.title.EvalWithMetadb(handle) || fallback || "Unknown").trim(),
            artist: (TF.artist.EvalWithMetadb(handle) || TF.albumArtist.EvalWithMetadb(handle) || "").trim(),
            album: (TF.album.EvalWithMetadb(handle) || "").trim(),
            // Defer synchronous .lrc disk reads until Zoetrope is actually visible.
            lyrics: loadLyricsNow ? Lyrics.get(handle) : null
        };
    },

    updateCurrentMeta(handle) {
        if (!handle || !this.currentFrame) return;
        if (trackKeyOf(handle) !== this.currentFrame.key) return;
        const fallback = (handle.Path || handle.RawPath || "").replace(/^.*[\\\/]/, "").replace(/\.[^.]+$/, "");
        this.currentFrame.title = (TF.title.EvalWithMetadb(handle) || fallback || "Unknown").trim();
        this.currentFrame.artist = (TF.artist.EvalWithMetadb(handle) || TF.albumArtist.EvalWithMetadb(handle) || "").trim();
        this.currentFrame.album = (TF.album.EvalWithMetadb(handle) || "").trim();
    },

    hintDirection(dir) {
        this.hintedDir = dir < 0 ? -1 : 1;
        this.hintedAt = Date.now();
    },

    syncTrack(handle, forceInstant) {
        const nextKey = handle ? trackKeyOf(handle) : "";
        const curKey = this.currentFrame ? this.currentFrame.key : "";
        if (nextKey === curKey && !forceInstant) return;

        const nextFrame = this.buildFrame(handle, this.isOpen());
        if (!nextFrame) {
            this.currentFrame = null;
            this.prevFrame = null;
            this.slideProgress = 1;
            this.hintedDir = 0;
            this.lyricLinesRect = [];
            return;
        }

        if (!this.currentFrame || forceInstant || !this.isOpen()) {
            this.prevFrame = null;
            this.currentFrame = nextFrame;
            this.slideProgress = 1;
            this.hintedDir = 0;
        } else {
            this.prevFrame = this.currentFrame;
            this.currentFrame = nextFrame;
            // Expire stale direction hints (e.g., user pressed Prev on a single-track repeat).
            const hintValid = (this.hintedDir !== 0) && (Date.now() - this.hintedAt < 1200);
            this.slideDir = hintValid ? this.hintedDir : 1;
            this.hintedDir = 0;
            this.slideProgress = 0;
            this.startSlideAnim();
        }

        this.lyricScrollY = 0;
        this.lyricTargetScrollY = 0;
        this.lastActiveLyric = -1;
        this.manualLyricUntil = 0;
        this.lyricLinesRect = [];
    },

    open() {
        const np = fb.GetNowPlaying();
        if (!np) return;
        if (!this.currentFrame || this.currentFrame.key !== trackKeyOf(np)) {
            this.syncTrack(np, true);
        }
        if (this.currentFrame && this.currentFrame.lyrics === null) {
            this.currentFrame.lyrics = Lyrics.get(this.currentFrame.handle);
        }
        this.openTarget = 1;
        this.ensureOpenTimer();
    },

    close() {
        this.openTarget = 0;
        this.ensureOpenTimer();
    },

    toggle() {
        if (this.openTarget === 1) this.close();
        else this.open();
    },

    stopTimers() {
        if (this.openTimer) { clearInterval(this.openTimer); this.openTimer = 0; }
        if (this.slideTimer) { clearInterval(this.slideTimer); this.slideTimer = 0; }
        if (this.lyricScrollTimer) { clearInterval(this.lyricScrollTimer); this.lyricScrollTimer = 0; }
    },

    ensureOpenTimer() {
        if (this.openTimer) return;
        this.openLastMs = performance.now();
        this.openTimer = setInterval(() => {
            const now = performance.now();
            const dt = Math.max(0, Math.min(60, now - (this.openLastMs || now)));
            this.openLastMs = now;
            const step = dt / 240;
            if (this.openProgress < this.openTarget) {
                this.openProgress = Math.min(this.openTarget, this.openProgress + step);
            } else if (this.openProgress > this.openTarget) {
                this.openProgress = Math.max(this.openTarget, this.openProgress - step);
            }
            window.Repaint();
            if (this.openProgress === this.openTarget) {
                clearInterval(this.openTimer);
                this.openTimer = 0;
            }
        }, 16);
    },

    startSlideAnim() {
        if (this.slideTimer) return;
        this.slideLastMs = performance.now();
        this.slideTimer = setInterval(() => {
            const now = performance.now();
            const dt = Math.max(0, Math.min(60, now - (this.slideLastMs || now)));
            this.slideLastMs = now;
            this.slideProgress = Math.min(1, this.slideProgress + dt / 420);
            if (this.rect.w > 0 && this.rect.h > 0) {
                window.RepaintRect(this.rect.x, this.rect.y, this.rect.w, this.rect.h);
            } else {
                window.Repaint();
            }
            if (this.slideProgress >= 1) {
                this.prevFrame = null;
                clearInterval(this.slideTimer);
                this.slideTimer = 0;
            }
        }, 16);
    },

    ensureLyricScrollTimer() {
        if (this.lyricScrollTimer) return;
        this.lyricScrollTimer = setInterval(() => {
            const diff = this.lyricTargetScrollY - this.lyricScrollY;
            if (Math.abs(diff) < 0.8) {
                this.lyricScrollY = this.lyricTargetScrollY;
                clearInterval(this.lyricScrollTimer);
                this.lyricScrollTimer = 0;
            } else {
                this.lyricScrollY += diff * 0.18;
            }
            if (this.isOpen() && this.rect.w > 0) {
                window.RepaintRect(this.rect.x, this.rect.y, this.rect.w, this.rect.h);
            }
        }, 16);
    },

    onPlaybackTime() {
        if (!this.isOpen() || !this.currentFrame || !this.currentFrame.lyrics || !this.currentFrame.lyrics.synced) return;
        const range = Lyrics.getActiveRange(this.currentFrame.lyrics, fb.PlaybackTime);
        if (range.start !== this.lastActiveLyric) {
            this.lastActiveLyric = range.start;
            if (Date.now() > this.manualLyricUntil && range.start >= 0) {
                const topOff = (this.lyricTopOffsets && this.lyricTopOffsets[range.start] !== undefined)
                    ? this.lyricTopOffsets[range.start]
                    : range.start * S(40);
                const centerOff = Math.max(0, Math.floor((this.rect.h - S(160)) * 0.36));
                this.lyricTargetScrollY = Math.max(0, Math.min(this.lyricMaxScroll, topOff - centerOff));
                this.ensureLyricScrollTimer();
            }
            window.RepaintRect(this.rect.x, this.rect.y, this.rect.w, this.rect.h);
        }
    },

    drawFrame(gr, frame, offsetX, y, w, h, isCurrent) {
        const c = Theme.c;
        const fx = offsetX;
        if (isCurrent) this.lyricLinesRect = [];
        gr.PushClip(fx, y, w, h);

        // Ambient blurred backdrop
        gr.FillSolidRect(fx, y, w, h, c.zoetropeBg);
        const blur = frame ? ArtCache.getBlur(frame.handle) : null;
        if (blur) {
            drawCoverFit(gr, blur, fx, y, w, h);
        }
        gr.FillSolidRect(fx, y, w, h, c.zoetropeScrim);

        if (!frame) {
            gr.PopClip();
            return;
        }
        // Lazy-load lyrics only once the overlay actually renders this frame.
        if (frame.lyrics === null) {
            frame.lyrics = Lyrics.get(frame.handle);
        }

        // Proportion: Left ~74% full-bleed cover picture frame, Right ~26% lyrics
        const leftW = Math.round(w * 0.74);
        const rightX = fx + leftW;
        const rightW = Math.max(S(160), w - leftW);

        // --- LEFT 74%: Full-bleed illuminated cover art (falls back to @thumb immediately while @full loads) ---
        const artTarget = Math.min(1200, Math.max(600, Math.round(Math.max(leftW, h) * 1.1)));
        const coverImg = ArtCache.get(frame.handle, artTarget, "full") || ArtCache.get(frame.handle, 240, "thumb");

        if (coverImg) {
            drawCoverFit(gr, coverImg, fx, y, leftW, h);
            // Very subtle edge gradient toward the lyrics panel for seamless visual flow
            const fadeW = Math.min(S(56), Math.round(leftW * 0.1));
            // Angle 1 avoids a known GDI+/JSplitter rendering artifact at exact 0 degrees.
            gr.FillGradRect(fx + leftW - fadeW, y, fadeW, h, 1, withAlpha(c.zoetropeBg, 0), withAlpha(c.zoetropeBg, 140));
        } else {
            const sq = Math.min(leftW - S(48), h - S(96), S(540));
            const px = fx + Math.round((leftW - sq) / 2);
            const py = y + Math.round((h - sq) / 2);
            gr.SetSmoothingMode(4);
            safeFillRoundRect(gr, px, py + S(8), sq, sq, S(12), S(12), c.shadow);
            Icons.drawCoverPlaceholder(gr, px, py, sq, sq, S(12));
        }

        // --- RIGHT 26%: Calm Lyrics Panel ---
        const lPadX = Math.max(S(20), Math.round(rightW * 0.08));
        const lX = rightX + lPadX;
        const lW = Math.max(S(100), rightW - lPadX * 2);

        const headY = y + S(52);
        gr.GdiDrawText(frame.title, Theme.fonts.titleLg, c.zoetropeLyricActive, lX, headY, lW, S(24), DT_LEFT | DT_VCENTER | DT_SINGLELINE | DT_END_ELLIPSIS | DT_NOPREFIX);
        const sub = [frame.artist, frame.album].filter(Boolean).join(" · ");
        if (sub) {
            gr.GdiDrawText(sub, Theme.fonts.small, c.textSecondary, lX, headY + S(26), lW, S(18), DT_LEFT | DT_VCENTER | DT_SINGLELINE | DT_END_ELLIPSIS | DT_NOPREFIX);
        }
        gr.DrawLine(lX, headY + S(54), lX + lW, headY + S(54), 1, withAlpha(c.borderStrong, 90));

        const lTop = headY + S(68);
        const lH = Math.max(S(60), (y + h - S(26)) - lTop);
        const lyrics = frame.lyrics;

        if (!lyrics || !lyrics.lines || lyrics.lines.length === 0) {
            gr.GdiDrawText(T("noLyrics"), Theme.fonts.body, c.textMuted, lX, lTop, lW, lH, DT_CENTER | DT_VCENTER | DT_SINGLELINE);
        } else {
            const lines = lyrics.lines;
            const range = (isCurrent && lyrics.synced) ? Lyrics.getActiveRange(lyrics, fb.PlaybackTime) : { start: -1, end: -1 };
            const curScroll = isCurrent ? this.lyricScrollY : 0;

            // Compute wrapped heights per line using each row's actual font line height so bold CJK wraps stay roomy.
            const dimLineH = S(26);
            const actLineH = S(31);
            const gapH = S(14);
            let totalH = S(20);
            const heights = new Array(lines.length);
            const offsets = new Array(lines.length);
            for (let i = 0; i < lines.length; i++) {
                offsets[i] = totalH;
                const isAct = (i >= range.start && i <= range.end);
                const font = isAct ? Theme.fonts.lyricActive : Theme.fonts.lyric;
                let wrappedCount = 1;
                try {
                    const est = gr.EstimateLineWrap(lines[i].text, font, lW);
                    if (Array.isArray(est)) wrappedCount = Math.max(1, Math.floor(est.length / 2));
                } catch (e) {}
                const rowH = wrappedCount * (isAct ? actLineH : dimLineH) + gapH;
                heights[i] = rowH;
                totalH += rowH;
            }
            totalH += S(100);

            if (isCurrent) {
                this.lyricTopOffsets = offsets;
                const maxSc = Math.max(0, totalH - lH);
                this.lyricMaxScroll = maxSc;
                this.lyricScrollY = Math.max(0, Math.min(this.lyricScrollY, maxSc));
                this.lyricTargetScrollY = Math.max(0, Math.min(this.lyricTargetScrollY, maxSc));
            }

            gr.PushClip(lX - S(4), lTop, lW + S(8), lH);
            let ly = lTop + S(20) - curScroll;
            for (let i = 0; i < lines.length; i++) {
                const rowH = heights[i];
                if (ly + rowH >= lTop && ly <= lTop + lH) {
                    const isAct = (i >= range.start && i <= range.end);
                    const isHover = (isCurrent && this.hoverLyricIdx === i && lyrics.synced);
                    const font = isAct ? Theme.fonts.lyricActive : Theme.fonts.lyric;
                    let col = isAct ? c.zoetropeLyricActive : c.zoetropeLyricDim;
                    if (isHover && !isAct) col = withAlpha(c.zoetropeLyricActive, 210);

                    gr.GdiDrawText(
                        lines[i].text,
                        font,
                        col,
                        lX, ly, lW, rowH - gapH + S(6),
                        DT_LEFT | DT_WORDBREAK | DT_NOPREFIX
                    );
                    if (isCurrent) {
                        this.lyricLinesRect.push({ idx: i, time: lines[i].time, x: lX, y: ly, w: lW, h: rowH });
                    }
                }
                ly += rowH;
            }
            gr.PopClip();
        }

        gr.PopClip();
    },

    draw(gr, x, y, w, h) {
        this.rect = { x, y, w, h };
        this.topButtons = [];
        this.prevArrowRect = null;
        this.nextArrowRect = null;
        if (this.openProgress <= 0.005 || w <= 0 || h <= 0) return;

        const c = Theme.c;
        const openEase = easeOutCubic(this.openProgress);
        const yOff = Math.round((1 - openEase) * S(38));
        const oy = y + yOff;

        gr.PushClip(x, y, w, h);

        // Film-strip horizontal slide between previous and current track frames
        if (this.prevFrame && this.slideProgress < 1) {
            const sEase = easeOutCubic(this.slideProgress);
            const gap = S(24);
            const span = w + gap;
            const shift = Math.round(sEase * span * this.slideDir);
            // Fill film gap color
            gr.FillSolidRect(x, oy, w, h, c.zoetropeGap);
            this.drawFrame(gr, this.prevFrame, x - shift, oy, w, h, false);
            this.drawFrame(gr, this.currentFrame, x + this.slideDir * span - shift, oy, w, h, true);
        } else {
            this.drawFrame(gr, this.currentFrame, x, oy, w, h, true);
        }

        // Subtle overlay top chrome: Back/Close button (top-left) + Sun/Moon & Window controls (top-right)
        const topH = S(44);
        const backBtnS = S(34);
        const bx = x + S(14);
        const by = oy + S(8);
        this.topButtons.push({ id: "close_overlay", x: bx, y: by, w: backBtnS, h: backBtnS, tip: T("tipCloseDetails") });
        if (this.hoverBtnId === "close_overlay") {
            gr.SetSmoothingMode(4);
            gr.FillEllipse(bx, by, backBtnS, backBtnS, c.zoetropeArrowBg);
        }
        Icons.drawChevronDown(gr, bx + backBtnS / 2, by + backBtnS / 2, Sf(7.2), c.text);

        // Right window controls
        const wbW = S(44);
        const wbH = S(34);
        const closeX = x + w - wbW;
        const maxX = closeX - wbW;
        const minX = maxX - wbW;
        const gearX = minX - wbW - S(6);
        const themeX = gearX - wbW;

        if (!this.maxArea || this.maxArea.x !== maxX || this.maxArea.y !== y ||
            this.maxArea.w !== wbW || this.maxArea.h !== wbH) {
            try {
                if (fb.Window && typeof fb.Window.SetMaximizeButtonArea === "function") {
                    fb.Window.SetMaximizeButtonArea(maxX, y, wbW, wbH);
                    this.maxArea = { x: maxX, y, w: wbW, h: wbH };
                }
            } catch (e) {}
        }

        this.topButtons.push({ id: "theme", x: themeX, y: oy, w: wbW, h: wbH, tip: T("tipTheme") });
        this.topButtons.push({ id: "settings", x: gearX, y: oy, w: wbW, h: wbH, tip: T("tipSettings") });
        this.topButtons.push({ id: "win_min", x: minX, y: oy, w: wbW, h: wbH, tip: T("tipMin") });
        this.topButtons.push({ id: "win_max", x: maxX, y: oy, w: wbW, h: wbH, tip: T("tipMax") });
        this.topButtons.push({ id: "win_close", x: closeX, y: oy, w: wbW, h: wbH, tip: T("tipClose") });

        const isDark = Theme.mode === "dark";
        if (this.hoverBtnId === "theme") gr.FillSolidRect(themeX, oy, wbW, wbH, c.zoetropeArrowBg);
        Icons.drawSunMoon(gr, themeX + wbW / 2, oy + wbH / 2, Sf(8.6), isDark, this.hoverBtnId === "theme" ? c.accent : c.iconMain);
        if (this.hoverBtnId === "settings") gr.FillSolidRect(gearX, oy, wbW, wbH, c.zoetropeArrowBg);
        Icons.drawGear(gr, gearX + wbW / 2, oy + wbH / 2, Sf(7.6), this.hoverBtnId === "settings" ? c.accent : c.iconMain);
        if (this.hoverBtnId === "win_min") gr.FillSolidRect(minX, oy, wbW, wbH, c.zoetropeArrowBg);
        gr.DrawLine(minX + S(15), oy + wbH / 2, minX + wbW - S(15), oy + wbH / 2, Sf(1.5), c.iconMain);
        if (this.hoverBtnId === "win_max") gr.FillSolidRect(maxX, oy, wbW, wbH, c.zoetropeArrowBg);
        const sq = S(10);
        gr.DrawRect(maxX + Math.floor((wbW - sq) / 2), oy + Math.floor((wbH - sq) / 2), sq, sq, Sf(1.4), c.iconMain);
        const closeHov = this.hoverBtnId === "win_close";
        if (closeHov) gr.FillSolidRect(closeX, oy, wbW, wbH, RGB(232, 17, 35));
        Icons.drawClose(gr, closeX + wbW / 2, oy + wbH / 2, Sf(5.4), closeHov ? RGB(255, 255, 255) : c.iconMain);

        // Gentle left/right Zoetrope frame navigation arrows inside the cover area
        const leftW = Math.round(w * 0.74);
        const arrowS = S(38);
        const arrowY = oy + Math.floor(h / 2 - arrowS / 2);
        this.prevArrowRect = { x: x + S(12), y: arrowY, w: arrowS, h: arrowS };
        this.nextArrowRect = { x: x + leftW - arrowS - S(12), y: arrowY, w: arrowS, h: arrowS };

        if (this.hoverInFrame || this.hoverBtnId === "prev_frame" || this.hoverBtnId === "next_frame") {
            gr.SetSmoothingMode(4);
            gr.FillEllipse(this.prevArrowRect.x, this.prevArrowRect.y, arrowS, arrowS, c.zoetropeArrowBg);
            Icons.drawChevronLeft(gr, this.prevArrowRect.x + arrowS / 2, this.prevArrowRect.y + arrowS / 2, Sf(7.5), this.hoverBtnId === "prev_frame" ? c.accent : c.text);
            gr.FillEllipse(this.nextArrowRect.x, this.nextArrowRect.y, arrowS, arrowS, c.zoetropeArrowBg);
            Icons.drawChevronRight(gr, this.nextArrowRect.x + arrowS / 2, this.nextArrowRect.y + arrowS / 2, Sf(7.5), this.hoverBtnId === "next_frame" ? c.accent : c.text);
        }

        gr.PopClip();
    },

    onMouseDown(x, y) {
        if (!this.isOpen() || !pointInRect(x, y, this.rect)) return false;

        for (const b of this.topButtons) {
            if (pointInRect(x, y, b)) {
                switch (b.id) {
                    case "close_overlay": this.close(); break;
                    case "theme": Theme.toggle(); break;
                    case "settings":
                        if (typeof openSettingsMenu === "function") {
                            openSettingsMenu(b.x + b.w, b.y + b.h + S(6), { anchorRight: true });
                        }
                        return true;
                    case "win_min": try { fb.Window.Minimize(); } catch (e) {} break;
                    case "win_max":
                        try {
                            if (fb.Window.IsMaximized) fb.Window.Restore();
                            else fb.Window.Maximize();
                        } catch (e) {}
                        break;
                    case "win_close": try { fb.Window.Close(); } catch (e) {} break;
                }
                window.Repaint();
                return true;
            }
        }

        if (this.prevArrowRect && pointInRect(x, y, this.prevArrowRect)) {
            this.hintDirection(-1);
            fb.Prev();
            return true;
        }
        if (this.nextArrowRect && pointInRect(x, y, this.nextArrowRect)) {
            this.hintDirection(1);
            fb.Next();
            return true;
        }

        // Click a synced lyric line to seek directly to it
        if (this.currentFrame && this.currentFrame.lyrics && this.currentFrame.lyrics.synced) {
            for (const lr of this.lyricLinesRect) {
                if (pointInRect(x, y, lr) && lr.time >= 0) {
                    fb.PlaybackTime = lr.time;
                    this.manualLyricUntil = 0;
                    return true;
                }
            }
        }

        // Drag empty top region to move window
        if (y <= this.rect.y + S(44)) {
            try {
                if (fb.Window && typeof fb.Window.MoveStart === "function") {
                    fb.Window.MoveStart();
                }
            } catch (e) {}
            return true;
        }
        return true;
    },

    onDoubleClick(x, y) {
        if (!this.isOpen() || !pointInRect(x, y, this.rect)) return false;
        if (y <= this.rect.y + S(44)) {
            for (const b of this.topButtons) if (pointInRect(x, y, b)) return false;
            try {
                if (fb.Window.IsMaximized) fb.Window.Restore();
                else fb.Window.Maximize();
            } catch (e) {}
            return true;
        }
        return false;
    },

    onMouseMove(x, y) {
        if (!this.isOpen() || !pointInRect(x, y, this.rect)) {
            const changed = (this.hoverBtnId !== null || this.hoverLyricIdx !== -1 || this.hoverInFrame);
            this.hoverBtnId = null;
            this.hoverLyricIdx = -1;
            this.hoverInFrame = false;
            return changed;
        }

        const leftW = Math.round(this.rect.w * 0.74);
        const nInFrame = (x < this.rect.x + leftW && y > this.rect.y + S(44));

        let nBtn = null;
        let nTip = "";
        for (const b of this.topButtons) {
            if (pointInRect(x, y, b)) {
                nBtn = b.id;
                nTip = b.tip || "";
                break;
            }
        }
        if (!nBtn && this.prevArrowRect && pointInRect(x, y, this.prevArrowRect)) {
            nBtn = "prev_frame";
            nTip = T("tipPrev");
        } else if (!nBtn && this.nextArrowRect && pointInRect(x, y, this.nextArrowRect)) {
            nBtn = "next_frame";
            nTip = T("tipNext");
        }

        let nLyric = -1;
        if (!nBtn) {
            for (const lr of this.lyricLinesRect) {
                if (pointInRect(x, y, lr)) { nLyric = lr.idx; break; }
            }
        }

        const changed = (nBtn !== this.hoverBtnId || nLyric !== this.hoverLyricIdx || nInFrame !== this.hoverInFrame);
        this.hoverBtnId = nBtn;
        this.hoverLyricIdx = nLyric;
        this.hoverInFrame = nInFrame;
        if (changed && typeof setTooltip === "function") setTooltip(nTip);
        return changed;
    },

    onWheel(x, y, step) {
        if (!this.isOpen() || !pointInRect(x, y, this.rect)) return false;
        const leftW = Math.round(this.rect.w * 0.74);
        if (x >= this.rect.x + leftW) {
            // Scroll lyrics panel manually (pause auto-follow briefly)
            this.manualLyricUntil = Date.now() + 4000;
            this.lyricTargetScrollY = Math.max(0, Math.min(this.lyricMaxScroll, this.lyricTargetScrollY - step * S(56)));
            this.ensureLyricScrollTimer();
            return true;
        }
        // Wheel over the big picture frame slides smoothly between tracks (debounced for trackpads).
        const now = Date.now();
        if (now < this.wheelCooldownUntil) return true;
        if (step > 0) {
            this.wheelCooldownUntil = now + 280;
            this.hintDirection(-1);
            fb.Prev();
        } else if (step < 0) {
            this.wheelCooldownUntil = now + 280;
            this.hintDirection(1);
            fb.Next();
        }
        return true;
    },

    onKeyDown(vkey) {
        if (!this.isOpen()) return false;
        if (vkey === 0x1B) { this.close(); return true; } // Esc
        if (vkey === 0x25) { this.hintDirection(-1); fb.Prev(); return true; } // Left
        if (vkey === 0x27) { this.hintDirection(1); fb.Next(); return true; }  // Right
        return false;
    }
};
