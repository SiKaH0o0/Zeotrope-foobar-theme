"use strict";

/**
 * Center playlist panel: quiet, spacious, distraction-free.
 *
 * - Minimal top bar: expand-sidebar button (only when sidebar collapsed),
 *   draggable window area, top-right Sun/Moon + window controls (— □ ×).
 * - Each row: rounded cover on the far left, title + muted artist, duration on
 *   right. Hover reveals Heart (favorite) and × (remove from playlist).
 * - Clicking a track switches playback to it; clicking the currently playing
 *   track's cover opens the immersive Zoetrope detail overlay.
 * - Drag vertically to reorder tracks via plman.UndoBackup + ReorderPlaylistItems.
 */

const PlaylistView = {
    rect: { x: 0, y: 0, w: 0, h: 0 },
    topRect: { x: 0, y: 0, w: 0, h: 0 },
    listRect: { x: 0, y: 0, w: 0, h: 0 },

    playlistIndex: -1,
    items: [], // [{ plIdx, key, handle, title, artist, duration }]
    scrollY: 0,
    maxScroll: 0,

    // Hitboxes
    topButtons: [],
    rows: [], // { plIdx, x, y, w, h, coverRect, heartRect, removeRect }

    // Hover & drag reorder state
    hoverTopId: null,
    hoverPlIdx: -1,
    hoverAction: null, // "heart" | "remove" | "cover"
    dragCandidateIdx: -1,
    dragStartY: 0,
    dragging: false,
    dragFromIdx: -1,
    dragInsertIdx: -1,
    dragMouseY: 0,
    autoScrollTimer: 0,
    autoScrollDir: 0,
    maxArea: null,

    stopAutoScroll() {
        if (this.autoScrollTimer) {
            clearInterval(this.autoScrollTimer);
            this.autoScrollTimer = 0;
        }
        this.autoScrollDir = 0;
    },

    cancelDrag() {
        this.stopAutoScroll();
        this.dragCandidateIdx = -1;
        this.dragging = false;
        this.dragFromIdx = -1;
        this.dragInsertIdx = -1;
        window.SetCursor(32512);
    },

    updateAutoScroll() {
        if (!this.dragging) {
            this.stopAutoScroll();
            return;
        }
        const edge = S(34);
        let dir = 0;
        if (this.dragMouseY < this.listRect.y + edge && this.scrollY > 0) dir = -1;
        else if (this.dragMouseY > this.listRect.y + this.listRect.h - edge && this.scrollY < this.maxScroll) dir = 1;

        this.autoScrollDir = dir;
        if (dir === 0) {
            this.stopAutoScroll();
            return;
        }
        if (!this.autoScrollTimer) {
            this.autoScrollTimer = setInterval(() => {
                if (!this.dragging || this.autoScrollDir === 0) {
                    this.stopAutoScroll();
                    return;
                }
                const next = Math.max(0, Math.min(this.maxScroll, this.scrollY + this.autoScrollDir * S(14)));
                if (next === this.scrollY) {
                    this.stopAutoScroll();
                    return;
                }
                this.scrollY = next;
                const rowH = S(62);
                const relY = this.dragMouseY - (this.listRect.y + S(8)) + this.scrollY;
                this.dragInsertIdx = Math.max(0, Math.min(this.items.length, Math.round(relY / rowH)));
                window.RepaintRect(this.rect.x, this.listRect.y, this.rect.w, this.listRect.h);
            }, 24);
        }
    },

    rebuild() {
        // Cancel any active drag so stale indices can never reorder the wrong track.
        this.cancelDrag();
        const ap = plman.ActivePlaylist;
        this.playlistIndex = ap;
        this.items = [];
        if (ap < 0 || ap >= plman.PlaylistCount) return;

        const handles = plman.GetPlaylistItems(ap);
        const count = handles.Count;
        if (count === 0) return;

        const titles = TF.title.EvalWithMetadbs(handles);
        const artists = TF.artist.EvalWithMetadbs(handles);

        for (let i = 0; i < count; i++) {
            const h = handles[i];
            const fallback = (h.Path || h.RawPath || "").replace(/^.*[\\\/]/, "").replace(/\.[^.]+$/, "");
            this.items.push({
                plIdx: i,
                key: trackKeyOf(h),
                handle: h,
                title: (titles[i] || fallback || "Unknown").trim(),
                artist: (artists[i] || "").trim(),
                duration: h.Length > 0 ? h.Length : 0
            });
        }
    },

    drawTopControls(gr, x, y, w, topH, bgColor) {
        const c = Theme.c;
        const buttons = [];
        const wbW = S(44);
        const wbH = S(34);
        const closeX = x + w - wbW;
        const maxX = closeX - wbW;
        const minX = maxX - wbW;
        const gearX = minX - wbW - S(6);
        const themeX = gearX - wbW;

        // Register Win11 Snap Layouts maximize button area
        if (!this.maxArea || this.maxArea.x !== maxX || this.maxArea.y !== y ||
            this.maxArea.w !== wbW || this.maxArea.h !== wbH) {
            try {
                if (fb.Window && typeof fb.Window.SetMaximizeButtonArea === "function") {
                    fb.Window.SetMaximizeButtonArea(maxX, y, wbW, wbH);
                    this.maxArea = { x: maxX, y, w: wbW, h: wbH };
                }
            } catch (e) {}
        }

        buttons.push({ id: "theme", x: themeX, y, w: wbW, h: wbH, tip: T("tipTheme") });
        buttons.push({ id: "settings", x: gearX, y, w: wbW, h: wbH, tip: T("tipSettings") });
        buttons.push({ id: "win_min", x: minX, y, w: wbW, h: wbH, tip: T("tipMin") });
        buttons.push({ id: "win_max", x: maxX, y, w: wbW, h: wbH, tip: T("tipMax") });
        buttons.push({ id: "win_close", x: closeX, y, w: wbW, h: wbH, tip: T("tipClose") });

        const isDark = Theme.mode === "dark";
        const themeHover = this.hoverTopId === "theme";
        const themeBg = themeHover ? c.bgHover : (bgColor !== undefined ? bgColor : c.bg);
        if (themeHover) gr.FillSolidRect(themeX, y, wbW, wbH, c.bgHover);
        Icons.drawSunMoon(gr, themeX + wbW / 2, y + wbH / 2, Sf(8.6), isDark, themeHover ? c.accent : c.iconMuted, themeBg);

        const gearHover = this.hoverTopId === "settings";
        if (gearHover) gr.FillSolidRect(gearX, y, wbW, wbH, c.bgHover);
        Icons.drawGear(gr, gearX + wbW / 2, y + wbH / 2, Sf(7.6), gearHover ? c.accent : c.iconMuted);

        gr.DrawLine(minX - S(3), y + S(9), minX - S(3), y + wbH - S(9), 1, withAlpha(c.divider, 180));

        if (this.hoverTopId === "win_min") gr.FillSolidRect(minX, y, wbW, wbH, c.bgHover);
        gr.DrawLine(minX + S(15), y + wbH / 2, minX + wbW - S(15), y + wbH / 2, Sf(1.5), c.iconMain);

        if (this.hoverTopId === "win_max") gr.FillSolidRect(maxX, y, wbW, wbH, c.bgHover);
        const sq = S(10);
        gr.DrawRect(maxX + Math.floor((wbW - sq) / 2), y + Math.floor((wbH - sq) / 2), sq, sq, Sf(1.4), c.iconMain);

        const closeHover = this.hoverTopId === "win_close";
        if (closeHover) gr.FillSolidRect(closeX, y, wbW, wbH, RGB(232, 17, 35));
        Icons.drawClose(gr, closeX + wbW / 2, y + wbH / 2, Sf(5.4), closeHover ? RGB(255, 255, 255) : c.iconMain);

        return buttons;
    },

    draw(gr, x, y, w, h) {
        this.rect = { x, y, w, h };
        this.rows = [];
        this.topButtons = [];
        const c = Theme.c;

        gr.FillSolidRect(x, y, w, h, c.bg);

        // Minimal top drag bar
        const topH = S(44);
        this.topRect = { x, y, w, h: topH };

        if (Sidebar.collapsed) {
            const btnS = S(30);
            const ex = x + S(12);
            const ey = y + Math.floor((topH - btnS) / 2);
            this.topButtons.push({ id: "expand", x: ex, y: ey, w: btnS, h: btnS, tip: T("tipExpand") });
            if (this.hoverTopId === "expand") {
                gr.SetSmoothingMode(4);
                gr.FillRoundRect(ex, ey, btnS, btnS, S(6), S(6), c.bgHover);
            }
            Icons.drawSidebarToggle(gr, ex + btnS / 2, ey + btnS / 2, Sf(6.8), true, this.hoverTopId === "expand" ? c.text : c.iconMuted);
        }

        const winBtns = this.drawTopControls(gr, x, y, w, topH, c.bg);
        for (const b of winBtns) this.topButtons.push(b);

        // Playlist list area
        const listY = y + topH;
        const listH = Math.max(0, h - topH);
        this.listRect = { x, y: listY, w, h: listH };

        if (this.items.length === 0) {
            gr.GdiDrawText(T("emptyPlaylist"), Theme.fonts.body, c.textMuted, x + S(24), listY + S(32), w - S(48), S(40), DT_CENTER | DT_VCENTER | DT_SINGLELINE);
            this.maxScroll = 0;
            this.scrollY = 0;
            return;
        }

        const padX = Math.min(S(44), Math.max(S(16), Math.round(w * 0.05)));
        const rowH = S(62);
        const totalH = this.items.length * rowH + S(24);
        this.maxScroll = Math.max(0, totalH - listH);
        this.scrollY = Math.max(0, Math.min(this.scrollY, this.maxScroll));

        const npLoc = plman.GetPlayingItemLocation();
        const activePl = plman.ActivePlaylist;
        const playingPlIdx = (npLoc && npLoc.IsValid && npLoc.PlaylistIndex === activePl) ? npLoc.PlaylistItemIndex : -1;

        gr.PushClip(x, listY, w, listH);

        const rowW = Math.max(S(120), w - padX * 2);
        const rx = x + padX;
        const firstVis = Math.max(0, Math.floor(this.scrollY / rowH));
        const lastVis = Math.min(this.items.length - 1, Math.ceil((this.scrollY + listH) / rowH));

        for (let i = firstVis; i <= lastVis; i++) {
            const it = this.items[i];
            const ry = listY + S(8) + i * rowH - this.scrollY;
            const isPlaying = (it.plIdx === playingPlIdx);
            const isHover = (!this.dragging && this.hoverPlIdx === it.plIdx);
            const isDragged = (this.dragging && this.dragFromIdx === it.plIdx);

            if (isPlaying && !isDragged) {
                gr.SetSmoothingMode(4);
                gr.FillRoundRect(rx, ry + S(2), rowW, rowH - S(4), S(10), S(10), c.bgSelectedSoft);
            } else if (isHover) {
                gr.SetSmoothingMode(4);
                gr.FillRoundRect(rx, ry + S(2), rowW, rowH - S(4), S(10), S(10), c.bgRowHover);
            }

            // Cover on far left
            const covS = S(44);
            const covX = rx + S(10);
            const covY = ry + Math.floor((rowH - covS) / 2);
            const coverRect = { x: covX, y: covY, w: covS, h: covS };

            if (!isDragged) {
                const img = ArtCache.get(it.handle, Math.max(120, covS * 2), "thumb");
                if (img) {
                    drawCoverFit(gr, img, covX, covY, covS, covS);
                    gr.DrawRect(covX, covY, covS, covS, 1, withAlpha(c.border, 150));
                } else {
                    Icons.drawCoverPlaceholder(gr, covX, covY, covS, covS, S(6));
                }

                // Hover dim + expand-up hint overlay on playing cover
                if (isPlaying && isHover && this.hoverAction === "cover") {
                    gr.FillSolidRect(covX, covY, covS, covS, RGBA(0, 0, 0, 96));
                    Icons.drawChevronUp(gr, covX + covS / 2, covY + covS / 2, Sf(6), RGB(255, 255, 255));
                }
            }

            // Right-side actions (Heart + Remove × on hover; measured duration + non-overlapping Heart otherwise)
            const fav = Favorites.has(it.key);
            const ab = S(28);
            const remX = rx + rowW - ab - S(10);
            const heartX = remX - ab - S(4);
            const ay = ry + Math.floor((rowH - ab) / 2);
            const heartRect = { x: heartX, y: ay, w: ab, h: ab };
            const removeRect = { x: remX, y: ay, w: ab, h: ab };

            let rightReserve = S(68);
            if (!isDragged) {
                if (isHover) {
                    Icons.drawHeart(gr, heartX + ab / 2, ay + ab / 2, Sf(6.2), fav, (fav || this.hoverAction === "heart") ? c.heartActive : c.iconMuted);
                    Icons.drawClose(gr, remX + ab / 2, ay + ab / 2, Sf(5.2), this.hoverAction === "remove" ? c.heartActive : c.iconMuted);
                    rightReserve = (rx + rowW - heartX) + S(12);
                } else {
                    const durStr = formatTime(it.duration);
                    const durW = Math.max(S(34), gr.CalcTextWidth(durStr, Theme.fonts.small, true) + S(4));
                    const durRight = rx + rowW - S(12);
                    const durCol = isPlaying ? c.accentText : c.textMuted;
                    gr.GdiDrawText(durStr, Theme.fonts.small, durCol, durRight - durW, ry, durW, rowH, DT_RIGHT | DT_VCENTER | DT_SINGLELINE);
                    if (fav) {
                        const restHeartX = durRight - durW - S(16);
                        Icons.drawHeart(gr, restHeartX, ry + rowH / 2, Sf(5.4), true, withAlpha(c.heartActive, 210));
                        rightReserve = (rx + rowW - restHeartX) + S(18);
                    } else {
                        rightReserve = durW + S(24);
                    }
                }

                // Title + Artist
                const tx = covX + covS + S(14);
                const tw = Math.max(S(40), rx + rowW - tx - rightReserve);
                gr.GdiDrawText(
                    it.title,
                    isPlaying ? Theme.fonts.bodyBold : Theme.fonts.body,
                    isPlaying ? c.accentText : c.text,
                    tx, ry + S(11), tw, S(21),
                    DT_LEFT | DT_VCENTER | DT_SINGLELINE | DT_END_ELLIPSIS | DT_NOPREFIX
                );
                gr.GdiDrawText(
                    it.artist || " ",
                    Theme.fonts.small,
                    isPlaying ? withAlpha(c.accentText, 195) : c.textSecondary,
                    tx, ry + S(32), tw, S(18),
                    DT_LEFT | DT_VCENTER | DT_SINGLELINE | DT_END_ELLIPSIS | DT_NOPREFIX
                );
            }

            this.rows.push({ plIdx: it.plIdx, x: rx, y: ry, w: rowW, h: rowH, coverRect, heartRect, removeRect });
        }

        // Drag reorder insertion indicator & floating ghost row
        if (this.dragging && this.dragFromIdx >= 0 && this.dragFromIdx < this.items.length) {
            const lineY = listY + S(8) + this.dragInsertIdx * rowH - this.scrollY;
            gr.FillSolidRect(rx, lineY - S(1), rowW, Math.max(2, S(2.5)), c.accent);
            gr.SetSmoothingMode(4);
            gr.FillEllipse(rx - S(4), lineY - S(4), S(8), S(8), c.accent);

            const dragItem = this.items[this.dragFromIdx];
            const gy = Math.max(listY, Math.min(listY + listH - rowH, this.dragMouseY - rowH / 2));
            gr.FillRoundRect(rx, gy + S(2), rowW, rowH - S(4), S(10), S(10), withAlpha(c.bg, 232));
            gr.DrawRoundRect(rx, gy + S(2), rowW, rowH - S(4), S(10), S(10), Sf(1.4), c.accent);
            const covS = S(44);
            const covX = rx + S(10);
            const covY = gy + Math.floor((rowH - covS) / 2);
            const img = ArtCache.get(dragItem.handle, Math.max(120, covS * 2), "thumb");
            if (img) drawCoverFit(gr, img, covX, covY, covS, covS);
            else Icons.drawCoverPlaceholder(gr, covX, covY, covS, covS, S(6));
            gr.GdiDrawText(dragItem.title, Theme.fonts.bodyBold, c.text, covX + covS + S(14), gy + S(11), rowW - S(80), S(21), DT_LEFT | DT_VCENTER | DT_SINGLELINE | DT_END_ELLIPSIS | DT_NOPREFIX);
            gr.GdiDrawText(dragItem.artist || " ", Theme.fonts.small, c.textSecondary, covX + covS + S(14), gy + S(32), rowW - S(80), S(18), DT_LEFT | DT_VCENTER | DT_SINGLELINE | DT_END_ELLIPSIS | DT_NOPREFIX);
        }

        drawScrollbar(gr, x + w, listY + S(4), listH - S(8), this.scrollY, this.maxScroll);
        gr.PopClip();
    },

    removeItem(plIdx) {
        const ap = plman.ActivePlaylist;
        if (ap < 0 || plIdx < 0 || plIdx >= plman.PlaylistItemCount(ap)) return;
        plman.UndoBackup(ap);
        plman.ClearPlaylistSelection(ap);
        plman.SetPlaylistSelectionSingle(ap, plIdx, true);
        plman.RemovePlaylistSelection(ap, false);
    },

    commitReorder(fromIdx, insertIdx) {
        const ap = plman.ActivePlaylist;
        const count = this.items.length;
        if (ap < 0 || fromIdx < 0 || fromIdx >= count) return;
        const clampedInsert = Math.max(0, Math.min(count, insertIdx));
        if (clampedInsert === fromIdx || clampedInsert === fromIdx + 1) return;

        const order = [];
        for (let i = 0; i < count; i++) order.push(i);
        const [moved] = order.splice(fromIdx, 1);
        const target = clampedInsert > fromIdx ? clampedInsert - 1 : clampedInsert;
        order.splice(target, 0, moved);

        try {
            plman.UndoBackup(ap);
            plman.ReorderPlaylistItems(ap, order);
        } catch (e) {}
    },

    onMouseDown(x, y) {
        if (!pointInRect(x, y, this.rect)) return false;

        // Top controls
        for (const b of this.topButtons) {
            if (pointInRect(x, y, b)) {
                switch (b.id) {
                    case "expand": Sidebar.setCollapsed(false); break;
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

        if (pointInRect(x, y, this.topRect)) {
            try {
                if (fb.Window && typeof fb.Window.MoveStart === "function") {
                    fb.Window.MoveStart();
                }
            } catch (e) {}
            return true;
        }

        // Playlist rows
        for (const r of this.rows) {
            if (!pointInRect(x, y, r)) continue;
            if (pointInRect(x, y, r.heartRect) && this.hoverPlIdx === r.plIdx) {
                const item = this.items[r.plIdx];
                if (item) Favorites.toggle(item.key);
                window.Repaint();
                return true;
            }
            if (pointInRect(x, y, r.removeRect) && this.hoverPlIdx === r.plIdx) {
                this.removeItem(r.plIdx);
                return true;
            }
            // Start tracking potential drag reorder; click action executes on mouseUp if no drag happened.
            this.dragCandidateIdx = r.plIdx;
            this.dragStartY = y;
            this.dragMouseY = y;
            this.dragging = false;
            return true;
        }
        return true;
    },

    onDoubleClick(x, y) {
        // Double-click empty top area toggles maximize; ignore clicks on top controls.
        if (pointInRect(x, y, this.topRect)) {
            for (const b of this.topButtons) if (pointInRect(x, y, b)) return false;
            try {
                if (fb.Window.IsMaximized) fb.Window.Restore();
                else fb.Window.Maximize();
            } catch (e) {}
            return true;
        }
        return false;
    },

    onRightClick(x, y) {
        if (!pointInRect(x, y, this.listRect)) return false;
        for (const r of this.rows) {
            if (!pointInRect(x, y, r)) continue;
            const it = this.items[r.plIdx];
            if (!it) return false;
            const fav = Favorites.has(it.key);
            const ap = plman.ActivePlaylist;
            const npLoc = plman.GetPlayingItemLocation();
            const isPlayingItem = (npLoc && npLoc.IsValid && npLoc.PlaylistIndex === ap && npLoc.PlaylistItemIndex === it.plIdx);

            const items = [
                {
                    label: isPlayingItem ? T("menuOpenZoetrope") : T("menuPlayNow"),
                    icon: isPlayingItem ? "zoetrope" : "play",
                    onClick: () => {
                        if (isPlayingItem) ZoetropeView.open();
                        else plman.ExecutePlaylistDefaultAction(ap, it.plIdx);
                        window.Repaint();
                    }
                },
                {
                    label: fav ? T("tipUnfav") : T("tipFav"),
                    icon: fav ? "heart_filled" : "heart",
                    onClick: () => {
                        Favorites.toggle(it.key);
                        window.Repaint();
                    }
                },
                {
                    label: T("menuMoreNative"),
                    icon: "more",
                    onClick: () => {
                        const handles = fb.CreateHandleList(it.handle);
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
                    label: T("tipRemove"),
                    icon: "trash",
                    danger: true,
                    onClick: () => {
                        this.removeItem(it.plIdx);
                    }
                }
            ];
            ContextMenu.open(x, y, items);
            return true;
        }
        return false;
    },

    onMouseMove(x, y) {
        // Active drag reorder
        if (this.dragCandidateIdx >= 0) {
            if (!this.dragging && Math.abs(y - this.dragStartY) >= S(6)) {
                this.dragging = true;
                this.dragFromIdx = this.dragCandidateIdx;
            }
            if (this.dragging) {
                this.dragMouseY = y;
                const rowH = S(62);
                const relY = y - (this.listRect.y + S(8)) + this.scrollY;
                this.dragInsertIdx = Math.max(0, Math.min(this.items.length, Math.round(relY / rowH)));
                this.updateAutoScroll();
                window.SetCursor(32645); // IDC_SIZENS
                return true;
            }
        }

        if (!pointInRect(x, y, this.rect)) {
            const changed = (this.hoverTopId !== null || this.hoverPlIdx !== -1 || this.hoverAction !== null);
            this.hoverTopId = null;
            this.hoverPlIdx = -1;
            this.hoverAction = null;
            return changed;
        }

        let nTop = null;
        let nTip = "";
        for (const b of this.topButtons) {
            if (pointInRect(x, y, b)) {
                nTop = b.id;
                nTip = b.tip || "";
                break;
            }
        }

        let nIdx = -1;
        let nAct = null;
        if (!nTop && pointInRect(x, y, this.listRect)) {
            for (const r of this.rows) {
                if (pointInRect(x, y, r)) {
                    nIdx = r.plIdx;
                    if (pointInRect(x, y, r.heartRect)) {
                        nAct = "heart";
                        const it = this.items[nIdx];
                        nTip = (it && Favorites.has(it.key)) ? T("tipUnfav") : T("tipFav");
                    } else if (pointInRect(x, y, r.removeRect)) {
                        nAct = "remove";
                        nTip = T("tipRemove");
                    } else if (pointInRect(x, y, r.coverRect)) {
                        nAct = "cover";
                        const npLoc = plman.GetPlayingItemLocation();
                        if (npLoc && npLoc.IsValid && npLoc.PlaylistIndex === plman.ActivePlaylist && npLoc.PlaylistItemIndex === nIdx) {
                            nTip = T("tipDetails");
                        }
                    }
                    break;
                }
            }
        }

        const changed = (nTop !== this.hoverTopId || nIdx !== this.hoverPlIdx || nAct !== this.hoverAction);
        this.hoverTopId = nTop;
        this.hoverPlIdx = nIdx;
        this.hoverAction = nAct;
        if (changed && typeof setTooltip === "function") setTooltip(nTip);
        return changed;
    },

    onMouseUp(x, y) {
        if (this.dragCandidateIdx < 0) return false;
        const wasDragging = this.dragging;
        const fromIdx = this.dragFromIdx;
        const insertIdx = this.dragInsertIdx;
        const clickedIdx = this.dragCandidateIdx;

        this.cancelDrag();

        if (wasDragging) {
            this.commitReorder(fromIdx, insertIdx);
            return true;
        }

        // Plain click: if it's the currently playing track & cover was clicked, open Zoetrope view; otherwise switch playback
        const ap = plman.ActivePlaylist;
        if (ap >= 0 && clickedIdx >= 0 && clickedIdx < this.items.length) {
            const npLoc = plman.GetPlayingItemLocation();
            const isPlayingItem = (npLoc && npLoc.IsValid && npLoc.PlaylistIndex === ap && npLoc.PlaylistItemIndex === clickedIdx);
            const row = this.rows.find(r => r.plIdx === clickedIdx);
            if (isPlayingItem && row && pointInRect(x, y, row.coverRect)) {
                ZoetropeView.toggle();
            } else if (isPlayingItem && fb.IsPlaying) {
                ZoetropeView.open();
            } else {
                plman.ExecutePlaylistDefaultAction(ap, clickedIdx);
            }
            return true;
        }
        return false;
    },

    onWheel(x, y, step) {
        if (!pointInRect(x, y, this.listRect)) return false;
        this.scrollY = Math.max(0, Math.min(this.maxScroll, this.scrollY - step * S(62)));
        this.onMouseMove(x, y);
        return true;
    }
};
