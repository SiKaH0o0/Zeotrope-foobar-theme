"use strict";

/**
 * Custom rounded floating menu & submenu engine matching Zeotrope's calm
 * warm-minimal aesthetic in both Light and Dark modes.
 *
 * Supports:
 * - Soft layered drop shadow, elevated surface, hairline border
 * - Crisp vector icons, checkmarks, right-aligned badges, pill toggle switches
 * - Disabled items, danger styling (red text/icon + tinted hover for Remove)
 * - Hover-triggered floating submenus (auto-flips left near right edge)
 * - Upward anchoring above bottom-left Gear button (anchorBottom)
 * - Viewport clamping & subtle 140ms easeOutCubic open animation
 */

const ContextMenu = {
    active: false,
    items: [],
    x: 0,
    y: 0,
    w: 0,
    h: 0,
    anchorBottom: false,
    rowRects: [],
    hoverIdx: -1,

    // Active floating submenu (max depth 1)
    sub: null, // { parentIdx, items, x, y, w, h, rowRects, hoverIdx, openProgress }

    openProgress: 1,
    animTimer: 0,
    animLastMs: 0,
    _lastSubRect: null,

    repaintRect(x, y, w, h) {
        const padX = S(10);
        const padTop = S(6);
        const padBot = S(14);
        const rx = Math.max(0, Math.floor(x - padX));
        const ry = Math.max(0, Math.floor(y - padTop));
        const rr = Math.min(window.Width, Math.ceil(x + w + padX));
        const rb = Math.min(window.Height, Math.ceil(y + h + padBot));
        if (rr > rx && rb > ry) {
            window.RepaintRect(rx, ry, rr - rx, rb - ry);
        }
    },

    repaintPanel(panel) {
        if (!panel || panel.w <= 0 || panel.h <= 0) return;
        this.repaintRect(panel.x, panel.y, panel.w, panel.h);
    },

    repaintActive() {
        if (this._lastSubRect) {
            const sr = this._lastSubRect;
            this._lastSubRect = null;
            this.repaintRect(sr.x, sr.y, sr.w, sr.h);
        }
        if (this.active) this.repaintPanel(this);
        if (this.sub) this.repaintPanel(this.sub);
    },

    estimateTextWidth(str, bold) {
        const s = String(str || "");
        let w = 0;
        for (let i = 0; i < s.length; i++) {
            const code = s.charCodeAt(i);
            w += (code >= 0x2E80) ? S(12.6) : S(bold ? 7.2 : 6.7);
        }
        return w;
    },

    measurePanel(items, minWOverride) {
        const minW = S(minWOverride || 196);
        const maxW = S(320);
        const itemH = S(30);
        const sepH = S(7);
        const padX = S(6);
        const padY = S(5);
        const hasAnyIconOrCheck = items.some(it => !it.separator && (it.icon || it.checked !== undefined));
        const textLeftPad = hasAnyIconOrCheck ? S(32) : S(14);

        let maxRowW = minW - padX * 2;
        let totalH = padY * 2;
        for (const it of items) {
            if (it.separator) {
                totalH += sepH;
                continue;
            }
            totalH += itemH;
            let rightW = S(14);
            if (it.toggle !== undefined) rightW += S(38);
            else if (it.submenu) rightW += S(18);
            if (it.badge !== undefined && it.badge !== null && it.badge !== "") {
                rightW += this.estimateTextWidth(String(it.badge), false) + S(16);
            }
            const labelW = this.estimateTextWidth(it.label || "", !!it.danger);
            const rowW = textLeftPad + labelW + rightW;
            if (rowW > maxRowW) maxRowW = rowW;
        }
        return {
            w: Math.min(maxW, Math.max(minW, Math.round(maxRowW + padX * 2))),
            h: totalH,
            hasAnyIconOrCheck
        };
    },

    open(x, y, items, opts) {
        if (!Array.isArray(items) || items.length === 0) return;
        const o = opts || {};
        // If replacing an existing menu, clear its old dirty region without full-window repaint.
        if (this.active) {
            this.repaintPanel(this);
            if (this.sub) this.repaintPanel(this.sub);
        }
        this.items = items;
        this.active = true;
        this.hoverIdx = -1;
        this.sub = null;
        this._lastSubRect = null;
        this.openProgress = 1; // Render fully visible on frame 0 (no invisible stall / GDI+ timer stutter).
        this.anchorBottom = !!o.anchorBottom;
        this.stopAnim();

        const m = this.measurePanel(items, o.minW);
        this.w = m.w;
        this.h = m.h;
        this.hasIcons = m.hasAnyIconOrCheck;

        const margin = S(8);
        const rawX = o.anchorRight ? (x - this.w) : x;
        const rawY = this.anchorBottom ? (y - this.h) : y;
        this.x = Math.max(margin, Math.min(window.Width - this.w - margin, Math.round(rawX)));
        this.y = Math.max(margin, Math.min(window.Height - this.h - margin, Math.round(rawY)));

        this.repaintPanel(this);
    },

    openSubmenu(parentRow) {
        const items = parentRow.item.submenu;
        if (!Array.isArray(items) || items.length === 0) {
            if (this.sub) {
                this._lastSubRect = { x: this.sub.x, y: this.sub.y, w: this.sub.w, h: this.sub.h };
                this.sub = null;
            }
            return;
        }
        if (this.sub && this.sub.parentIdx === parentRow.idx) return;
        if (this.sub) {
            this._lastSubRect = { x: this.sub.x, y: this.sub.y, w: this.sub.w, h: this.sub.h };
        }

        const m = this.measurePanel(items, 188);
        const margin = S(8);
        const gap = S(4);
        let sx = this.x + this.w + gap;
        if (sx + m.w > window.Width - margin) {
            sx = this.x - m.w - gap;
        }
        sx = Math.max(margin, Math.min(window.Width - m.w - margin, Math.round(sx)));

        let sy = parentRow.y - S(5);
        sy = Math.max(margin, Math.min(window.Height - m.h - margin, Math.round(sy)));

        this.sub = {
            parentIdx: parentRow.idx,
            items,
            x: sx,
            y: sy,
            w: m.w,
            h: m.h,
            hasIcons: m.hasAnyIconOrCheck,
            rowRects: [],
            hoverIdx: -1,
            openProgress: 1
        };
    },

    close() {
        if (!this.active) return;
        const oldMain = { x: this.x, y: this.y, w: this.w, h: this.h };
        const oldSub = this.sub ? { x: this.sub.x, y: this.sub.y, w: this.sub.w, h: this.sub.h } : null;
        this.active = false;
        this.items = [];
        this.rowRects = [];
        this.hoverIdx = -1;
        this.sub = null;
        this._lastSubRect = null;
        this.stopAnim();
        this.repaintRect(oldMain.x, oldMain.y, oldMain.w, oldMain.h);
        if (oldSub) this.repaintRect(oldSub.x, oldSub.y, oldSub.w, oldSub.h);
    },

    stopAnim() {
        if (this.animTimer) {
            clearInterval(this.animTimer);
            this.animTimer = 0;
        }
    },

    startAnim() {
        // Menus open synchronously at full opacity on frame 0 to avoid GDI+ fade-in stutter.
    },

    drawIcon(gr, name, cx, cy, col) {
        switch (name) {
            case "replace": Icons.drawReplacePlay(gr, cx, cy, Sf(5.8), col); break;
            case "play": Icons.drawPlay(gr, cx, cy, Sf(5.4), col); break;
            case "plus": Icons.drawPlus(gr, cx, cy, Sf(5.2), col); break;
            case "heart": Icons.drawHeart(gr, cx, cy, Sf(5.8), false, col); break;
            case "heart_filled": Icons.drawHeart(gr, cx, cy, Sf(5.8), true, col); break;
            case "trash": Icons.drawTrash(gr, cx, cy, Sf(6.1), col); break;
            case "zoetrope": Icons.drawChevronUp(gr, cx, cy, Sf(5.2), col); break;
            case "more": Icons.drawChevronRight(gr, cx, cy, Sf(4.8), col); break;
            case "folder": Icons.drawFolderOutline(gr, cx, cy, Sf(6.0), col); break;
            case "music": Icons.drawMusicNote(gr, cx, cy, Sf(6.0), col); break;
            case "list": Icons.drawList(gr, cx, cy, Sf(5.8), col); break;
            case "wave": Icons.drawWaveIcon(gr, cx, cy, Sf(5.8), col); break;
            case "scale": Icons.drawScale(gr, cx, cy, Sf(5.4), col); break;
            case "globe": Icons.drawGlobe(gr, cx, cy, Sf(6.0), col); break;
            case "refresh": Icons.drawRefresh(gr, cx, cy, Sf(5.6), col); break;
            case "restore": Icons.drawRestore(gr, cx, cy, Sf(5.6), col); break;
            case "layout": Icons.drawLayoutBars(gr, cx, cy, Sf(5.8), col); break;
            case "sliders": Icons.drawSliders(gr, cx, cy, Sf(5.8), col); break;
            case "check": Icons.drawCheck(gr, cx, cy, Sf(5.2), col); break;
            case "sun": Icons.drawSunMoon(gr, cx, cy, Sf(6.6), true, col); break;
            case "moon": Icons.drawSunMoon(gr, cx, cy, Sf(6.6), false, col); break;
        }
    },

    drawPanel(gr, panel, isSub) {
        const c = Theme.c;
        const ease = easeOutCubic(panel.openProgress);
        const alpha = Math.round(255 * Math.min(1, ease * 1.15));
        const yOff = isSub ? 0 : Math.round((1 - ease) * S(this.anchorBottom ? 6 : -6));
        const xOff = isSub ? Math.round((1 - ease) * S(panel.x >= this.x ? -5 : 5)) : 0;
        const mx = panel.x + xOff;
        const my = panel.y + yOff;
        const padX = S(6);
        const padY = S(5);
        const itemH = S(30);
        const sepH = S(7);
        const rad = S(10);

        // Soft layered elevation shadows
        gr.SetSmoothingMode(4);
        const sh1 = Math.round(((c.shadow >>> 24) & 0xFF) * ease);
        const sh2 = Math.round(((c.shadowStrong >>> 24) & 0xFF) * ease * 0.55);
        safeFillRoundRect(gr, mx - S(3), my + S(6), panel.w + S(6), panel.h + S(4), rad + S(2), rad + S(2), withAlpha(c.shadow, sh1));
        safeFillRoundRect(gr, mx, my + S(2), panel.w, panel.h, rad, rad, withAlpha(c.shadowStrong, sh2));

        // Elevated card surface + subtle crisp border
        safeFillRoundRect(gr, mx, my, panel.w, panel.h, rad, rad, withAlpha(c.menuBg, alpha));
        gr.DrawRoundRect(mx, my, panel.w, panel.h, rad, rad, 1, withAlpha(c.menuBorder, alpha));

        const rowRects = [];
        let cy = my + padY;
        const textLeftOff = panel.hasIcons ? S(32) : S(12);

        for (let i = 0; i < panel.items.length; i++) {
            const it = panel.items[i];
            if (it.separator) {
                gr.DrawLine(mx + S(12), cy + Math.floor(sepH / 2), mx + panel.w - S(12), cy + Math.floor(sepH / 2), 1, withAlpha(c.divider, alpha));
                cy += sepH;
                continue;
            }
            const r = { idx: i, x: mx + padX, y: cy, w: panel.w - padX * 2, h: itemH, item: it };
            rowRects.push(r);

            const isDisabled = !!it.disabled;
            const isSubOwner = (!isSub && this.sub && this.sub.parentIdx === i);
            const isHover = !isDisabled && (panel.hoverIdx === i || isSubOwner);

            if (isHover) {
                const hovCol = it.danger
                    ? withAlpha(c.dangerBg, Math.round(((c.dangerBg >>> 24) & 0xFF) * ease))
                    : withAlpha(c.bgHover, alpha);
                safeFillRoundRect(gr, r.x, r.y, r.w, r.h, S(7), S(7), hovCol);
            }

            // Left icon or checkmark
            const icx = r.x + S(16);
            const icy = r.y + r.h / 2;
            if (it.checked !== undefined) {
                if (it.checked) {
                    this.drawIcon(gr, "check", icx, icy, withAlpha(c.accent, alpha));
                }
            } else if (it.icon) {
                const iconCol = isDisabled
                    ? c.textMuted
                    : (it.danger ? c.danger : (it.icon === "heart_filled" ? c.heartActive : (isHover ? c.text : c.iconMuted)));
                this.drawIcon(gr, it.icon, icx, icy, withAlpha(iconCol, alpha));
            }

            // Right-side affordances (toggle switch / chevron / badge)
            let rightEdge = r.x + r.w - S(10);
            if (it.toggle !== undefined) {
                const swW = S(28);
                const swH = S(16);
                const swX = rightEdge - swW;
                const swY = r.y + Math.floor((r.h - swH) / 2);
                const swTrack = it.toggle ? c.accent : c.menuSwitchOff;
                safeFillRoundRect(gr, swX, swY, swW, swH, Math.floor(swH / 2), Math.floor(swH / 2), withAlpha(swTrack, alpha));
                const knobD = S(12);
                const knobX = it.toggle ? (swX + swW - knobD - S(2)) : (swX + S(2));
                const knobY = swY + Math.floor((swH - knobD) / 2);
                gr.FillEllipse(knobX, knobY, knobD, knobD, withAlpha(RGB(255, 255, 255), alpha));
                rightEdge = swX - S(8);
            } else if (it.submenu) {
                Icons.drawChevronRight(gr, rightEdge - S(3), icy, Sf(3.8), withAlpha(isHover ? c.text : c.textMuted, alpha));
                rightEdge -= S(14);
            }

            if (it.badge !== undefined && it.badge !== null && it.badge !== "") {
                const badgeStr = String(it.badge);
                const estW = Math.max(S(18), Math.round(this.estimateTextWidth(badgeStr, false) + S(10)));
                const badgeH = S(17);
                const badgeX = rightEdge - estW;
                const badgeY = r.y + Math.floor((r.h - badgeH) / 2);
                if (it.badgePill) {
                    safeFillRoundRect(gr, badgeX, badgeY, estW, badgeH, Math.floor(badgeH / 2), Math.floor(badgeH / 2), withAlpha(c.bgInput, alpha));
                }
                gr.GdiDrawText(
                    badgeStr,
                    Theme.fonts.tiny,
                    withAlpha(isDisabled ? c.textMuted : c.textSecondary, alpha),
                    badgeX, badgeY, estW, badgeH,
                    DT_CENTER | DT_VCENTER | DT_SINGLELINE | DT_NOPREFIX
                );
                rightEdge = badgeX - S(6);
            }

            // Main item label
            const baseFg = isDisabled
                ? c.textMuted
                : (it.danger ? c.danger : (it.checked ? c.accentText : c.text));
            const textX = r.x + textLeftOff;
            const textW = Math.max(S(36), rightEdge - textX);
            gr.GdiDrawText(
                it.label || "",
                (it.danger || it.checked) ? Theme.fonts.smallBold : Theme.fonts.small,
                withAlpha(baseFg, alpha),
                textX, r.y, textW, r.h,
                DT_LEFT | DT_VCENTER | DT_SINGLELINE | DT_END_ELLIPSIS | DT_NOPREFIX
            );
            cy += itemH;
        }
        panel.rowRects = rowRects;
    },

    draw(gr) {
        if (!this.active || this.items.length === 0) return;
        this.drawPanel(gr, this, false);
        if (this.sub) {
            this.drawPanel(gr, this.sub, true);
        }
    },

    hitTest(x, y) {
        if (!this.active) return false;
        if (x >= this.x && x <= this.x + this.w && y >= this.y && y <= this.y + this.h) return true;
        if (this.sub && x >= this.sub.x && x <= this.sub.x + this.sub.w && y >= this.sub.y && y <= this.sub.y + this.sub.h) return true;
        return false;
    },

    onMouseMove(x, y) {
        if (!this.active) return false;
        let changed = false;

        // Check submenu first
        if (this.sub && x >= this.sub.x && x <= this.sub.x + this.sub.w && y >= this.sub.y && y <= this.sub.y + this.sub.h) {
            let nextSub = -1;
            for (const r of this.sub.rowRects) {
                if (!r.item.disabled && pointInRect(x, y, r)) { nextSub = r.idx; break; }
            }
            if (nextSub !== this.sub.hoverIdx) {
                this.sub.hoverIdx = nextSub;
                changed = true;
            }
            return changed;
        }

        // Keep submenu open while pointer crosses the tiny gap toward it
        if (this.sub) {
            const pRow = this.rowRects.find(r => r.idx === this.sub.parentIdx);
            const minX = Math.min(this.x + this.w, this.sub.x + this.sub.w);
            const maxX = Math.max(this.x, this.sub.x);
            const inBridge = pRow && y >= Math.min(pRow.y, this.sub.y) - S(6) && y <= Math.max(pRow.y + pRow.h, this.sub.y + this.sub.h) + S(6) && x >= minX - S(6) && x <= maxX + S(6);
            if (inBridge && !(x >= this.x && x <= this.x + this.w)) {
                return false;
            }
        }

        let next = -1;
        let nextRow = null;
        for (const r of this.rowRects) {
            if (!r.item.disabled && pointInRect(x, y, r)) {
                next = r.idx;
                nextRow = r;
                break;
            }
        }
        if (next !== this.hoverIdx) {
            this.hoverIdx = next;
            changed = true;
        }
        if (nextRow && nextRow.item.submenu) {
            if (!this.sub || this.sub.parentIdx !== nextRow.idx) {
                this.openSubmenu(nextRow);
                changed = true;
            }
        } else if (this.sub && x >= this.x && x <= this.x + this.w) {
            this._lastSubRect = { x: this.sub.x, y: this.sub.y, w: this.sub.w, h: this.sub.h };
            this.sub = null;
            changed = true;
        }
        return changed;
    },

    onMouseDown(x, y) {
        if (!this.active) return false;
        // Submenu clicks
        if (this.sub) {
            for (const r of this.sub.rowRects) {
                if (pointInRect(x, y, r)) {
                    if (r.item.disabled) return true;
                    const fn = r.item.onClick;
                    if (!r.item.keepOpen) this.close();
                    if (typeof fn === "function") fn(r.item);
                    return true;
                }
            }
        }
        // Parent menu clicks
        for (const r of this.rowRects) {
            if (pointInRect(x, y, r)) {
                if (r.item.disabled) return true;
                if (r.item.submenu) {
                    this.openSubmenu(r);
                    this.repaintActive();
                    return true;
                }
                const fn = r.item.onClick;
                if (!r.item.keepOpen) this.close();
                if (typeof fn === "function") fn(r.item);
                return true;
            }
        }
        this.close();
        return true;
    },

    onKeyDown(vkey) {
        if (!this.active) return false;
        if (vkey === 0x1B) {
            if (this.sub) {
                this._lastSubRect = { x: this.sub.x, y: this.sub.y, w: this.sub.w, h: this.sub.h };
                this.sub = null;
                this.repaintActive();
            } else {
                this.close();
            }
            return true;
        }
        return true;
    }
};
