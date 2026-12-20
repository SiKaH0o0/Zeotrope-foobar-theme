"use strict";

/**
 * Waveform seekbar.
 *
 * Five renderers share playback progress and seeking: morph, soundcloud, aimp,
 * capsule, and thin. Waveform samples are decoded asynchronously with
 * utils.GetWaveformAsync and revealed as they arrive.
 *
 * The morph style is a top-layer overlay: its baseline stays fixed while the
 * bars, resting timestamps, and time pill expand upward without moving layout.
 */

const WaveformBar = {
    rect: { x: 0, y: 0, w: 0, h: 0 },
    style: "morph", // "morph" | "soundcloud" | "aimp" | "capsule" | "thin"
    POINTS: 1200, // Samples requested per track.
    waveform: null,
    cache: new Map(), // RawPath|SubSong -> decoded samples; the oldest entry is evicted above 40.
    loadedPoints: 0,
    visiblePos: 0,
    visiblePoints: 0,
    followSpeed: 0,
    loading: false,
    loadToken: 0, // Ignores callbacks from superseded track loads.
    decodeStartedMs: 0,
    revealLastMs: 0,
    revealTimer: 0,
    currentPathKey: "",

    // -----------------------------------------------------------------------
    // Interaction and animation state
    // -----------------------------------------------------------------------

    hoverX: -1,
    inHotZone: false,
    dragging: false,
    hoverDelayTimer: 0,
    animTimer: 0,
    animLastMs: 0,
    // UI expansion (pill and timestamp fade) and wave rise animate separately;
    // the wave waits until decoded samples are available.
    uiTarget: 0,
    uiProgress: 0,
    waveTarget: 0,
    waveProgress: 0,

    /** Restore the saved style, falling back to "morph". */
    init() {
        const saved = window.GetProperty("Zeotrope.SeekbarStyle", "morph");
        if (saved === "morph" || saved === "soundcloud" || saved === "aimp" || saved === "capsule" || saved === "thin") {
            this.style = saved;
        } else {
            this.style = "morph";
        }
    },

    /** Select and persist a seekbar style. */
    setStyle(st) {
        this.style = st;
        window.SetProperty("Zeotrope.SeekbarStyle", st);
        window.Repaint();
    },

    getHeight() {
        if (this.style === "morph") return S(30);
        if (this.style === "capsule" || this.style === "thin") return S(40);
        return S(58);
    },

    easeOutCubic(t) {
        const clamped = Math.max(0, Math.min(1, t));
        return 1 - Math.pow(1 - clamped, 3);
    },

    stopTimer() {
        if (this.revealTimer) {
            clearInterval(this.revealTimer);
            this.revealTimer = 0;
        }
    },

    stopHoverDelay() {
        if (this.hoverDelayTimer) {
            clearTimeout(this.hoverDelayTimer);
            this.hoverDelayTimer = 0;
        }
    },

    stopAnimTimer() {
        if (this.animTimer) {
            clearInterval(this.animTimer);
            this.animTimer = 0;
        }
    },

    repaintOverlay() {
        // Repaint the slot plus the space needed for the time pill above it.
        const padTop = S(74);
        const ry = Math.max(0, this.rect.y - padTop);
        const rh = (this.rect.y + this.rect.h) - ry;
        window.RepaintRect(this.rect.x, ry, this.rect.w, rh);
    },

    hasWaveformData() {
        return !!(this.waveform && this.visiblePoints > 0);
    },

    setExpanded(expanded) {
        this.uiTarget = expanded ? 1 : 0;
        // Start the bar animation only when samples are ready.
        this.waveTarget = (expanded && this.hasWaveformData()) ? 1 : 0;
        this.ensureAnimTimer();
    },

    ensureAnimTimer() {
        if (this.animTimer) return;
        this.animLastMs = performance.now();
        this.animTimer = setInterval(() => this.tickAnim(), 16);
    },

    tickAnim() {
        const now = performance.now();
        const dt = Math.max(0, Math.min(60, now - (this.animLastMs || now)));
        this.animLastMs = now;

        // If the user is still hovering or dragging when samples arrive, start the wave.
        if (this.uiTarget === 1 && this.hasWaveformData() && this.waveTarget === 0) {
            this.waveTarget = 1;
        }

        const dur = 200; // Overlay and wave transitions run for 200 ms.
        const step = dt / dur;

        let moving = false;
        if (this.uiProgress !== this.uiTarget) {
            if (this.uiProgress < this.uiTarget) {
                this.uiProgress = Math.min(this.uiTarget, this.uiProgress + step);
            } else {
                this.uiProgress = Math.max(this.uiTarget, this.uiProgress - step);
            }
            moving = true;
        }
        if (this.waveProgress !== this.waveTarget) {
            if (this.waveProgress < this.waveTarget) {
                this.waveProgress = Math.min(this.waveTarget, this.waveProgress + step);
            } else {
                this.waveProgress = Math.max(this.waveTarget, this.waveProgress - step);
            }
            moving = true;
        }

        this.repaintOverlay();
        if (!moving) {
            this.stopAnimTimer();
        }
    },

    ensureTimer() {
        if (this.revealTimer || !this.waveform || this.loadedPoints <= 0) return;
        this.revealLastMs = performance.now();
        this.revealTimer = setInterval(() => this.tickReveal(), 16);
    },

    tickReveal() {
        if (!this.waveform) {
            this.stopTimer();
            return;
        }
        const now = performance.now();
        const elapsed = Math.max(0, now - (this.revealLastMs || now));
        this.revealLastMs = now;

        const loaded = Math.max(0, Math.min(this.waveform.length, this.loadedPoints));
        const gap = loaded - this.visiblePos;
        if (gap <= 0.5) {
            this.visiblePos = loaded;
        } else if (elapsed > 0 && this.followSpeed > 0) {
            this.visiblePos = Math.min(loaded, this.visiblePos + this.followSpeed * elapsed);
        }
        this.visiblePoints = Math.min(loaded, Math.floor(this.visiblePos));

        // Start the wave immediately if the user is already hovering or dragging.
        if (this.uiTarget === 1 && this.visiblePoints > 0 && this.waveTarget === 0) {
            this.waveTarget = 1;
            this.ensureAnimTimer();
        }

        this.repaintOverlay();

        if (!this.loading && this.visiblePos >= this.waveform.length - 0.5) {
            this.visiblePos = this.waveform.length;
            this.visiblePoints = this.waveform.length;
            this.stopTimer();
            this.repaintOverlay();
        }
    },

    /** Decode the waveform for a track, or use the cached copy when available. */
    async loadForHandle(handle) {
        const key = handle ? (handle.RawPath + "|" + handle.SubSong) : "";
        if (key === this.currentPathKey && this.waveform) return;
        this.currentPathKey = key;

        // Bump the token so late callbacks from the previous request are ignored.
        const token = ++this.loadToken;
        this.stopTimer();
        this.waveform = null;
        this.loadedPoints = 0;
        this.visiblePos = 0;
        this.visiblePoints = 0;
        this.followSpeed = 0;
        this.loading = false;
        this.waveProgress = 0;
        this.waveTarget = 0;

        if (!handle || !(handle.Length > 0)) {
            window.Repaint();
            return;
        }

        if (this.cache.has(key)) {
            this.waveform = this.cache.get(key);
            this.loadedPoints = this.waveform.length;
            this.visiblePos = this.waveform.length;
            this.visiblePoints = this.waveform.length;
            if (this.uiTarget === 1) {
                this.waveTarget = 1;
                this.ensureAnimTimer();
            }
            window.Repaint();
            return;
        }

        this.waveform = new Float32Array(this.POINTS);
        this.loading = true;
        this.decodeStartedMs = performance.now();
        window.Repaint();

        try {
            const complete = await utils.GetWaveformAsync(
                handle,
                this.POINTS,
                0,
                0,
                (values, start) => {
                    if (token !== this.loadToken) return false;
                    this.waveform.set(values, start);
                    this.loadedPoints = Math.max(this.loadedPoints, start + values.length);
                    const elapsedMs = Math.max(1, performance.now() - this.decodeStartedMs);
                    this.followSpeed = this.loadedPoints / elapsedMs;
                    this.ensureTimer();
                    return true;
                }
            );
            if (token !== this.loadToken) return;
            this.waveform = complete;
            this.loadedPoints = complete.length;
            this.loading = false;
            this.cache.set(key, complete);
            if (this.cache.size > 40) {
                const firstKey = this.cache.keys().next().value;
                this.cache.delete(firstKey);
            }
            const elapsedMs = Math.max(1, performance.now() - this.decodeStartedMs);
            this.followSpeed = this.loadedPoints / elapsedMs;
            this.ensureTimer();
            window.Repaint();
        } catch (e) {
            if (token === this.loadToken) {
                this.loading = false;
                this.stopTimer();
                // Allow the same track to be requested again after a failed decode.
                this.waveform = null;
                this.loadedPoints = 0;
                this.visiblePos = 0;
                this.visiblePoints = 0;
                this.followSpeed = 0;
                this.waveTarget = 0;
                this.waveProgress = 0;
                this.currentPathKey = "";
                window.Repaint();
            }
        }
    },

    /** Horizontal seek range; capsule style reserves space for its side timestamps. */
    getTrackBounds() {
        const padX = (this.style === "morph") ? S(12) : S(16);
        if (this.style === "capsule") {
            const sideTimeW = S(48);
            return {
                x: this.rect.x + padX + sideTimeW,
                w: Math.max(S(40), this.rect.w - (padX + sideTimeW) * 2)
            };
        }
        return {
            x: this.rect.x + padX,
            w: Math.max(S(40), this.rect.w - padX * 2)
        };
    },

    getBaseY() {
        return this.rect.y + this.rect.h - S(28);
    },

    getHotRect() {
        if (this.style === "morph") {
            const baseY = this.getBaseY();
            const halfHot = S(14); // 28px-tall trigger around the baseline.
            const expanded = this.uiTarget === 1 || this.uiProgress > 0.01 || this.dragging;
            const top = expanded ? Math.max(this.rect.y, baseY - S(80)) : baseY - halfHot;
            return {
                x: this.rect.x,
                y: top,
                w: this.rect.w,
                h: (baseY + halfHot) - top
            };
        }
        return this.rect;
    },

    draw(gr, x, y, w, h) {
        this.rect = { x, y, w, h };
        if (w <= 0 || h <= 0) return;
        const len = fb.PlaybackLength;
        const pos = fb.PlaybackTime;
        const progress = (fb.IsPlaying && len > 0) ? Math.max(0, Math.min(1, pos / len)) : 0;
        const leftTime = fb.IsPlaying ? formatTime(pos) : "0:00";
        const rightTime = (fb.IsPlaying && len > 0) ? formatTime(len) : "0:00";

        if (this.style === "morph") {
            this.drawMorph(gr, x, y, w, h, progress, leftTime, rightTime);
            return;
        }

        const c = Theme.c;
        // Blend cleanly with the top header background for all seekbar styles.
        gr.FillSolidRect(x, y, w, h, c.bgHeader);

        if (this.style === "capsule") {
            this.drawCapsule(gr, x, y, w, h, progress, leftTime, rightTime, len);
        } else if (this.style === "thin") {
            this.drawThin(gr, x, y, w, h, progress, leftTime, rightTime, len);
        } else if (this.style === "soundcloud") {
            this.drawSoundCloud(gr, x, y, w, h, progress, leftTime, rightTime, len);
        } else {
            this.drawAimp(gr, x, y, w, h, progress, leftTime, rightTime, len);
        }
    },

    /** Style 0 (default): resting line, upward waveform, and floating time pill. */
    drawMorph(gr, x, y, w, h, progress, leftTime, rightTime) {
        const c = Theme.c;
        const padX = S(12);
        const innerX = x + padX;
        const innerW = Math.max(S(40), w - padX * 2);

        const baseY = this.getBaseY(); // The baseline stays fixed; the waveform grows upward.
        const trackH = Math.max(3, S(4.5));
        const trackTop = Math.round(baseY - trackH / 2);
        const dotR = Sf(7); // 14px diameter at 100% scale.
        const playedX = innerX + innerW * progress;

        const uiEase = this.easeOutCubic(this.uiProgress);
        const waveEase = this.easeOutCubic(this.waveProgress);
        const maxWaveH = S(36); // Maximum bar height that fits comfortably in the header.

        // 1. Single-sided waveform bars, shown only while hovering or dragging.
        let currentWavePeak = 0;
        if (waveEase > 0.01 && this.hasWaveformData()) {
            const stepPx = Math.max(3, S(4.8));
            const barW = Math.max(2, S(3));
            const barRad = Sf(1.4);
            const totalBars = Math.floor(innerW / stepPx);
            const totalPts = this.waveform.length;

            gr.SetSmoothingMode(4);
            for (let b = 0; b < totalBars; b++) {
                const bx = innerX + b * stepPx;
                const ptStart = Math.floor((b / totalBars) * totalPts);
                const ptEnd = Math.max(ptStart + 1, Math.floor(((b + 1) / totalBars) * totalPts));
                if (ptStart >= this.visiblePoints) break;

                let peak = 0;
                const endClamped = Math.min(ptEnd, this.visiblePoints);
                for (let p = ptStart; p < endClamped; p++) {
                    if (this.waveform[p] > peak) peak = this.waveform[p];
                }

                const amp = Math.pow(Math.min(1, peak), 0.78);
                const barH = Math.max(Sf(2), amp * maxWaveH * waveEase);
                if (barH > currentWavePeak) currentWavePeak = barH;

                // Split played and unplayed colors at the playhead.
                const isPlayed = (bx + barW * 0.5) <= playedX;
                const col = isPlayed ? c.wavePlayed : c.waveBg;
                gr.FillRoundRect(bx, baseY - barH, barW, barH, barRad, barRad, col);
            }
        }

        // 2. Baseline stays fixed so expanding the waveform does not shift layout.
        gr.SetSmoothingMode(4);
        gr.FillRoundRect(innerX, trackTop, innerW, trackH, trackH / 2, trackH / 2, c.waveBg);
        const fillW = Math.max(0, playedX - innerX);
        if (fillW > 0) {
            gr.FillRoundRect(innerX, trackTop, Math.max(trackH, fillW), trackH, trackH / 2, trackH / 2, c.wavePlayed);
        }

        // 3. Playhead dot.
        gr.FillEllipse(playedX - dotR, baseY - dotR, dotR * 2, dotR * 2, c.wavePlayed);

        // 4. Resting timestamps fade out as the overlay opens.
        const restAlpha = Math.round(255 * (1 - uiEase));
        if (restAlpha > 4) {
            const timeCol = withAlpha(c.textMuted, restAlpha);
            const timeY = baseY + S(7);
            const timeH = S(17);
            const timeW = S(90);
            gr.GdiDrawText(leftTime, Theme.fonts.small, timeCol, innerX, timeY, timeW, timeH, DT_LEFT | DT_VCENTER | DT_SINGLELINE);
            gr.GdiDrawText(rightTime, Theme.fonts.small, timeCol, innerX + innerW - timeW, timeY, timeW, timeH, DT_RIGHT | DT_VCENTER | DT_SINGLELINE);
        }

        // 5. Floating time pill with a pointer that tracks the playhead.
        const pillAlpha = Math.round(255 * uiEase);
        if (pillAlpha > 4) {
            const pillText = `${leftTime} / ${rightTime}`;
            const textW = gr.CalcTextWidth(pillText, Theme.fonts.smallBold, true);
            const pillW = Math.max(S(92), textW + S(22));
            const pillH = S(26);
            const triH = S(6);
            const triHalfW = S(5.5);

            // Keep the pill inside the track's horizontal bounds.
            const pillX = Math.max(innerX, Math.min(innerX + innerW - pillW, Math.round(playedX - pillW / 2)));

            // Place the pill above the waveform, or above the dot before samples arrive.
            const waveClearance = (currentWavePeak > 0) ? (currentWavePeak + S(6)) : S(14);
            const floatOffset = Math.round(S(6) * (1 - uiEase));
            const pillY = Math.max(S(2), Math.round(baseY - waveClearance - triH - pillH + floatOffset));

            const bgCol = withAlpha(c.accent, pillAlpha);
            const fgCol = withAlpha(c.textOnAccent, pillAlpha);

            gr.SetSmoothingMode(4);
            gr.FillRoundRect(pillX, pillY, pillW, pillH, pillH / 2, pillH / 2, bgCol);

            // Keep the pointer inside the pill's rounded corners.
            const tipX = Math.max(pillX + pillH / 2, Math.min(pillX + pillW - pillH / 2, playedX));
            const triTopY = pillY + pillH - Sf(0.8);
            gr.FillPolygon(bgCol, 0, [
                tipX - triHalfW, triTopY,
                tipX + triHalfW, triTopY,
                tipX, triTopY + triH
            ]);

            gr.GdiDrawText(pillText, Theme.fonts.smallBold, fgCol, pillX, pillY, pillW, pillH, DT_CENTER | DT_VCENTER | DT_SINGLELINE);
        }
    },

    /** Style 1: SoundCloud-style bars with a faint reflection. */
    drawSoundCloud(gr, x, y, w, h, progress, leftTime, rightTime, len) {
        const c = Theme.c;
        const padX = S(16);
        const innerX = x + padX;
        const innerW = Math.max(S(20), w - padX * 2);
        const waveH = Math.max(S(18), h - S(20));
        const baseY = y + Math.round(waveH * 0.72) + S(3);
        const maxUp = Math.round(waveH * 0.65);
        const maxDn = Math.round(waveH * 0.25);
        const playedX = innerX + innerW * progress;

        const stepPx = Math.max(3, S(4));
        const barW = Math.max(2, S(2.5));
        const totalBars = Math.floor(innerW / stepPx);
        const refPlayed = withAlpha(c.wavePlayed, 95);
        const refUnplayed = withAlpha(c.waveBg, 95);

        if (this.waveform && this.visiblePoints > 0) {
            const totalPts = this.waveform.length;
            for (let b = 0; b < totalBars; b++) {
                const bx = innerX + b * stepPx;
                const ptStart = Math.floor((b / totalBars) * totalPts);
                const ptEnd = Math.max(ptStart + 1, Math.floor(((b + 1) / totalBars) * totalPts));
                if (ptStart >= this.visiblePoints) break;
                let peak = 0;
                const endClamped = Math.min(ptEnd, this.visiblePoints);
                for (let p = ptStart; p < endClamped; p++) {
                    if (this.waveform[p] > peak) peak = this.waveform[p];
                }
                const amp = Math.pow(Math.min(1, peak), 0.78);
                const upH = Math.max(S(2), Math.round(amp * maxUp));
                const dnH = Math.max(S(1), Math.round(amp * maxDn));
                const isPlayed = bx + barW <= playedX;
                gr.FillSolidRect(bx, baseY - upH, barW, upH, isPlayed ? c.wavePlayed : c.waveBg);
                gr.FillSolidRect(bx, baseY + S(1), barW, dnH, isPlayed ? refPlayed : refUnplayed);
            }
        } else {
            for (let b = 0; b < totalBars; b++) {
                const bx = innerX + b * stepPx;
                const amp = 0.14 + 0.12 * Math.abs(Math.sin(b * 0.22));
                const upH = Math.max(S(2), Math.round(amp * maxUp));
                gr.FillSolidRect(bx, baseY - upH, barW, upH, c.border);
            }
        }

        const timeY = y + h - S(17);
        gr.GdiDrawText(leftTime, Theme.fonts.tiny, c.textSecondary, innerX, timeY, S(85), S(15), DT_LEFT | DT_VCENTER | DT_SINGLELINE);
        gr.GdiDrawText(rightTime, Theme.fonts.tiny, c.textSecondary, innerX + innerW - S(85), timeY, S(85), S(15), DT_RIGHT | DT_VCENTER | DT_SINGLELINE);
    },

    /** Style 2: mirrored AIMP waveform around the center line. */
    drawAimp(gr, x, y, w, h, progress, leftTime, rightTime, len) {
        const c = Theme.c;
        const padX = S(16);
        const innerX = x + padX;
        const innerW = Math.max(S(20), w - padX * 2);
        const waveTop = y + S(4);
        const waveH = Math.max(S(16), h - S(22));
        const midY = waveTop + waveH / 2;
        const playedX = innerX + innerW * progress;

        gr.DrawLine(innerX, midY, innerX + innerW, midY, 1, c.waveCenter);

        if (this.waveform && this.visiblePoints > 0) {
            const stepPx = Math.max(2, S(3));
            const barW = Math.max(1, S(2));
            const totalBars = Math.floor(innerW / stepPx);
            const totalPts = this.waveform.length;

            for (let b = 0; b < totalBars; b++) {
                const bx = innerX + b * stepPx;
                const ptStart = Math.floor((b / totalBars) * totalPts);
                const ptEnd = Math.max(ptStart + 1, Math.floor(((b + 1) / totalBars) * totalPts));
                if (ptStart >= this.visiblePoints) break;
                let peak = 0;
                const endClamped = Math.min(ptEnd, this.visiblePoints);
                for (let p = ptStart; p < endClamped; p++) {
                    if (this.waveform[p] > peak) peak = this.waveform[p];
                }
                const amp = Math.pow(Math.min(1, peak), 0.78);
                const halfH = Math.max(Sf(1.5), amp * (waveH * 0.46));
                gr.FillSolidRect(bx, midY - halfH, barW, halfH * 2, (bx + barW <= playedX) ? c.wavePlayed : c.waveBg);
            }
        } else {
            const th = S(4);
            gr.FillRoundRect(innerX, midY - th / 2, innerW, th, th / 2, th / 2, c.border);
        }

        if (fb.IsPlaying && len > 0) {
            gr.FillSolidRect(Math.round(playedX) - S(1), waveTop + S(1), Math.max(2, S(2)), waveH - S(2), c.accent);
        }
        const timeY = y + h - S(18);
        gr.GdiDrawText(leftTime, Theme.fonts.tiny, c.textSecondary, innerX, timeY, S(85), S(15), DT_LEFT | DT_VCENTER | DT_SINGLELINE);
        gr.GdiDrawText(rightTime, Theme.fonts.tiny, c.textSecondary, innerX + innerW - S(85), timeY, S(85), S(15), DT_RIGHT | DT_VCENTER | DT_SINGLELINE);
    },

    /** Style 3: capsule slider with side timestamps. */
    drawCapsule(gr, x, y, w, h, progress, leftTime, rightTime) {
        const c = Theme.c;
        const padX = S(16);
        const b = this.getTrackBounds();
        const cy = y + Math.floor(h / 2);
        const th = S(7);
        const px = b.x + b.w * progress;

        gr.SetSmoothingMode(4);
        gr.FillRoundRect(b.x, cy - th / 2, b.w, th, th / 2, th / 2, c.borderStrong);
        if (progress > 0) {
            gr.FillRoundRect(b.x, cy - th / 2, Math.max(th, b.w * progress), th, th / 2, th / 2, c.accent);
        }
        const isHover = this.hoverX >= b.x && this.hoverX <= b.x + b.w;
        const thumbR = isHover || this.dragging ? Sf(7.5) : Sf(6);
        if (isHover || this.dragging) {
            const haloR = Sf(11.5);
            gr.FillEllipse(px - haloR, cy - haloR, haloR * 2, haloR * 2, withAlpha(c.accent, 65));
        }
        gr.FillEllipse(px - thumbR, cy - thumbR, thumbR * 2, thumbR * 2, c.bgHeader);
        gr.DrawEllipse(px - thumbR, cy - thumbR, thumbR * 2, thumbR * 2, Sf(2.5), c.accent);

        gr.GdiDrawText(leftTime, Theme.fonts.small, c.textSecondary, x + padX, y, S(44), h, DT_LEFT | DT_VCENTER | DT_SINGLELINE);
        gr.GdiDrawText(rightTime, Theme.fonts.small, c.textSecondary, x + w - padX - S(44), y, S(44), h, DT_RIGHT | DT_VCENTER | DT_SINGLELINE);
    },

    /** Style 4: minimal dual-color line with a small playhead dot. */
    drawThin(gr, x, y, w, h, progress, leftTime, rightTime) {
        const c = Theme.c;
        const padX = S(16);
        const innerX = x + padX;
        const innerW = Math.max(S(20), w - padX * 2);
        const isHover = this.hoverX >= innerX && this.hoverX <= innerX + innerW;
        const cy = y + Math.floor(h * 0.62);
        const th = isHover || this.dragging ? S(5) : S(3);
        const px = innerX + innerW * progress;

        gr.SetSmoothingMode(4);
        gr.FillRoundRect(innerX, cy - th / 2, innerW, th, th / 2, th / 2, c.borderStrong);
        if (progress > 0) {
            gr.FillRoundRect(innerX, cy - th / 2, Math.max(th, innerW * progress), th, th / 2, th / 2, c.accent);
        }
        const dotR = isHover || this.dragging ? Sf(5.5) : Sf(4);
        gr.FillEllipse(px - dotR, cy - dotR, dotR * 2, dotR * 2, c.accent);
        gr.GdiDrawText(`${leftTime} / ${rightTime}`, Theme.fonts.tiny, c.textSecondary, innerX, y + S(4), innerW, S(16), DT_RIGHT | DT_VCENTER | DT_SINGLELINE);
    },

    // -----------------------------------------------------------------------
    // Mouse interaction
    // -----------------------------------------------------------------------

    /** Seek to the position represented by an x coordinate. */
    seekAt(x) {
        if (!fb.IsPlaying || fb.PlaybackLength <= 0) return;
        const b = this.getTrackBounds();
        const ratio = Math.max(0, Math.min(1, (x - b.x) / b.w));
        fb.PlaybackTime = ratio * fb.PlaybackLength;
    },

    onMouseDown(x, y) {
        if (this.rect.w <= 0 || this.rect.h <= 0) return false;
        if (!pointInRect(x, y, this.getHotRect())) return false;
        this.dragging = true;
        this.inHotZone = true;
        this.hoverX = x;
        this.stopHoverDelay();
        this.setExpanded(true);
        this.seekAt(x);
        return true;
    },

    onMouseMove(x, y) {
        if (this.rect.w <= 0 || this.rect.h <= 0) return false;
        const hot = pointInRect(x, y, this.getHotRect());

        if (this.dragging) {
            this.inHotZone = hot;
            this.hoverX = x;
            this.seekAt(x);
            this.repaintOverlay();
            return true;
        }

        if (hot) {
            this.hoverX = x;
            if (!this.inHotZone) {
                this.inHotZone = true;
                this.stopHoverDelay();
                // Wait 90ms so briefly passing over the bar does not open the waveform.
                this.hoverDelayTimer = setTimeout(() => {
                    this.hoverDelayTimer = 0;
                    if (this.inHotZone || this.dragging) {
                        this.setExpanded(true);
                    }
                }, 90);
            }
            return (this.style !== "morph");
        } else {
            if (this.inHotZone) {
                this.inHotZone = false;
                this.hoverX = -1;
                this.stopHoverDelay();
                this.setExpanded(false);
                return true;
            }
            if (this.hoverX !== -1) {
                this.hoverX = -1;
                return true;
            }
        }
        return false;
    },

    onMouseUp(x, y) {
        if (!this.dragging) return false;
        this.dragging = false;
        const stillHot = (x !== undefined && y !== undefined) ? pointInRect(x, y, this.getHotRect()) : this.inHotZone;
        this.inHotZone = stillHot;
        if (!stillHot) {
            this.hoverX = -1;
            this.setExpanded(false);
        }
        return true;
    },

    onMouseLeave() {
        this.stopHoverDelay();
        this.inHotZone = false;
        if (!this.dragging) {
            this.hoverX = -1;
            this.setExpanded(false);
        }
    }
};
