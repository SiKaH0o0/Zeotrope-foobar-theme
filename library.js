"use strict";

// ============================================================================
// Amber Studio - Library Indexer, Album Art LRU Cache, and Filter/Sort Engine
// ============================================================================

const TF = {
    artist: fb.TitleFormat("[%album artist%]"),
    trackArtist: fb.TitleFormat("[%artist%]"),
    album: fb.TitleFormat("[%album%]"),
    title: fb.TitleFormat("[%title%]"),
    year: fb.TitleFormat("[%date%]"),
    genre: fb.TitleFormat("[%genre%]"),
    trackNo: fb.TitleFormat("[%tracknumber%]"),
    rating: fb.TitleFormat("[%rating%]"),
    codec: fb.TitleFormat("[%codec%]"),
    samplerate: fb.TitleFormat("[%samplerate%]"),
    bitrate: fb.TitleFormat("[%bitrate%]"),
    channels: fb.TitleFormat("[%channels%]"),
    filesize: fb.TitleFormat("[%filesize%]")
};

const ArtCache = {
    map: new Map(),
    pending: new Set(),
    handleByKey: new Map(),
    maxEntries: 260,

    get(key, handle, size) {
        if (!key || !handle) return null;
        if (this.map.has(key)) {
            const val = this.map.get(key);
            // LRU bump
            this.map.delete(key);
            this.map.set(key, val);
            return val;
        }
        if (!this.pending.has(key)) {
            this.pending.add(key);
            this.handleByKey.set(handle.RawPath + "|" + handle.SubSong, { key, size: size || 220 });
            try {
                utils.GetAlbumArtAsync(window.ID, handle, 0, false, false, false);
            } catch (e) {
                this.pending.delete(key);
            }
        }
        return null;
    },

    onDone(handle, artId, image) {
        if (!handle) return false;
        const hKey = handle.RawPath + "|" + handle.SubSong;
        const req = this.handleByKey.get(hKey);
        if (!req) return false;
        this.handleByKey.delete(hKey);
        this.pending.delete(req.key);

        let resized = null;
        if (image) {
            try {
                const s = req.size;
                resized = image.Resize(s, s, 7);
            } catch (e) {
                resized = image;
            }
        }
        this.map.set(req.key, resized);
        if (this.map.size > this.maxEntries) {
            const oldestKey = this.map.keys().next().value;
            this.map.delete(oldestKey);
        }
        return true;
    },

    clear() {
        this.map.clear();
        this.pending.clear();
        this.handleByKey.clear();
    }
};

const Library = {
    sourceMode: "auto", // "auto" (library if non-empty, else active playlist), "library", "playlist"
    allTracks: [],
    artists: [],        // [{ name, letter, albums: [...], tracks: [...], expanded: false }]
    albums: [],         // [{ key, artist, album, year, genre, rating, duration, bytes, tracks: [...], repHandle }]
    filteredArtists: [],
    filteredAlbums: [],
    selectedArtist: null, // null = show all
    selectedAlbumKey: null,
    expandedAlbumKey: null, // MusicBee-style inline detail drawer
    searchQuery: "",
    sortBy: "artist",   // "artist", "album", "genre", "year", "rating"
    sortAsc: true,
    totalDuration: 0,
    totalBytes: 0,
    usingPlaylistFallback: false,

    rebuild() {
        let handles = null;
        this.usingPlaylistFallback = false;

        try {
            if (this.sourceMode !== "playlist") {
                handles = fb.GetLibraryItems();
            }
        } catch (e) {
            handles = null;
        }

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
            const trackNo = parseInt(trackNosArr[i], 10) || (i + 1);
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
                    expanded: false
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

        // Sort artists alphabetically and each artist's albums
        this.artists.sort((a, b) => a.name.localeCompare(b.name));
        for (const art of this.artists) {
            art.albums.sort((a, b) => a.album.localeCompare(b.album));
        }
        // Sort tracks inside each album by trackNo
        for (const alb of this.albums) {
            alb.tracks.sort((a, b) => a.trackNo - b.trackNo);
        }

        this.applyFilterAndSort();
    },

    applyFilterAndSort() {
        const q = (this.searchQuery || "").trim().toLowerCase();

        // Filter artists
        if (!q) {
            this.filteredArtists = this.artists.slice();
        } else {
            this.filteredArtists = this.artists.filter(art => {
                if (art.name.toLowerCase().indexOf(q) !== -1) return true;
                return art.albums.some(alb => alb.album.toLowerCase().indexOf(q) !== -1);
            });
        }

        // Filter albums by selectedArtist + searchQuery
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

        // Sort albums
        const dir = this.sortAsc ? 1 : -1;
        list.sort((a, b) => {
            switch (this.sortBy) {
                case "album":
                    return dir * a.album.localeCompare(b.album);
                case "genre":
                    return dir * ((a.genre || "zzz").localeCompare(b.genre || "zzz") || a.album.localeCompare(b.album));
                case "year":
                    return dir * ((b.year || "0000").localeCompare(a.year || "0000") || a.album.localeCompare(b.album));
                case "rating":
                    return dir * ((b.rating - a.rating) || a.album.localeCompare(b.album));
                case "artist":
                default:
                    return dir * (a.artist.localeCompare(b.artist) || a.album.localeCompare(b.album));
            }
        });

        this.filteredAlbums = list;
    },

    setSort(field) {
        if (this.sortBy === field) {
            this.sortAsc = !this.sortAsc;
        } else {
            this.sortBy = field;
            this.sortAsc = true;
        }
        this.applyFilterAndSort();
    },

    setSearch(q) {
        if (this.searchQuery !== q) {
            this.searchQuery = q;
            this.applyFilterAndSort();
        }
    },

    sendAlbumToPlaylist(albumObj, playNow) {
        if (!albumObj || !albumObj.tracks.length) return;
        const handles = fb.CreateHandleList();
        for (const t of albumObj.tracks) {
            handles.Add(t.handle);
        }

        // Find or create a dedicated "Amber Browse" playlist, or reuse active if empty
        let targetIdx = plman.FindPlaylist("Amber Browse");
        if (targetIdx === -1) {
            targetIdx = plman.CreatePlaylist(plman.PlaylistCount, "Amber Browse");
        }
        plman.ClearPlaylist(targetIdx);
        plman.InsertPlaylistItems(targetIdx, 0, handles, false);
        plman.ActivePlaylist = targetIdx;
        if (playNow) {
            plman.ExecutePlaylistDefaultAction(targetIdx, 0);
        }
    },

    playSingleTrack(trackObj, albumObj) {
        if (!trackObj) return;
        if (albumObj) {
            const handles = fb.CreateHandleList();
            let idx = 0;
            for (let i = 0; i < albumObj.tracks.length; i++) {
                handles.Add(albumObj.tracks[i].handle);
                if (albumObj.tracks[i] === trackObj) idx = i;
            }
            let targetIdx = plman.FindPlaylist("Amber Browse");
            if (targetIdx === -1) {
                targetIdx = plman.CreatePlaylist(plman.PlaylistCount, "Amber Browse");
            }
            plman.ClearPlaylist(targetIdx);
            plman.InsertPlaylistItems(targetIdx, 0, handles, false);
            plman.ActivePlaylist = targetIdx;
            plman.ExecutePlaylistDefaultAction(targetIdx, idx);
        }
    }
};
