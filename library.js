"use strict";

/**
 * Library index, asynchronous cover cache, and library browsing helpers.
 *
 * Tracks are grouped into artists and albums for the cover grid. Filtering and
 * sorting publish new arrays without changing the source lists. If the Media
 * Library is empty, or sourceMode is "playlist", the active playlist is used.
 */

// Title Format objects are reused because compiling them is relatively expensive.
const TF = {
    artist: fb.TitleFormat("[%album artist%]"),
    trackArtist: fb.TitleFormat("[%artist%]"),
    album: fb.TitleFormat("[%album%]"),
    title: fb.TitleFormat("[%title%]"),
    year: fb.TitleFormat("[%date%]"),
    genre: fb.TitleFormat("[%genre%]"),
    trackNo: fb.TitleFormat("[%tracknumber%]"),
    discNo: fb.TitleFormat("[%discnumber%]"),
    rating: fb.TitleFormat("[%rating%]"),
    codec: fb.TitleFormat("[%codec%]"),
    samplerate: fb.TitleFormat("[%samplerate%]"),
    bitrate: fb.TitleFormat("[%bitrate%]"),
    channels: fb.TitleFormat("[%channels%]"),
    filesize: fb.TitleFormat("[%filesize%]")
};

/**
 * Fixed-size asynchronous album-art cache.
 *
 * get() returns the decoded bitmap when cached and otherwise starts a request.
 * onDone() is called from main.js with the result. Handles are tracked by
 * RawPath|SubSong because the async callback does not return the request key.
 */
const ArtCache = {
    map: new Map(),
    pending: new Set(),
    handleReqs: new Map(),
    maxEntries: 260,
    maxPixels: 16000000,
    totalPixels: 0,

    pixelCount(image) {
        if (!image) return 0;
        return Math.max(0, image.Width * image.Height);
    },

    get(key, handle, size) {
        if (!key || !handle) return null;
        const reqSize = size || 220;
        if (this.map.has(key)) {
            const entry = this.map.get(key);
            // If cached at a smaller target than needed (e.g. header vs drawer on HiDPI), re-fetch.
            if (!entry.img || entry.reqSize >= reqSize || !entry.wasDownscaled) {
                this.map.delete(key);
                this.map.set(key, entry);
                return entry.img;
            }
        }
        if (this.pending.has(key)) {
            return this.map.has(key) ? this.map.get(key).img : null;
        }

        const hKey = handle.RawPath + "|" + handle.SubSong;
        const req = { key, size: reqSize };
        this.pending.add(key);

        // One in-flight request per handle can satisfy several cache keys
        // (for example header artwork and the album grid share a handle).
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

    onDone(handle, artId, image) {
        if (!handle) return false;
        const hKey = handle.RawPath + "|" + handle.SubSong;
        const reqs = this.handleReqs.get(hKey);
        if (!reqs) return false;
        this.handleReqs.delete(hKey);

        for (const req of reqs) {
            this.pending.delete(req.key);
            let resized = null;
            let wasDownscaled = false;
            if (image) {
                try {
                    // Preserve aspect ratio and never upscale low-resolution art.
                    const iw = image.Width;
                    const ih = image.Height;
                    const maxDim = Math.max(iw, ih);
                    if (maxDim > req.size && iw > 0 && ih > 0) {
                        const scale = req.size / maxDim;
                        const nw = Math.max(1, Math.round(iw * scale));
                        const nh = Math.max(1, Math.round(ih * scale));
                        resized = image.Resize(nw, nh, 7);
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
        this.pending.clear();
        this.handleReqs.clear();
        this.totalPixels = 0;
    }
};

/** Library/playlist source plus the current filter and sort state. */
const Library = {
    sourceMode: "auto", // "auto" (library if non-empty, else active playlist), "library", "playlist"
    allTracks: [],
    artists: [],        // [{ name, letter, albums: [...], tracks: [...], expanded: false }]
    albums: [],         // [{ key, artist, album, year, genre, rating, duration, bytes, tracks: [...], repHandle }]
    filteredArtists: [],
    filteredAlbums: [],
    selectedArtist: null, // null shows all artists
    selectedAlbumKey: null,
    expandedAlbumKey: null, // Album shown in the inline track drawer
    searchQuery: "",
    sortBy: "artist",   // "artist", "album", "genre", "year", "rating"
    sortAsc: true,
    totalDuration: 0,
    totalBytes: 0,
    usingPlaylistFallback: false, // True when the Media Library is empty and the playlist is indexed.

    /** Re-index the current source and rebuild the artist/album lists. */
    rebuild() {
        const expandedArtistKeys = new Set();
        for (const art of this.artists) {
            if (art.expanded) expandedArtistKeys.add(art.key);
        }
        let handles = null;
        this.usingPlaylistFallback = false;

        try {
            if (this.sourceMode !== "playlist") {
                handles = fb.GetLibraryItems();
            }
        } catch (e) {
            handles = null;
        }

        // Use the active playlist when the Media Library is unavailable or empty.
        if (!handles || handles.Count === 0) {
            const ap = plman.ActivePlaylist;
            if (ap >= 0 && ap < plman.PlaylistCount) {
                handles = plman.GetPlaylistItems(ap);
                this.usingPlaylistFallback = true;
            }
        }

        this.allTracks = [];
        this.artists = [];
        this.albums = [];
        this.totalDuration = 0;
        this.totalBytes = 0;

        if (!handles || handles.Count === 0) {
            this.applyFilterAndSort();
            return;
        }

        const count = handles.Count;
        const artistsArr = TF.artist.EvalWithMetadbs(handles);
        const trackArtistsArr = TF.trackArtist.EvalWithMetadbs(handles);
        const albumsArr = TF.album.EvalWithMetadbs(handles);
        const titlesArr = TF.title.EvalWithMetadbs(handles);
        const yearsArr = TF.year.EvalWithMetadbs(handles);
        const genresArr = TF.genre.EvalWithMetadbs(handles);
        const trackNosArr = TF.trackNo.EvalWithMetadbs(handles);
        const discsArr = TF.discNo.EvalWithMetadbs(handles);
        const ratingsArr = TF.rating.EvalWithMetadbs(handles);
        const codecsArr = TF.codec.EvalWithMetadbs(handles);
        const srsArr = TF.samplerate.EvalWithMetadbs(handles);
        const brsArr = TF.bitrate.EvalWithMetadbs(handles);
        const sizesArr = TF.filesize.EvalWithMetadbs(handles);

        const artistMap = new Map();
        const albumMap = new Map();

        for (let i = 0; i < count; i++) {
            const h = handles[i];
            const artist = (artistsArr[i] || trackArtistsArr[i] || "Unknown Artist").trim();
            const trackArtist = (trackArtistsArr[i] || artist).trim();
            const album = (albumsArr[i] || "Singles / Unknown Album").trim();
            const title = (titlesArr[i] || h.RawPath.replace(/^.*[\\\/]/, "")).trim();
            const year = (yearsArr[i] || "").slice(0, 4);
            const genre = (genresArr[i] || "").trim();
            const trackNo = parseInt(trackNosArr[i], 10) || 0;
            const discNo = parseInt(discsArr[i], 10) || 1;
            const rating = Math.max(0, Math.min(5, parseInt(ratingsArr[i], 10) || 0));
            const codec = codecsArr[i] || "";
            const srNum = parseInt(srsArr[i], 10) || 0;
            const srStr = srNum ? (Math.round(srNum / 100) / 10) + " kHz" : "";
            const brStr = brsArr[i] ? brsArr[i] + " kbps" : "";
            const bytes = parseInt(sizesArr[i], 10) || 0;
            const duration = h.Length > 0 ? h.Length : 0;

            const specs = [codec, srStr, brStr, formatBytes(bytes)].filter(Boolean).join(" · ");

            const item = {
                handle: h,
                artist,
                trackArtist,
                album,
                title,
                year,
                genre,
                trackNo,
                discNo,
                rating,
                duration,
                bytes,
                specs,
                searchText: (artist + " " + trackArtist + " " + album + " " + title + " " + year + " " + genre).toLowerCase()
            };
            this.allTracks.push(item);
            this.totalDuration += duration;
            this.totalBytes += bytes;

            const albumKey = artist.toLowerCase() + "||" + album.toLowerCase();
            let albObj = albumMap.get(albumKey);
            if (!albObj) {
                albObj = {
                    key: albumKey,
                    artist,
                    album,
                    year,
                    genre,
                    rating: 0,
                    ratingSum: 0,
                    ratingCount: 0,
                    duration: 0,
                    bytes: 0,
                    tracks: [],
                    repHandle: h
                };
                albumMap.set(albumKey, albObj);
                this.albums.push(albObj);
            }
            if (!item.trackNo) item.trackNo = albObj.tracks.length + 1;
            albObj.tracks.push(item);
            albObj.duration += duration;
            albObj.bytes += bytes;
            if (!albObj.year && year) albObj.year = year;
            if (!albObj.genre && genre) albObj.genre = genre;
            if (rating > 0) {
                albObj.ratingSum += rating;
                albObj.ratingCount++;
                albObj.rating = Math.round(albObj.ratingSum / albObj.ratingCount);
            }

            const artistKey = artist.toLowerCase();
            let artObj = artistMap.get(artistKey);
            if (!artObj) {
                const firstCh = artist.charAt(0).toUpperCase();
                const letter = /[A-Z]/.test(firstCh) ? firstCh : (/[0-9]/.test(firstCh) ? "#" : firstCh || "#");
                artObj = {
                    key: artistKey,
                    name: artist,
                    letter,
                    albums: [],
                    albumKeys: new Set(),
                    tracks: [],
                    expanded: expandedArtistKeys.has(artistKey)
                };
                artistMap.set(artistKey, artObj);
                this.artists.push(artObj);
            }
            artObj.tracks.push(item);
            if (!artObj.albumKeys.has(albumKey)) {
                artObj.albumKeys.add(albumKey);
                artObj.albums.push(albObj);
            }
        }

        // Sort artists by name and albums within each artist.
        this.artists.sort((a, b) => a.name.localeCompare(b.name));
        for (const art of this.artists) {
            art.albums.sort((a, b) => a.album.localeCompare(b.album));
        }
        // Keep tracks in album order.
        for (const alb of this.albums) {
            alb.tracks.sort((a, b) => (a.discNo - b.discNo) || (a.trackNo - b.trackNo));
            alb.hasMultipleDiscs = new Set(alb.tracks.map(t => t.discNo)).size > 1;
        }

        if (this.selectedArtist && !this.artists.some(a => a.key === this.selectedArtist)) {
            this.selectedArtist = null;
        }
        if (this.selectedAlbumKey && !this.albums.some(a => a.key === this.selectedAlbumKey)) {
            this.selectedAlbumKey = null;
            this.expandedAlbumKey = null;
        }

        this.applyFilterAndSort();
    },

    /** Recompute the visible artists and albums from the current filter and sort settings. */
    applyFilterAndSort() {
        const q = (this.searchQuery || "").trim().toLowerCase();

        // Filter artists by name or by one of their album names.
        if (!q) {
            this.filteredArtists = this.artists.slice();
        } else {
            this.filteredArtists = this.artists.filter(art => {
                if (art.name.toLowerCase().indexOf(q) !== -1) return true;
                return art.albums.some(alb =>
                    alb.album.toLowerCase().indexOf(q) !== -1 ||
                    alb.genre.toLowerCase().indexOf(q) !== -1 ||
                    alb.year.indexOf(q) !== -1 ||
                    alb.tracks.some(t => t.title.toLowerCase().indexOf(q) !== -1)
                );
            });
        }

        // Filter albums by the selected artist and the search query.
        let list = this.albums;
        if (this.selectedArtist) {
            list = list.filter(a => a.artist.toLowerCase() === this.selectedArtist);
        }
        if (q) {
            list = list.filter(a => {
                if (a.artist.toLowerCase().indexOf(q) !== -1) return true;
                if (a.album.toLowerCase().indexOf(q) !== -1) return true;
                if (a.genre.toLowerCase().indexOf(q) !== -1) return true;
                if (a.year.indexOf(q) !== -1) return true;
                return a.tracks.some(t => t.title.toLowerCase().indexOf(q) !== -1);
            });
        } else {
            list = list.slice();
        }

        // Sort the filtered album list.
        const dir = this.sortAsc ? 1 : -1;
        list.sort((a, b) => {
            switch (this.sortBy) {
                case "album":
                    return dir * a.album.localeCompare(b.album);
                case "genre":
                    return dir * ((a.genre || "zzz").localeCompare(b.genre || "zzz") || a.album.localeCompare(b.album));
                case "year":
                    return dir * ((a.year || "0000").localeCompare(b.year || "0000") || a.album.localeCompare(b.album));
                case "rating":
                    return dir * ((a.rating - b.rating) || a.album.localeCompare(b.album));
                case "artist":
                default:
                    return dir * (a.artist.localeCompare(b.artist) || a.album.localeCompare(b.album));
            }
        });

        this.filteredAlbums = list;
    },

    /** Sort by a new field, or reverse direction when the same field is chosen again. */
    setSort(field) {
        if (this.sortBy === field) {
            this.sortAsc = !this.sortAsc;
        } else {
            this.sortBy = field;
            // Newest/highest first feels natural when switching to these fields.
            this.sortAsc = (field !== "year" && field !== "rating");
        }
        this.applyFilterAndSort();
    },

    setSearch(q) {
        if (this.searchQuery !== q) {
            this.searchQuery = q;
            this.applyFilterAndSort();
        }
    },

    /** Find or create the internal browser playlist without touching user playlists. */
    ensureBrowsePlaylist() {
        const savedName = window.GetProperty("Zeotrope.BrowsePlaylistName", "");
        let name = savedName || "Zeotrope Browse";
        if (savedName) {
            const existing = plman.FindPlaylist(name);
            if (existing !== -1) return existing;
        }

        // If a user playlist already uses the preferred name, pick another one.
        if (plman.FindPlaylist(name) !== -1) {
            let n = 2;
            while (n < 100 && plman.FindPlaylist(name + " " + n) !== -1) n++;
            name = name + " " + n;
        }
        const idx = plman.CreatePlaylist(plman.PlaylistCount, name);
        if (idx >= 0) window.SetProperty("Zeotrope.BrowsePlaylistName", name);
        return idx;
    },

    /** Find the playlist index of the given track handle inside the active playlist, or -1. */
    findTrackInActivePlaylist(trackHandle) {
        if (!trackHandle) return -1;
        const ap = plman.ActivePlaylist;
        if (ap < 0 || ap >= plman.PlaylistCount) return -1;
        const targetKey = trackHandle.RawPath + "|" + trackHandle.SubSong;
        const items = plman.GetPlaylistItems(ap);
        for (let i = 0; i < items.Count; i++) {
            const h = items[i];
            if ((h.RawPath + "|" + h.SubSong) === targetKey) return i;
        }
        return -1;
    },

    /** Play an album immediately. In playlist-fallback mode, play in place so the grid does not collapse. */
    playAlbum(albumObj) {
        if (!albumObj || !albumObj.tracks.length) return;
        if (this.usingPlaylistFallback) {
            const ap = plman.ActivePlaylist;
            const idx = this.findTrackInActivePlaylist(albumObj.tracks[0].handle);
            if (ap >= 0 && idx >= 0) {
                plman.ExecutePlaylistDefaultAction(ap, idx);
                return;
            }
        }
        const targetIdx = this.ensureBrowsePlaylist();
        if (targetIdx < 0) return;
        const handles = fb.CreateHandleList();
        for (const t of albumObj.tracks) {
            handles.Add(t.handle);
        }
        try {
            plman.ClearPlaylist(targetIdx);
            plman.InsertPlaylistItems(targetIdx, 0, handles, false);
        } catch (e) {
            return;
        }
        plman.ActivePlaylist = targetIdx;
        plman.ExecutePlaylistDefaultAction(targetIdx, 0);
    },

    /** Append an album to the current active playlist without replacing or duplicating existing fallback tracks. */
    sendAlbumToActivePlaylist(albumObj) {
        if (!albumObj || !albumObj.tracks.length) return;
        let targetIdx = plman.ActivePlaylist;
        if (targetIdx < 0 || targetIdx >= plman.PlaylistCount) {
            targetIdx = plman.CreatePlaylist(plman.PlaylistCount, "Default");
            if (targetIdx < 0) return;
            plman.ActivePlaylist = targetIdx;
        }
        const existingKeys = new Set();
        if (this.usingPlaylistFallback) {
            const existing = plman.GetPlaylistItems(targetIdx);
            for (let i = 0; i < existing.Count; i++) {
                const h = existing[i];
                existingKeys.add(h.RawPath + "|" + h.SubSong);
            }
        }
        const handles = fb.CreateHandleList();
        for (const t of albumObj.tracks) {
            const k = t.handle.RawPath + "|" + t.handle.SubSong;
            if (this.usingPlaylistFallback && existingKeys.has(k)) continue;
            handles.Add(t.handle);
        }
        if (handles.Count > 0) {
            plman.InsertPlaylistItems(targetIdx, plman.PlaylistItemCount(targetIdx), handles, false);
        }
    },

    /** Play a single track. In playlist-fallback mode, play in place so the grid does not collapse. */
    playSingleTrack(trackObj, albumObj) {
        if (!trackObj || !albumObj) return;
        if (this.usingPlaylistFallback) {
            const ap = plman.ActivePlaylist;
            const idx = this.findTrackInActivePlaylist(trackObj.handle);
            if (ap >= 0 && idx >= 0) {
                plman.ExecutePlaylistDefaultAction(ap, idx);
                return;
            }
        }
        const targetIdx = this.ensureBrowsePlaylist();
        if (targetIdx < 0) return;
        const handles = fb.CreateHandleList();
        let idx = 0;
        for (let i = 0; i < albumObj.tracks.length; i++) {
            handles.Add(albumObj.tracks[i].handle);
            if (albumObj.tracks[i] === trackObj) idx = i;
        }
        try {
            plman.ClearPlaylist(targetIdx);
            plman.InsertPlaylistItems(targetIdx, 0, handles, false);
        } catch (e) {
            return;
        }
        plman.ActivePlaylist = targetIdx;
        plman.ExecutePlaylistDefaultAction(targetIdx, idx);
    }
};
