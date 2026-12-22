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
    TAG_KEYS: ["codec", "bits", "sampleRate", "bitrate", "channels", "encoding", "fileSize", "year", "genre"],
    DEFAULT_TAGS: ["codec", "bits", "sampleRate"],
    items: [], // [{ plIdx, key, handle, title, artist, album, codec, tagMap, duration }]
    rowWidthMode: "full", // "short" | "medium" | "full"
    rowHeightMode: "medium", // "short" | "medium" | "tall"
    enabledTags: null, // Set of enabled keys from TAG_KEYS
    scrollY: 0,
    maxScroll: 0,

    init() {
        const saved = window.GetProperty("Zeotrope.RowWidthMode", "full");
        this.rowWidthMode = (saved === "short" || saved === "medium" || saved === "full") ? saved : "full";
        const savedH = window.GetProperty("Zeotrope.RowHeightMode", "medium");
        this.rowHeightMode = (savedH === "short" || savedH === "medium" || savedH === "tall") ? savedH : "medium";
        this.enabledTags = new Set(this.DEFAULT_TAGS);
        try {
            const raw = window.GetProperty("Zeotrope.TrackTags", "");
            if (raw) {
                const parsed = JSON.parse(raw);
                if (Array.isArray(parsed)) {
                    this.enabledTags = new Set(parsed.filter(k => this.TAG_KEYS.indexOf(k) !== -1));
                }
            }
        } catch (e) {}
    },

    saveTags() {
        try {
            window.SetProperty("Zeotrope.TrackTags", JSON.stringify(this.TAG_KEYS.filter(k => this.enabledTags.has(k))));
        } catch (e) {}
    },

    isTagEnabled(key) {
        if (!this.enabledTags) this.enabledTags = new Set(this.DEFAULT_TAGS);
        return this.enabledTags.has(key);
    },

    toggleTag(key) {
        if (this.TAG_KEYS.indexOf(key) === -1) return false;
        if (!this.enabledTags) this.enabledTags = new Set(this.DEFAULT_TAGS);
        let next;
        if (this.enabledTags.has(key)) {
            this.enabledTags.delete(key);
            next = false;
        } else {
            this.enabledTags.add(key);
            next = true;
        }
        this.saveTags();
        this.rebuild();
        window.Repaint();
        return next;
    },

    setAllTags(keys) {
        this.enabledTags = new Set((keys || []).filter(k => this.TAG_KEYS.indexOf(k) !== -1));
        this.saveTags();
        this.rebuild();
        window.Repaint();
    },

    resetTags() {
        this.setAllTags(this.DEFAULT_TAGS);
    },

    getEnabledTagCount() {
        if (!this.enabledTags) this.enabledTags = new Set(this.DEFAULT_TAGS);
        let n = 0;
        for (const k of this.TAG_KEYS) {
            if (this.enabledTags.has(k)) n++;
        }
        return n;
    },

    setRowWidthMode(mode) {
        const m = (mode === "short" || mode === "medium" || mode === "full") ? mode : "full";
        this.rowWidthMode = m;
        window.SetProperty("Zeotrope.RowWidthMode", m);
        window.Repaint();
    },

    setRowHeightMode(mode) {
        const m = (mode === "short" || mode === "medium" || mode === "tall") ? mode : "medium";
        this.rowHeightMode = m;
        window.SetProperty("Zeotrope.RowHeightMode", m);
        window.Repaint();
    },

    getRowMetrics() {
        if (this.rowHeightMode === "short") {
            return {
                rowH: S(56), covS: S(38), covRad: S(5), ab: S(26),
                heartR: Sf(6.4), restHeartR: Sf(6.2), closeR: Sf(5.6),
                titleFont: Theme.fonts.body, titleBoldFont: Theme.fonts.bodyBold,
                artistFont: Theme.fonts.small,
                titleY: S(9), titleH: S(19), artistY: S(29), artistH: S(17),
                pillH: S(21), pillFont: Theme.fonts.small
            };
        }
        if (this.rowHeightMode === "tall") {
            return {
                rowH: S(84), covS: S(62), covRad: S(8), ab: S(34),
                heartR: Sf(8.4), restHeartR: Sf(7.8), closeR: Sf(7.2),
                titleFont: Theme.fonts.rowTitleLg, titleBoldFont: Theme.fonts.titleLg,
                artistFont: Theme.fonts.body,
                titleY: S(16), titleH: S(26), artistY: S(45), artistH: S(22),
                pillH: S(27), pillFont: Theme.fonts.body
            };
        }
        return {
            rowH: S(70), covS: S(50), covRad: S(7), ab: S(30),
            heartR: Sf(7.6), restHeartR: Sf(7.2), closeR: Sf(6.6),
            titleFont: Theme.fonts.rowTitle, titleBoldFont: Theme.fonts.rowTitleBold,
            artistFont: Theme.fonts.body,
            titleY: S(12), titleH: S(24), artistY: S(37), artistH: S(20),
            pillH: S(24), pillFont: Theme.fonts.small
        };
    },

    // Hitboxes
    topButtons: [],
    plTabs: [], // { idx, x, y, w, h, name }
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
                const rowH = this.getRowMetrics().rowH;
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

        const needCodec = this.isTagEnabled("codec");
        const needSR = this.isTagEnabled("sampleRate");
        const needBits = this.isTagEnabled("bits");
        const needBR = this.isTagEnabled("bitrate");
        const needCh = this.isTagEnabled("channels");
        const needEnc = this.isTagEnabled("encoding");
        const needSize = this.isTagEnabled("fileSize");
        const needYear = this.isTagEnabled("year");
        const needGenre = this.isTagEnabled("genre");

        const titles = TF.title.EvalWithMetadbs(handles);
        const artists = TF.artist.EvalWithMetadbs(handles);
        const albums = TF.album ? TF.album.EvalWithMetadbs(handles) : [];
        const codecs = (needCodec && TF.codec) ? TF.codec.EvalWithMetadbs(handles) : [];
        const sampleRates = (needSR && TF.sampleRate) ? TF.sampleRate.EvalWithMetadbs(handles) : [];
        const bitsArr = (needBits && TF.bits) ? TF.bits.EvalWithMetadbs(handles) : [];
        const bitrates = (needBR && TF.bitrate) ? TF.bitrate.EvalWithMetadbs(handles) : [];
        const channelsArr = (needCh && TF.channels) ? TF.channels.EvalWithMetadbs(handles) : [];
        const encodings = (needEnc && TF.encoding) ? TF.encoding.EvalWithMetadbs(handles) : [];
        const profiles = (needEnc && TF.codecProfile) ? TF.codecProfile.EvalWithMetadbs(handles) : [];
        const fileSizes = (needSize && TF.fileSize) ? TF.fileSize.EvalWithMetadbs(handles) : [];
        const years = (needYear && TF.year) ? TF.year.EvalWithMetadbs(handles) : [];
        const genres = (needGenre && TF.genre) ? TF.genre.EvalWithMetadbs(handles) : [];

        const codecAliases = {
            "MPEG-4 AAC": "AAC",
            "AAC-LC": "AAC",
            "HE-AAC": "AAC",
            "MONKEY'S AUDIO": "APE",
            "WAVPACK": "WV",
            "VORBIS": "OGG",
            "MUSEPACK": "MPC",
            "SHORTEN": "SHN",
            "TRUE AUDIO": "TTA",
            "WINDOWS MEDIA AUDIO": "WMA",
            "WMA LOSSLESS": "WMA",
            "WMA PRO": "WMA"
        };

        for (let i = 0; i < count; i++) {
            const h = handles[i];
            const pathStr = h.Path || h.RawPath || "";
            const fallback = pathStr.replace(/^.*[\\\/]/, "").replace(/\.[^.]+$/, "");
            let codec = "";
            if (needCodec) {
                codec = (codecs[i] || "").trim().toUpperCase();
                if (!codec || codec === "PCM") {
                    const m = pathStr.match(/\.([a-z0-9]{2,5})$/i);
                    if (m) codec = m[1].toUpperCase();
                }
                if (codecAliases[codec]) codec = codecAliases[codec];
            }

            const bits = parseInt(bitsArr[i], 10) || 0;
            const bitStr = bits > 0 ? `${bits}bit` : "";

            const srRaw = parseInt(sampleRates[i], 10) || 0;
            let srStr = "";
            if (srRaw > 0) {
                const khz = srRaw / 1000;
                srStr = (khz % 1 === 0 ? khz.toFixed(0) : khz.toFixed(1)) + "kHz";
            }

            const br = parseInt(bitrates[i], 10) || 0;
            const bitrateStr = br > 0 ? `${br}kbps` : "";

            const rawCh = String(channelsArr[i] || "").trim().toLowerCase();
            let channelStr = "";
            if (rawCh === "stereo") channelStr = T("tagStereo");
            else if (rawCh === "mono") channelStr = T("tagMono");
            else if (rawCh === "6ch") channelStr = "5.1";
            else if (rawCh === "8ch") channelStr = "7.1";
            else if (rawCh) channelStr = rawCh.toUpperCase();

            let profileStr = String(profiles[i] || "").trim();
            if (!profileStr) {
                const enc = String(encodings[i] || "").trim().toLowerCase();
                if (enc === "lossless") profileStr = T("tagLossless");
                else if (enc === "lossy") profileStr = T("tagLossy");
                else if (enc) profileStr = enc.charAt(0).toUpperCase() + enc.slice(1);
            }
            if (profileStr.length > 10) profileStr = profileStr.slice(0, 9) + "…";

            const sizeStr = String(fileSizes[i] || "").trim().replace(/\s+/g, "");

            const ym = String(years[i] || "").match(/\d{4}/);
            const yearStr = ym ? ym[0] : "";

            let genreStr = String(genres[i] || "").split(/[;,/]/)[0].trim();
            if (genreStr.length > 12) genreStr = genreStr.slice(0, 11) + "…";

            const tagMap = {
                codec,
                bits: bitStr,
                sampleRate: srStr,
                bitrate: bitrateStr,
                channels: channelStr,
                encoding: profileStr,
                fileSize: sizeStr,
                year: yearStr,
                genre: genreStr
            };

            this.items.push({
                plIdx: i,
                key: trackKeyOf(h),
                handle: h,
                title: (titles[i] || fallback || "Unknown").trim(),
                artist: (artists[i] || "").trim(),
                album: (albums[i] || "").trim(),
                codec,
                tagMap,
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

        buttons.push({ id: "settings", x: gearX, y, w: wbW, h: wbH, tip: T("tipSettings") });
        buttons.push({ id: "win_min", x: minX, y, w: wbW, h: wbH, tip: T("tipMin") });
        buttons.push({ id: "win_max", x: maxX, y, w: wbW, h: wbH, tip: T("tipMax") });
        buttons.push({ id: "win_close", x: closeX, y, w: wbW, h: wbH, tip: T("tipClose") });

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
        this.plTabs = [];
        const c = Theme.c;

        gr.FillSolidRect(x, y, w, h, c.bg);

        // Minimal top drag bar (hosts playlist tabs on left + window controls on right)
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

        // Inline playlist tabs in the top bar (leaves drag room before top-right controls)
        const settingsBtn = winBtns[0];
        const tabStartX = Sidebar.collapsed ? x + S(52) : x + S(20);
        const tabMaxRight = settingsBtn ? (settingsBtn.x - S(64)) : (x + w - S(180));
        this.drawPlaylistTabs(gr, tabStartX, y, tabMaxRight, topH);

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

        const rm = this.getRowMetrics();
        const rowH = rm.rowH;
        const totalH = this.items.length * rowH + S(24);
        this.maxScroll = Math.max(0, totalH - listH);
        this.scrollY = Math.max(0, Math.min(this.scrollY, this.maxScroll));

        const npLoc = plman.GetPlayingItemLocation();
        const activePl = plman.ActivePlaylist;
        const playingPlIdx = (npLoc && npLoc.IsValid && npLoc.PlaylistIndex === activePl) ? npLoc.PlaylistItemIndex : -1;

        gr.PushClip(x, listY, w, listH);

        let rowW;
        let rx;
        if (this.rowWidthMode === "full") {
            const fullPad = S(8);
            rowW = Math.max(S(120), w - fullPad * 2);
            rx = x + fullPad;
        } else {
            const padX = Math.min(S(44), Math.max(S(16), Math.round(w * 0.05)));
            const maxAvail = Math.max(S(120), w - padX * 2);
            rowW = Math.min(maxAvail, this.rowWidthMode === "short" ? S(680) : S(960));
            rx = x + Math.floor((w - rowW) / 2);
        }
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

            // Left action rail: [×] [♥] before the cover for quick editing
            const fav = Favorites.has(it.key);
            const ab = rm.ab;
            const remX = rx + S(6);
            const heartX = remX + ab + S(2);
            const ay = ry + Math.floor((rowH - ab) / 2);
            const heartRect = { x: heartX, y: ay, w: ab, h: ab };
            const removeRect = { x: remX, y: ay, w: ab, h: ab };

            // Cover right after action rail
            const covS = rm.covS;
            const covX = heartX + ab + S(10);
            const covY = ry + Math.floor((rowH - covS) / 2);
            const coverRect = { x: covX, y: covY, w: covS, h: covS };

            if (!isDragged) {
                if (isHover) {
                    Icons.drawClose(gr, remX + ab / 2, ay + ab / 2, rm.closeR, this.hoverAction === "remove" ? c.heartActive : c.iconMuted);
                    Icons.drawHeart(gr, heartX + ab / 2, ay + ab / 2, rm.heartR, fav, (fav || this.hoverAction === "heart") ? c.heartActive : c.iconMuted);
                } else if (fav) {
                    Icons.drawHeart(gr, heartX + ab / 2, ay + ab / 2, rm.restHeartR, true, withAlpha(c.heartActive, 220));
                }

                const img = ArtCache.get(it.handle, Math.max(120, covS * 2), "thumb");
                if (img) {
                    drawCoverFit(gr, img, covX, covY, covS, covS);
                    gr.DrawRect(covX, covY, covS, covS, 1, withAlpha(c.border, 150));
                } else {
                    Icons.drawCoverPlaceholder(gr, covX, covY, covS, covS, rm.covRad);
                }

                // Hover dim + expand-up hint overlay on playing cover
                if (isPlaying && isHover && this.hoverAction === "cover") {
                    gr.FillSolidRect(covX, covY, covS, covS, RGBA(0, 0, 0, 96));
                    Icons.drawChevronUp(gr, covX + covS / 2, covY + covS / 2, Sf(6.8), RGB(255, 255, 255));
                }

                // Right-side metadata: always-visible duration + configurable tag pills + album
                const durStr = formatTime(it.duration);
                const durW = Math.max(S(42), gr.CalcTextWidth(durStr, Theme.fonts.body, true) + S(6));
                const durRight = rx + rowW - S(16);
                const durCol = isPlaying ? c.accentText : c.textMuted;
                gr.GdiDrawText(durStr, Theme.fonts.body, durCol, durRight - durW, ry, durW, rowH, DT_RIGHT | DT_VCENTER | DT_SINGLELINE);

                let rightCursor = durRight - durW - S(16);
                if (it.tagMap) {
                    const tagList = [];
                    for (const key of this.TAG_KEYS) {
                        if (this.isTagEnabled(key) && it.tagMap[key]) {
                            tagList.push(it.tagMap[key]);
                        }
                    }
                    if (tagList.length > 0) {
                        const pillGap = S(7);
                        const pillH = rm.pillH;
                        const pillFont = rm.pillFont || Theme.fonts.small;
                        const pillY = ry + Math.floor((rowH - pillH) / 2);
                        const minTitleRight = covX + covS + S(160);
                        const measured = [];
                        let usedW = 0;
                        for (let t = 0; t < tagList.length; t++) {
                            const label = tagList[t];
                            const pw = Math.max(S(44), gr.CalcTextWidth(label, pillFont, true) + S(16));
                            const extra = measured.length > 0 ? pillGap + pw : pw;
                            if (rightCursor - (usedW + extra) < minTitleRight) break;
                            measured.push({ label, w: pw });
                            usedW += extra;
                        }
                        if (measured.length > 0) {
                            let px = rightCursor - usedW;
                            gr.SetSmoothingMode(4);
                            const pillBg = isPlaying ? withAlpha(c.accent, 28) : c.bgInput;
                            const pillFg = isPlaying ? c.accentText : c.textSecondary;
                            for (const m of measured) {
                                safeFillRoundRect(gr, px, pillY, m.w, pillH, Math.floor(pillH / 2), Math.floor(pillH / 2), pillBg);
                                gr.GdiDrawText(m.label, pillFont, pillFg, px, pillY, m.w, pillH, DT_CENTER | DT_VCENTER | DT_SINGLELINE | DT_NOPREFIX);
                                px += m.w + pillGap;
                            }
                            rightCursor = rightCursor - usedW - S(16);
                        }
                    }
                }

                if (rowW >= S(620) && it.album) {
                    const albumMaxW = Math.min(S(240), Math.round(rowW * 0.28));
                    const albumX = rightCursor - albumMaxW;
                    if (albumX > covX + covS + S(180)) {
                        gr.GdiDrawText(
                            it.album,
                            Theme.fonts.small,
                            isPlaying ? withAlpha(c.accentText, 175) : c.textMuted,
                            albumX, ry, albumMaxW, rowH,
                            DT_RIGHT | DT_VCENTER | DT_SINGLELINE | DT_END_ELLIPSIS | DT_NOPREFIX
                        );
                        rightCursor = albumX - S(20);
                    }
                }

                // Title + Artist
                const tx = covX + covS + S(16);
                const tw = Math.max(S(40), rightCursor - tx);
                gr.GdiDrawText(
                    it.title,
                    isPlaying ? rm.titleBoldFont : rm.titleFont,
                    isPlaying ? c.accentText : c.text,
                    tx, ry + rm.titleY, tw, rm.titleH,
                    DT_LEFT | DT_VCENTER | DT_SINGLELINE | DT_END_ELLIPSIS | DT_NOPREFIX
                );
                gr.GdiDrawText(
                    it.artist || " ",
                    rm.artistFont,
                    isPlaying ? withAlpha(c.accentText, 195) : c.textSecondary,
                    tx, ry + rm.artistY, tw, rm.artistH,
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
            const covS = rm.covS;
            const covX = rx + S(6) + rm.ab + S(2) + rm.ab + S(10);
            const covY = gy + Math.floor((rowH - covS) / 2);
            const img = ArtCache.get(dragItem.handle, Math.max(120, covS * 2), "thumb");
            if (img) drawCoverFit(gr, img, covX, covY, covS, covS);
            else Icons.drawCoverPlaceholder(gr, covX, covY, covS, covS, rm.covRad);
            const ghostTextX = covX + covS + S(16);
            const ghostTextW = Math.max(S(60), rx + rowW - ghostTextX - S(16));
            gr.GdiDrawText(dragItem.title, rm.titleBoldFont, c.text, ghostTextX, gy + rm.titleY, ghostTextW, rm.titleH, DT_LEFT | DT_VCENTER | DT_SINGLELINE | DT_END_ELLIPSIS | DT_NOPREFIX);
            gr.GdiDrawText(dragItem.artist || " ", rm.artistFont, c.textSecondary, ghostTextX, gy + rm.artistY, ghostTextW, rm.artistH, DT_LEFT | DT_VCENTER | DT_SINGLELINE | DT_END_ELLIPSIS | DT_NOPREFIX);
        }

        drawScrollbar(gr, x + w, listY + S(4), listH - S(8), this.scrollY, this.maxScroll);
        gr.PopClip();
    },

    removeItem(plIdx) {
        const ap = plman.ActivePlaylist;
        if (ap < 0 || plIdx < 0 || plIdx >= plman.PlaylistItemCount(ap)) return;
        const removedKey = (this.items[plIdx] && this.items[plIdx].key) ? this.items[plIdx].key : "";
        plman.UndoBackup(ap);
        plman.ClearPlaylistSelection(ap);
        plman.SetPlaylistSelectionSingle(ap, plIdx, true);
        plman.RemovePlaylistSelection(ap, false);
        if (removedKey && typeof Library !== "undefined" && typeof Library.pruneFallbackMissing === "function") {
            Library.pruneFallbackMissing([removedKey]);
        }
        // Rebuild synchronously so rapid consecutive clicks on × never target a stale index.
        this.rebuild();
        if (typeof lastMouseX === "number" && typeof lastMouseY === "number") {
            this.onMouseMove(lastMouseX, lastMouseY);
        }
        window.Repaint();
    },

    drawPlaylistTabs(gr, startX, y, maxRightX, topH) {
        const availW = maxRightX - startX;
        const plCount = plman.PlaylistCount;
        if (availW < S(60) || plCount <= 0) return;

        const c = Theme.c;
        const ap = plman.ActivePlaylist;
        const tabH = S(28);
        const tabY = y + Math.floor((topH - tabH) / 2);
        const gap = S(4);
        const addW = S(26);
        const dropW = S(24);
        const padX = S(12);

        const canClose = plCount > 1;
        const closeW = canClose ? S(18) : 0;
        const closeGap = canClose ? S(2) : 0;
        const allTabs = [];
        let totalTabsW = 0;
        for (let i = 0; i < plCount; i++) {
            const name = plman.GetPlaylistName(i) || `Playlist ${i + 1}`;
            const isAct = (i === ap);
            const font = isAct ? Theme.fonts.smallBold : Theme.fonts.small;
            const tw = Math.min(S(172), Math.max(S(canClose ? 64 : 48), gr.CalcTextWidth(name, font, true) + padX * 2 + closeW));
            allTabs.push({ idx: i, name, isAct, w: tw });
            totalTabsW += tw + (i > 0 ? gap : 0);
        }

        const needOverflow = (totalTabsW + gap + addW > availW);
        const maxTabsW = Math.max(0, availW - addW - gap - (needOverflow ? (dropW + gap) : 0));

        // Pick tabs that fit; always ensure the active tab stays visible when overflowing.
        const visible = [];
        let usedW = 0;
        for (const t of allTabs) {
            const addSpace = visible.length > 0 ? gap : 0;
            if (usedW + addSpace + t.w <= maxTabsW) {
                visible.push(t);
                usedW += addSpace + t.w;
            } else {
                break;
            }
        }
        if (needOverflow && ap >= 0 && ap < allTabs.length && !visible.some(t => t.idx === ap)) {
            const actTab = allTabs[ap];
            while (visible.length > 0) {
                const curSum = visible.reduce((s, t, idx) => s + t.w + (idx > 0 ? gap : 0), 0);
                if (curSum + gap + actTab.w <= maxTabsW) break;
                visible.pop();
            }
            if (visible.length > 0 || actTab.w <= maxTabsW) visible.push(actTab);
        }

        let cx = startX;
        for (const t of visible) {
            const id = `pl_tab_${t.idx}`;
            const closeId = `pl_close_${t.idx}`;
            const isCloseHover = (this.hoverTopId === closeId);
            const isHover = (this.hoverTopId === id || isCloseHover);
            const closeX = cx + t.w - closeW - S(4);
            const closeY = tabY + Math.floor((tabH - closeW) / 2);

            // Push close button BEFORE tab rect so hover/click always prioritizes ×.
            if (canClose) {
                this.topButtons.push({ id: closeId, x: closeX, y: closeY, w: closeW, h: closeW, plIdx: t.idx, tip: T("plDelete") });
            }
            const rect = { id, x: cx, y: tabY, w: t.w, h: tabH, plIdx: t.idx, tip: `${t.name} (${plman.PlaylistItemCount(t.idx)})` };
            this.topButtons.push(rect);
            this.plTabs.push({ idx: t.idx, x: cx, y: tabY, w: t.w, h: tabH, name: t.name });

            if (isHover && !t.isAct) {
                gr.SetSmoothingMode(4);
                safeFillRoundRect(gr, cx, tabY, t.w, tabH, S(6), S(6), c.bgHover);
            }
            const font = t.isAct ? Theme.fonts.smallBold : Theme.fonts.small;
            const col = t.isAct ? c.text : (isHover ? c.text : c.textMuted);
            const textRightReserve = canClose ? (closeW + closeGap + S(6)) : S(8);
            const textW = Math.max(S(20), t.w - S(10) - textRightReserve);
            gr.GdiDrawText(t.name, font, col, cx + S(10), tabY, textW, tabH, (canClose ? DT_LEFT : DT_CENTER) | DT_VCENTER | DT_SINGLELINE | DT_END_ELLIPSIS | DT_NOPREFIX);
            if (canClose && (t.isAct || isHover)) {
                if (isCloseHover) {
                    gr.SetSmoothingMode(4);
                    safeFillRoundRect(gr, closeX, closeY, closeW, closeW, Math.floor(closeW / 2), Math.floor(closeW / 2), withAlpha(c.danger, 26));
                }
                Icons.drawClose(gr, closeX + closeW / 2, closeY + closeW / 2, Sf(3.6), isCloseHover ? c.danger : c.textMuted);
            }
            if (t.isAct) {
                const uw = Math.max(S(16), Math.min(textW, S(28)));
                const ux = canClose ? (cx + S(10) + Math.round((textW - uw) / 2)) : (cx + Math.round((t.w - uw) / 2));
                gr.SetSmoothingMode(4);
                safeFillRoundRect(gr, ux, tabY + tabH - S(1), uw, S(2.5), S(1.2), S(1.2), c.accent);
            }
            cx += t.w + gap;
        }

        // "+" button to create a new playlist
        const addBtn = { id: "pl_add", x: cx, y: tabY, w: addW, h: tabH, tip: T("menuNewPlaylist") };
        this.topButtons.push(addBtn);
        if (this.hoverTopId === "pl_add") {
            gr.SetSmoothingMode(4);
            safeFillRoundRect(gr, addBtn.x, addBtn.y, addBtn.w, addBtn.h, S(6), S(6), c.bgHover);
        }
        Icons.drawPlus(gr, addBtn.x + addBtn.w / 2, addBtn.y + addBtn.h / 2, Sf(5), this.hoverTopId === "pl_add" ? c.accent : c.iconMuted);
        cx += addW + gap;

        // Overflow "▾" button listing all playlists in a scrollable menu
        if (needOverflow) {
            const moreBtn = { id: "pl_more", x: cx, y: tabY, w: dropW, h: tabH, tip: T("plAllPlaylists") };
            this.topButtons.push(moreBtn);
            if (this.hoverTopId === "pl_more") {
                gr.SetSmoothingMode(4);
                safeFillRoundRect(gr, moreBtn.x, moreBtn.y, moreBtn.w, moreBtn.h, S(6), S(6), c.bgHover);
            }
            Icons.drawChevronDown(gr, moreBtn.x + moreBtn.w / 2, moreBtn.y + moreBtn.h / 2, Sf(4.6), this.hoverTopId === "pl_more" ? c.accent : c.iconMuted);
        }
    },

    openAllPlaylistsMenu(x, y) {
        const ap = plman.ActivePlaylist;
        const items = [];
        for (let i = 0; i < plman.PlaylistCount; i++) {
            const idx = i;
            items.push({
                label: plman.GetPlaylistName(i) || `Playlist ${i + 1}`,
                checked: (i === ap),
                badge: String(plman.PlaylistItemCount(i)),
                badgePill: true,
                onClick: () => {
                    plman.ActivePlaylist = idx;
                    this.scrollY = 0;
                    this.rebuild();
                    window.Repaint();
                }
            });
        }
        items.push(
            { separator: true },
            {
                label: T("menuNewPlaylist"),
                icon: "plus",
                onClick: () => { this.createNewPlaylist(); }
            }
        );
        ContextMenu.open(x, y, items, { minW: 210 });
    },

    createNewPlaylist() {
        const np = plman.CreatePlaylist(plman.PlaylistCount, `Playlist ${plman.PlaylistCount + 1}`);
        if (np >= 0) {
            plman.ActivePlaylist = np;
            this.scrollY = 0;
            this.rebuild();
            window.Repaint();
        }
    },

    renamePlaylist(idx) {
        if (idx < 0 || idx >= plman.PlaylistCount) return;
        const cur = plman.GetPlaylistName(idx) || `Playlist ${idx + 1}`;
        try {
            const next = utils.InputBox(window.ID, T("plRenamePrompt"), T("plRename"), cur, true);
            const trimmed = (next || "").trim();
            if (trimmed && trimmed !== cur) {
                plman.RenamePlaylist(idx, trimmed);
                window.Repaint();
            }
        } catch (e) {}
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

        // Top controls & playlist tabs
        for (const b of this.topButtons) {
            if (pointInRect(x, y, b)) {
                if (b.id.indexOf("pl_close_") === 0) {
                    if (plman.PlaylistCount > 1) {
                        try {
                            const removedKeys = [];
                            if (typeof Library !== "undefined" && Library.usingPlaylistFallback) {
                                const plItems = plman.GetPlaylistItems(b.plIdx);
                                for (let k = 0; k < plItems.Count; k++) removedKeys.push(trackKeyOf(plItems[k]));
                            }
                            plman.RemovePlaylistSwitch(b.plIdx);
                            // Clear stale tab hitboxes immediately so rapid clicks cannot delete the adjacent playlist.
                            this.topButtons = this.topButtons.filter(tb => tb.id.indexOf("pl_close_") !== 0 && tb.id.indexOf("pl_tab_") !== 0);
                            if (removedKeys.length > 0) Library.pruneFallbackMissing(removedKeys);
                            this.scrollY = 0;
                            this.rebuild();
                            if (typeof lastMouseX === "number" && typeof lastMouseY === "number") {
                                this.onMouseMove(lastMouseX, lastMouseY);
                            }
                            window.Repaint();
                        } catch (e) {}
                    }
                    return true;
                }
                if (b.id.indexOf("pl_tab_") === 0) {
                    plman.ActivePlaylist = b.plIdx;
                    this.scrollY = 0;
                    this.rebuild();
                    window.Repaint();
                    return true;
                }
                switch (b.id) {
                    case "pl_add": this.createNewPlaylist(); return true;
                    case "pl_more": this.openAllPlaylistsMenu(b.x, b.y + b.h + S(4)); return true;
                    case "expand": Sidebar.setCollapsed(false); break;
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
        // Right-click a playlist tab to create, rename, or delete it
        if (pointInRect(x, y, this.topRect)) {
            for (const t of this.plTabs) {
                if (!pointInRect(x, y, t)) continue;
                const canDelete = plman.PlaylistCount > 1;
                ContextMenu.open(x, y, [
                    { label: T("menuNewPlaylist"), icon: "plus", onClick: () => this.createNewPlaylist() },
                    { label: T("plRename"), icon: "sliders", onClick: () => this.renamePlaylist(t.idx) },
                    { separator: true },
                    {
                        label: T("plDelete"),
                        icon: "trash",
                        danger: true,
                        disabled: !canDelete,
                        onClick: () => {
                            try {
                                const removedKeys = [];
                                if (typeof Library !== "undefined" && Library.usingPlaylistFallback) {
                                    const plItems = plman.GetPlaylistItems(t.idx);
                                    for (let k = 0; k < plItems.Count; k++) removedKeys.push(trackKeyOf(plItems[k]));
                                }
                                plman.RemovePlaylistSwitch(t.idx);
                                this.topButtons = this.topButtons.filter(tb => tb.id.indexOf("pl_close_") !== 0 && tb.id.indexOf("pl_tab_") !== 0);
                                if (removedKeys.length > 0) Library.pruneFallbackMissing(removedKeys);
                                this.scrollY = 0;
                                this.rebuild();
                                window.Repaint();
                            } catch (e) {}
                        }
                    }
                ]);
                return true;
            }
            return false;
        }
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
                const rowH = this.getRowMetrics().rowH;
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
        this.scrollY = Math.max(0, Math.min(this.maxScroll, this.scrollY - step * this.getRowMetrics().rowH));
        this.onMouseMove(x, y);
        return true;
    }
};
