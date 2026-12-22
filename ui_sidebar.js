"use strict";

/**
 * Minimalist collapsible left library sidebar.
 *
 * - Top bar: pure search icon (top-left, expands inline IME input) and
 *   collapse sidebar icon (top-right). Zero titles, zero clutter.
 * - Body: folder items sorted A-Z on top (folder icon + name + track count),
 *   single-track items below (track cover + title + muted artist).
 *   The playing track's folder expands downward in place with gentle indent.
 * - Hover actions on folders: Heart (favorite folder), Replace & Play, Plus (+ append).
 * - Bottom-left: Gear settings icon (import folder/files, theme, seekbar, scale, lang).
 */

const Sidebar = {
    rect: { x: 0, y: 0, w: 0, h: 0 },
    width: 268,
    collapsed: false,
    draggingResize: false,
    resizeCursorActive: false,
    resizeRect: null,

    // Search state (pure icon expands inline IME input)
    searchOpen: false,
    searchText: "",
    cursorPos: 0,
    imeActive: false,
    imeText: "",
    imeCursor: 0,
    caretVisible: true,
    caretTimer: 0,
    searchTimer: 0,
    widthDirty: false,

    // Scroll state
    scrollY: 0,
    maxScroll: 0,

    // Hitboxes rebuilt each paint
    searchBtnRect: null,
    searchInputRect: null,
    searchClearRect: null,
    collapseBtnRect: null,
    settingsBtnRect: null,
    rows: [], // { x, y, w, h, type, data, actions: [{ id, x, y, w, h, tip }] }

    hoverTopBtn: null,
    hoverRowIdx: -1,
    hoverActionId: null,
    hoverSettings: false,

    init() {
        this.width = Math.max(200, Math.min(420, window.GetProperty("Zeotrope.SidebarW", 268)));
        this.collapsed = !!window.GetProperty("Zeotrope.SidebarCollapsed", false);
    },

    getPixelWidth() {
        return this.collapsed ? 0 : S(this.width);
    },

    setCollapsed(flag) {
        this.collapsed = !!flag;
        window.SetProperty("Zeotrope.SidebarCollapsed", this.collapsed);
        if (this.collapsed && this.searchOpen) this.closeSearch(false);
        window.Repaint();
    },

    openSearch() {
        this.searchOpen = true;
        this.cursorPos = this.searchText.length;
        this.startCaret();
        window.Repaint();
    },

    closeSearch(clearQuery) {
        this.searchOpen = false;
        this.imeActive = false;
        this.imeText = "";
        this.imeCursor = 0;
        this.stopCaret();
        if (clearQuery && this.searchText.length > 0) {
            this.searchText = "";
            this.cursorPos = 0;
            Library.setSearch("");
            this.scrollY = 0;
        }
        window.Repaint();
    },

    startCaret() {
        this.caretVisible = true;
        if (!this.caretTimer) {
            this.caretTimer = setInterval(() => {
                this.caretVisible = !this.caretVisible;
                if (this.searchOpen && !this.collapsed) {
                    window.RepaintRect(this.rect.x, this.rect.y, this.rect.w, S(48));
                }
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

    stopSearchTimer() {
        if (this.searchTimer) {
            clearTimeout(this.searchTimer);
            this.searchTimer = 0;
        }
    },

    scheduleSearch() {
        this.stopSearchTimer();
        this.searchTimer = setTimeout(() => {
            this.searchTimer = 0;
            Library.setSearch(this.searchText);
            this.scrollY = 0;
            window.Repaint();
        }, 90);
    },

    draw(gr, x, y, w, h) {
        this.rect = { x, y, w, h };
        this.rows = [];
        this.searchBtnRect = null;
        this.searchInputRect = null;
        this.searchClearRect = null;
        this.collapseBtnRect = null;
        this.settingsBtnRect = null;
        this.resizeRect = null;
        if (this.collapsed || w <= 0 || h <= 0) return;

        const c = Theme.c;
        gr.FillSolidRect(x, y, w, h, c.bgSidebar);
        gr.DrawLine(x + w - 1, y, x + w - 1, y + h, 1, c.divider);
        const divHit = S(4);
        this.resizeRect = { x: x + w - divHit, y, w: divHit * 2, h };

        // --- TOP BAR: Search icon (top-left) + Collapse icon (top-right). No title! ---
        const topH = S(44);
        const iconBtn = S(30);
        const collapseX = x + w - S(10) - iconBtn;
        const topBtnY = y + Math.floor((topH - iconBtn) / 2);
        this.collapseBtnRect = { x: collapseX, y: topBtnY, w: iconBtn, h: iconBtn };
        if (this.hoverTopBtn === "collapse") {
            gr.SetSmoothingMode(4);
            gr.FillRoundRect(collapseX, topBtnY, iconBtn, iconBtn, S(6), S(6), c.bgHover);
        }
        Icons.drawSidebarToggle(gr, collapseX + iconBtn / 2, topBtnY + iconBtn / 2, Sf(6.8), false, this.hoverTopBtn === "collapse" ? c.text : c.iconMuted);

        if (this.searchOpen) {
            const inX = x + S(10);
            const inW = Math.max(S(60), collapseX - inX - S(8));
            const inH = S(28);
            const inY = y + Math.floor((topH - inH) / 2);
            this.searchInputRect = { x: inX, y: inY, w: inW, h: inH };

            gr.SetSmoothingMode(4);
            gr.FillRoundRect(inX, inY, inW, inH, S(6), S(6), c.bgInput);
            Icons.drawSearch(gr, inX + S(14), inY + inH / 2, Sf(5.2), c.iconMuted);

            const textX = inX + S(27);
            const textW = Math.max(S(20), inW - S(48));
            const cur = Math.max(0, Math.min(this.searchText.length, this.cursorPos));
            const beforeText = this.searchText.slice(0, cur);
            const afterText = this.searchText.slice(cur);
            const hasText = this.searchText.length > 0 || (this.imeActive && this.imeText.length > 0);
            if (!hasText) {
                gr.GdiDrawText(T("searchPlaceholder"), Theme.fonts.search, c.textMuted, textX, inY, textW, inH, DT_LEFT | DT_VCENTER | DT_SINGLELINE | DT_NOPREFIX);
            }

            const beforeW = beforeText.length > 0 ? gr.CalcTextWidth(beforeText, Theme.fonts.search, true) : 0;
            const imeW = (this.imeActive && this.imeText.length > 0) ? gr.CalcTextWidth(this.imeText, Theme.fonts.search, true) : 0;
            const imeCaretOff = (this.imeActive && this.imeText.length > 0)
                ? gr.CalcTextWidth(this.imeText.slice(0, this.imeCursor), Theme.fonts.search, true)
                : 0;
            const activeCaretRel = beforeW + imeCaretOff;
            // Scroll horizontally so the caret always stays visible inside the clipped box.
            const textScrollX = Math.max(0, activeCaretRel - (textW - S(6)));
            const drawX = textX - textScrollX;

            gr.PushClip(textX, inY, textW, inH);
            if (beforeText.length > 0) {
                gr.GdiDrawText(beforeText, Theme.fonts.search, c.text, drawX, inY, beforeW + S(4), inH, DT_LEFT | DT_VCENTER | DT_SINGLELINE | DT_NOPREFIX);
            }
            if (this.imeActive && this.imeText.length > 0) {
                const ix = drawX + beforeW;
                gr.GdiDrawText(this.imeText, Theme.fonts.search, c.text, ix, inY, imeW + S(4), inH, DT_LEFT | DT_VCENTER | DT_SINGLELINE | DT_NOPREFIX);
                gr.DrawLine(ix, inY + inH - S(5), ix + imeW, inY + inH - S(5), Sf(1.5), c.imeUnderline);
            }
            if (afterText.length > 0) {
                const afterW = gr.CalcTextWidth(afterText, Theme.fonts.search, true);
                gr.GdiDrawText(afterText, Theme.fonts.search, c.text, drawX + beforeW + imeW, inY, afterW + S(4), inH, DT_LEFT | DT_VCENTER | DT_SINGLELINE | DT_NOPREFIX);
            }
            if (this.caretVisible) {
                const cx = Math.max(textX, Math.min(textX + textW - S(1), drawX + activeCaretRel));
                gr.DrawLine(cx, inY + S(6), cx, inY + inH - S(6), Sf(1.4), c.accent);
            }
            gr.PopClip();
            try {
                window.SetImePosition(Math.round(Math.max(textX, Math.min(textX + textW, drawX + activeCaretRel))), Math.round(inY + inH));
            } catch (e) {}

            // Close / clear button inside search input
            const clrS = S(20);
            this.searchClearRect = { x: inX + inW - clrS - S(4), y: inY + Math.floor((inH - clrS) / 2), w: clrS, h: clrS };
            Icons.drawClose(gr, this.searchClearRect.x + clrS / 2, inY + inH / 2, Sf(3.8), c.iconMuted);
        } else {
            const sx = x + S(10);
            this.searchBtnRect = { x: sx, y: topBtnY, w: iconBtn, h: iconBtn };
            if (this.hoverTopBtn === "search") {
                gr.SetSmoothingMode(4);
                gr.FillRoundRect(sx, topBtnY, iconBtn, iconBtn, S(6), S(6), c.bgHover);
            }
            Icons.drawSearch(gr, sx + iconBtn / 2, topBtnY + iconBtn / 2, Sf(6.2), this.hoverTopBtn === "search" ? c.text : c.iconMuted);
        }

        // --- LIBRARY LIST: Pinned Favorites on top, Folders (A-Z), Singles below ---
        const listTop = y + topH;
        const listH = Math.max(0, h - topH);
        const flat = [];
        const hasQuery = !!(Library.searchQuery && Library.searchQuery.trim().length > 0);
        const hasAnyMusic = (Library.folders.length > 0 || Library.singles.length > 0);

        if (hasAnyMusic) {
            const favView = Library.getFavoritesView();
            const showFav = !hasQuery || favView.favFolders.length > 0 || favView.favTracks.length > 0;
            if (showFav) {
                const favExp = Library.isFavoritesExpanded();
                flat.push({ type: "fav_header", favView, expanded: favExp, h: S(54) });
                if (favExp) {
                    if (favView.favFolders.length === 0 && favView.favTracks.length === 0) {
                        flat.push({ type: "fav_empty", h: S(34) });
                    } else {
                        for (const ff of favView.favFolders) {
                            flat.push({ type: "fav_folder", folder: ff, h: S(44) });
                        }
                        for (const ft of favView.favTracks) {
                            flat.push({ type: "fav_track", track: ft, favAll: favView.allTracks, h: S(40) });
                        }
                    }
                }
                flat.push({ type: "sep", h: S(9) });
            }
        }

        for (const folder of Library.filteredFolders) {
            const expanded = Library.isFolderExpanded(folder.dir);
            flat.push({ type: "folder", folder, expanded, h: S(54) });
            if (expanded) {
                for (const tr of folder.tracks) {
                    flat.push({ type: "child", track: tr, folder, h: S(40) });
                }
            }
        }
        for (const sTrack of Library.filteredSingles) {
            flat.push({ type: "single", track: sTrack, h: S(52) });
        }

        if (flat.length === 0) {
            gr.GdiDrawText(hasQuery ? T("emptySearch") : T("emptyLibrary"), Theme.fonts.small, c.textMuted, x + S(14), listTop + S(24), w - S(28), S(40), DT_CENTER | DT_VCENTER | DT_WORDBREAK | DT_NOPREFIX);
            this.maxScroll = 0;
            this.scrollY = 0;
            return;
        }

        let totalH = S(12);
        for (const r of flat) totalH += r.h;
        this.maxScroll = Math.max(0, totalH - listH);
        this.scrollY = Math.max(0, Math.min(this.scrollY, this.maxScroll));

        const np = fb.GetNowPlaying();
        const playingKey = trackKeyOf(np);

        gr.PushClip(x, listTop, w - 1, listH);
        let cy = listTop + S(4) - this.scrollY;
        const padX = S(10);
        const rowW = w - padX * 2 - S(2);

        for (let i = 0; i < flat.length; i++) {
            const item = flat[i];
            if (cy + item.h >= listTop && cy <= listTop + listH) {
                const rx = x + padX;
                const isHover = (this.hoverRowIdx === i);
                const actions = [];

                if (item.type === "fav_header") {
                    const fv = item.favView;
                    if (isHover) {
                        gr.SetSmoothingMode(4);
                        gr.FillRoundRect(rx, cy + S(2), rowW, item.h - S(4), S(7), S(7), c.bgHover);
                    }
                    const cov = S(38);
                    const covX = rx + S(6);
                    const covY = cy + Math.floor((item.h - cov) / 2);
                    gr.SetSmoothingMode(4);
                    safeFillRoundRect(gr, covX, covY, cov, cov, S(6), S(6), c.heartBg);
                    Icons.drawHeart(gr, covX + cov / 2, covY + cov / 2, Sf(8.2), true, c.heartActive);

                    let textRightReserve = S(8);
                    if (isHover && fv.allTracks.length > 0) {
                        const ab = S(24);
                        const gap = S(2);
                        const addX = rx + rowW - ab - S(4);
                        const playX = addX - ab - gap;
                        const ay = cy + Math.floor((item.h - ab) / 2);
                        actions.push({ id: "replace", x: playX, y: ay, w: ab, h: ab, tip: T("tipReplacePlay") });
                        actions.push({ id: "append", x: addX, y: ay, w: ab, h: ab, tip: T("tipAppend") });
                        textRightReserve = (rx + rowW - playX) + S(6);
                        Icons.drawReplacePlay(gr, playX + ab / 2, ay + ab / 2, Sf(5.6), this.hoverActionId === "replace" ? c.accent : c.iconMain);
                        Icons.drawPlus(gr, addX + ab / 2, ay + ab / 2, Sf(5.2), this.hoverActionId === "append" ? c.accent : c.iconMain);
                    }

                    const tx = covX + cov + S(10);
                    const tw = Math.max(S(30), rx + rowW - tx - textRightReserve);
                    gr.GdiDrawText(T("favCollection"), Theme.fonts.bodyBold, c.text, tx, cy + S(9), tw, S(19), DT_LEFT | DT_VCENTER | DT_SINGLELINE | DT_END_ELLIPSIS | DT_NOPREFIX);
                    const cnt = fv.totalCount;
                    const countLabel = Theme.lang === "zh"
                        ? `${cnt} ${T("tracksCount")}`
                        : `${cnt} ${cnt === 1 ? T("trackSingular") : T("tracksCount")}`;
                    gr.GdiDrawText(countLabel, Theme.fonts.tiny, c.textMuted, tx, cy + S(29), tw, S(15), DT_LEFT | DT_VCENTER | DT_SINGLELINE | DT_NOPREFIX);
                } else if (item.type === "fav_empty") {
                    gr.DrawLine(rx + S(14), cy, rx + S(14), cy + item.h, 1, c.divider);
                    gr.GdiDrawText(T("emptyFavorites"), Theme.fonts.tiny, c.textMuted, rx + S(26), cy, Math.max(S(40), rowW - S(32)), item.h, DT_LEFT | DT_VCENTER | DT_SINGLELINE | DT_END_ELLIPSIS | DT_NOPREFIX);
                } else if (item.type === "sep") {
                    const syLine = cy + Math.floor(item.h / 2);
                    gr.DrawLine(rx + S(8), syLine, rx + rowW - S(8), syLine, 1, c.divider);
                } else if (item.type === "fav_folder") {
                    const f = item.folder;
                    const isPlayingFolder = (f.dir === Library.playingDir);
                    const indentX = rx + S(22);
                    const childW = Math.max(S(40), rx + rowW - indentX);
                    gr.DrawLine(rx + S(14), cy, rx + S(14), cy + item.h, 1, c.divider);
                    if (isHover) {
                        gr.SetSmoothingMode(4);
                        gr.FillRoundRect(indentX, cy + S(2), childW, item.h - S(4), S(6), S(6), c.bgHover);
                    } else if (isPlayingFolder) {
                        gr.SetSmoothingMode(4);
                        gr.FillRoundRect(indentX, cy + S(2), childW, item.h - S(4), S(6), S(6), c.bgSelectedSoft);
                    }
                    const fCov = S(26);
                    const fCovX = indentX + S(6);
                    const fCovY = cy + Math.floor((item.h - fCov) / 2);
                    Icons.drawFolder(gr, fCovX, fCovY, fCov, fCov, isPlayingFolder ? c.bgSelectedSoft : c.folderBg, isPlayingFolder ? c.accent : c.folderFg);

                    let rightRes = S(6);
                    if (isHover) {
                        const ab = S(22);
                        const addX = indentX + childW - ab - S(3);
                        const playX = addX - ab - S(1);
                        const heartX = playX - ab - S(1);
                        const ay = cy + Math.floor((item.h - ab) / 2);
                        actions.push({ id: "heart", x: heartX, y: ay, w: ab, h: ab, tip: T("tipUnfav") });
                        actions.push({ id: "replace", x: playX, y: ay, w: ab, h: ab, tip: T("tipReplacePlay") });
                        actions.push({ id: "append", x: addX, y: ay, w: ab, h: ab, tip: T("tipAppend") });
                        rightRes = (indentX + childW - heartX) + S(4);
                        Icons.drawHeart(gr, heartX + ab / 2, ay + ab / 2, Sf(5), true, c.heartActive);
                        Icons.drawReplacePlay(gr, playX + ab / 2, ay + ab / 2, Sf(4.8), this.hoverActionId === "replace" ? c.accent : c.iconMain);
                        Icons.drawPlus(gr, addX + ab / 2, ay + ab / 2, Sf(4.6), this.hoverActionId === "append" ? c.accent : c.iconMuted);
                    }
                    const tx = fCovX + fCov + S(8);
                    const tw = Math.max(S(30), indentX + childW - tx - rightRes);
                    gr.GdiDrawText(f.name, Theme.fonts.smallBold, isPlayingFolder ? c.accentText : c.text, tx, cy + S(6), tw, S(17), DT_LEFT | DT_VCENTER | DT_SINGLELINE | DT_END_ELLIPSIS | DT_NOPREFIX);
                    const fc = f.tracks.length;
                    const fcLabel = Theme.lang === "zh" ? `${fc} ${T("tracksCount")}` : `${fc} ${fc === 1 ? T("trackSingular") : T("tracksCount")}`;
                    gr.GdiDrawText(fcLabel, Theme.fonts.tiny, c.textMuted, tx, cy + S(23), tw, S(14), DT_LEFT | DT_VCENTER | DT_SINGLELINE | DT_NOPREFIX);
                } else if (item.type === "fav_track") {
                    const tr = item.track;
                    const isPlaying = (tr.key === playingKey);
                    const indentX = rx + S(22);
                    const childW = Math.max(S(40), rx + rowW - indentX);
                    gr.DrawLine(rx + S(14), cy, rx + S(14), cy + item.h, 1, c.divider);
                    if (isPlaying) {
                        gr.SetSmoothingMode(4);
                        gr.FillRoundRect(indentX, cy + S(2), childW, item.h - S(4), S(6), S(6), c.bgSelectedSoft);
                    } else if (isHover) {
                        gr.SetSmoothingMode(4);
                        gr.FillRoundRect(indentX, cy + S(2), childW, item.h - S(4), S(6), S(6), c.bgHover);
                    }
                    let rightRes = S(6);
                    if (isHover) {
                        const ab = S(22);
                        const addX = indentX + childW - ab - S(3);
                        const heartX = addX - ab - S(1);
                        const ay = cy + Math.floor((item.h - ab) / 2);
                        actions.push({ id: "heart", x: heartX, y: ay, w: ab, h: ab, tip: T("tipUnfav") });
                        actions.push({ id: "append", x: addX, y: ay, w: ab, h: ab, tip: T("tipAppend") });
                        rightRes = (indentX + childW - heartX) + S(4);
                        Icons.drawHeart(gr, heartX + ab / 2, ay + ab / 2, Sf(5), true, c.heartActive);
                        Icons.drawPlus(gr, addX + ab / 2, ay + ab / 2, Sf(4.6), this.hoverActionId === "append" ? c.accent : c.iconMuted);
                    }
                    const tx = indentX + S(10);
                    const tw = Math.max(S(30), indentX + childW - tx - rightRes);
                    gr.GdiDrawText(tr.title, isPlaying ? Theme.fonts.smallBold : Theme.fonts.small, isPlaying ? c.accentText : c.text, tx, cy + S(4), tw, S(17), DT_LEFT | DT_VCENTER | DT_SINGLELINE | DT_END_ELLIPSIS | DT_NOPREFIX);
                    if (tr.artist) {
                        gr.GdiDrawText(tr.artist, Theme.fonts.tiny, isPlaying ? withAlpha(c.accentText, 185) : c.textMuted, tx, cy + S(21), tw, S(14), DT_LEFT | DT_VCENTER | DT_SINGLELINE | DT_END_ELLIPSIS | DT_NOPREFIX);
                    }
                } else if (item.type === "folder") {
                    const f = item.folder;
                    const isPlayingFolder = (f.dir === Library.playingDir);
                    if (isHover) {
                        gr.SetSmoothingMode(4);
                        gr.FillRoundRect(rx, cy + S(2), rowW, item.h - S(4), S(7), S(7), c.bgHover);
                    } else if (isPlayingFolder && !item.expanded) {
                        gr.SetSmoothingMode(4);
                        gr.FillRoundRect(rx, cy + S(2), rowW, item.h - S(4), S(7), S(7), c.bgSelectedSoft);
                    }

                    // Folder icon cover
                    const cov = S(38);
                    const covX = rx + S(6);
                    const covY = cy + Math.floor((item.h - cov) / 2);
                    Icons.drawFolder(gr, covX, covY, cov, cov, isPlayingFolder ? c.bgSelectedSoft : c.folderBg, isPlayingFolder ? c.accent : c.folderFg);

                    // Hover actions on right: Heart | Replace & Play | Plus (+)
                    let textRightReserve = S(8);
                    if (isHover) {
                        const ab = S(24);
                        const gap = S(2);
                        const addX = rx + rowW - ab - S(4);
                        const playX = addX - ab - gap;
                        const heartX = playX - ab - gap;
                        const ay = cy + Math.floor((item.h - ab) / 2);
                        const fullTracks = f.fullTracks || f.tracks;
                        const allFav = Favorites.hasAll(fullTracks);
                        actions.push({ id: "heart", x: heartX, y: ay, w: ab, h: ab, tip: allFav ? T("tipUnfav") : T("tipFav") });
                        actions.push({ id: "replace", x: playX, y: ay, w: ab, h: ab, tip: T("tipReplacePlay") });
                        actions.push({ id: "append", x: addX, y: ay, w: ab, h: ab, tip: T("tipAppend") });
                        textRightReserve = (rx + rowW - heartX) + S(6);

                        Icons.drawHeart(gr, heartX + ab / 2, ay + ab / 2, Sf(5.8), allFav, (allFav || this.hoverActionId === "heart") ? c.heartActive : c.iconMuted);
                        Icons.drawReplacePlay(gr, playX + ab / 2, ay + ab / 2, Sf(5.6), this.hoverActionId === "replace" ? c.accent : c.iconMain);
                        Icons.drawPlus(gr, addX + ab / 2, ay + ab / 2, Sf(5.2), this.hoverActionId === "append" ? c.accent : c.iconMain);
                    }

                    const tx = covX + cov + S(10);
                    const tw = Math.max(S(30), rx + rowW - tx - textRightReserve);
                    gr.GdiDrawText(f.name, Theme.fonts.bodyBold, isPlayingFolder ? c.accentText : c.text, tx, cy + S(9), tw, S(19), DT_LEFT | DT_VCENTER | DT_SINGLELINE | DT_END_ELLIPSIS | DT_NOPREFIX);
                    const countBase = f.fullTracks ? f.fullTracks.length : f.tracks.length;
                    const countLabel = Theme.lang === "zh"
                        ? `${countBase} ${T("tracksCount")}`
                        : `${countBase} ${countBase === 1 ? T("trackSingular") : T("tracksCount")}`;
                    gr.GdiDrawText(countLabel, Theme.fonts.tiny, c.textMuted, tx, cy + S(29), tw, S(15), DT_LEFT | DT_VCENTER | DT_SINGLELINE | DT_NOPREFIX);
                } else if (item.type === "child") {
                    const tr = item.track;
                    const isPlaying = (tr.key === playingKey);
                    const indentX = rx + S(22);
                    const childW = Math.max(S(40), rx + rowW - indentX);

                    // Subtle vertical guide line tying expanded children to their folder
                    gr.DrawLine(rx + S(14), cy, rx + S(14), cy + item.h, 1, c.divider);

                    if (isPlaying) {
                        gr.SetSmoothingMode(4);
                        gr.FillRoundRect(indentX, cy + S(2), childW, item.h - S(4), S(6), S(6), c.bgSelectedSoft);
                    } else if (isHover) {
                        gr.SetSmoothingMode(4);
                        gr.FillRoundRect(indentX, cy + S(2), childW, item.h - S(4), S(6), S(6), c.bgHover);
                    }

                    let rightRes = S(6);
                    if (isHover) {
                        const ab = S(22);
                        const addX = indentX + childW - ab - S(3);
                        const heartX = addX - ab - S(1);
                        const ay = cy + Math.floor((item.h - ab) / 2);
                        actions.push({ id: "heart", x: heartX, y: ay, w: ab, h: ab, tip: Favorites.has(tr.key) ? T("tipUnfav") : T("tipFav") });
                        actions.push({ id: "append", x: addX, y: ay, w: ab, h: ab, tip: T("tipAppend") });
                        rightRes = (indentX + childW - heartX) + S(4);

                        const fav = Favorites.has(tr.key);
                        Icons.drawHeart(gr, heartX + ab / 2, ay + ab / 2, Sf(5), fav, (fav || this.hoverActionId === "heart") ? c.heartActive : c.iconMuted);
                        Icons.drawPlus(gr, addX + ab / 2, ay + ab / 2, Sf(4.6), this.hoverActionId === "append" ? c.accent : c.iconMuted);
                    }

                    const tx = indentX + S(10);
                    const tw = Math.max(S(30), indentX + childW - tx - rightRes);
                    gr.GdiDrawText(tr.title, isPlaying ? Theme.fonts.smallBold : Theme.fonts.small, isPlaying ? c.accentText : c.text, tx, cy + S(4), tw, S(17), DT_LEFT | DT_VCENTER | DT_SINGLELINE | DT_END_ELLIPSIS | DT_NOPREFIX);
                    if (tr.artist) {
                        gr.GdiDrawText(tr.artist, Theme.fonts.tiny, isPlaying ? withAlpha(c.accentText, 185) : c.textMuted, tx, cy + S(21), tw, S(14), DT_LEFT | DT_VCENTER | DT_SINGLELINE | DT_END_ELLIPSIS | DT_NOPREFIX);
                    }
                } else if (item.type === "single") {
                    const tr = item.track;
                    const isPlaying = (tr.key === playingKey);
                    if (isPlaying) {
                        gr.SetSmoothingMode(4);
                        gr.FillRoundRect(rx, cy + S(2), rowW, item.h - S(4), S(7), S(7), c.bgSelectedSoft);
                    } else if (isHover) {
                        gr.SetSmoothingMode(4);
                        gr.FillRoundRect(rx, cy + S(2), rowW, item.h - S(4), S(7), S(7), c.bgHover);
                    }

                    // Single track displays its own cover art directly (no folder wrapper)
                    const cov = S(36);
                    const covX = rx + S(6);
                    const covY = cy + Math.floor((item.h - cov) / 2);
                    const img = ArtCache.get(tr.handle, Math.max(96, cov * 2), "thumb");
                    if (img) {
                        drawCoverFit(gr, img, covX, covY, cov, cov);
                        gr.DrawRect(covX, covY, cov, cov, 1, withAlpha(c.border, 160));
                    } else {
                        Icons.drawCoverPlaceholder(gr, covX, covY, cov, cov, S(5));
                    }

                    let rightRes = S(8);
                    if (isHover) {
                        const ab = S(24);
                        const addX = rx + rowW - ab - S(4);
                        const heartX = addX - ab - S(2);
                        const ay = cy + Math.floor((item.h - ab) / 2);
                        actions.push({ id: "heart", x: heartX, y: ay, w: ab, h: ab, tip: Favorites.has(tr.key) ? T("tipUnfav") : T("tipFav") });
                        actions.push({ id: "append", x: addX, y: ay, w: ab, h: ab, tip: T("tipAppend") });
                        rightRes = (rx + rowW - heartX) + S(6);

                        const fav = Favorites.has(tr.key);
                        Icons.drawHeart(gr, heartX + ab / 2, ay + ab / 2, Sf(5.4), fav, (fav || this.hoverActionId === "heart") ? c.heartActive : c.iconMuted);
                        Icons.drawPlus(gr, addX + ab / 2, ay + ab / 2, Sf(5), this.hoverActionId === "append" ? c.accent : c.iconMain);
                    }

                    const tx = covX + cov + S(10);
                    const tw = Math.max(S(30), rx + rowW - tx - rightRes);
                    gr.GdiDrawText(tr.title, isPlaying ? Theme.fonts.bodyBold : Theme.fonts.body, isPlaying ? c.accentText : c.text, tx, cy + S(8), tw, S(18), DT_LEFT | DT_VCENTER | DT_SINGLELINE | DT_END_ELLIPSIS | DT_NOPREFIX);
                    gr.GdiDrawText(tr.artist || " ", Theme.fonts.tiny, c.textMuted, tx, cy + S(27), tw, S(15), DT_LEFT | DT_VCENTER | DT_SINGLELINE | DT_END_ELLIPSIS | DT_NOPREFIX);
                }

                if (item.type !== "sep" && item.type !== "fav_empty") {
                    this.rows.push({ idx: i, x: rx, y: cy, w: rowW, h: item.h, type: item.type, data: item, actions });
                }
            }
            cy += item.h;
        }

        drawScrollbar(gr, x + w - S(1), listTop + S(2), listH - S(4), this.scrollY, this.maxScroll);
        gr.PopClip();
    },

    onMouseDown(x, y) {
        if (this.collapsed || !pointInRect(x, y, this.rect)) {
            if (this.searchOpen && !this.searchText) this.closeSearch(false);
            return false;
        }

        if (this.resizeRect && pointInRect(x, y, this.resizeRect)) {
            this.draggingResize = true;
            return true;
        }

        if (this.collapseBtnRect && pointInRect(x, y, this.collapseBtnRect)) {
            this.setCollapsed(true);
            return true;
        }

        if (this.searchBtnRect && pointInRect(x, y, this.searchBtnRect)) {
            this.openSearch();
            return true;
        }

        if (this.searchClearRect && pointInRect(x, y, this.searchClearRect)) {
            if (this.searchText.length > 0) {
                this.searchText = "";
                this.cursorPos = 0;
                Library.setSearch("");
                this.scrollY = 0;
                window.Repaint();
            } else {
                this.closeSearch(false);
            }
            return true;
        }

        if (this.searchInputRect && pointInRect(x, y, this.searchInputRect)) {
            this.startCaret();
            return true;
        }

        for (const r of this.rows) {
            if (!pointInRect(x, y, r)) continue;
            // Hover action icons take priority
            for (const a of r.actions) {
                if (pointInRect(x, y, a)) {
                    if (r.type === "fav_header") {
                        const allFav = r.data.favView.allTracks;
                        if (a.id === "replace") Library.replacePlaylistWithTracks(allFav, 0);
                        else if (a.id === "append") Library.appendTracksToPlaylist(allFav);
                    } else if (r.type === "folder" || r.type === "fav_folder") {
                        const f = r.data.folder;
                        const fullTracks = f.fullTracks || f.tracks;
                        if (a.id === "heart") Favorites.toggleMany(fullTracks);
                        else if (a.id === "replace") Library.replacePlaylistWithTracks(fullTracks, 0);
                        else if (a.id === "append") Library.appendTracksToPlaylist(fullTracks);
                    } else {
                        const tr = r.data.track;
                        if (a.id === "heart") Favorites.toggle(tr.key);
                        else if (a.id === "append") Library.appendTracksToPlaylist([tr]);
                    }
                    window.Repaint();
                    return true;
                }
            }

            if (r.type === "fav_header") {
                Library.toggleFavoritesExpanded();
                window.Repaint();
                return true;
            }
            if (r.type === "fav_folder") {
                const f = r.data.folder;
                Library.replacePlaylistWithTracks(f.fullTracks || f.tracks, 0);
                window.Repaint();
                return true;
            }
            if (r.type === "fav_track") {
                const allFav = r.data.favAll || [];
                const playIdx = Math.max(0, allFav.findIndex(t => t.key === r.data.track.key));
                if (allFav.length > 0) Library.replacePlaylistWithTracks(allFav, playIdx);
                else Library.playSingleOrInPlaylist(r.data.track);
                window.Repaint();
                return true;
            }
            if (r.type === "folder") {
                Library.toggleFolderExpanded(r.data.folder.dir);
                window.Repaint();
                return true;
            }
            if (r.type === "child") {
                const fullTracks = r.data.folder.fullTracks || r.data.folder.tracks;
                const playIdx = Math.max(0, fullTracks.findIndex(t => t.key === r.data.track.key));
                Library.replacePlaylistWithTracks(fullTracks, playIdx);
                window.Repaint();
                return true;
            }
            if (r.type === "single") {
                Library.playSingleOrInPlaylist(r.data.track);
                window.Repaint();
                return true;
            }
        }
        return true;
    },

    onDoubleClick(x, y) {
        if (this.collapsed || !pointInRect(x, y, this.rect)) return false;
        for (const r of this.rows) {
            if (r.type === "folder" && pointInRect(x, y, r)) {
                const f = r.data.folder;
                const fullTracks = f.fullTracks || f.tracks;
                // Play folder without forcing it expanded.
                Library.replacePlaylistWithTracks(fullTracks, 0);
                window.Repaint();
                return true;
            }
        }
        return false;
    },

    onRightClick(x, y) {
        if (this.collapsed || !pointInRect(x, y, this.rect)) return false;
        for (const r of this.rows) {
            if (!pointInRect(x, y, r)) continue;
            if (r.type === "fav_header") {
                const allFav = r.data.favView.allTracks;
                if (allFav.length === 0) return false;
                ContextMenu.open(x, y, [
                    {
                        label: T("tipReplacePlay"),
                        icon: "replace",
                        onClick: () => { Library.replacePlaylistWithTracks(allFav, 0); window.Repaint(); }
                    },
                    {
                        label: T("tipAppend"),
                        icon: "plus",
                        onClick: () => { Library.appendTracksToPlaylist(allFav); window.Repaint(); }
                    }
                ]);
                return true;
            }
            if (r.type === "fav_folder") {
                const f = r.data.folder;
                const fullTracks = f.fullTracks || f.tracks;
                ContextMenu.open(x, y, [
                    {
                        label: T("tipReplacePlay"),
                        icon: "replace",
                        onClick: () => { Library.replacePlaylistWithTracks(fullTracks, 0); window.Repaint(); }
                    },
                    {
                        label: T("tipAppend"),
                        icon: "plus",
                        onClick: () => { Library.appendTracksToPlaylist(fullTracks); window.Repaint(); }
                    },
                    {
                        label: T("menuMoreNative"),
                        icon: "more",
                        onClick: () => {
                            const handles = fb.CreateHandleList();
                            for (const t of fullTracks) handles.Add(t.handle);
                            const menu = window.CreatePopupMenu();
                            const ctx = fb.CreateContextMenuManager();
                            ctx.InitContext(handles);
                            ctx.BuildMenu(menu, 1);
                            const idx = menu.TrackPopupMenu(x, y);
                            if (idx > 0) ctx.ExecuteByID(idx - 1);
                        }
                    },
                    { separator: true },
                    {
                        label: T("tipUnfav"),
                        icon: "heart",
                        danger: true,
                        onClick: () => { Favorites.toggleMany(fullTracks); window.Repaint(); }
                    }
                ]);
                return true;
            }
            if (r.type === "fav_track") {
                const tr = r.data.track;
                const allFav = r.data.favAll || [];
                ContextMenu.open(x, y, [
                    {
                        label: T("menuPlayNow"),
                        icon: "play",
                        onClick: () => {
                            const playIdx = Math.max(0, allFav.findIndex(t => t.key === tr.key));
                            if (allFav.length > 0) Library.replacePlaylistWithTracks(allFav, playIdx);
                            else Library.playSingleOrInPlaylist(tr);
                            window.Repaint();
                        }
                    },
                    {
                        label: T("tipAppend"),
                        icon: "plus",
                        onClick: () => { Library.appendTracksToPlaylist([tr]); window.Repaint(); }
                    },
                    {
                        label: T("menuMoreNative"),
                        icon: "more",
                        onClick: () => {
                            const handles = fb.CreateHandleList(tr.handle);
                            const menu = window.CreatePopupMenu();
                            const ctx = fb.CreateContextMenuManager();
                            ctx.InitContext(handles);
                            ctx.BuildMenu(menu, 1);
                            const idx = menu.TrackPopupMenu(x, y);
                            if (idx > 0) ctx.ExecuteByID(idx - 1);
                        }
                    },
                    { separator: true },
                    {
                        label: T("tipUnfav"),
                        icon: "heart",
                        danger: true,
                        onClick: () => { Favorites.toggle(tr.key); window.Repaint(); }
                    }
                ]);
                return true;
            }
            if (r.type === "folder") {
                const f = r.data.folder;
                const fullTracks = f.fullTracks || f.tracks;
                const allFav = Favorites.hasAll(fullTracks);
                ContextMenu.open(x, y, [
                    {
                        label: T("tipReplacePlay"),
                        icon: "replace",
                        onClick: () => {
                            Library.replacePlaylistWithTracks(fullTracks, 0);
                            window.Repaint();
                        }
                    },
                    {
                        label: T("tipAppend"),
                        icon: "plus",
                        onClick: () => {
                            Library.appendTracksToPlaylist(fullTracks);
                            window.Repaint();
                        }
                    },
                    {
                        label: allFav ? T("tipUnfav") : T("tipFav"),
                        icon: allFav ? "heart_filled" : "heart",
                        onClick: () => {
                            Favorites.toggleMany(fullTracks);
                            window.Repaint();
                        }
                    },
                    {
                        label: T("menuMoreNative"),
                        icon: "more",
                        onClick: () => {
                            const handles = fb.CreateHandleList();
                            for (const t of fullTracks) handles.Add(t.handle);
                            const menu = window.CreatePopupMenu();
                            const ctx = fb.CreateContextMenuManager();
                            ctx.InitContext(handles);
                            ctx.BuildMenu(menu, 1);
                            const idx = menu.TrackPopupMenu(x, y);
                            if (idx > 0) ctx.ExecuteByID(idx - 1);
                        }
                    },
                    { separator: true },
                    {
                        label: T("menuRemoveFromLib"),
                        icon: "trash",
                        danger: true,
                        onClick: () => {
                            Library.removeTracksFromLibrary(fullTracks);
                            PlaylistView.rebuild();
                            window.Repaint();
                        }
                    }
                ]);
                return true;
            }
            const tr = r.data.track;
            const fav = Favorites.has(tr.key);
            ContextMenu.open(x, y, [
                {
                    label: T("menuPlayNow"),
                    icon: "play",
                    onClick: () => {
                        if (r.type === "child") {
                            const fullTracks = r.data.folder.fullTracks || r.data.folder.tracks;
                            const playIdx = Math.max(0, fullTracks.findIndex(t => t.key === tr.key));
                            Library.replacePlaylistWithTracks(fullTracks, playIdx);
                        } else {
                            Library.playSingleOrInPlaylist(tr);
                        }
                        window.Repaint();
                    }
                },
                {
                    label: T("tipAppend"),
                    icon: "plus",
                    onClick: () => {
                        Library.appendTracksToPlaylist([tr]);
                        window.Repaint();
                    }
                },
                {
                    label: fav ? T("tipUnfav") : T("tipFav"),
                    icon: fav ? "heart_filled" : "heart",
                    onClick: () => {
                        Favorites.toggle(tr.key);
                        window.Repaint();
                    }
                },
                {
                    label: T("menuMoreNative"),
                    icon: "more",
                    onClick: () => {
                        const handles = fb.CreateHandleList(tr.handle);
                        const menu = window.CreatePopupMenu();
                        const ctx = fb.CreateContextMenuManager();
                        ctx.InitContext(handles);
                        ctx.BuildMenu(menu, 1);
                        const idx = menu.TrackPopupMenu(x, y);
                        if (idx > 0) ctx.ExecuteByID(idx - 1);
                    }
                },
                { separator: true },
                {
                    label: T("menuRemoveFromLib"),
                    icon: "trash",
                    danger: true,
                    onClick: () => {
                        Library.removeTracksFromLibrary([tr]);
                        PlaylistView.rebuild();
                        window.Repaint();
                    }
                }
            ]);
            return true;
        }
        return false;
    },

    onMouseMove(x, y) {
        if (this.draggingResize) {
            this.width = Math.max(200, Math.min(420, Math.round((x - this.rect.x) / Theme.scale)));
            this.widthDirty = true;
            this.resizeCursorActive = true;
            window.SetCursor(32644); // IDC_SIZEWE
            return true;
        }
        if (this.collapsed || !pointInRect(x, y, this.rect)) {
            if (this.resizeCursorActive) {
                this.resizeCursorActive = false;
                window.SetCursor(32512);
            }
            const changed = (this.hoverTopBtn !== null || this.hoverRowIdx !== -1 || this.hoverActionId !== null || this.hoverSettings);
            this.hoverTopBtn = null;
            this.hoverRowIdx = -1;
            this.hoverActionId = null;
            this.hoverSettings = false;
            return changed;
        }
        if (this.resizeRect && pointInRect(x, y, this.resizeRect)) {
            const changed = (this.hoverTopBtn !== null || this.hoverRowIdx !== -1 || this.hoverActionId !== null || this.hoverSettings);
            this.hoverTopBtn = null;
            this.hoverRowIdx = -1;
            this.hoverActionId = null;
            this.hoverSettings = false;
            this.resizeCursorActive = true;
            window.SetCursor(32644);
            if (typeof setTooltip === "function") setTooltip("");
            return changed;
        }
        if (this.resizeCursorActive) {
            this.resizeCursorActive = false;
            window.SetCursor(32512);
        }

        let nTop = null;
        let nTip = "";
        if (this.collapseBtnRect && pointInRect(x, y, this.collapseBtnRect)) { nTop = "collapse"; nTip = T("tipCollapse"); }
        else if (this.searchBtnRect && pointInRect(x, y, this.searchBtnRect)) { nTop = "search"; nTip = T("tipSearch"); }

        const nSettings = !!(this.settingsBtnRect && pointInRect(x, y, this.settingsBtnRect));
        if (nSettings) nTip = T("tipSettings");

        let nRow = -1;
        let nAct = null;
        if (!nTop && !nSettings) {
            for (const r of this.rows) {
                if (pointInRect(x, y, r)) {
                    nRow = r.idx;
                    for (const a of r.actions) {
                        if (pointInRect(x, y, a)) {
                            nAct = a.id;
                            nTip = a.tip || "";
                            break;
                        }
                    }
                    break;
                }
            }
        }

        const changed = (nTop !== this.hoverTopBtn || nRow !== this.hoverRowIdx || nAct !== this.hoverActionId || nSettings !== this.hoverSettings);
        this.hoverTopBtn = nTop;
        this.hoverRowIdx = nRow;
        this.hoverActionId = nAct;
        this.hoverSettings = nSettings;
        if (changed && typeof setTooltip === "function") setTooltip(nTip);
        return changed;
    },

    onMouseUp() {
        if (this.draggingResize) {
            this.draggingResize = false;
            if (this.widthDirty) {
                this.widthDirty = false;
                window.SetProperty("Zeotrope.SidebarW", this.width);
            }
            this.resizeCursorActive = false;
            window.SetCursor(32512);
            return true;
        }
        return false;
    },

    onWheel(x, y, step) {
        if (this.collapsed || !pointInRect(x, y, this.rect)) return false;
        this.scrollY = Math.max(0, Math.min(this.maxScroll, this.scrollY - step * S(54)));
        this.onMouseMove(x, y);
        return true;
    },

    onKeyDown(vkey) {
        if (vkey === 0x46 && utils.IsKeyPressed(0x11)) { // Ctrl+F
            if (this.collapsed) this.setCollapsed(false);
            this.openSearch();
            return true;
        }
        if (!this.searchOpen) return false;
        // Never intercept Backspace/Enter/Esc while the IME is composing characters.
        if (this.imeActive) return true;

        const ctrl = utils.IsKeyPressed(0x11);
        if (ctrl && vkey === 0x56) { // Ctrl+V paste
            try {
                const clip = (utils.GetClipboardText() || "").replace(/[\r\n]+/g, " ");
                if (clip) {
                    this.searchText = this.searchText.slice(0, this.cursorPos) + clip + this.searchText.slice(this.cursorPos);
                    this.cursorPos += clip.length;
                    this.caretVisible = true;
                    this.scheduleSearch();
                    window.RepaintRect(this.rect.x, this.rect.y, this.rect.w, S(48));
                }
            } catch (e) {}
            return true;
        }
        if (vkey === 0x08) { // Backspace (Ctrl+Backspace clears whole left chunk)
            if (this.cursorPos > 0) {
                if (ctrl) {
                    this.searchText = this.searchText.slice(this.cursorPos);
                    this.cursorPos = 0;
                } else {
                    this.searchText = this.searchText.slice(0, this.cursorPos - 1) + this.searchText.slice(this.cursorPos);
                    this.cursorPos--;
                }
                this.caretVisible = true;
                this.scheduleSearch();
                window.RepaintRect(this.rect.x, this.rect.y, this.rect.w, S(48));
            }
            return true;
        }
        if (vkey === 0x2E) { // Delete
            if (this.cursorPos < this.searchText.length) {
                this.searchText = this.searchText.slice(0, this.cursorPos) + this.searchText.slice(this.cursorPos + 1);
                this.caretVisible = true;
                this.scheduleSearch();
                window.RepaintRect(this.rect.x, this.rect.y, this.rect.w, S(48));
            }
            return true;
        }
        if (vkey === 0x25) { // Left arrow
            this.cursorPos = Math.max(0, this.cursorPos - 1);
            this.caretVisible = true;
            window.RepaintRect(this.rect.x, this.rect.y, this.rect.w, S(48));
            return true;
        }
        if (vkey === 0x27) { // Right arrow
            this.cursorPos = Math.min(this.searchText.length, this.cursorPos + 1);
            this.caretVisible = true;
            window.RepaintRect(this.rect.x, this.rect.y, this.rect.w, S(48));
            return true;
        }
        if (vkey === 0x24) { // Home
            this.cursorPos = 0;
            this.caretVisible = true;
            window.RepaintRect(this.rect.x, this.rect.y, this.rect.w, S(48));
            return true;
        }
        if (vkey === 0x23) { // End
            this.cursorPos = this.searchText.length;
            this.caretVisible = true;
            window.RepaintRect(this.rect.x, this.rect.y, this.rect.w, S(48));
            return true;
        }
        if (vkey === 0x1B) { // Esc
            this.closeSearch(true);
            return true;
        }
        if (vkey === 0x0D) { // Enter
            this.stopSearchTimer();
            Library.setSearch(this.searchText);
            this.scrollY = 0;
            window.Repaint();
            return true;
        }
        return false;
    },

    onChar(code) {
        // Ignore control chars including DEL (127 from Ctrl+Backspace).
        if (!this.searchOpen || code < 32 || code === 127) return false;
        const ch = String.fromCharCode(code);
        this.searchText = this.searchText.slice(0, this.cursorPos) + ch + this.searchText.slice(this.cursorPos);
        this.cursorPos++;
        this.caretVisible = true;
        this.scheduleSearch();
        window.RepaintRect(this.rect.x, this.rect.y, this.rect.w, S(48));
        return true;
    }
};
