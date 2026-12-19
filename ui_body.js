"use strict";

/**
 * Three-column workspace.
 *
 * Left: artist/album tree. Middle: sort bar, cover grid, and inline album
 * drawer. Right: active playlist. draw() rebuilds all hit rectangles for the
 * current scroll position, and mouse handlers consume them. Column widths are
 * stored in logical 96-DPI pixels and converted with S().
 */

/** Visible snapshot of the active playlist, filtered by the current search query. */
const PlaylistState = {
    items: [],
    totalDuration: 0,
    totalBytes: 0,
    playlistIndex: -1,
    playlistName: "",
    scrollY: 0,
    hoverIndex: -1,
    selectedIndex: -1,

    /** Rebuild the visible rows and totals for the active playlist. */
    rebuild() {
        const ap = plman.ActivePlaylist;
        this.playlistIndex = ap;
        this.items = [];
        this.totalDuration = 0;
        this.totalBytes = 0;

        if (ap < 0 || ap >= plman.PlaylistCount) {
            this.playlistName = "Local files";
            return;
        }
        this.playlistName = plman.GetPlaylistName(ap) || "Local files";
        const handles = plman.GetPlaylistItems(ap);
        const count = handles.Count;
        if (count === 0) return;

        const artistsArr = TF.trackArtist.EvalWithMetadbs(handles);
        const titlesArr = TF.title.EvalWithMetadbs(handles);
        const ratingsArr = TF.rating.EvalWithMetadbs(handles);
        const codecsArr = TF.codec.EvalWithMetadbs(handles);
        const srsArr = TF.samplerate.EvalWithMetadbs(handles);
        const brsArr = TF.bitrate.EvalWithMetadbs(handles);
        const sizesArr = TF.filesize.EvalWithMetadbs(handles);

        const q = (Library.searchQuery || "").trim().toLowerCase();

        for (let i = 0; i < count; i++) {
            const h = handles[i];
            const artist = (artistsArr[i] || "").trim();
            const title = (titlesArr[i] || h.RawPath.replace(/^.*[\\\/]/, "")).trim();
            const displayTitle = artist ? `${artist} - ${title}` : title;
            // The playlist panel searches only the displayed artist-title string.
            if (q && displayTitle.toLowerCase().indexOf(q) === -1) continue;

            const rating = Math.max(0, Math.min(5, parseInt(ratingsArr[i], 10) || 0));
            const codec = codecsArr[i] || "";
            const srNum = parseInt(srsArr[i], 10) || 0;
            const srStr = srNum ? (Math.round(srNum / 100) / 10) + " kHz" : "";
            const brStr = brsArr[i] ? brsArr[i] + " kbps" : "";
            const bytes = parseInt(sizesArr[i], 10) || 0;
            const duration = h.Length > 0 ? h.Length : 0;
            const specs = [codec, srStr, brStr, formatBytes(bytes)].filter(Boolean).join(" · ");

            this.items.push({
                plIdx: i,
                handle: h,
                displayTitle,
                rating,
                duration,
                bytes,
                specs
            });
            this.totalDuration += duration;
            this.totalBytes += bytes;
        }
    }
};

/** Three-column workspace state and renderer. */
const BodyView = {
    rect: { x: 0, y: 0, w: 0, h: 0 },
    // Column widths in logical 96-DPI pixels; persisted as user preferences.
    leftW: 230,
    rightW: 330,
    leftRect: null,
    midRect: null,
    rightRect: null,
    div1Rect: null,
    div2Rect: null,
    draggingDiv: 0,

    leftScroll: 0,
    midScroll: 0,
    rightScroll: 0,
    drawerScroll: 0,
    leftMaxScroll: 0,
    midMaxScroll: 0,
    rightMaxScroll: 0,
    drawerMaxScroll: 0,

    // Hit areas rebuilt by draw() for the current scroll position.
    leftRows: [],
    sortBtns: [],
    albumCards: [],
    drawerRect: null,
    drawerTrackRows: [],
    drawerCloseRect: null,
    drawerPlayAllRect: null,
    plTabs: [],
    plDropdownBtn: null,
    plAddBtn: null,
    plRows: [],

    // Hover targets, cleared when the pointer leaves the body.
    hoverLeftIdx: -1,
    hoverAlbumKey: null,
    hoverDrawerTrack: -1,
    hoverSort: null,
    hoverPlTab: -1,

    /** Restore saved column widths. */
    init() {
        this.leftW = Math.max(160, Math.min(360, window.GetProperty("Zeotrope.LeftW", 230)));
        this.rightW = Math.max(220, Math.min(480, window.GetProperty("Zeotrope.RightW", 330)));
    },

    /** Draw a scrollbar thumb when content overflows. */
    drawScrollbar(gr, x, y, h, scroll, maxScroll) {
        if (maxScroll <= 0 || h < S(20)) return;
        const c = Theme.c;
        const barW = Math.max(4, S(5));
        const bx = x - barW - S(2);
        const ratio = h / (h + maxScroll);
        const thumbH = Math.max(S(24), Math.round(h * ratio));
        const thumbY = y + Math.round((scroll / maxScroll) * (h - thumbH));
        gr.FillRoundRect(bx, thumbY, barW, thumbH, barW / 2, barW / 2, c.bgScrollThumb);
    },

    draw(gr, x, y, w, h) {
        this.rect = { x, y, w, h };
        const c = Theme.c;
        gr.FillSolidRect(x, y, w, h, c.bg);

        const minMid = S(240);
        // Shrink the side columns on narrow windows to keep a usable middle width.
        let lw = Math.min(S(this.leftW), Math.max(S(140), Math.floor(w * 0.25)));
        let rw = Math.min(S(this.rightW), Math.max(S(200), Math.floor(w * 0.34)));
        if (w - lw - rw < minMid) {
            const avail = Math.max(S(120), w - minMid);
            lw = Math.floor(avail * 0.42);
            rw = avail - lw;
        }
        const mw = Math.max(S(100), w - lw - rw);

        this.leftRect = { x, y, w: lw, h };
        this.midRect = { x: x + lw, y, w: mw, h };
        this.rightRect = { x: x + lw + mw, y, w: rw, h };
        const divHit = S(4);
        this.div1Rect = { x: x + lw - divHit, y, w: divHit * 2, h };
        this.div2Rect = { x: x + lw + mw - divHit, y, w: divHit * 2, h };

        this.drawLeftPanel(gr, this.leftRect);
        this.drawMidPanel(gr, this.midRect);
        this.drawRightPanel(gr, this.rightRect);

        gr.DrawLine(x + lw, y, x + lw, y + h, 1, c.divider);
        gr.DrawLine(x + lw + mw, y, x + lw + mw, y + h, 1, c.divider);
    },

    // -----------------------------------------------------------------------
    // Left panel: artist and album tree
    // -----------------------------------------------------------------------
    drawLeftPanel(gr, r) {
        const c = Theme.c;
        this.leftRows = [];

        const tabH = S(34);
        gr.FillSolidRect(r.x, r.y, r.w, tabH, c.bg);
        gr.DrawLine(r.x, r.y + tabH - 1, r.x + r.w, r.y + tabH - 1, 1, c.border);

        const label = Library.usingPlaylistFallback ? T("leftPlaylistArtists") : T("leftLibraryArtists");
        gr.GdiDrawText(label, Theme.fonts.tabActive, c.text, r.x + S(12), r.y, r.w - S(24), tabH, DT_LEFT | DT_VCENTER | DT_SINGLELINE | DT_END_ELLIPSIS | DT_NOPREFIX);
        const tw = Math.min(r.w - S(24), gr.CalcTextWidth(label, Theme.fonts.tabActive, true));
        gr.FillSolidRect(r.x + S(12), r.y + tabH - S(2), tw, Math.max(2, S(2)), c.accent);

        const listY = r.y + tabH;
        const listH = Math.max(0, r.h - tabH);
        const flat = [];
        flat.push({ type: "all", label: `${T("allAlbums")}  (${Library.albums.length})`, h: S(30) });

        // Flatten the visible tree so letter headers, artists, and albums share one scroll offset.
        let lastLetter = "";
        for (const art of Library.filteredArtists) {
            if (art.letter !== lastLetter) {
                lastLetter = art.letter;
                flat.push({ type: "letter", letter: lastLetter, h: S(26) });
            }
            flat.push({ type: "artist", artist: art, h: S(30) });
            if (art.expanded) {
                for (const alb of art.albums) {
                    flat.push({ type: "album", album: alb, artist: art, h: S(26) });
                }
            }
        }

        let totalH = S(8);
        for (const row of flat) totalH += row.h;
        this.leftMaxScroll = Math.max(0, totalH - listH);
        this.leftScroll = Math.max(0, Math.min(this.leftScroll, this.leftMaxScroll));

        gr.PushClip(r.x, listY, r.w, listH);
        let cy = listY + S(4) - this.leftScroll;
        // Only visible rows get hit areas.
        for (let i = 0; i < flat.length; i++) {
            const row = flat[i];
            if (cy + row.h >= listY && cy <= listY + listH) {
                const rowRect = { x: r.x, y: cy, w: r.w - S(6), h: row.h, data: row, idx: i };
                this.leftRows.push(rowRect);
                const isHover = (this.hoverLeftIdx === i);

                if (row.type === "letter") {
                    gr.FillRoundRect(r.x + S(10), cy + S(4), S(24), S(18), S(3), S(3), c.accent);
                    gr.GdiDrawText(row.letter, Theme.fonts.tinyBold, c.textOnAccent, r.x + S(10), cy + S(4), S(24), S(18), DT_CENTER | DT_VCENTER | DT_SINGLELINE);
                } else if (row.type === "all") {
                    const active = Library.selectedArtist === null;
                    if (active) gr.FillSolidRect(r.x + S(4), cy, r.w - S(10), row.h, c.bgSelectedSoft);
                    else if (isHover) gr.FillSolidRect(r.x + S(4), cy, r.w - S(10), row.h, c.bgHover);
                    gr.GdiDrawText(row.label, active ? Theme.fonts.bodyBold : Theme.fonts.body, active ? c.accentText : c.textSecondary, r.x + S(14), cy, r.w - S(26), row.h, DT_LEFT | DT_VCENTER | DT_SINGLELINE | DT_END_ELLIPSIS | DT_NOPREFIX);
                } else if (row.type === "artist") {
                    const active = Library.selectedArtist === row.artist.key;
                    if (active) gr.FillSolidRect(r.x + S(4), cy, r.w - S(10), row.h, c.bgSelectedSoft);
                    else if (isHover) gr.FillSolidRect(r.x + S(4), cy, r.w - S(10), row.h, c.bgHover);
                    Icons.drawChevron(gr, r.x + S(16), cy + row.h / 2, Sf(3.6), row.artist.expanded, active ? c.accent : c.iconMuted);
                    gr.GdiDrawText(row.artist.name, active ? Theme.fonts.bodyBold : Theme.fonts.body, active ? c.accentText : c.text, r.x + S(28), cy, r.w - S(38), row.h, DT_LEFT | DT_VCENTER | DT_SINGLELINE | DT_END_ELLIPSIS | DT_NOPREFIX);
                } else if (row.type === "album") {
                    const active = Library.selectedAlbumKey === row.album.key;
                    if (active) gr.FillSolidRect(r.x + S(4), cy, r.w - S(10), row.h, c.bgSelectedSoft);
                    else if (isHover) gr.FillSolidRect(r.x + S(4), cy, r.w - S(10), row.h, c.bgHover);
                    Icons.drawDisc(gr, r.x + S(34), cy + row.h / 2, Sf(4.8), active ? c.accent : c.iconMain);
                    gr.GdiDrawText(row.album.album, Theme.fonts.small, active ? c.accentText : c.textSecondary, r.x + S(46), cy, r.w - S(54), row.h, DT_LEFT | DT_VCENTER | DT_SINGLELINE | DT_END_ELLIPSIS | DT_NOPREFIX);
                }
            }
            cy += row.h;
        }
        this.drawScrollbar(gr, r.x + r.w, listY + S(2), listH - S(4), this.leftScroll, this.leftMaxScroll);
        gr.PopClip();
    },

    // -----------------------------------------------------------------------
    // Middle panel: sort bar, cover grid, and inline album drawer
    // -----------------------------------------------------------------------
    drawMidPanel(gr, r) {
        const c = Theme.c;
        this.sortBtns = [];
        this.albumCards = [];
        this.drawerRect = null;
        this.drawerTrackRows = [];
        this.drawerCloseRect = null;
        this.drawerPlayAllRect = null;

        const sortH = S(34);
        gr.FillSolidRect(r.x, r.y, r.w, sortH, c.bg);
        gr.DrawLine(r.x, r.y + sortH - 1, r.x + r.w, r.y + sortH - 1, 1, c.border);

        const sortCols = [
            { id: "artist", label: T("sortArtist") },
            { id: "album", label: T("sortAlbum") },
            { id: "genre", label: T("sortGenre") },
            { id: "year", label: T("sortYear") },
            { id: "rating", label: T("sortRating") }
        ];
        const colW = Math.floor(r.w / sortCols.length);
        for (let i = 0; i < sortCols.length; i++) {
            const sc = sortCols[i];
            const sx = r.x + i * colW;
            const sw = (i === sortCols.length - 1) ? (r.x + r.w - sx) : colW;
            this.sortBtns.push({ id: sc.id, x: sx, y: r.y, w: sw, h: sortH });

            const isActive = Library.sortBy === sc.id;
            const isHover = this.hoverSort === sc.id;
            if (isHover) gr.FillSolidRect(sx, r.y, sw, sortH - 1, c.bgHover);
            const arrow = isActive ? (Library.sortAsc ? " ▲" : " ▼") : "";
            gr.GdiDrawText(sc.label + arrow, isActive ? Theme.fonts.smallBold : Theme.fonts.small, isActive ? c.accentText : c.textSecondary, sx + S(12), r.y, sw - S(18), sortH, DT_LEFT | DT_VCENTER | DT_SINGLELINE | DT_NOPREFIX);
            if (i < sortCols.length - 1) {
                gr.DrawLine(sx + sw, r.y + S(9), sx + sw, r.y + sortH - S(9), 1, c.divider);
            }
        }

        const gridY = r.y + sortH;
        const gridH = Math.max(0, r.h - sortH);
        const albums = Library.filteredAlbums;

        if (albums.length === 0) {
            gr.GdiDrawText(T("noAlbums"), Theme.fonts.body, c.textMuted, r.x + S(20), gridY + S(50), r.w - S(40), S(70), DT_CENTER | DT_VCENTER);
            this.midMaxScroll = 0;
            this.midScroll = 0;
            return;
        }

        const pad = S(16);
        const gapX = S(16);
        const gapY = S(18);
        const availW = Math.max(S(140), r.w - pad * 2 - S(8));
        // Wrap albums into a responsive grid, keeping at least two columns.
        const cols = Math.max(2, Math.min(6, Math.floor((availW + gapX) / S(155))));
        const cardW = Math.floor((availW - gapX * (cols - 1)) / cols);
        const coverSize = cardW;
        const metaH = S(66);
        const cardH = coverSize + metaH;

        const numRows = Math.ceil(albums.length / cols);
        // The drawer is rendered immediately after the row that contains its album.
        let drawerRow = -1;
        let drawerAlbum = null;
        if (Library.expandedAlbumKey) {
            const idx = albums.findIndex(a => a.key === Library.expandedAlbumKey);
            if (idx !== -1) {
                drawerRow = Math.floor(idx / cols);
                drawerAlbum = albums[idx];
            }
        }
        const drawerH = drawerAlbum ? Math.min(S(290), Math.max(S(136), S(58) + drawerAlbum.tracks.length * S(26))) : 0;

        const totalH = pad + numRows * (cardH + gapY) + (drawerAlbum ? drawerH + gapY : 0) + pad;
        this.midMaxScroll = Math.max(0, totalH - gridH);
        this.midScroll = Math.max(0, Math.min(this.midScroll, this.midMaxScroll));

        gr.PushClip(r.x, gridY, r.w, gridH);
        let curY = gridY + pad - this.midScroll;

        for (let row = 0; row < numRows; row++) {
            const rowVisible = (curY + cardH >= gridY && curY <= gridY + gridH);
            if (rowVisible) {
                for (let col = 0; col < cols; col++) {
                    const idx = row * cols + col;
                    if (idx >= albums.length) break;
                    const alb = albums[idx];
                    const cx = r.x + pad + col * (cardW + gapX);
                    const cy = curY;

                    const isHover = (this.hoverAlbumKey === alb.key);
                    const isSelected = (Library.selectedAlbumKey === alb.key);
                    const playBtnSize = S(32);

                    this.albumCards.push({
                        album: alb,
                        x: cx,
                        y: cy,
                        w: cardW,
                        h: cardH,
                        playBtn: { x: cx + coverSize - playBtnSize - S(8), y: cy + coverSize - playBtnSize - S(8), w: playBtnSize, h: playBtnSize }
                    });

                    if (isSelected || isHover) {
                        gr.FillRoundRect(cx - S(5), cy - S(5), cardW + S(10), cardH + S(8), S(6), S(6), isSelected ? c.bgSelectedSoft : c.bgCardHover);
                    }

                    const img = ArtCache.get(alb.key, alb.repHandle, Math.max(240, coverSize));
                    if (img) {
                        gr.SetInterpolationMode(7);
                        gr.DrawImage(img, cx, cy, coverSize, coverSize, 0, 0, img.Width, img.Height);
                    } else {
                        Icons.drawCoverPlaceholder(gr, cx, cy, coverSize, coverSize);
                    }
                    gr.DrawRect(cx, cy, coverSize, coverSize, 1, isSelected ? c.accent : c.border);

                    if (isHover) {
                        const pr = playBtnSize / 2;
                        const px = cx + coverSize - pr - S(8);
                        const py = cy + coverSize - pr - S(8);
                        gr.SetSmoothingMode(4);
                        gr.FillEllipse(px - pr, py - pr, playBtnSize, playBtnSize, c.accent);
                        Icons.drawPlay(gr, px, py, Sf(7.5), c.textOnAccent);
                    }

                    const ty = cy + coverSize + S(6);
                    gr.GdiDrawText(alb.artist, Theme.fonts.small, c.textSecondary, cx, ty, cardW, S(16), DT_LEFT | DT_VCENTER | DT_SINGLELINE | DT_END_ELLIPSIS | DT_NOPREFIX);
                    gr.GdiDrawText(alb.album, Theme.fonts.smallBold, isSelected ? c.accentText : c.text, cx, ty + S(16), cardW, S(17), DT_LEFT | DT_VCENTER | DT_SINGLELINE | DT_END_ELLIPSIS | DT_NOPREFIX);
                    if (alb.year) {
                        gr.GdiDrawText(alb.year, Theme.fonts.tiny, c.textMuted, cx, ty + S(33), cardW, S(14), DT_LEFT | DT_VCENTER | DT_SINGLELINE | DT_NOPREFIX);
                    }
                    Icons.drawStars(gr, cx, ty + S(53), alb.rating, 5, Sf(4.3), c.starActive, c.starInactive);
                }
            }
            curY += cardH + gapY;

            if (drawerAlbum && row === drawerRow) {
                if (curY + drawerH >= gridY && curY <= gridY + gridH) {
                    this.drawAlbumDrawer(gr, r.x + pad, curY, availW, drawerH, drawerAlbum);
                }
                curY += drawerH + gapY;
            }
        }

        this.drawScrollbar(gr, r.x + r.w, gridY + S(2), gridH - S(4), this.midScroll, this.midMaxScroll);
        gr.PopClip();
    },

    /** Draw the inline tracklist under the expanded album card. */
    drawAlbumDrawer(gr, x, y, w, h, alb) {
        const c = Theme.c;
        this.drawerRect = { x, y, w, h };
        gr.SetSmoothingMode(4);
        gr.FillRoundRect(x, y, w, h, S(8), S(8), c.bgDrawer);
        gr.DrawRoundRect(x, y, w, h, S(8), S(8), 1, c.borderStrong);

        const artSize = Math.min(h - S(24), S(190));
        // Only draw the large cover when the drawer is wide enough for both columns.
        const showRightArt = (w > S(380));
        const listW = showRightArt ? (w - artSize - S(36)) : (w - S(28));

        if (showRightArt) {
            const ax = x + w - artSize - S(14);
            const ay = y + Math.floor((h - artSize) / 2);
            const img = ArtCache.get(alb.key, alb.repHandle, Math.max(240, artSize));
            if (img) {
                gr.SetInterpolationMode(7);
                gr.DrawImage(img, ax, ay, artSize, artSize, 0, 0, img.Width, img.Height);
            } else {
                Icons.drawCoverPlaceholder(gr, ax, ay, artSize, artSize);
            }
            gr.DrawRect(ax, ay, artSize, artSize, 1, c.border);
        }

        const hx = x + S(14);
        gr.GdiDrawText(`${alb.album}  (${alb.year || "—"})`, Theme.fonts.titleMd, c.text, hx, y + S(10), listW - S(100), S(20), DT_LEFT | DT_VCENTER | DT_SINGLELINE | DT_END_ELLIPSIS | DT_NOPREFIX);
        gr.GdiDrawText(`${alb.artist} · ${alb.tracks.length} ${T("tracksUnit")} · ${formatTime(alb.duration)}`, Theme.fonts.tiny, c.textSecondary, hx, y + S(31), listW - S(100), S(15), DT_LEFT | DT_VCENTER | DT_SINGLELINE | DT_END_ELLIPSIS | DT_NOPREFIX);

        const pb = { x: hx + listW - S(92), y: y + S(12), w: S(64), h: S(24) };
        this.drawerPlayAllRect = pb;
        gr.FillRoundRect(pb.x, pb.y, pb.w, pb.h, pb.h / 2, pb.h / 2, c.accent);
        gr.GdiDrawText(T("playBtn"), Theme.fonts.tinyBold, c.textOnAccent, pb.x, pb.y, pb.w, pb.h, DT_CENTER | DT_VCENTER | DT_SINGLELINE);

        const cb = { x: hx + listW - S(22), y: y + S(12), w: S(24), h: S(24) };
        this.drawerCloseRect = cb;
        Icons.drawClose(gr, cb.x + cb.w / 2, cb.y + cb.h / 2, Sf(4.6), c.iconMuted);

        // Scrollable tracklist.
        const rowStep = S(26);
        const listTop = y + S(52);
        const listH = Math.max(S(24), h - S(60));
        const totalTrackH = alb.tracks.length * rowStep;
        this.drawerMaxScroll = Math.max(0, totalTrackH - listH);
        this.drawerScroll = Math.max(0, Math.min(this.drawerScroll, this.drawerMaxScroll));

        const contentW = this.drawerMaxScroll > 0 ? (listW - S(10)) : listW;
        gr.PushClip(hx, listTop, listW, listH);
        for (let i = 0; i < alb.tracks.length; i++) {
            const ty = listTop + i * rowStep - this.drawerScroll;
            if (ty + rowStep < listTop || ty > listTop + listH) continue;
            const tr = alb.tracks[i];
            const rowRect = { x: hx, y: ty, w: contentW, h: rowStep - S(2), track: tr, album: alb, idx: i };
            this.drawerTrackRows.push(rowRect);
            if (this.hoverDrawerTrack === i) {
                gr.FillRoundRect(hx, ty, contentW, rowRect.h, S(4), S(4), c.bgSelectedSoft);
            }
            const discPrefix = alb.hasMultipleDiscs ? `${tr.discNo} · ` : "";
            gr.GdiDrawText(`${discPrefix}${tr.trackNo}.  ${tr.title}`, Theme.fonts.small, c.text, hx + S(6), ty, contentW - S(64), rowRect.h, DT_LEFT | DT_VCENTER | DT_SINGLELINE | DT_END_ELLIPSIS | DT_NOPREFIX);
            gr.GdiDrawText(formatTime(tr.duration), Theme.fonts.tiny, c.textSecondary, hx + contentW - S(56), ty, S(50), rowRect.h, DT_RIGHT | DT_VCENTER | DT_SINGLELINE);
        }
        this.drawScrollbar(gr, hx + listW, listTop, listH, this.drawerScroll, this.drawerMaxScroll);
        gr.PopClip();
    },

    // -----------------------------------------------------------------------
    // Right panel: current playlist
    // -----------------------------------------------------------------------
    drawRightPanel(gr, r) {
        const c = Theme.c;
        this.plTabs = [];
        this.plRows = [];

        const tabH = S(34);
        gr.FillSolidRect(r.x, r.y, r.w, tabH, c.bg);
        gr.DrawLine(r.x, r.y + tabH - 1, r.x + r.w, r.y + tabH - 1, 1, c.border);

        const plusW = S(28);
        const dropW = S(24);
        this.plAddBtn = { x: r.x + r.w - plusW - S(4), y: r.y + S(3), w: plusW, h: tabH - S(6) };
        this.plDropdownBtn = { x: this.plAddBtn.x - dropW - S(2), y: r.y + S(3), w: dropW, h: tabH - S(6) };
        Icons.drawPlus(gr, this.plAddBtn.x + plusW / 2, r.y + tabH / 2, Sf(5.2), c.iconMain);
        Icons.drawChevron(gr, this.plDropdownBtn.x + dropW / 2, r.y + tabH / 2, Sf(3.8), true, c.iconMuted);

        const maxTabX = this.plDropdownBtn.x - S(6);
        const plCount = plman.PlaylistCount;
        const activePl = plman.ActivePlaylist;

        // Compute tab widths and shift the first visible tab until the active one fits.
        const tabMeta = [];
        for (let i = 0; i < plCount; i++) {
            const name = plman.GetPlaylistName(i) || `Playlist ${i + 1}`;
            const isAct = (i === activePl);
            const tw = Math.min(S(115), Math.max(S(46), gr.CalcTextWidth(name, isAct ? Theme.fonts.tabActive : Theme.fonts.tab, true) + S(16)));
            tabMeta.push({ idx: i, name, isAct, tw });
        }
        const availTabW = Math.max(S(40), maxTabX - (r.x + S(10)));
        let startIdx = 0;
        if (activePl >= 0 && activePl < tabMeta.length) {
            let sum = 0;
            for (let i = 0; i <= activePl; i++) sum += tabMeta[i].tw + S(2);
            while (sum > availTabW && startIdx < activePl) {
                sum -= tabMeta[startIdx].tw + S(2);
                startIdx++;
            }
        }

        let tx = r.x + S(10);
        for (let i = startIdx; i < tabMeta.length && tx < maxTabX - S(30); i++) {
            const tm = tabMeta[i];
            const tw = Math.min(tm.tw, maxTabX - tx);
            if (tw < S(32)) break;
            this.plTabs.push({ idx: tm.idx, x: tx, y: r.y, w: tw, h: tabH });
            const isHover = (this.hoverPlTab === tm.idx);
            if (isHover && !tm.isAct) gr.FillSolidRect(tx, r.y + S(2), tw, tabH - S(4), c.bgHover);
            gr.GdiDrawText(tm.name, tm.isAct ? Theme.fonts.tabActive : Theme.fonts.tab, tm.isAct ? c.text : c.textSecondary, tx + S(4), r.y, tw - S(8), tabH, DT_CENTER | DT_VCENTER | DT_SINGLELINE | DT_END_ELLIPSIS | DT_NOPREFIX);
            if (tm.isAct) {
                gr.FillSolidRect(tx + S(4), r.y + tabH - S(2), tw - S(8), Math.max(2, S(2)), c.accent);
            }
            tx += tw + S(2);
        }

        const grpH = S(28);
        const grpY = r.y + tabH;
        gr.FillSolidRect(r.x, grpY, r.w, grpH, c.bgSubtle);
        gr.DrawLine(r.x, grpY + grpH - 1, r.x + r.w, grpY + grpH - 1, 1, c.border);
        const statText = `${PlaylistState.items.length} / ${formatTime(PlaylistState.totalDuration)}`;
        gr.GdiDrawText(PlaylistState.playlistName, Theme.fonts.smallBold, c.accentText, r.x + S(12), grpY, r.w - S(120), grpH, DT_LEFT | DT_VCENTER | DT_SINGLELINE | DT_END_ELLIPSIS | DT_NOPREFIX);
        gr.GdiDrawText(statText, Theme.fonts.tinyBold, c.accentText, r.x + r.w - S(106), grpY, S(94), grpH, DT_RIGHT | DT_VCENTER | DT_SINGLELINE);

        const listY = grpY + grpH;
        const listH = Math.max(0, r.h - tabH - grpH);
        const items = PlaylistState.items;
        const rowH = S(44);
        const totalH = items.length * rowH + S(8);

        this.rightMaxScroll = Math.max(0, totalH - listH);
        this.rightScroll = Math.max(0, Math.min(this.rightScroll, this.rightMaxScroll));

        if (items.length === 0) {
            gr.GdiDrawText(T("playlistEmpty"), Theme.fonts.body, c.textMuted, r.x + S(12), listY + S(32), r.w - S(24), S(32), DT_CENTER | DT_VCENTER);
            return;
        }

        const npLoc = plman.GetPlayingItemLocation();
        const playingPlIdx = (npLoc && npLoc.IsValid && npLoc.PlaylistIndex === activePl) ? npLoc.PlaylistItemIndex : -1;

        gr.PushClip(r.x, listY, r.w, listH);
        const firstVis = Math.max(0, Math.floor(this.rightScroll / rowH));
        const lastVis = Math.min(items.length - 1, Math.ceil((this.rightScroll + listH) / rowH));

        // Only build rows visible in the current scroll window.
        for (let i = firstVis; i <= lastVis; i++) {
            const it = items[i];
            const ry = listY + i * rowH - this.rightScroll;
            const rowRect = { x: r.x, y: ry, w: r.w - S(6), h: rowH, item: it, visIdx: i };
            this.plRows.push(rowRect);

            const isPlaying = (it.plIdx === playingPlIdx);
            const isSelected = (it.plIdx === PlaylistState.selectedIndex);
            const isHover = (i === PlaylistState.hoverIndex);

            if (isPlaying) {
                gr.FillSolidRect(r.x + S(2), ry + S(1), r.w - S(10), rowH - S(2), c.bgActiveRow);
            } else if (isSelected) {
                gr.FillSolidRect(r.x + S(2), ry + S(1), r.w - S(10), rowH - S(2), c.bgSelectedSoft);
            } else if (isHover) {
                gr.FillSolidRect(r.x + S(2), ry + S(1), r.w - S(10), rowH - S(2), c.bgHover);
            }

            const titleCol = isPlaying ? c.textOnAccent : (isSelected ? c.accentText : c.text);
            const subCol = isPlaying ? c.textOnAccentSub : c.textMuted;
            const durCol = isPlaying ? c.textOnAccent : c.textSecondary;

            if (isPlaying) {
                Icons.drawPlay(gr, r.x + S(14), ry + S(14), Sf(4.6), c.textOnAccent);
            } else {
                const dot = S(4);
                gr.FillEllipse(r.x + S(12), ry + S(12), dot, dot, isSelected ? c.accent : c.borderStrong);
            }

            const line1 = `${it.plIdx + 1}. ${it.displayTitle}`;
            gr.GdiDrawText(line1, isPlaying ? Theme.fonts.smallBold : Theme.fonts.small, titleCol, r.x + S(24), ry + S(4), r.w - S(90), S(18), DT_LEFT | DT_VCENTER | DT_SINGLELINE | DT_END_ELLIPSIS | DT_NOPREFIX);
            gr.GdiDrawText(formatTime(it.duration), Theme.fonts.tiny, durCol, r.x + r.w - S(62), ry + S(4), S(50), S(18), DT_RIGHT | DT_VCENTER | DT_SINGLELINE);

            gr.GdiDrawText(it.specs, Theme.fonts.tiny, subCol, r.x + S(24), ry + S(23), r.w - S(96), S(16), DT_LEFT | DT_VCENTER | DT_SINGLELINE | DT_END_ELLIPSIS | DT_NOPREFIX);
            Icons.drawStars(gr, r.x + r.w - S(66), ry + S(31), it.rating, 5, Sf(3.6), isPlaying ? c.textOnAccent : c.starActive, isPlaying ? RGBA(255, 255, 255, 110) : c.starInactive);
        }

        this.drawScrollbar(gr, r.x + r.w, listY + S(2), listH - S(4), this.rightScroll, this.rightMaxScroll);
        gr.PopClip();
    },

    // -----------------------------------------------------------------------
    // Mouse and scroll interaction
    // -----------------------------------------------------------------------
    onMouseDown(x, y) {
        if (!pointInRect(x, y, this.rect)) return false;

        // Column dividers take precedence over panel clicks.
        if (pointInRect(x, y, this.div1Rect)) {
            this.draggingDiv = 1;
            return true;
        }
        if (pointInRect(x, y, this.div2Rect)) {
            this.draggingDiv = 2;
            return true;
        }

        // Left panel: "All Albums", artists, and album rows.
        if (pointInRect(x, y, this.leftRect)) {
            for (const row of this.leftRows) {
                if (pointInRect(x, y, row)) {
                    const d = row.data;
                    if (d.type === "all") {
                        Library.selectedArtist = null;
                        Library.selectedAlbumKey = null;
                        Library.expandedAlbumKey = null;
                        Library.applyFilterAndSort();
                        this.midScroll = 0;
                    } else if (d.type === "artist") {
                        d.artist.expanded = !d.artist.expanded;
                        Library.selectedArtist = d.artist.key;
                        Library.selectedAlbumKey = null;
                        Library.expandedAlbumKey = null;
                        Library.applyFilterAndSort();
                        this.midScroll = 0;
                    } else if (d.type === "album") {
                        Library.selectedArtist = d.artist.key;
                        Library.selectedAlbumKey = d.album.key;
                        Library.expandedAlbumKey = d.album.key;
                        Library.applyFilterAndSort();
                        this.drawerScroll = 0;
                    }
                    window.Repaint();
                    return true;
                }
            }
            return true;
        }

        // Middle panel: sort header, drawer controls, then album cards.
        if (pointInRect(x, y, this.midRect)) {
            for (const sb of this.sortBtns) {
                if (pointInRect(x, y, sb)) {
                    Library.setSort(sb.id);
                    this.midScroll = 0;
                    window.Repaint();
                    return true;
                }
            }
            if (this.drawerCloseRect && pointInRect(x, y, this.drawerCloseRect)) {
                Library.expandedAlbumKey = null;
                window.Repaint();
                return true;
            }
            if (this.drawerPlayAllRect && pointInRect(x, y, this.drawerPlayAllRect)) {
                const alb = Library.filteredAlbums.find(a => a.key === Library.expandedAlbumKey);
                if (alb) Library.playAlbum(alb);
                window.Repaint();
                return true;
            }
            for (const dr of this.drawerTrackRows) {
                if (pointInRect(x, y, dr)) {
                    Library.playSingleTrack(dr.track, dr.album);
                    window.Repaint();
                    return true;
                }
            }
            for (const card of this.albumCards) {
                if (pointInRect(x, y, card)) {
                    if (pointInRect(x, y, card.playBtn)) {
                        Library.selectedAlbumKey = card.album.key;
                        Library.playAlbum(card.album);
                    } else {
                        Library.selectedAlbumKey = card.album.key;
                        Library.expandedAlbumKey = (Library.expandedAlbumKey === card.album.key) ? null : card.album.key;
                        this.drawerScroll = 0;
                    }
                    window.Repaint();
                    return true;
                }
            }
            return true;
        }

        // Right panel: playlist controls, tabs, and rows.
        if (pointInRect(x, y, this.rightRect)) {
            if (this.plAddBtn && pointInRect(x, y, this.plAddBtn)) {
                const newIdx = plman.CreatePlaylist(plman.PlaylistCount, `Playlist ${plman.PlaylistCount + 1}`);
                plman.ActivePlaylist = newIdx;
                window.Repaint();
                return true;
            }
            if (this.plDropdownBtn && pointInRect(x, y, this.plDropdownBtn)) {
                const menu = window.CreatePopupMenu();
                const ap = plman.ActivePlaylist;
                for (let i = 0; i < plman.PlaylistCount; i++) {
                    const pName = plman.GetPlaylistName(i) || `Playlist ${i + 1}`;
                    const pCnt = plman.PlaylistItemCount(i);
                    menu.AppendMenuItem(i === ap ? 8 : 0, i + 1, `${pName}  (${pCnt})`);
                }
                const picked = menu.TrackPopupMenu(this.plDropdownBtn.x, this.plDropdownBtn.y + this.plDropdownBtn.h + S(2));
                if (picked > 0) {
                    plman.ActivePlaylist = picked - 1;
                    this.rightScroll = 0;
                    window.Repaint();
                }
                return true;
            }
            for (const tab of this.plTabs) {
                if (pointInRect(x, y, tab)) {
                    plman.ActivePlaylist = tab.idx;
                    this.rightScroll = 0;
                    window.Repaint();
                    return true;
                }
            }
            for (const pr of this.plRows) {
                if (pointInRect(x, y, pr)) {
                    PlaylistState.selectedIndex = pr.item.plIdx;
                    plman.ClearPlaylistSelection(plman.ActivePlaylist);
                    plman.SetPlaylistSelectionSingle(plman.ActivePlaylist, pr.item.plIdx, true);
                    plman.SetPlaylistFocusItem(plman.ActivePlaylist, pr.item.plIdx);
                    window.Repaint();
                    return true;
                }
            }
            return true;
        }

        return false;
    },

    onDoubleClick(x, y) {
        if (!pointInRect(x, y, this.rect)) return false;

        if (pointInRect(x, y, this.midRect)) {
            for (const card of this.albumCards) {
                if (pointInRect(x, y, card)) {
                    Library.selectedAlbumKey = card.album.key;
                    Library.playAlbum(card.album);
                    window.Repaint();
                    return true;
                }
            }
        }
        if (pointInRect(x, y, this.rightRect)) {
            for (const pr of this.plRows) {
                if (pointInRect(x, y, pr)) {
                    plman.ExecutePlaylistDefaultAction(plman.ActivePlaylist, pr.item.plIdx);
                    window.Repaint();
                    return true;
                }
            }
        }
        return false;
    },

    onRightClick(x, y) {
        if (pointInRect(x, y, this.rightRect)) {
            for (const pr of this.plRows) {
                if (pointInRect(x, y, pr)) {
                    // Playlist rows use foobar2000's native context menu.
                    const handles = fb.CreateHandleList(pr.item.handle);
                    const menu = window.CreatePopupMenu();
                    const ctx = fb.CreateContextMenuManager();
                    ctx.InitContext(handles);
                    ctx.BuildMenu(menu, 1);
                    const idx = menu.TrackPopupMenu(x, y);
                    if (idx > 0) ctx.ExecuteByID(idx - 1);
                    return true;
                }
            }
        }
        if (pointInRect(x, y, this.midRect)) {
            for (const card of this.albumCards) {
                if (pointInRect(x, y, card)) {
                    // Album cards have a small theme-specific menu.
                    const menu = window.CreatePopupMenu();
                    menu.AppendMenuItem(0, 1, T("ctxPlayAlbum"));
                    menu.AppendMenuItem(0, 2, T("ctxSendAlbum"));
                    menu.AppendMenuItem(0, 3, T("ctxToggleDrawer"));
                    const idx = menu.TrackPopupMenu(x, y);
                    if (idx === 1) Library.playAlbum(card.album);
                    else if (idx === 2) Library.sendAlbumToActivePlaylist(card.album);
                    else if (idx === 3) {
                        Library.expandedAlbumKey = (Library.expandedAlbumKey === card.album.key) ? null : card.album.key;
                        this.drawerScroll = 0;
                        window.Repaint();
                    }
                    return true;
                }
            }
        }
        return false;
    },

    onMouseMove(x, y) {
        if (this.draggingDiv === 1) {
            this.leftW = Math.max(150, Math.min(380, Math.round((x - this.rect.x) / Theme.scale)));
            window.SetCursor(32644); // IDC_SIZEWE
            return true;
        }
        if (this.draggingDiv === 2) {
            this.rightW = Math.max(210, Math.min(500, Math.round((this.rect.x + this.rect.w - x) / Theme.scale)));
            window.SetCursor(32644); // IDC_SIZEWE
            return true;
        }

        if (pointInRect(x, y, this.div1Rect) || pointInRect(x, y, this.div2Rect)) {
            window.SetCursor(32644); // IDC_SIZEWE
            return false;
        }
        window.SetCursor(32512); // IDC_ARROW

        let changed = false;
        let nLeft = -1, nAlb = null, nDr = -1, nSort = null, nPlRow = -1, nPlTab = -1;

        if (pointInRect(x, y, this.leftRect)) {
            for (const r of this.leftRows) {
                if (pointInRect(x, y, r)) { nLeft = r.idx; break; }
            }
        } else if (pointInRect(x, y, this.midRect)) {
            for (const s of this.sortBtns) {
                if (pointInRect(x, y, s)) { nSort = s.id; break; }
            }
            for (const dr of this.drawerTrackRows) {
                if (pointInRect(x, y, dr)) { nDr = dr.idx; break; }
            }
            if (nDr === -1) {
                for (const c of this.albumCards) {
                    if (pointInRect(x, y, c)) { nAlb = c.album.key; break; }
                }
            }
        } else if (pointInRect(x, y, this.rightRect)) {
            for (const t of this.plTabs) {
                if (pointInRect(x, y, t)) { nPlTab = t.idx; break; }
            }
            for (const pr of this.plRows) {
                if (pointInRect(x, y, pr)) { nPlRow = pr.visIdx; break; }
            }
        }

        if (nLeft !== this.hoverLeftIdx) { this.hoverLeftIdx = nLeft; changed = true; }
        if (nAlb !== this.hoverAlbumKey) { this.hoverAlbumKey = nAlb; changed = true; }
        if (nDr !== this.hoverDrawerTrack) { this.hoverDrawerTrack = nDr; changed = true; }
        if (nSort !== this.hoverSort) { this.hoverSort = nSort; changed = true; }
        if (nPlRow !== PlaylistState.hoverIndex) { PlaylistState.hoverIndex = nPlRow; changed = true; }
        if (nPlTab !== this.hoverPlTab) { this.hoverPlTab = nPlTab; changed = true; }

        return changed;
    },

    onMouseUp() {
        if (this.draggingDiv) {
            if (this.draggingDiv === 1) {
                window.SetProperty("Zeotrope.LeftW", this.leftW);
            } else if (this.draggingDiv === 2) {
                window.SetProperty("Zeotrope.RightW", this.rightW);
            }
            this.draggingDiv = 0;
            window.SetCursor(32512); // IDC_ARROW
            return true;
        }
        return false;
    },

    onWheel(x, y, step) {
        const delta = -step * S(52);
        if (pointInRect(x, y, this.leftRect)) {
            this.leftScroll = Math.max(0, Math.min(this.leftMaxScroll, this.leftScroll + delta));
            return true;
        }
        if (pointInRect(x, y, this.midRect)) {
            // Let the drawer consume wheel input before the album grid scrolls.
            if (this.drawerRect && this.drawerMaxScroll > 0 && pointInRect(x, y, this.drawerRect)) {
                const nextDrawer = Math.max(0, Math.min(this.drawerMaxScroll, this.drawerScroll + delta));
                if (nextDrawer !== this.drawerScroll) {
                    this.drawerScroll = nextDrawer;
                    return true;
                }
            }
            this.midScroll = Math.max(0, Math.min(this.midMaxScroll, this.midScroll + delta));
            return true;
        }
        if (pointInRect(x, y, this.rightRect)) {
            this.rightScroll = Math.max(0, Math.min(this.rightMaxScroll, this.rightScroll + delta));
            return true;
        }
        return false;
    }
};
