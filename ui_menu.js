"use strict";

/**
 * Custom rounded floating context menu matching Zeotrope's calm aesthetic
 * in both Light and Dark modes.
 *
 * Features:
 * - Soft drop shadow, rounded border, hairline separators
 * - Crisp vector icons on the left of each item
 * - Danger styling (red text + red trash icon + tinted hover) for "Remove"
 * - Automatic viewport clamping & subtle 140ms fade-in animation
 */

const ContextMenu = {
    active: false,
    items: [], // { label, icon, danger, separator, onClick }
    x: 0,
    y: 0,
    w: 0,
    h: 0,
    rowRects: [],
    hoverIdx: -1,
    openProgress: 0,
    animTimer: 0,
    animLastMs: 0,

    open(x, y, items) {
        if (!Array.isArray(items) || items.length === 0) return;
        this.items = items;
        this.active = true;
        this.hoverIdx = -1;
        this.openProgress = 0;

        // Calculate dimensions up front so positioning clamps cleanly inside the window
        const minW = S(188);
        const padX = S(14);
        const iconColW = S(24);
        const itemH = S(34);
        const sepH = S(9);
        const padY = S(6);

        let maxLabelW = minW - padX * 2 - iconColW;
        // Approximate width (safe fallback before first paint); refined in draw if needed
        for (const it of items) {
            if (it.separator) continue;
            const est = String(it.label || "").length * S(8.4);
            if (est > maxLabelW) maxLabelW = est;
        }
        this.w = Math.min(S(280), Math.max(minW, Math.round(maxLabelW + padX * 2 + iconColW + S(18))));
        let totalH = padY * 2;
        for (const it of items) totalH += it.separator ? sepH : itemH;
        this.h = totalH;

        const margin = S(8);
        this.x = Math.max(margin, Math.min(window.Width - this.w - margin, Math.round(x)));
        this.y = Math.max(margin, Math.min(window.Height - this.h - margin, Math.round(y)));

        this.startAnim();
        window.Repaint();
    },

    close() {
        if (!this.active) return;
        this.active = false;
        this.items = [];
        this.rowRects = [];
        this.hoverIdx = -1;
        this.stopAnim();
        window.Repaint();
    },

    stopAnim() {
        if (this.animTimer) {
            clearInterval(this.animTimer);
            this.animTimer = 0;
        }
    },

    startAnim() {
        this.stopAnim();
        this.animLastMs = performance.now();
        this.animTimer = setInterval(() => {
            const now = performance.now();
            const dt = Math.max(0, Math.min(60, now - (this.animLastMs || now)));
            this.animLastMs = now;
            this.openProgress = Math.min(1, this.openProgress + dt / 140);
            window.Repaint();
            if (this.openProgress >= 1) {
                this.stopAnim();
            }
        }, 16);
    },

    drawIcon(gr, name, cx, cy, col) {
        switch (name) {
            case "replace": Icons.drawReplacePlay(gr, cx, cy, Sf(5.8), col); break;
            case "play": Icons.drawPlay(gr, cx, cy, Sf(5.4), col); break;
            case "plus": Icons.drawPlus(gr, cx, cy, Sf(5.2), col); break;
            case "heart": Icons.drawHeart(gr, cx, cy, Sf(5.8), false, col); break;
            case "heart_filled": Icons.drawHeart(gr, cx, cy, Sf(5.8), true, col); break;
            case "trash": Icons.drawTrash(gr, cx, cy, Sf(6.2), col); break;
            case "zoetrope": Icons.drawChevronUp(gr, cx, cy, Sf(5.4), col); break;
            case "more": Icons.drawChevronRight(gr, cx, cy, Sf(5), col); break;
        }
    },

    draw(gr) {
        if (!this.active || this.items.length === 0) return;
        const c = Theme.c;
        const ease = easeOutCubic(this.openProgress);
        const alpha = Math.round(255 * Math.min(1, ease * 1.15));
        const yOff = Math.round((1 - ease) * S(-6));
        const mx = this.x;
        const my = this.y + yOff;
        const padX = S(6);
        const padY = S(6);
        const itemH = S(34);
        const sepH = S(9);
        const rad = S(10);

        // Soft layered drop shadows
        gr.SetSmoothingMode(4);
        safeFillRoundRect(gr, mx - S(2), my + S(5), this.w + S(4), this.h + S(4), rad + S(2), rad + S(2), withAlpha(c.shadow, Math.round(((c.shadow >>> 24) & 0xFF) * ease)));
        safeFillRoundRect(gr, mx, my + S(2), this.w, this.h, rad, rad, withAlpha(c.shadowStrong, Math.round(((c.shadowStrong >>> 24) & 0xFF) * ease * 0.55)));

        // Card surface + crisp hairline border
        safeFillRoundRect(gr, mx, my, this.w, this.h, rad, rad, withAlpha(c.bgPlayer, alpha));
        gr.DrawRoundRect(mx, my, this.w, this.h, rad, rad, 1, withAlpha(c.borderStrong, alpha));

        this.rowRects = [];
        let cy = my + padY;
        for (let i = 0; i < this.items.length; i++) {
            const it = this.items[i];
            if (it.separator) {
                gr.DrawLine(mx + S(12), cy + Math.floor(sepH / 2), mx + this.w - S(12), cy + Math.floor(sepH / 2), 1, withAlpha(c.divider, alpha));
                cy += sepH;
                continue;
            }
            const r = { idx: i, x: mx + padX, y: cy, w: this.w - padX * 2, h: itemH, item: it };
            this.rowRects.push(r);

            const isHover = (this.hoverIdx === i);
            if (isHover) {
                const hovCol = it.danger
                    ? withAlpha(c.dangerBg, Math.round(((c.dangerBg >>> 24) & 0xFF) * ease))
                    : withAlpha(c.bgHover, alpha);
                safeFillRoundRect(gr, r.x, r.y, r.w, r.h, S(6), S(6), hovCol);
            }

            const baseFg = it.danger
                ? c.danger
                : (it.accentIcon && isHover ? c.accentText : c.text);
            const iconCol = it.danger
                ? c.danger
                : (it.icon === "heart_filled" ? c.heartActive : (isHover ? c.text : c.iconMuted));

            const icx = r.x + S(16);
            const icy = r.y + r.h / 2;
            if (it.icon) {
                this.drawIcon(gr, it.icon, icx, icy, withAlpha(iconCol, alpha));
            }
            const textX = r.x + S(32);
            const textW = Math.max(S(40), r.w - S(40));
            gr.GdiDrawText(
                it.label || "",
                it.danger ? Theme.fonts.smallBold : Theme.fonts.small,
                withAlpha(baseFg, alpha),
                textX, r.y, textW, r.h,
                DT_LEFT | DT_VCENTER | DT_SINGLELINE | DT_END_ELLIPSIS | DT_NOPREFIX
            );
            cy += itemH;
        }
    },

    hitTest(x, y) {
        return this.active && x >= this.x && x <= this.x + this.w && y >= this.y && y <= this.y + this.h;
    },

    onMouseMove(x, y) {
        if (!this.active) return false;
        let next = -1;
        for (const r of this.rowRects) {
            if (pointInRect(x, y, r)) { next = r.idx; break; }
        }
        if (next !== this.hoverIdx) {
            this.hoverIdx = next;
            return true;
        }
        return false;
    },

    onMouseDown(x, y) {
        if (!this.active) return false;
        for (const r of this.rowRects) {
            if (pointInRect(x, y, r)) {
                const fn = r.item.onClick;
                this.close();
                if (typeof fn === "function") fn();
                return true;
            }
        }
        // Clicking anywhere outside closes the menu immediately
        this.close();
        return true;
    },

    onKeyDown(vkey) {
        if (!this.active) return false;
        if (vkey === 0x1B) { this.close(); return true; } // Esc
        return true;
    }
};
