"use strict";

// ============================================================================
// Amber Studio - Multi-Style Seekbar & Real Audio Waveform (HiDPI-aware)
// Styles: "soundcloud" | "aimp" | "capsule" | "thin"
// ============================================================================

const WaveformBar = {
    rect: { x: 0, y: 0, w: 0, h: 0 },
    style: "soundcloud",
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
    dragging: false,

    init() {
        const saved = window.GetProperty("AmberStudio.SeekbarStyle", "soundcloud");
        if (saved === "soundcloud" || saved === "aimp" || saved === "capsule" || saved === "thin") {
            this.style = saved;
        }
    },

    setStyle(st) {
        this.style = st;
        window.SetProperty("AmberStudio.SeekbarStyle", st);
        window.Repaint();
    },

    getHeight() {
        if (this.style === "capsule" || this.style === "thin") return S(40);
        return S(58);
    },

    stopTimer() {
        if (this.revealTimer) {
            clearInterval(this.revealTimer);
            this.revealTimer = 0;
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
        window.RepaintRect(this.rect.x, this.rect.y, this.rect.w, this.rect.h);

        if (!this.loading && this.visiblePos >= this.waveform.length - 0.5) {
            this.visiblePos = this.waveform.length;
            this.visiblePoints = this.waveform.length;
            this.stopTimer();
            window.RepaintRect(this.rect.x, this.rect.y, this.rect.w, this.rect.h);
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

        if (!handle) {
            window.Repaint();
            return;
        }

        if (this.cache.has(key)) {
            this.waveform = this.cache.get(key);
            this.loadedPoints = this.waveform.length;
            this.visiblePos = this.waveform.length;
            this.visiblePoints = this.waveform.length;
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

    draw(gr, x, y, w, h) {
        this.rect = { x, y, w, h };
        const c = Theme.c;
        gr.FillSolidRect(x, y, w, h, c.bgWave);
        gr.DrawLine(x, y + h - 1, x + w, y + h - 1, 1, c.border);

        const len = fb.PlaybackLength;
        const pos = fb.PlaybackTime;
        const progress = (fb.IsPlaying && len > 0) ? Math.max(0, Math.min(1, pos / len)) : 0;
        const leftTime = fb.IsPlaying ? formatTime(pos) : "0:00";
        const rightTime = (fb.IsPlaying && len > 0) ? formatTime(len) : "0:00";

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
                const colTop = isPlayed ? c.wavePlayed : c.waveBg;
                const colRef = isPlayed ? refPlayed : refUnplayed;
                gr.FillSolidRect(bx, baseY - upH, barW, upH, colTop);
                gr.FillSolidRect(bx, baseY + S(1), barW, dnH, colRef);
            }
        } else {
            // Clean subtle decorative idle bars when no track playing
            for (let b = 0; b < totalBars; b++) {
                const bx = innerX + b * stepPx;
                const amp = 0.14 + 0.12 * Math.abs(Math.sin(b * 0.22));
                const upH = Math.max(S(2), Math.round(amp * maxUp));
                gr.FillSolidRect(bx, baseY - upH, barW, upH, c.border);
            }
        }

        this.drawHoverTooltip(gr, innerX, innerW, y + S(2), waveH, len);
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
                const col = (bx + barW <= playedX) ? c.wavePlayed : c.waveBg;
                gr.FillSolidRect(bx, midY - halfH, barW, halfH * 2, col);
            }
        } else {
            const th = S(4);
            gr.FillRoundRect(innerX, midY - th / 2, innerW, th, th / 2, th / 2, c.border);
        }

        if (fb.IsPlaying && len > 0) {
            gr.FillSolidRect(Math.round(playedX) - S(1), waveTop + S(1), Math.max(2, S(2)), waveH - S(2), c.accent);
        }

        this.drawHoverTooltip(gr, innerX, innerW, waveTop, waveH, len);
        const timeY = y + h - S(18);
        gr.GdiDrawText(leftTime, Theme.fonts.tiny, c.textSecondary, innerX, timeY, S(85), S(15), DT_LEFT | DT_VCENTER | DT_SINGLELINE);
        gr.GdiDrawText(rightTime, Theme.fonts.tiny, c.textSecondary, innerX + innerW - S(85), timeY, S(85), S(15), DT_RIGHT | DT_VCENTER | DT_SINGLELINE);
    },

    drawCapsule(gr, x, y, w, h, progress, leftTime, rightTime, len) {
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

        // Hover halo & crisp white/orange thumb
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
        this.drawHoverTooltip(gr, b.x, b.w, y + S(2), h - S(4), len);
    },

    drawThin(gr, x, y, w, h, progress, leftTime, rightTime, len) {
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

        const label = `${leftTime} / ${rightTime}`;
        gr.GdiDrawText(label, Theme.fonts.tiny, c.textSecondary, innerX, y + S(4), innerW, S(16), DT_RIGHT | DT_VCENTER | DT_SINGLELINE);
        this.drawHoverTooltip(gr, innerX, innerW, y + S(2), h - S(4), len);
    },

    drawHoverTooltip(gr, innerX, innerW, topY, areaH, len) {
        if (this.hoverX < innerX || this.hoverX > innerX + innerW || !fb.IsPlaying || len <= 0) return;
        const c = Theme.c;
        const hRatio = Math.max(0, Math.min(1, (this.hoverX - innerX) / innerW));
        const hTime = formatTime(hRatio * len);
        const tw = S(52);
        const th = S(18);
        const tx = Math.max(innerX, Math.min(innerX + innerW - tw, this.hoverX - tw / 2));
        gr.SetSmoothingMode(4);
        gr.FillRoundRect(tx, topY, tw, th, th / 2, th / 2, c.accent);
        gr.GdiDrawText(hTime, Theme.fonts.tinyBold, c.textOnAccent, tx, topY, tw, th, DT_CENTER | DT_VCENTER | DT_SINGLELINE);
    },

    seekAt(x) {
        if (!fb.IsPlaying || fb.PlaybackLength <= 0) return;
        const b = this.getTrackBounds();
        const ratio = Math.max(0, Math.min(1, (x - b.x) / b.w));
        fb.PlaybackTime = ratio * fb.PlaybackLength;
    },

    onMouseDown(x, y) {
        if (!pointInRect(x, y, this.rect)) return false;
        this.dragging = true;
        this.seekAt(x);
        return true;
    },

    onMouseMove(x, y) {
        if (this.dragging) {
            this.hoverX = x;
            this.seekAt(x);
            return true;
        }
        if (pointInRect(x, y, this.rect)) {
            this.hoverX = x;
            return true;
        }
        if (this.hoverX !== -1) {
            this.hoverX = -1;
            return true;
        }
        return false;
    },

    onMouseUp() {
        if (this.dragging) {
            this.dragging = false;
            return true;
        }
        return false;
    }
};
