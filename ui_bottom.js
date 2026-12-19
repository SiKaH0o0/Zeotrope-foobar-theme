"use strict";

// ============================================================================
// Amber Studio - Bottom Quick Search & Status Bar (HiDPI-aware + IME)
// ============================================================================

const BottomBar = {
    rect: { x: 0, y: 0, w: 0, h: 0 },
    inputRect: { x: 0, y: 0, w: 0, h: 0 },
    clearRect: null,
    addBtnRect: null,
    prefBtnRect: null,
    active: false,
    text: "",
    imeActive: false,
    imeText: "",
    caretVisible: true,
    caretTimer: 0,

    startCaret() {
        this.caretVisible = true;
        if (!this.caretTimer) {
            this.caretTimer = setInterval(() => {
                this.caretVisible = !this.caretVisible;
                window.RepaintRect(this.rect.x, this.rect.y, this.rect.w, this.rect.h);
            }, 530);
        }
    },

    stopCaret() {
        if (this.caretTimer) {
            clearInterval(this.caretTimer);
            this.caretTimer = 0;
        }
        this.caretVisible = false;
    },

    setFocus(focus) {
        this.active = focus;
        if (focus) {
            this.startCaret();
        } else {
            this.stopCaret();
            this.imeActive = false;
            this.imeText = "";
        }
        window.RepaintRect(this.rect.x, this.rect.y, this.rect.w, this.rect.h);
    },

    applySearch() {
        Library.setSearch(this.text);
        PlaylistState.rebuild();
        BodyView.leftScroll = 0;
        BodyView.midScroll = 0;
        BodyView.rightScroll = 0;
        window.Repaint();
    },

    draw(gr, x, y, w, h) {
        this.rect = { x, y, w, h };
        const c = Theme.c;

        gr.FillSolidRect(x, y, w, h, c.bottomBg);
        gr.DrawLine(x, y, x + w, y, 1, c.bottomBorder);

        // Left action buttons: + Import & Settings
        this.addBtnRect = { x: x + S(10), y: y + S(4), w: S(74), h: h - S(8) };
        gr.GdiDrawText(T("btnImport"), Theme.fonts.small, c.bottomText, this.addBtnRect.x, this.addBtnRect.y, this.addBtnRect.w, this.addBtnRect.h, DT_CENTER | DT_VCENTER | DT_SINGLELINE);

        this.prefBtnRect = { x: this.addBtnRect.x + this.addBtnRect.w + S(6), y: y + S(4), w: S(66), h: h - S(8) };
        gr.GdiDrawText(T("btnSettings"), Theme.fonts.small, c.bottomText, this.prefBtnRect.x, this.prefBtnRect.y, this.prefBtnRect.w, this.prefBtnRect.h, DT_CENTER | DT_VCENTER | DT_SINGLELINE);

        // Right Quick Search box
        const inW = Math.min(S(290), Math.max(S(160), Math.floor(w * 0.26)));
        const inH = h - S(10);
        const inX = x + w - inW - S(10);
        const inY = y + S(5);
        this.inputRect = { x: inX, y: inY, w: inW, h: inH };

        gr.SetSmoothingMode(4);
        gr.FillRoundRect(inX, inY, inW, inH, S(4), S(4), this.active ? c.bottomInputFocus : c.bottomInputBg);
        Icons.drawSearch(gr, inX + S(15), inY + inH / 2, Sf(5.6), c.bottomTextDim);

        const textX = inX + S(30);
        const textW = inW - S(54);
        const fullText = this.text + (this.imeActive ? this.imeText : "");

        if (fullText.length === 0 && !this.active) {
            gr.GdiDrawText(T("quickSearch"), Theme.fonts.search, c.bottomTextDim, textX, inY, textW, inH, DT_LEFT | DT_VCENTER | DT_SINGLELINE | DT_NOPREFIX);
        } else {
            const committedW = this.text.length ? gr.CalcTextWidth(this.text, Theme.fonts.search, true) : 0;
            if (this.text.length) {
                gr.GdiDrawText(this.text, Theme.fonts.search, c.bottomText, textX, inY, textW, inH, DT_LEFT | DT_VCENTER | DT_SINGLELINE | DT_NOPREFIX);
            }
            let caretX = textX + committedW;
            if (this.imeActive && this.imeText.length) {
                const imeW = gr.CalcTextWidth(this.imeText, Theme.fonts.search, true);
                gr.GdiDrawText(this.imeText, Theme.fonts.search, c.bottomText, caretX, inY, Math.max(0, textW - committedW), inH, DT_LEFT | DT_VCENTER | DT_SINGLELINE | DT_NOPREFIX);
                gr.DrawLine(caretX, inY + inH - S(4), caretX + imeW, inY + inH - S(4), Sf(1.5), c.imeUnderline);
                caretX += imeW;
            }
            if (this.active && this.caretVisible && caretX < textX + textW) {
                gr.DrawLine(caretX + Sf(1), inY + S(5), caretX + Sf(1), inY + inH - S(5), Sf(1.5), c.bottomText);
            }
            if (this.active) {
                try {
                    window.SetImePosition(Math.round(caretX), Math.round(inY + inH));
                } catch (e) {}
            }
        }

        if (this.text.length > 0) {
            this.clearRect = { x: inX + inW - S(24), y: inY + S(2), w: S(22), h: inH - S(4) };
            Icons.drawClose(gr, this.clearRect.x + S(11), inY + inH / 2, Sf(4), c.bottomText);
        } else {
            this.clearRect = null;
        }

        // Center stats
        const stats = `${Library.allTracks.length} ${T("tracksUnit")}  ·  ${formatTime(Library.totalDuration)}` +
            (Library.totalBytes > 0 ? `  ·  ${formatBytes(Library.totalBytes)}` : "");
        const leftEnd = this.prefBtnRect.x + this.prefBtnRect.w + S(12);
        const statsW = Math.max(S(60), inX - leftEnd - S(12));
        gr.GdiDrawText(stats, Theme.fonts.small, c.bottomText, leftEnd, y, statsW, h, DT_CENTER | DT_VCENTER | DT_SINGLELINE | DT_END_ELLIPSIS | DT_NOPREFIX);
    },

    onMouseDown(x, y) {
        if (!pointInRect(x, y, this.rect)) {
            if (this.active) this.setFocus(false);
            return false;
        }
        if (this.clearRect && pointInRect(x, y, this.clearRect)) {
            this.text = "";
            this.applySearch();
            return true;
        }
        if (pointInRect(x, y, this.inputRect)) {
            this.setFocus(true);
            return true;
        }
        if (this.active) this.setFocus(false);

        if (this.addBtnRect && pointInRect(x, y, this.addBtnRect)) {
            fb.RunMainMenuCommand("File/Add folder...");
            return true;
        }
        if (this.prefBtnRect && pointInRect(x, y, this.prefBtnRect)) {
            HeaderBar.openAppMenu(this.prefBtnRect.x, this.prefBtnRect.y - S(4));
            return true;
        }
        return true;
    },

    onChar(code) {
        if (!this.active) return false;
        if (code < 32) return false;
        this.text += String.fromCharCode(code);
        this.caretVisible = true;
        this.applySearch();
        return true;
    },

    onKeyDown(vkey) {
        if (vkey === 0x46 && utils.IsKeyPressed(0x11)) {
            this.setFocus(true);
            return true;
        }
        if (!this.active) return false;

        if (vkey === 0x08) {
            if (this.text.length > 0) {
                this.text = this.text.slice(0, -1);
                this.applySearch();
            }
            return true;
        }
        if (vkey === 0x1B) {
            if (this.text.length > 0) {
                this.text = "";
                this.applySearch();
            } else {
                this.setFocus(false);
            }
            return true;
        }
        if (vkey === 0x0D) {
            this.setFocus(false);
            return true;
        }
        return false;
    }
};
