"use strict";

// ============================================================================
// Amber Studio - Morphing Seekbar & Multi-Style Waveform (HiDPI-aware)
// Default style "morph":
//   Resting: thin horizontal line + solid orange dot + bottom left/right times
//   Hover/Drag (after 90ms debounce): upward single-direction rounded waveform
//   bars (no reflection, no hover preview color) + floating orange time pill
//   with pointer triangle, zero layout shift via top-layer overlay rendering.
// ============================================================================

const WaveformBar = {
    rect: { x: 0, y: 0, w: 0, h: 0 },
    style: "morph", // "morph" | "soundcloud" | "aimp" | "capsule" | "thin"
    POINTS: 1200,
    waveform: null,
    cache: new Map(),
    loadedPoints: 0,
    visiblePos: 0,
    visiblePoints: 0,
    followSpeed: 0,
    loading: false,
    loadToken: 0,
    decodeStartedMs: 0,
    revealLastMs: 0,
    revealTimer: 0,
    currentPathKey: "",

    // Interaction & animation state
    hoverX: -1,
    inHotZone: false,
    dragging: false,
    hoverDelayTimer: 0,
    animTimer: 0,
    animLastMs: 0,
    // Separate progress for UI expansion (pill/time fade) & wave rise (waits for waveform ready)
    uiTarget: 0,
    uiProgress: 0,
    waveTarget: 0,
    waveProgress: 0,

    init() {
        const saved = window.GetProperty("AmberStudio.SeekbarStyleV2", "morph");
        if (saved === "morph" || saved === "soundcloud" || saved === "aimp" || saved === "capsule" || saved === "thin") {
            this.style = saved;
        } else {
            this.style = "morph";
        }
    },

    setStyle(st) {
        this.style = st;
        window.SetProperty("AmberStudio.SeekbarStyleV2", st);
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

        // If user is expanded and waveform data just arrived, trigger wave rise smoothly
        if (this.uiTarget === 1 && this.hasWaveformData() && this.waveTarget === 0) {
            this.waveTarget = 1;
        }

        const dur = 200; // 200ms smooth transition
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

        // If already hovered/dragged while waiting for waveform, start rising now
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

    async loadForHandle(handle) {
        const key = handle ? (handle.RawPath + "|" + handle.SubSong) : "";
        if (key === this.currentPathKey && this.waveform) return;
        this.currentPathKey = key;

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

        if (!handle) {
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
            }
        }
    },

    getTrackBounds() {
        const padX = S(16);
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

    getHotRect() {
        if (this.style === "morph") {
            const baseY = this.rect.y + S(8);
            const halfHot = S(12); // 24px vertical trigger hot zone
            return {
                x: this.rect.x,
                y: baseY - halfHot,
                w: this.rect.w,
                h: halfHot * 2
            };
        }
        return this.rect;
    },

    draw(gr, x, y, w, h) {
        this.rect = { x, y, w, h };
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
        gr.FillSolidRect(x, y, w, h, c.bgWave);
        gr.DrawLine(x, y + h - 1, x + w, y + h - 1, 1, c.border);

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

    // ========================================================================
    // STYLE 0 (DEFAULT): Morphing Thin Line -> Upward Waveform + Floating Pill
    // Zero layout jump: expands upward as a top-layer overlay!
    // ========================================================================
    drawMorph(gr, x, y, w, h, progress, leftTime, rightTime) {
        const c = Theme.c;
        const padX = S(16);
        const innerX = x + padX;
        const innerW = Math.max(S(40), w - padX * 2);

        // Resting slot background & bottom hairline
        gr.FillSolidRect(x, y, w, h, c.bgWave);
        gr.DrawLine(x, y + h - 1, x + w, y + h - 1, 1, c.border);

        const baseY = y + S(8); // Fixed baseline track Y (never moves!)
        const trackH = Math.max(3, S(3.5));
        const trackTop = Math.round(baseY - trackH / 2);
        const dotR = Sf(5.5); // 11px diameter solid orange dot
        const playedX = innerX + innerW * progress;

        const uiEase = this.easeOutCubic(this.uiProgress);
        const waveEase = this.easeOutCubic(this.waveProgress);
        const maxWaveH = S(28); // 24-32px peak height

        // Soft overlay backdrop behind rising waveform so header content never clashes visually
        if (waveEase > 0.01) {
            const bgRise = Math.round((maxWaveH + S(10)) * waveEase);
            const overlayTop = baseY - bgRise;
            gr.FillGradRect(
                x, overlayTop, w, bgRise,
                90,
                withAlpha(c.bgHeader, 0),
                withAlpha(c.bgHeader, Math.round(238 * waveEase))
            );
        }

        // 1. Upward single-direction rounded waveform bars (interactive state only, NO reflection, NO hover preview color)
        let currentWavePeak = 0;
        if (waveEase > 0.01 && this.hasWaveformData()) {
            const stepPx = Math.max(3, S(4));
            const barW = Math.max(2, S(2.4));
            const barRad = Sf(1.1);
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

                // Clean dual-color split strictly at the playhead (left = warm orange, right = light grey)
                const isPlayed = (bx + barW * 0.5) <= playedX;
                const col = isPlayed ? c.wavePlayed : c.waveBg;
                gr.FillRoundRect(bx, baseY - barH, barW, barH, barRad, barRad, col);
            }
        }

        // 2. Baseline horizontal track (always stationary at baseY)
        gr.SetSmoothingMode(4);
        gr.FillRoundRect(innerX, trackTop, innerW, trackH, trackH / 2, trackH / 2, c.waveBg);
        const fillW = Math.max(0, playedX - innerX);
        if (fillW > 0) {
            gr.FillRoundRect(innerX, trackTop, Math.max(trackH, fillW), trackH, trackH / 2, trackH / 2, c.wavePlayed);
        }

        // 3. Solid orange circular thumb dot at exact progress boundary
        gr.FillEllipse(playedX - dotR, baseY - dotR, dotR * 2, dotR * 2, c.wavePlayed);

        // 4. Resting state bottom left/right timestamps (fade out as uiEase -> 1)
        const restAlpha = Math.round(255 * (1 - uiEase));
        if (restAlpha > 4) {
            const timeCol = withAlpha(c.textMuted, restAlpha);
            const timeY = baseY + S(5);
            const timeH = S(15);
            const timeW = S(80);
            gr.GdiDrawText(leftTime, Theme.fonts.tiny, timeCol, innerX, timeY, timeW, timeH, DT_LEFT | DT_VCENTER | DT_SINGLELINE);
            gr.GdiDrawText(rightTime, Theme.fonts.tiny, timeCol, innerX + innerW - timeW, timeY, timeW, timeH, DT_RIGHT | DT_VCENTER | DT_SINGLELINE);
        }

        // 5. Interactive floating orange time capsule with downward pointer triangle (fade in + float up)
        const pillAlpha = Math.round(255 * uiEase);
        if (pillAlpha > 4) {
            const pillText = `${leftTime} / ${rightTime}`;
            const textW = gr.CalcTextWidth(pillText, Theme.fonts.tinyBold, true);
            const pillW = Math.max(S(78), textW + S(18));
            const pillH = S(22);
            const triH = S(5);
            const triHalfW = S(4.5);

            // Clamp capsule body strictly within [innerX, innerX + innerW - pillW] to prevent edge clipping
            const pillX = Math.max(innerX, Math.min(innerX + innerW - pillW, Math.round(playedX - pillW / 2)));

            // Float 5px above highest wave peak (or above baseline dot when no waveform data yet)
            const waveClearance = (currentWavePeak > 0) ? (currentWavePeak + S(5)) : S(12);
            const floatOffset = Math.round(S(6) * (1 - uiEase));
            const pillY = Math.max(S(2), Math.round(baseY - waveClearance - triH - pillH + floatOffset));

            const bgCol = withAlpha(c.accent, pillAlpha);
            const fgCol = withAlpha(c.textOnAccent, pillAlpha);

            gr.SetSmoothingMode(4);
            gr.FillRoundRect(pillX, pillY, pillW, pillH, pillH / 2, pillH / 2, bgCol);

            // Downward triangle pointer tracking the true playhead (clamped inside capsule corners)
            const tipX = Math.max(pillX + pillH / 2, Math.min(pillX + pillW - pillH / 2, playedX));
            const triTopY = pillY + pillH - Sf(0.8);
            gr.FillPolygon(bgCol, 0, [
                tipX - triHalfW, triTopY,
                tipX + triHalfW, triTopY,
                tipX, triTopY + triH
            ]);

            gr.GdiDrawText(pillText, Theme.fonts.tinyBold, fgCol, pillX, pillY, pillW, pillH, DT_CENTER | DT_VCENTER | DT_SINGLELINE);
        }
    },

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

    seekAt(x) {
        if (!fb.IsPlaying || fb.PlaybackLength <= 0) return;
        const b = this.getTrackBounds();
        const ratio = Math.max(0, Math.min(1, (x - b.x) / b.w));
        fb.PlaybackTime = ratio * fb.PlaybackLength;
    },

    onMouseDown(x, y) {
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
                // 90ms hover debounce to prevent accidental expansion on quick pass-through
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
