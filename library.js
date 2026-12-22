"use strict";

/**
 * Zeotrope data layer:
 * - Compiled TitleFormat cache
 * - Favorites (persistent heart set keyed by RawPath|SubSong)
 * - Multi-resolution ArtCache + StackBlur ambient backdrop cache
 * - Folder-grouped Library (folders sorted A-Z on top, single tracks below)
 * - Lyrics loader (.lrc / .txt sidecars + embedded tags with auto charset)
 */

const TF = {
    artist: fb.TitleFormat("[%artist%]"),
    albumArtist: fb.TitleFormat("[%album artist%]"),
    album: fb.TitleFormat("[%album%]"),
    title: fb.TitleFormat("[%title%]"),
    trackNo: fb.TitleFormat("[%tracknumber%]"),
    discNo: fb.TitleFormat("[%discnumber%]"),
    year: fb.TitleFormat("[%date%]"),
    genre: fb.TitleFormat("[%genre%]"),
    codec: fb.TitleFormat("[%codec%]"),
    sampleRate: fb.TitleFormat("[%samplerate%]"),
    bits: fb.TitleFormat("[%__bitspersample%]"),
    bitrate: fb.TitleFormat("[%bitrate%]"),
    channels: fb.TitleFormat("[%channels%]"),
    encoding: fb.TitleFormat("[%__encoding%]"),
    codecProfile: fb.TitleFormat("[%__codec_profile%]"),
    fileSize: fb.TitleFormat("[%filesize_natural%]"),
    lyrics: fb.TitleFormat("[%lyrics%]"),
    unsyncedLyrics: fb.TitleFormat("[%unsynced lyrics%]")
};

// ---------------------------------------------------------------------------
// Favorites (persisted in panel properties, no external plugins required)
// ---------------------------------------------------------------------------

const Favorites = {
    keys: new Set(),

    init() {
        this.keys.clear();
        try {
            const raw = window.GetProperty("Zeotrope.Favorites", "[]");
            const arr = JSON.parse(raw);
            if (Array.isArray(arr)) {
                for (const k of arr) {
                    if (typeof k === "string" && k) this.keys.add(k);
                }
            }
        } catch (e) {}
    },

    save() {
        try {
            window.SetProperty("Zeotrope.Favorites", JSON.stringify(Array.from(this.keys)));
        } catch (e) {}
    },

    has(handleOrKey) {
        const k = typeof handleOrKey === "string" ? handleOrKey : trackKeyOf(handleOrKey);
        return !!k && this.keys.has(k);
    },

    toggle(handleOrKey) {
        const k = typeof handleOrKey === "string" ? handleOrKey : trackKeyOf(handleOrKey);
        if (!k) return false;
        let next = false;
        if (this.keys.has(k)) {
            this.keys.delete(k);
            next = false;
        } else {
            this.keys.add(k);
            next = true;
        }
        this.save();
        return next;
    },

    hasAll(tracks) {
        if (!tracks || tracks.length === 0) return false;
        for (const t of tracks) {
            if (!this.keys.has(t.key)) return false;
        }
        return true;
    },

    toggleMany(tracks) {
        if (!tracks || tracks.length === 0) return false;
        const allFav = this.hasAll(tracks);
        if (allFav) {
            for (const t of tracks) this.keys.delete(t.key);
        } else {
            for (const t of tracks) this.keys.add(t.key);
        }
        this.save();
        return !allFav;
    }
};

// ---------------------------------------------------------------------------
// Multi-resolution ArtCache + StackBlur ambient backdrop cache
// ---------------------------------------------------------------------------

const ArtCache = {
    map: new Map(),      // cacheKey -> { img, reqSize, wasDownscaled }
    blurMap: new Map(),  // rawKey -> blurred GdiBitmap
    pending: new Set(),
    handleReqs: new Map(), // rawHandleKey -> Array<{ key, size }>
    maxEntries: 240,
    maxPixels: 32000000,
    totalPixels: 0,

    pixelCount(image) {
        if (!image) return 0;
        return Math.max(0, image.Width * image.Height);
    },

    /** Fetch cover art for a handle at the requested max dimension (tier: "thumb" | "full"). */
    get(handle, size, tier) {
        if (!handle) return null;
        const hKey = trackKeyOf(handle);
        const t = tier || (size >= 400 ? "full" : "thumb");
        const key = hKey + "@" + t;
        const reqSize = Math.max(64, Math.round(size || 160));

        if (this.map.has(key)) {
            const entry = this.map.get(key);
            if (!entry.img || entry.reqSize >= reqSize || !entry.wasDownscaled) {
                this.map.delete(key);
                this.map.set(key, entry);
                return entry.img;
            }
        }
        if (this.pending.has(key)) {
            return this.map.has(key) ? this.map.get(key).img : null;
        }

        const req = { key, size: reqSize, hKey, tier: t };
        this.pending.add(key);

        const queued = this.handleReqs.get(hKey);
        if (queued) {
            queued.push(req);
            return this.map.has(key) ? this.map.get(key).img : null;
        }

        this.handleReqs.set(hKey, [req]);
        try {
            utils.GetAlbumArtAsync(window.ID, handle, 0, false, false, false);
        } catch (e) {
            this.pending.delete(key);
            this.handleReqs.delete(hKey);
        }
        return this.map.has(key) ? this.map.get(key).img : null;
    },

    /** Get a soft StackBlur ambient backdrop generated from the cached cover. */
    getBlur(handle) {
        if (!handle) return null;
        const hKey = trackKeyOf(handle);
        if (this.blurMap.has(hKey)) {
            return this.blurMap.get(hKey);
        }
        const src = this.get(handle, 128, "thumb");
        if (!src) return null;
        try {
            const small = src.Resize(96, 96, 7);
            small.StackBlur(18);
            this.blurMap.set(hKey, small);
            if (this.blurMap.size > 24) {
                const oldest = this.blurMap.keys().next().value;
                this.blurMap.delete(oldest);
            }
            return small;
        } catch (e) {
            this.blurMap.set(hKey, null);
            return null;
        }
    },

    onDone(handle, artId, image) {
        if (!handle) return false;
        const hKey = trackKeyOf(handle);
        const reqs = this.handleReqs.get(hKey);
        if (!reqs) return false;
        this.handleReqs.delete(hKey);

        for (const req of reqs) {
            this.pending.delete(req.key);
            let resized = null;
            let wasDownscaled = false;
            if (image) {
                try {
                    const iw = image.Width;
                    const ih = image.Height;
                    const maxDim = Math.max(iw, ih);
                    if (maxDim > req.size && iw > 0 && ih > 0) {
                        const scale = req.size / maxDim;
                        resized = image.Resize(
                            Math.max(1, Math.round(iw * scale)),
                            Math.max(1, Math.round(ih * scale)),
                            7
                        );
                        wasDownscaled = true;
                    } else {
                        resized = image;
                    }
                } catch (e) {
                    resized = image;
                }
            }
            this.put(req.key, { img: resized, reqSize: req.size, wasDownscaled });
        }
        // Invalidate cached blur if a fresh cover arrived.
        this.blurMap.delete(hKey);
        return true;
    },

    put(key, entry) {
        if (this.map.has(key)) {
            this.totalPixels -= this.pixelCount(this.map.get(key).img);
            this.map.delete(key);
        }
        this.map.set(key, entry);
        this.totalPixels += this.pixelCount(entry.img);

        while ((this.map.size > this.maxEntries || this.totalPixels > this.maxPixels) && this.map.size > 1) {
            const oldestKey = this.map.keys().next().value;
            this.totalPixels -= this.pixelCount(this.map.get(oldestKey).img);
            this.map.delete(oldestKey);
        }
    },

    clear() {
        this.map.clear();
        this.blurMap.clear();
        this.pending.clear();
        this.handleReqs.clear();
        this.totalPixels = 0;
    }
};

// ---------------------------------------------------------------------------
// Lyrics Engine (.lrc / .txt sidecar files + embedded tags)
// ---------------------------------------------------------------------------

const Lyrics = {
    cache: new Map(), // trackKey -> { lines: [{ time, text }], synced: bool }

    stripExt(path) {
        return path.replace(/\.[^.\\\/]+$/, "");
    },

    parseLrc(raw) {
        if (!raw || typeof raw !== "string") return { lines: [], synced: false };
        const text = raw.replace(/\r\n/g, "\n").replace(/\r/g, "\n");
        let offsetMs = 0;
        const offsetMatch = text.match(/\[offset:\s*([+-]?\d+)\s*\]/i);
        if (offsetMatch) offsetMs = parseInt(offsetMatch[1], 10) || 0;

        const rawLines = text.split("\n");
        const timed = [];
        const plain = [];
        const timeRe = /\[(\d{1,3}):(\d{1,2})(?:[.:](\d{1,3}))?\]/g;
        const metaRe = /^\s*\[(?:ar|ti|al|by|offset|re|ve|length):/i;

        for (const line of rawLines) {
            if (!line.trim()) continue;
            if (metaRe.test(line)) continue;
            timeRe.lastIndex = 0;
            const stamps = [];
            let m;
            while ((m = timeRe.exec(line)) !== null) {
                const mins = parseInt(m[1], 10) || 0;
                const secs = parseInt(m[2], 10) || 0;
                const fracStr = m[3] || "0";
                const frac = parseInt(fracStr, 10) / Math.pow(10, fracStr.length);
                const t = mins * 60 + secs + frac - offsetMs / 1000;
                stamps.push(Math.max(0, t));
            }
            const lyricText = line.replace(timeRe, "").trim();
            if (stamps.length > 0) {
                for (const st of stamps) {
                    timed.push({ time: st, text: lyricText });
                }
            } else {
                const cleaned = line.trim();
                if (cleaned) plain.push({ time: -1, text: cleaned });
            }
        }

        if (timed.length > 0) {
            timed.sort((a, b) => a.time - b.time);
            // Drop trailing empty lines; keep blank instrumental lines only if useful.
            const filtered = timed.filter(l => l.text.length > 0);
            return { lines: filtered.length > 0 ? filtered : timed, synced: true };
        }
        return { lines: plain, synced: false };
    },

    get(handle) {
        if (!handle) return { lines: [], synced: false };
        const key = trackKeyOf(handle);
        if (this.cache.has(key)) return this.cache.get(key);

        let raw = "";
        const rawPath = handle.RawPath || "";
        const p = handle.Path || "";
        const isCueTrack = (handle.SubSong > 0) || /\.cue$/i.test(p) || /\.cue$/i.test(rawPath);

        const readEmbedded = () => {
            try {
                const t1 = TF.lyrics.EvalWithMetadb(handle);
                if (t1 && t1.trim()) return t1;
                const t2 = TF.unsyncedLyrics.EvalWithMetadb(handle);
                if (t2 && t2.trim()) return t2;
            } catch (e) {}
            return "";
        };

        const readSidecar = () => {
            if (!p || /^https?:\/\//i.test(p)) return "";
            const base = this.stripExt(p);
            const candidates = [base + ".lrc", base + ".LRC", base + ".txt"];
            for (const cand of candidates) {
                try {
                    if (utils.FileExists(cand)) {
                        const txt = utils.ReadTextFile(cand, 0);
                        if (txt && txt.trim()) return txt;
                    }
                } catch (e) {}
            }
            return "";
        };

        // For CUE split tracks, prefer embedded tags and skip album-wide sidecar .lrc files.
        if (isCueTrack) {
            raw = readEmbedded();
        } else {
            raw = readSidecar() || readEmbedded();
        }

        const parsed = this.parseLrc(raw);
        this.cache.set(key, parsed);
        if (this.cache.size > 60) {
            const oldest = this.cache.keys().next().value;
            this.cache.delete(oldest);
        }
        return parsed;
    },

    /** Returns { start, end } covering all lines sharing the active timestamp (supports bilingual lyrics). */
    getActiveRange(lyricsObj, playbackTime) {
        if (!lyricsObj || !lyricsObj.synced || !lyricsObj.lines.length) {
            return { start: -1, end: -1 };
        }
        const lines = lyricsObj.lines;
        let end = -1;
        for (let i = 0; i < lines.length; i++) {
            if (lines[i].time <= playbackTime + 0.12) end = i;
            else break;
        }
        if (end < 0) return { start: -1, end: -1 };
        const t = lines[end].time;
        let start = end;
        while (start > 0 && Math.abs(lines[start - 1].time - t) < 0.06) {
            start--;
        }
        return { start, end };
    },

    getActiveIndex(lyricsObj, playbackTime) {
        return this.getActiveRange(lyricsObj, playbackTime).start;
    },

    clear() {
        this.cache.clear();
    }
};

// ---------------------------------------------------------------------------
// Folder-grouped Library
//   - Folders (dirs with >= 2 tracks) appear first, sorted A-Z
//   - Single tracks (dirs with exactly 1 track) appear below without a folder
//   - Playing track's folder auto-expands downward in place; others collapsed
// ---------------------------------------------------------------------------

function extractDirAndName(handle) {
    const p = (handle && (handle.Path || handle.RawPath)) || "";
    if (/^https?:\/\//i.test(p)) {
        return { dir: "__stream__", name: "Streams" };
    }
    const clean = p.replace(/^file:\/\//i, "").replace(/\//g, "\\");
    const lastSlash = clean.lastIndexOf("\\");
    if (lastSlash <= 0) return { dir: "__root__", name: "Music" };
    const dir = clean.slice(0, lastSlash);
    const segSlash = dir.lastIndexOf("\\");
    const name = segSlash >= 0 ? dir.slice(segSlash + 1) : dir;
    return { dir: dir.toLowerCase(), rawDir: dir, name: name || dir };
}

const Library = {
    allTracks: [],
    folders: [],         // [{ dir, name, tracks: [...] }] sorted A-Z
    singles: [],         // [{ key, handle, title, artist, album, duration, dir }] sorted A-Z
    filteredFolders: [],
    filteredSingles: [],
    searchQuery: "",
    playingDir: "",
    // Manual expand/collapse overrides keyed by dir
    expandedOverrides: new Map(),
    favExpanded: false,
    // Keeps tracks alive across replacePlaylistWithTracks() and ordinary rebuilds in empty-library fallback mode
    fallbackPool: new Map(),
    usingPlaylistFallback: false,
    // Tracks explicitly removed from Zeotrope view when backed by foobar2000 Media Library (never deletes disk files)
    hiddenKeys: new Set(),

    initHidden() {
        this.hiddenKeys.clear();
        try {
            const raw = window.GetProperty("Zeotrope.HiddenKeys", "[]");
            const arr = JSON.parse(raw);
            if (Array.isArray(arr)) {
                for (const k of arr) {
                    if (typeof k === "string" && k) this.hiddenKeys.add(k);
                }
            }
        } catch (e) {}
        this.favExpanded = !!window.GetProperty("Zeotrope.FavExpanded", false);
    },

    isFavoritesExpanded() {
        if (this.searchQuery && this.searchQuery.trim().length > 0) return true;
        return this.favExpanded;
    },

    toggleFavoritesExpanded() {
        this.favExpanded = !this.favExpanded;
        window.SetProperty("Zeotrope.FavExpanded", this.favExpanded);
    },

    /**
     * Collect favorited folders (all tracks hearted) and favorited individual tracks
     * (singles or hearted tracks inside partially-hearted folders).
     */
    getFavoritesView() {
        const q = (this.searchQuery || "").trim().toLowerCase();
        const favFolders = [];
        const favTracks = [];
        const allTracks = [];
        const seenKeys = new Set();

        for (const f of this.folders) {
            if (Favorites.hasAll(f.tracks)) {
                for (const t of f.tracks) {
                    if (!seenKeys.has(t.key)) { seenKeys.add(t.key); allTracks.push(t); }
                }
                if (!q || f.name.toLowerCase().indexOf(q) !== -1 || f.tracks.some(t => t.searchText.indexOf(q) !== -1)) {
                    favFolders.push(f);
                }
            } else {
                for (const t of f.tracks) {
                    if (Favorites.has(t.key)) {
                        if (!seenKeys.has(t.key)) { seenKeys.add(t.key); allTracks.push(t); }
                        if (!q || t.searchText.indexOf(q) !== -1) favTracks.push(t);
                    }
                }
            }
        }
        for (const t of this.singles) {
            if (Favorites.has(t.key)) {
                if (!seenKeys.has(t.key)) { seenKeys.add(t.key); allTracks.push(t); }
                if (!q || t.searchText.indexOf(q) !== -1) favTracks.push(t);
            }
        }
        return { favFolders, favTracks, allTracks, totalCount: allTracks.length };
    },

    saveHidden() {
        try {
            window.SetProperty("Zeotrope.HiddenKeys", JSON.stringify(Array.from(this.hiddenKeys)));
        } catch (e) {}
    },

    restoreHidden() {
        if (this.hiddenKeys.size === 0) return;
        this.hiddenKeys.clear();
        this.saveHidden();
        this.rebuild(true);
    },

    /**
     * Safely remove tracks from Zeotrope without touching disk files:
     * - Removes matching items from all playlists (undoable per playlist).
     * - In Media Library mode, also adds them to hiddenKeys so they disappear from the sidebar immediately.
     */
    removeTracksFromLibrary(tracks) {
        if (!tracks || tracks.length === 0) return;
        const targetKeys = new Set();
        for (const t of tracks) {
            const k = t.key || trackKeyOf(t.handle || t);
            if (k) targetKeys.add(k);
        }
        if (targetKeys.size === 0) return;

        for (let p = 0; p < plman.PlaylistCount; p++) {
            let items = null;
            try { items = plman.GetPlaylistItems(p); } catch (e) { continue; }
            let hasMatch = false;
            for (let i = 0; i < items.Count; i++) {
                if (targetKeys.has(trackKeyOf(items[i]))) { hasMatch = true; break; }
            }
            if (!hasMatch) continue;
            try {
                plman.UndoBackup(p);
                plman.ClearPlaylistSelection(p);
                for (let i = 0; i < items.Count; i++) {
                    if (targetKeys.has(trackKeyOf(items[i]))) {
                        plman.SetPlaylistSelectionSingle(p, i, true);
                    }
                }
                plman.RemovePlaylistSelection(p, false);
            } catch (e) {}
        }

        if (!this.usingPlaylistFallback) {
            for (const k of targetKeys) this.hiddenKeys.add(k);
            this.saveHidden();
        }
        let favChanged = false;
        for (const k of targetKeys) {
            this.fallbackPool.delete(k);
            // Only drop Favorites when tracks are actually removed in fallback mode.
            // In Media Library mode, preserve Favorites so Restore Hidden restores hearts too.
            if (this.usingPlaylistFallback && Favorites.keys.delete(k)) {
                favChanged = true;
            }
        }
        if (favChanged) Favorites.save();
        this.rebuild(false);
    },

    /**
     * In empty-library fallback mode, drop explicitly removed keys from fallbackPool
     * only if they no longer exist in any remaining playlist (never called on replacePlaylist).
     */
    pruneFallbackMissing(removedKeys) {
        if (!this.usingPlaylistFallback || !removedKeys || removedKeys.length === 0) return;
        const stillPresent = new Set();
        for (let p = 0; p < plman.PlaylistCount; p++) {
            let items = null;
            try { items = plman.GetPlaylistItems(p); } catch (e) { continue; }
            for (let i = 0; i < items.Count; i++) {
                stillPresent.add(trackKeyOf(items[i]));
            }
        }
        let changed = false;
        for (const k of removedKeys) {
            if (k && !stillPresent.has(k) && this.fallbackPool.delete(k)) {
                changed = true;
            }
        }
        if (changed) this.rebuild(false);
    },

    collectHandles(forceFresh) {
        this.usingPlaylistFallback = false;
        let lib = null;
        try {
            lib = fb.GetLibraryItems();
        } catch (e) {
            lib = null;
        }
        if (lib && lib.Count > 0) {
            this.fallbackPool.clear();
            return lib;
        }

        // Fallback when Media Library is empty: accumulate live tracks from all playlists.
        // Keep fallbackPool across replacePlaylistWithTracks() and normal rebuilds so playing
        // one folder never wipes other folders from the sidebar after a timeout. Only explicit
        // refresh (forceFresh) or removeTracksFromLibrary() removes entries from fallbackPool.
        this.usingPlaylistFallback = true;
        if (forceFresh) {
            this.fallbackPool.clear();
        }
        const plCount = plman.PlaylistCount;
        for (let p = 0; p < plCount; p++) {
            let items = null;
            try { items = plman.GetPlaylistItems(p); } catch (e) { continue; }
            for (let i = 0; i < items.Count; i++) {
                const h = items[i];
                const k = trackKeyOf(h);
                if (k && !this.fallbackPool.has(k)) {
                    this.fallbackPool.set(k, h);
                }
            }
        }
        const combined = fb.CreateHandleList();
        for (const h of this.fallbackPool.values()) {
            combined.Add(h);
        }
        return combined;
    },

    rebuild(forceFresh) {
        const handles = this.collectHandles(!!forceFresh);
        this.allTracks = [];
        this.folders = [];
        this.singles = [];

        if (!handles || handles.Count === 0) {
            this.applyFilter();
            return;
        }

        const count = handles.Count;
        const titlesArr = TF.title.EvalWithMetadbs(handles);
        const artistsArr = TF.artist.EvalWithMetadbs(handles);
        const albumsArr = TF.album.EvalWithMetadbs(handles);
        const trackNosArr = TF.trackNo.EvalWithMetadbs(handles);
        const discNosArr = TF.discNo.EvalWithMetadbs(handles);

        const byDir = new Map();
        for (let i = 0; i < count; i++) {
            const h = handles[i];
            const k = trackKeyOf(h);
            if (!this.usingPlaylistFallback && this.hiddenKeys.has(k)) continue;
            const info = extractDirAndName(h);
            const fallbackTitle = (h.Path || h.RawPath || "").replace(/^.*[\\\/]/, "").replace(/\.[^.]+$/, "");
            const title = (titlesArr[i] || fallbackTitle || "Unknown").trim();
            const artist = (artistsArr[i] || "").trim();
            const album = (albumsArr[i] || "").trim();
            const trackNo = parseInt(trackNosArr[i], 10) || 0;
            const discNo = parseInt(discNosArr[i], 10) || 1;
            const track = {
                key: k,
                handle: h,
                title,
                artist,
                album,
                trackNo,
                discNo,
                duration: h.Length > 0 ? h.Length : 0,
                dir: info.dir,
                folderName: info.name,
                searchText: (info.name + " " + title + " " + artist + " " + album).toLowerCase()
            };
            this.allTracks.push(track);

            let group = byDir.get(info.dir);
            if (!group) {
                group = { dir: info.dir, name: info.name, tracks: [] };
                byDir.set(info.dir, group);
            }
            group.tracks.push(track);
        }

        for (const group of byDir.values()) {
            if (group.tracks.length === 1) {
                this.singles.push(group.tracks[0]);
            } else {
                group.tracks.sort((a, b) => {
                    if (a.discNo !== b.discNo) return a.discNo - b.discNo;
                    if (a.trackNo && b.trackNo && a.trackNo !== b.trackNo) return a.trackNo - b.trackNo;
                    return a.title.localeCompare(b.title);
                });
                this.folders.push(group);
            }
        }

        this.folders.sort((a, b) => a.name.localeCompare(b.name));
        this.singles.sort((a, b) => a.title.localeCompare(b.title));
        this.applyFilter();
    },

    updatePlayingDir(handle) {
        this.playingDir = handle ? extractDirAndName(handle).dir : "";
    },

    isFolderExpanded(dir) {
        if (this.searchQuery && this.searchQuery.trim().length > 0) return true;
        return !!this.expandedOverrides.get(dir);
    },

    toggleFolderExpanded(dir) {
        const cur = this.isFolderExpanded(dir);
        this.expandedOverrides.set(dir, !cur);
    },

    setSearch(q) {
        const clean = q || "";
        if (this.searchQuery !== clean) {
            this.searchQuery = clean;
            this.applyFilter();
        }
    },

    applyFilter() {
        const q = (this.searchQuery || "").trim().toLowerCase();
        if (!q) {
            this.filteredFolders = this.folders;
            this.filteredSingles = this.singles;
            return;
        }
        this.filteredFolders = [];
        for (const f of this.folders) {
            if (f.name.toLowerCase().indexOf(q) !== -1) {
                this.filteredFolders.push({ dir: f.dir, name: f.name, tracks: f.tracks, fullTracks: f.tracks });
            } else {
                const matched = f.tracks.filter(t => t.searchText.indexOf(q) !== -1);
                if (matched.length > 0) {
                    // Preserve fullTracks so folder/child play, replace, append, and favorite never operate on a partial subset.
                    this.filteredFolders.push({ dir: f.dir, name: f.name, tracks: matched, fullTracks: f.tracks });
                }
            }
        }
        this.filteredSingles = this.singles.filter(t => t.searchText.indexOf(q) !== -1);
    },

    ensureActivePlaylist() {
        let ap = plman.ActivePlaylist;
        if (ap < 0 || ap >= plman.PlaylistCount) {
            ap = plman.CreatePlaylist(plman.PlaylistCount, "Playlist");
            if (ap >= 0) plman.ActivePlaylist = ap;
        }
        return ap;
    },

    replacePlaylistWithTracks(tracks, playIndex) {
        if (!tracks || tracks.length === 0) return;
        const ap = this.ensureActivePlaylist();
        if (ap < 0) return;
        const list = fb.CreateHandleList();
        for (const t of tracks) list.Add(t.handle || t);
        try {
            plman.UndoBackup(ap);
            plman.ClearPlaylist(ap);
            plman.InsertPlaylistItems(ap, 0, list, false);
            plman.ActivePlaylist = ap;
            const start = (playIndex !== undefined && playIndex >= 0 && playIndex < tracks.length) ? playIndex : 0;
            plman.ExecutePlaylistDefaultAction(ap, start);
        } catch (e) {}
    },

    appendTracksToPlaylist(tracks) {
        if (!tracks || tracks.length === 0) return 0;
        const ap = this.ensureActivePlaylist();
        if (ap < 0) return 0;
        const existing = plman.GetPlaylistItems(ap);
        const existingKeys = new Set();
        for (let i = 0; i < existing.Count; i++) existingKeys.add(trackKeyOf(existing[i]));

        const list = fb.CreateHandleList();
        for (const t of tracks) {
            const h = t.handle || t;
            const k = trackKeyOf(h);
            if (!existingKeys.has(k)) {
                existingKeys.add(k);
                list.Add(h);
            }
        }
        if (list.Count > 0) {
            plman.UndoBackup(ap);
            plman.InsertPlaylistItems(ap, plman.PlaylistItemCount(ap), list, false);
        }
        return list.Count;
    },

    playSingleOrInPlaylist(trackObj) {
        if (!trackObj || !trackObj.handle) return;
        const ap = this.ensureActivePlaylist();
        if (ap < 0) return;
        const items = plman.GetPlaylistItems(ap);
        const targetKey = trackKeyOf(trackObj.handle);
        for (let i = 0; i < items.Count; i++) {
            if (trackKeyOf(items[i]) === targetKey) {
                plman.ExecutePlaylistDefaultAction(ap, i);
                return;
            }
        }
        // Not currently in active playlist: append and play it right away
        const pos = plman.PlaylistItemCount(ap);
        plman.UndoBackup(ap);
        plman.InsertPlaylistItems(ap, pos, fb.CreateHandleList(trackObj.handle), false);
        plman.ExecutePlaylistDefaultAction(ap, pos);
    }
};
