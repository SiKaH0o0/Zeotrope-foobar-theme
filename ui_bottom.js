"use strict";

/**
 * Bottom bar: theme menu, import button, library stats, and quick search.
 *
 * Search input and IME composition are forwarded from main.js. The caret
 * timer repaints only this bar while the search box has focus.
 */

const BottomBar = {
    rect: { x: 0, y: 0, w: 0, h: 0 },
    inputRect: { x: 0, y: 0, w: 0, h: 0 },
    clearRect: null,
    addBtnRect: null,
    prefBtnRect: null,
    active: false,
    text: "",
    caretPos: 0,
    scrollX: 0,
    imeActive: false,
    imeText: "",
    imeCursor: 0,
    caretVisible: true,
    caretTimer: 0,
    searchTimer: 0,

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
        const wasActive = this.active;
        this.active = focus;
        if (focus) {
            if (!wasActive) {
                this.caretPos = this.text.length;
                this.scrollX = 0;
            }
            this.startCaret();
        } else {
            this.stopCaret();
            this.imeActive = false;
            this.imeText = "";
            this.imeCursor = 0;
            this.scrollX = 0;
            if (this.searchTimer) this.applySearch();
        }
        window.RepaintRect(this.rect.x, this.rect.y, this.rect.w, this.rect.h);
    },

    stopSearchTimer() {
        if (this.searchTimer) {
            clearTimeout(this.searchTimer);
            this.searchTimer = 0;
        }
    },

    /** Apply the query to both panels and reset all scroll positions. */
    applySearch() {
        this.stopSearchTimer();
        Library.setSearch(this.text);
        PlaylistState.rebuild();
        BodyView.leftScroll = 0;
        BodyView.midScroll = 0;
        BodyView.rightScroll = 0;
        window.Repaint();
    },

    /** Debounce the expensive library/playlist refresh while typing. */
    scheduleSearch() {
        if (!this.searchTimer) {
            this.searchTimer = setTimeout(() => {
                this.searchTimer = 0;
                this.applySearch();
            }, 120);
        }
        window.RepaintRect(this.rect.x, this.rect.y, this.rect.w, this.rect.h);
    },

    insertText(str) {
        if (!str) return;
        this.text = this.text.slice(0, this.caretPos) + str + this.text.slice(this.caretPos);
        this.caretPos += str.length;
        this.caretVisible = true;
        this.scheduleSearch();
    },

    pasteClipboard() {
        let clip = "";
        try {
            clip = utils.GetClipboardText() || "";
        } catch (e) {}
        clip = clip.replace(/[\r\n]+/g, " ");
        if (clip) this.insertText(clip);
    },

    moveCaret(pos) {
        const next = Math.max(0, Math.min(this.text.length, pos));
        if (next === this.caretPos) return;
        this.caretPos = next;
        this.caretVisible = true;
        window.RepaintRect(this.rect.x, this.rect.y, this.rect.w, this.rect.h);
    },

    draw(gr, x, y, w, h) {
        this.rect = { x, y, w, h };
        const c = Theme.c;

        gr.FillSolidRect(x, y, w, h, c.bottomBg);
        gr.DrawLine(x, y, x + w, y, 1, c.bottomBorder);

        // Left: theme menu and folder import.
        this.prefBtnRect = { x: x + S(8), y: y + S(3), w: S(38), h: h - S(6) };
        Icons.drawMenu(gr, this.prefBtnRect.x + this.prefBtnRect.w / 2, y + h / 2, Sf(8.6), c.bottomText);

        this.addBtnRect = { x: this.prefBtnRect.x + this.prefBtnRect.w + S(4), y: y + S(4), w: S(76), h: h - S(8) };
        gr.GdiDrawText(T("btnImport"), Theme.fonts.small, c.bottomText, this.addBtnRect.x, this.addBtnRect.y, this.addBtnRect.w, this.addBtnRect.h, DT_CENTER | DT_VCENTER | DT_SINGLELINE);

        // Right: quick-search box.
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
        // Draw the committed query, then any active IME composition text.
        const fullText = this.text + (this.imeActive ? this.imeText : "");

        if (fullText.length === 0 && !this.active) {
            gr.GdiDrawText(T("quickSearch"), Theme.fonts.search, c.bottomTextDim, textX, inY, textW, inH, DT_LEFT | DT_VCENTER | DT_SINGLELINE | DT_NOPREFIX);
        } else {
            const font = Theme.fonts.search;
            const before = this.text.slice(0, this.caretPos);
            const after = this.text.slice(this.caretPos);
            const beforeW = before.length ? gr.CalcTextWidth(before, font, true) : 0;
            const afterW = after.length ? gr.CalcTextWidth(after, font, true) : 0;
            const imeW = (this.imeActive && this.imeText.length) ? gr.CalcTextWidth(this.imeText, font, true) : 0;
            const imeBeforeW = (this.imeActive && this.imeText.length)
                ? gr.CalcTextWidth(this.imeText.slice(0, this.imeCursor), font, true)
                : 0;
            const fullW = beforeW + imeW + afterW;

            // Keep the insertion point visible; long queries scroll horizontally.
            if (this.active) {
                const caretXInText = beforeW + imeBeforeW;
                if (this.scrollX > caretXInText) this.scrollX = caretXInText;
                if (this.scrollX + textW < caretXInText + S(2)) {
                    this.scrollX = caretXInText + S(2) - textW;
                }
                this.scrollX = Math.max(0, Math.min(this.scrollX, Math.max(0, fullW - textW)));
            } else {
                this.scrollX = 0;
            }

            const originX = textX - this.scrollX;
            const caretBaseX = originX + beforeW;
            const caretX = caretBaseX + imeBeforeW;

            gr.PushClip(textX, inY, textW, inH);
            if (before.length) {
                gr.GdiDrawText(before, font, c.bottomText, originX, inY, Math.max(textW, beforeW + S(2)), inH, DT_LEFT | DT_VCENTER | DT_SINGLELINE | DT_NOPREFIX);
            }
            if (imeW > 0) {
                gr.GdiDrawText(this.imeText, font, c.bottomText, caretBaseX, inY, Math.max(textW, imeW + S(2)), inH, DT_LEFT | DT_VCENTER | DT_SINGLELINE | DT_NOPREFIX);
                gr.DrawLine(caretBaseX, inY + inH - S(4), caretBaseX + imeW, inY + inH - S(4), Sf(1.5), c.imeUnderline);
            }
            const afterX = caretBaseX + imeW;
            if (after.length) {
                gr.GdiDrawText(after, font, c.bottomText, afterX, inY, Math.max(textW, afterW + S(2)), inH, DT_LEFT | DT_VCENTER | DT_SINGLELINE | DT_NOPREFIX);
            }
            if (this.active && this.caretVisible) {
                const drawX = Math.max(textX, Math.min(textX + textW - Sf(1), caretX));
                gr.DrawLine(drawX, inY + S(5), drawX, inY + inH - S(5), Sf(1.5), c.bottomText);
            }
            gr.PopClip();

            if (this.active) {
                try {
                    window.SetImePosition(
                        Math.round(Math.max(textX, Math.min(textX + textW, caretX))),
                        Math.round(inY + inH)
                    );
                } catch (e) {}
            }
        }

        if (this.text.length > 0) {
            this.clearRect = { x: inX + inW - S(24), y: inY + S(2), w: S(22), h: inH - S(4) };
            Icons.drawClose(gr, this.clearRect.x + S(11), inY + inH / 2, Sf(4), c.bottomText);
        } else {
            this.clearRect = null;
        }

        // Center: track count, duration, and total size.
        const stats = `${Library.allTracks.length} ${T("tracksUnit")}  ·  ${formatTime(Library.totalDuration)}` +
            (Library.totalBytes > 0 ? `  ·  ${formatBytes(Library.totalBytes)}` : "");
        const leftEnd = this.addBtnRect.x + this.addBtnRect.w + S(12);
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
            this.caretPos = 0;
            this.scrollX = 0;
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

    onMouseMove(x, y) {
        if (this.clearRect && pointInRect(x, y, this.clearRect)) {
            window.SetCursor(32649); // IDC_HAND
        } else if (pointInRect(x, y, this.inputRect)) {
            window.SetCursor(32513); // IDC_IBEAM
        }
    },

    onChar(code) {
        if (!this.active) return false;
        if (code < 32) return false;
        this.insertText(String.fromCharCode(code));
        return true;
    },

    onKeyDown(vkey) {
        // Ctrl+F focuses quick search from anywhere.
        if (vkey === 0x46 && utils.IsKeyPressed(0x11)) {
            this.setFocus(true);
            return true;
        }
        if (!this.active) return false;

        // Swallow key events during IME composition; committed text arrives via on_char.
        if (this.imeActive) return true;

        if (utils.IsKeyPressed(0x11) && vkey === 0x56) { // Ctrl+V
            this.pasteClipboard();
            return true;
        }
        if (vkey === 0x08) { // Backspace
            if (this.caretPos > 0) {
                this.text = this.text.slice(0, this.caretPos - 1) + this.text.slice(this.caretPos);
                this.caretPos--;
                this.caretVisible = true;
                this.scheduleSearch();
            }
            return true;
        }
        if (vkey === 0x2E) { // Delete
            if (this.caretPos < this.text.length) {
                this.text = this.text.slice(0, this.caretPos) + this.text.slice(this.caretPos + 1);
                this.caretVisible = true;
                this.scheduleSearch();
            }
            return true;
        }
        if (vkey === 0x25) { // Left
            this.moveCaret(this.caretPos - 1);
            return true;
        }
        if (vkey === 0x27) { // Right
            this.moveCaret(this.caretPos + 1);
            return true;
        }
        if (vkey === 0x24) { // Home
            this.moveCaret(0);
            return true;
        }
        if (vkey === 0x23) { // End
            this.moveCaret(this.text.length);
            return true;
        }
        if (vkey === 0x1B) { // Esc
            if (this.text.length > 0) {
                this.text = "";
                this.caretPos = 0;
                this.scrollX = 0;
                this.applySearch();
            } else {
                this.setFocus(false);
            }
            return true;
        }
        if (vkey === 0x0D) { // Enter
            if (this.searchTimer) this.applySearch();
            this.setFocus(false);
            return true;
        }
        // While the search field is focused, consume all remaining keys so
        // global shortcuts such as Space do not trigger playback.
        return true;
    }
};
