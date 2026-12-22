"use strict";

/**
 * Two-state thin-line seekbar anchored along the top edge of the bottom player
 * bar, with an optional hover/drag upward waveform overlay toggle.
 *
 * Resting: ultra-clean thin baseline + solid warm-orange dot.
 * Hover (90ms debounce) / Drag: floating warm-orange time capsule with pointer
 * triangle, plus an optional 200ms easeOutCubic upward waveform overlay.
 * Zero layout jump because it draws last over the bottom edge of the view.
 */

const WaveformBar = {
    rect: { x: 0, y: 0, w: 0, h: 0 }, // Full-width anchor along the top edge of the bottom bar
    waveEnabled: true,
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

    hoverX: -1,
    inHotZone: false,
    dragging: false,
    lastSeekAt: 0,
    hoverDelayTimer: 0,
    animTimer: 0,
    animLastMs: 0,
    uiTarget: 0,
    uiProgress: 0,
    waveTarget: 0,
    waveProgress: 0,

    init() {
        const saved = window.GetProperty("Zeotrope.WaveformEnabled", true);
        this.waveEnabled = !(saved === false || saved === 0 || saved === "false" || saved === "0");
    },

    setWaveEnabled(enabled) {
        const next = !!enabled;
        if (this.waveEnabled === next) return;
        this.waveEnabled = next;
        window.SetProperty("Zeotrope.WaveformEnabled", next);
        if (!next) {
            this.stopTimer();
            this.loading = false;
            this.loadToken++;
            this.waveTarget = 0;
            this.waveProgress = 0;
            this.waveform = null;
            this.loadedPoints = 0;
            this.visiblePos = 0;
            this.visiblePoints = 0;
            this.followSpeed = 0;
            this.currentPathKey = "";
        } else {
            const np = fb.GetNowPlaying();
            if (np) {
                this.loadForHandle(np);
            }
            if (this.uiTarget === 1 && this.hasWaveformData()) {
                this.waveTarget = 1;
                this.ensureAnimTimer();
            }
        }
        this.repaintOverlay();
    },

    toggleWave() {
        this.setWaveEnabled(!this.waveEnabled);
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
        const padTop = S(82);
        const padBot = S(22);
        const ry = Math.max(0, this.rect.y - padTop);
        const rh = (this.rect.y + padBot) - ry;
        if (this.rect.w > 0 && rh > 0) {
            window.RepaintRect(this.rect.x, ry, this.rect.w, rh);
        }
    },

    hasWaveformData() {
        return !!(this.waveform && this.visiblePoints > 0);
    },

    setExpanded(expanded) {
        this.uiTarget = expanded ? 1 : 0;
        this.waveTarget = (expanded && this.waveEnabled && this.hasWaveformData()) ? 1 : 0;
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

        if (this.uiTarget === 1 && this.waveEnabled && this.hasWaveformData() && this.waveTarget === 0) {
            this.waveTarget = 1;
        }

        const step = dt / 200;
        let moving = false;
        if (this.uiProgress !== this.uiTarget) {
            this.uiProgress = this.uiProgress < this.uiTarget
                ? Math.min(this.uiTarget, this.uiProgress + step)
                : Math.max(this.uiTarget, this.uiProgress - step);
            moving = true;
        }
        if (this.waveProgress !== this.waveTarget) {
            this.waveProgress = this.waveProgress < this.waveTarget
                ? Math.min(this.waveTarget, this.waveProgress + step)
                : Math.max(this.waveTarget, this.waveProgress - step);
            moving = true;
        }

        this.repaintOverlay();
        if (!moving) {
            if (this.uiProgress === 0 && !this.inHotZone && !this.dragging) {
                this.hoverX = -1;
            }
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

        if (this.uiTarget === 1 && this.waveEnabled && this.visiblePoints > 0 && this.waveTarget === 0) {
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
        if (!this.waveEnabled) {
            this.loadToken++;
            this.stopTimer();
            this.waveform = null;
            this.loadedPoints = 0;
            this.visiblePos = 0;
            this.visiblePoints = 0;
            this.followSpeed = 0;
            this.loading = false;
            this.waveProgress = 0;
            this.waveTarget = 0;
            this.currentPathKey = "";
            return;
        }
        const key = handle ? trackKeyOf(handle) : "";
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

        // Skip streams / unknown-length items so radio stations never re-decode repeatedly.
        if (!handle || !(handle.Length > 0)) {
            this.repaintOverlay();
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
            this.repaintOverlay();
            return;
        }

        this.waveform = new Float32Array(this.POINTS);
        this.loading = true;
        this.decodeStartedMs = performance.now();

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
            this.repaintOverlay();
        } catch (e) {
            if (token === this.loadToken) {
                this.loading = false;
                this.stopTimer();
                this.waveform = null;
                this.loadedPoints = 0;
                this.visiblePos = 0;
                this.visiblePoints = 0;
                this.followSpeed = 0;
                this.waveTarget = 0;
                this.waveProgress = 0;
                // Keep currentPathKey so broken/undecodable files don't retry on every metadata refresh.
                this.repaintOverlay();
            }
        }
    },

    getHotRect() {
        // Keep the trigger zone tight around the baseline so it never steals clicks from the last playlist row.
        const halfHot = S(11);
        const baseY = this.rect.y;
        return {
            x: this.rect.x,
            y: baseY - halfHot,
            w: this.rect.w,
            h: halfHot * 2 + S(2)
        };
    },

    draw(gr, x, baseY, w) {
        this.rect = { x, y: baseY, w, h: S(12) };
        if (w <= 0) return;

        const c = Theme.c;
        const len = fb.PlaybackLength;
        const pos = fb.PlaybackTime;
        const progress = (fb.IsPlaying && len > 0) ? Math.max(0, Math.min(1, pos / len)) : 0;
        const leftTime = fb.IsPlaying ? formatTime(pos) : "0:00";
        const rightTime = (fb.IsPlaying && len > 0) ? formatTime(len) : "0:00";

        const playedX = x + w * progress;
        const uiEase = easeOutCubic(this.uiProgress);
        const waveEase = easeOutCubic(this.waveProgress);
        const maxWaveH = S(30);

        // 1. Optional upward waveform overlay on hover/drag
        let currentWavePeak = 0;

        if (this.waveEnabled && waveEase > 0.01 && this.hasWaveformData()) {
            // Subtle backdrop scrim behind the waveform so playlist text stays calm
            const scrimH = Math.round((maxWaveH + S(12)) * waveEase);
            if (scrimH > 0) {
                // Angle 89 avoids a known GDI+/JSplitter artifact at exact 90 degrees.
                gr.FillGradRect(
                    x, baseY - scrimH, w, scrimH,
                    89,
                    withAlpha(c.bgPlayer, 0),
                    withAlpha(c.bgPlayer, Math.round(230 * waveEase))
                );
            }

            const stepPx = Math.max(3, S(4.2));
            const barW = Math.max(2, S(2.4));
            const barRad = Sf(1.2);
            const totalBars = Math.floor(w / stepPx);
            const totalPts = this.waveform.length;

            gr.SetSmoothingMode(4);
            for (let b = 0; b < totalBars; b++) {
                const bx = x + b * stepPx;
                const ptStart = Math.floor((b / totalBars) * totalPts);
                const ptEnd = Math.max(ptStart + 1, Math.floor(((b + 1) / totalBars) * totalPts));
                if (ptStart >= this.visiblePoints) break;

                let peak = 0;
                const endClamped = Math.min(ptEnd, this.visiblePoints);
                for (let p = ptStart; p < endClamped; p++) {
                    if (this.waveform[p] > peak) peak = this.waveform[p];
                }
                const amp = Math.pow(Math.min(1, peak), 0.78);
                const isPlayed = (bx + barW * 0.5) <= playedX;
                const barH = Math.max(Sf(2), amp * maxWaveH * waveEase);
                if (barH > currentWavePeak) currentWavePeak = barH;

                safeFillRoundRect(gr, bx, baseY - barH, barW, barH, barRad, barRad, isPlayed ? c.wavePlayed : c.waveBg);
            }
        }

        // 2. Baseline horizontal track anchored along the top edge of the bottom player bar
        const trackH = Math.max(3, S(3.5));
        const trackTop = Math.round(baseY - trackH / 2);
        gr.FillSolidRect(x, trackTop, w, trackH, c.border);
        if (progress > 0) {
            gr.FillSolidRect(x, trackTop, Math.max(trackH, Math.round(w * progress)), trackH, c.wavePlayed);
        }

        // 3. Solid orange playhead dot
        const dotR = Sf(5.2) + Sf(1.0) * uiEase;
        const dotX = Math.max(x + dotR, Math.min(x + w - dotR, playedX));
        gr.SetSmoothingMode(4);
        gr.FillEllipse(dotX - dotR, baseY - dotR, dotR * 2, dotR * 2, c.wavePlayed);

        // 4. Resting timestamps tucked lightly below the left/right edges (fade out on hover/drag)
        const restAlpha = Math.round(255 * (1 - uiEase));
        if (restAlpha > 8 && fb.IsPlaying) {
            const timeCol = withAlpha(c.textMuted, restAlpha);
            const ty = baseY + S(4);
            gr.GdiDrawText(leftTime, Theme.fonts.tiny, timeCol, x + S(12), ty, S(64), S(14), DT_LEFT | DT_VCENTER | DT_SINGLELINE);
            if (len > 0) {
                gr.GdiDrawText(rightTime, Theme.fonts.tiny, timeCol, x + w - S(76), ty, S(64), S(14), DT_RIGHT | DT_VCENTER | DT_SINGLELINE);
            }
        }

        // 5. Floating orange time capsule following the mouse cursor (previewing hovered timestamp)
        const pillAlpha = Math.round(255 * uiEase);
        if (pillAlpha > 6 && fb.IsPlaying) {
            const hasHover = (this.hoverX >= 0 && w > 0);
            const anchorX = hasHover ? Math.max(x, Math.min(x + w, this.hoverX)) : playedX;
            const previewTime = (hasHover && len > 0) ? ((anchorX - x) / w) * len : pos;
            const pillTimeStr = formatTime(previewTime);
            const pillText = len > 0 ? `${pillTimeStr} / ${rightTime}` : leftTime;
            const textW = gr.CalcTextWidth(pillText, Theme.fonts.tinyBold, true);
            const pillW = Math.max(S(len > 0 ? 82 : 52), textW + S(20));
            const pillH = S(22);
            const triH = S(5);
            const triHalfW = S(4.5);
            const padX = S(10);

            const pillX = Math.max(x + padX, Math.min(x + w - padX - pillW, Math.round(anchorX - pillW / 2)));
            const waveClearance = (currentWavePeak > 0) ? (currentWavePeak + S(6)) : S(12);
            const floatOffset = Math.round(S(5) * (1 - uiEase));
            const pillY = Math.max(S(4), Math.round(baseY - waveClearance - triH - pillH + floatOffset));

            const bgCol = withAlpha(c.accent, pillAlpha);
            const fgCol = withAlpha(c.textOnAccent, pillAlpha);

            gr.SetSmoothingMode(4);
            safeFillRoundRect(gr, pillX, pillY, pillW, pillH, pillH / 2, pillH / 2, bgCol);
            const tipX = Math.max(pillX + pillH / 2, Math.min(pillX + pillW - pillH / 2, anchorX));
            const triTopY = pillY + pillH - Sf(0.8);
            gr.FillPolygon(bgCol, 0, [
                tipX - triHalfW, triTopY,
                tipX + triHalfW, triTopY,
                tipX, triTopY + triH
            ]);
            gr.GdiDrawText(pillText, Theme.fonts.tinyBold, fgCol, pillX, pillY, pillW, pillH, DT_CENTER | DT_VCENTER | DT_SINGLELINE);
        }
    },

    seekAt(x) {
        if (!fb.IsPlaying || fb.PlaybackLength <= 0 || this.rect.w <= 0) return;
        const ratio = Math.max(0, Math.min(1, (x - this.rect.x) / this.rect.w));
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
        this.lastSeekAt = Date.now();
        return true;
    },

    onMouseMove(x, y) {
        const hot = pointInRect(x, y, this.getHotRect());

        if (this.dragging) {
            this.inHotZone = hot;
            this.hoverX = x;
            // Throttle live seeks during drag to prevent crackling on large lossless/network files; commit on mouseUp.
            const now = Date.now();
            if (now - this.lastSeekAt >= 120) {
                this.lastSeekAt = now;
                this.seekAt(x);
            }
            this.repaintOverlay();
            return true;
        }

        if (hot) {
            const moved = (x !== this.hoverX);
            this.hoverX = x;
            if (!this.inHotZone) {
                this.inHotZone = true;
                this.stopHoverDelay();
                this.hoverDelayTimer = setTimeout(() => {
                    this.hoverDelayTimer = 0;
                    if (this.inHotZone || this.dragging) {
                        this.setExpanded(true);
                    }
                }, 90);
            } else if (moved && this.uiProgress > 0.01) {
                this.repaintOverlay();
            }
            return false;
        }

        if (this.inHotZone) {
            this.inHotZone = false;
            this.stopHoverDelay();
            this.setExpanded(false);
            return true;
        }
        return false;
    },

    onMouseUp(x, y) {
        if (!this.dragging) return false;
        this.dragging = false;
        if (x !== undefined) {
            this.hoverX = x;
            this.seekAt(x);
            this.lastSeekAt = Date.now();
        }
        const stillHot = (x !== undefined && y !== undefined) ? pointInRect(x, y, this.getHotRect()) : this.inHotZone;
        this.inHotZone = stillHot;
        if (!stillHot) {
            this.setExpanded(false);
        }
        return true;
    },

    onMouseLeave() {
        this.stopHoverDelay();
        this.inHotZone = false;
        if (!this.dragging) {
            this.setExpanded(false);
        }
    }
};
