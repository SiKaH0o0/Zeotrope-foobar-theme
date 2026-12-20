"use strict";

/**
 * Shared theme layer: palettes, DPI/user scaling, UI strings, fonts, and
 * vector icons.
 *
 * Geometry is expressed in logical 96-DPI pixels. S() rounds to screen pixels
 * while Sf() keeps fractional values; Theme.scale combines system DPI with the
 * user's zoom choice.
 */

// GDI+ text format flags.
const DT_LEFT = 0x00000000;
const DT_CENTER = 0x00000001;
const DT_RIGHT = 0x00000002;
const DT_VCENTER = 0x00000004;
const DT_SINGLELINE = 0x00000020;
const DT_NOPREFIX = 0x00000800;
const DT_END_ELLIPSIS = 0x00008000;
const DT_WORD_ELLIPSIS = 0x00040000;

function RGBA(r, g, b, a) {
    return (((a === undefined ? 255 : a) & 0xFF) << 24) | ((r & 0xFF) << 16) | ((g & 0xFF) << 8) | (b & 0xFF);
}

function RGB(r, g, b) {
    return RGBA(r, g, b, 255);
}

function withAlpha(col, a) {
    return ((a & 0xFF) << 24) | (col & 0x00FFFFFF);
}

// ---------------------------------------------------------------------------
// Color palettes
// ---------------------------------------------------------------------------

// Both palettes intentionally share the same keys; Theme.c points to the active one.
const THEMES = {
    light: {
        name: "light",
        bg: RGB(255, 255, 255),
        bgSubtle: RGB(250, 250, 250),
        bgHeader: RGB(255, 255, 255),
        bgWave: RGB(252, 252, 252),
        bgCard: RGB(255, 255, 255),
        bgCardHover: RGB(253, 245, 236),
        bgDrawer: RGB(248, 244, 239),
        bgHover: RGB(245, 245, 245),
        bgSelectedSoft: RGB(253, 238, 222),
        bgActiveRow: RGB(232, 138, 46),
        bgScrollbar: RGBA(0, 0, 0, 14),
        bgScrollThumb: RGBA(0, 0, 0, 56),
        bgScrollThumbHover: RGBA(232, 138, 46, 180),
        border: RGB(234, 234, 234),
        borderStrong: RGB(218, 218, 218),
        divider: RGB(238, 238, 238),
        accent: RGB(232, 138, 46),
        accentHover: RGB(214, 118, 28),
        accentSoft: RGB(253, 239, 224),
        accentText: RGB(216, 120, 28),
        text: RGB(38, 38, 38),
        textSecondary: RGB(112, 112, 112),
        textMuted: RGB(160, 160, 160),
        textOnAccent: RGB(255, 255, 255),
        textOnAccentSub: RGBA(255, 255, 255, 215),
        waveBg: RGB(204, 204, 204),
        wavePlayed: RGB(232, 138, 46),
        waveHover: RGBA(232, 138, 46, 110),
        waveCenter: RGBA(0, 0, 0, 20),
        starActive: RGB(118, 118, 118),
        starActiveAccent: RGB(232, 138, 46),
        starInactive: RGB(216, 216, 216),
        bottomBg: RGB(224, 134, 44),
        bottomBorder: RGB(208, 120, 34),
        bottomText: RGB(255, 255, 255),
        bottomTextDim: RGBA(255, 255, 255, 195),
        bottomInputBg: RGBA(255, 255, 255, 34),
        bottomInputFocus: RGBA(255, 255, 255, 58),
        playCircleStroke: RGB(48, 48, 48),
        iconMain: RGB(48, 48, 48),
        iconMuted: RGB(130, 130, 130),
        coverPlaceholderBg: RGB(238, 236, 233),
        coverPlaceholderFg: RGB(180, 175, 168),
        shadow: RGBA(0, 0, 0, 26),
        imeUnderline: RGB(255, 255, 255)
    },
    dark: {
        name: "dark",
        bg: RGB(24, 26, 29),
        bgSubtle: RGB(28, 30, 34),
        bgHeader: RGB(22, 24, 27),
        bgWave: RGB(20, 22, 25),
        bgCard: RGB(32, 35, 40),
        bgCardHover: RGB(42, 46, 53),
        bgDrawer: RGB(20, 28, 38),
        bgHover: RGB(38, 41, 47),
        bgSelectedSoft: RGB(54, 40, 28),
        bgActiveRow: RGB(232, 138, 46),
        bgScrollbar: RGBA(255, 255, 255, 10),
        bgScrollThumb: RGBA(255, 255, 255, 48),
        bgScrollThumbHover: RGBA(240, 147, 54, 200),
        border: RGB(44, 48, 55),
        borderStrong: RGB(60, 65, 74),
        divider: RGB(40, 44, 50),
        accent: RGB(240, 147, 54),
        accentHover: RGB(250, 162, 72),
        accentSoft: RGB(56, 40, 24),
        accentText: RGB(246, 162, 78),
        text: RGB(238, 240, 244),
        textSecondary: RGB(156, 163, 175),
        textMuted: RGB(107, 114, 128),
        textOnAccent: RGB(255, 255, 255),
        textOnAccentSub: RGBA(255, 255, 255, 220),
        waveBg: RGB(72, 78, 88),
        wavePlayed: RGB(240, 147, 54),
        waveHover: RGBA(240, 147, 54, 120),
        waveCenter: RGBA(255, 255, 255, 20),
        starActive: RGB(240, 147, 54),
        starActiveAccent: RGB(240, 147, 54),
        starInactive: RGB(72, 77, 86),
        bottomBg: RGB(18, 20, 23),
        bottomBorder: RGB(44, 48, 55),
        bottomText: RGB(235, 238, 242),
        bottomTextDim: RGB(145, 152, 164),
        bottomInputBg: RGB(34, 37, 43),
        bottomInputFocus: RGB(44, 48, 56),
        playCircleStroke: RGB(236, 238, 242),
        iconMain: RGB(232, 235, 240),
        iconMuted: RGB(140, 148, 160),
        coverPlaceholderBg: RGB(38, 42, 48),
        coverPlaceholderFg: RGB(90, 96, 108),
        shadow: RGBA(0, 0, 0, 90),
        imeUnderline: RGB(240, 147, 54)
    }
};

// ---------------------------------------------------------------------------
// UI strings
// ---------------------------------------------------------------------------

// Both languages must keep the same keys; T() falls back to English.
const I18N = {
    en: {
        idleHint: "Double-click an album cover or track to play",
        leftPlaylistArtists: "Playlist · Artists",
        leftLibraryArtists: "Library · Artists",
        allAlbums: "All Albums",
        sortArtist: "Artist",
        sortAlbum: "Album",
        sortGenre: "Genre",
        sortYear: "Year",
        sortRating: "Rating",
        noAlbums: "No albums found\nClick \"+ Import\" at bottom-left to add a music folder, or configure Media Library in Preferences",
        playBtn: "▶ Play",
        tracksUnit: "tracks",
        playlistEmpty: "Playlist is empty",
        ctxPlayAlbum: "Play Album Now",
        ctxSendAlbum: "Append to Current Playlist",
        ctxToggleDrawer: "Expand / Collapse Tracklist",
        quickSearch: "Quick search  (Ctrl+F)",
        btnImport: "+ Import",
        btnSettings: "Settings",
        menuAddFiles: "Add Files to Current Playlist...",
        menuAddFolder: "Add Folder to Current Playlist...",
        menuToDark: "Switch to Dark Theme (MusicBee Style)",
        menuToLight: "Switch to Light Theme (AIMP Style)",
        menuSeekbar: "Seekbar Style",
        seekMorph: "0. Thin Line + Hover Waveform (Default)",
        seekSoundCloud: "1. SoundCloud Bars + Reflection",
        seekAimp: "2. AIMP Mirrored Waveform",
        seekCapsule: "3. MusicBee / Spotify Capsule Slider",
        seekThin: "4. Ultra-Thin Dual-Color Line",
        menuZoom: "UI Scale",
        zoomCompact: "Compact (85%)",
        zoomDefault: "Auto DPI (100%)",
        zoomLarge: "Large (115%)",
        zoomXL: "Extra Large (130%)",
        menuLang: "Language / 语言",
        menuRefresh: "Refresh Library Index",
        menuToggleToolbars: "Show / Hide Native Toolbars",
        menuToggleMainMenu: "Show / Hide Native Menu Bar",
        menuToggleStatusBar: "Show / Hide Native Status Bar",
        menuToggleStatusPane: "Show / Hide Native Status Pane",
        menuPrefs: "foobar2000 Preferences",
        menuReload: "Reload Theme Script",
        tipTheme: "Toggle Light / Dark Theme",
        tipMin: "Minimize",
        tipMax: "Maximize / Restore",
        tipClose: "Close",
        tipPlay: "Play / Pause",
        tipStop: "Stop",
        tipPrev: "Previous Track",
        tipNext: "Next Track",
        tipRepeat: "Cycle Repeat Mode",
        tipShuffle: "Toggle Shuffle",
        tipSac: "Stop After Current",
        tipMute: "Mute / Unmute"
    },
    zh: {
        idleHint: "双击专辑封面或右侧曲目开始播放",
        leftPlaylistArtists: "当前列表 · 歌手",
        leftLibraryArtists: "媒体库 · 歌手",
        allAlbums: "全部专辑",
        sortArtist: "歌手",
        sortAlbum: "专辑",
        sortGenre: "流派",
        sortYear: "年份",
        sortRating: "评分",
        noAlbums: "暂无专辑\n请点击左下角「+ 导入」添加音乐文件夹，或在偏好设置中配置媒体库",
        playBtn: "▶ 播放",
        tracksUnit: "首",
        playlistEmpty: "播放列表为空",
        ctxPlayAlbum: "立即播放整张专辑",
        ctxSendAlbum: "添加到当前播放列表",
        ctxToggleDrawer: "展开 / 收起曲目详情",
        quickSearch: "快速搜索  (Ctrl+F)",
        btnImport: "+ 导入",
        btnSettings: "设置",
        menuAddFiles: "添加音乐文件到当前播放列表...",
        menuAddFolder: "添加音乐文件夹到当前播放列表...",
        menuToDark: "切换到深色主题 (MusicBee 风)",
        menuToLight: "切换到浅色主题 (AIMP 风)",
        menuSeekbar: "进度条风格",
        seekMorph: "0. 极简细线 + 悬停展开声波 (默认)",
        seekSoundCloud: "1. SoundCloud 柱状波形 + 倒影",
        seekAimp: "2. AIMP 经典通栏镜像波形",
        seekCapsule: "3. MusicBee / Spotify 胶囊滑块",
        seekThin: "4. 超薄极简双色进度线",
        menuZoom: "界面缩放比例",
        zoomCompact: "紧凑 (85%)",
        zoomDefault: "默认匹配系统 DPI (100%)",
        zoomLarge: "稍大 (115%)",
        zoomXL: "超大 (130%)",
        menuLang: "Language / 语言",
        menuRefresh: "刷新媒体库索引",
        menuToggleToolbars: "显示 / 隐藏原生工具栏 (Show toolbars)",
        menuToggleMainMenu: "显示 / 隐藏原生菜单栏 (Main menu)",
        menuToggleStatusBar: "显示 / 隐藏原生状态栏 (Show status bar)",
        menuToggleStatusPane: "显示 / 隐藏原生状态面板 (Show status pane)",
        menuPrefs: "foobar2000 偏好设置 (Preferences)",
        menuReload: "重新加载主题脚本 (Reload)",
        tipTheme: "切换浅色 / 深色主题",
        tipMin: "最小化",
        tipMax: "最大化 / 还原",
        tipClose: "关闭",
        tipPlay: "播放 / 暂停",
        tipStop: "停止",
        tipPrev: "上一曲",
        tipNext: "下一曲",
        tipRepeat: "切换循环模式",
        tipShuffle: "切换随机播放",
        tipSac: "当前曲目后停止",
        tipMute: "静音 / 取消静音"
    }
};

// ---------------------------------------------------------------------------
// Active theme state
// ---------------------------------------------------------------------------

/** Active palette, language, and scale settings. */
const Theme = {
    mode: "light",
    lang: "en",
    c: THEMES.light,
    dpiScale: 1,
    userZoom: 1,
    scale: 1,
    fonts: {},

    /** Restore persisted settings and build the initial fonts. */
    init() {
        const saved = window.GetProperty("Zeotrope.ThemeMode", "light");
        this.setMode(saved === "dark" ? "dark" : "light", false);
        const savedLang = window.GetProperty("Zeotrope.Lang", "en");
        this.lang = (savedLang === "zh") ? "zh" : "en";
        this.dpiScale = (typeof window.DPI === "number" && window.DPI > 0) ? (window.DPI / 96) : 1;
        const z = parseFloat(window.GetProperty("Zeotrope.UserZoom", "1.0"));
        this.userZoom = (isFinite(z) && z >= 0.7 && z <= 2.0) ? z : 1.0;
        this.rebuildScale();
    },

    /** Switch language, save it, and pick fonts for the new language. */
    setLang(lang) {
        this.lang = (lang === "zh") ? "zh" : "en";
        window.SetProperty("Zeotrope.Lang", this.lang);
        this.rebuildScale();
    },

    /** Clamp and save the user zoom, then rebuild fonts. */
    setUserZoom(z) {
        this.userZoom = Math.max(0.7, Math.min(2.0, z));
        window.SetProperty("Zeotrope.UserZoom", String(this.userZoom));
        this.rebuildScale();
        if (typeof updateWindowSizeLimits === "function") {
            updateWindowSizeLimits();
        }
    },

    /** Prefer a CJK-capable family for Chinese labels. */
    pickFontFamily() {
        if (this.lang === "zh") {
            try {
                if (utils.CheckFont("Microsoft YaHei UI", 1)) return "Microsoft YaHei UI";
                if (utils.CheckFont("Microsoft YaHei", 1)) return "Microsoft YaHei";
            } catch (e) {}
        }
        return "Segoe UI";
    },

    /** Combine system DPI with user zoom and recreate all fonts. */
    rebuildScale() {
        this.scale = this.dpiScale * this.userZoom;
        const fam = this.pickFontFamily();
        const numFam = "Segoe UI";
        const fs = (px) => Math.max(9, Math.round(px * this.scale));
        this.fonts = {
            titleXl: gdi.Font(fam, fs(18), 1),
            titleLg: gdi.Font(fam, fs(15), 1),
            titleMd: gdi.Font(fam, fs(13), 1),
            body: gdi.Font(fam, fs(12), 0),
            bodyBold: gdi.Font(fam, fs(12), 1),
            small: gdi.Font(fam, fs(11), 0),
            smallBold: gdi.Font(fam, fs(11), 1),
            tiny: gdi.Font(numFam, fs(10), 0),
            tinyBold: gdi.Font(numFam, fs(10), 1),
            tab: gdi.Font(fam, fs(12), 0),
            tabActive: gdi.Font(fam, fs(12), 1),
            search: gdi.Font(fam, fs(12), 0)
        };
    },

    /** Apply a palette, optionally saving it as the preference. */
    setMode(mode, save = true) {
        this.mode = mode === "dark" ? "dark" : "light";
        this.c = THEMES[this.mode];
        if (save) {
            window.SetProperty("Zeotrope.ThemeMode", this.mode);
        }
    },

    toggle() {
        this.setMode(this.mode === "light" ? "dark" : "light", true);
    }
};

/** Look up a UI string in the current language, falling back to English. */
function T(key) {
    const dict = I18N[Theme.lang] || I18N.en;
    return dict[key] !== undefined ? dict[key] : (I18N.en[key] || key);
}

/** Convert a logical 96-DPI value to rounded screen pixels. */
function S(v) {
    return Math.round(v * Theme.scale);
}

/** Convert a logical 96-DPI value to fractional screen pixels. */
function Sf(v) {
    return v * Theme.scale;
}

// ---------------------------------------------------------------------------
// Vector icons
// ---------------------------------------------------------------------------

// Drawn with GDI+ primitives so they stay sharp at any DPI.
const Icons = {
    drawPlay(gr, cx, cy, r, col) {
        gr.SetSmoothingMode(4);
        const ox = cx + r * 0.12;
        const pts = [
            ox - r * 0.62, cy - r * 0.72,
            ox + r * 0.78, cy,
            ox - r * 0.62, cy + r * 0.72
        ];
        gr.FillPolygon(col, 0, pts);
    },

    drawPause(gr, cx, cy, r, col) {
        gr.SetSmoothingMode(4);
        const bw = Math.max(Sf(2.5), r * 0.36);
        const bh = r * 1.32;
        const gap = r * 0.24;
        const rad = Sf(1.5);
        gr.FillRoundRect(cx - gap - bw, cy - bh / 2, bw, bh, rad, rad, col);
        gr.FillRoundRect(cx + gap, cy - bh / 2, bw, bh, rad, rad, col);
    },

    drawStop(gr, cx, cy, r, col) {
        gr.SetSmoothingMode(4);
        const s = r * 1.2;
        const rad = Sf(2);
        gr.FillRoundRect(cx - s / 2, cy - s / 2, s, s, rad, rad, col);
    },

    drawPrev(gr, cx, cy, r, col) {
        gr.SetSmoothingMode(4);
        const bw = Math.max(Sf(2), r * 0.24);
        const bh = r * 1.25;
        gr.FillRoundRect(cx - r * 0.75, cy - bh / 2, bw, bh, Sf(1), Sf(1), col);
        const pts = [
            cx + r * 0.72, cy - r * 0.64,
            cx - r * 0.42, cy,
            cx + r * 0.72, cy + r * 0.64
        ];
        gr.FillPolygon(col, 0, pts);
    },

    drawNext(gr, cx, cy, r, col) {
        gr.SetSmoothingMode(4);
        const bw = Math.max(Sf(2), r * 0.24);
        const bh = r * 1.25;
        gr.FillRoundRect(cx + r * 0.75 - bw, cy - bh / 2, bw, bh, Sf(1), Sf(1), col);
        const pts = [
            cx - r * 0.72, cy - r * 0.64,
            cx + r * 0.42, cy,
            cx - r * 0.72, cy + r * 0.64
        ];
        gr.FillPolygon(col, 0, pts);
    },

    drawShuffle(gr, cx, cy, r, col) {
        gr.SetSmoothingMode(4);
        const w = r * 1.4;
        const h = r * 0.9;
        const lw = Sf(1.6);
        const ah = Sf(4);
        gr.DrawLine(cx - w / 2, cy - h / 2, cx + w / 2, cy + h / 2, lw, col);
        gr.DrawLine(cx - w / 2, cy + h / 2, cx + w / 2, cy - h / 2, lw, col);
        gr.DrawLine(cx + w / 2 - ah, cy - h / 2, cx + w / 2, cy - h / 2, lw, col);
        gr.DrawLine(cx + w / 2, cy - h / 2, cx + w / 2, cy - h / 2 + ah, lw, col);
        gr.DrawLine(cx + w / 2 - ah, cy + h / 2, cx + w / 2, cy + h / 2, lw, col);
        gr.DrawLine(cx + w / 2, cy + h / 2, cx + w / 2, cy + h / 2 - ah, lw, col);
    },

    drawRepeat(gr, cx, cy, r, col) {
        gr.SetSmoothingMode(4);
        const w = r * 1.5;
        const h = r * 0.95;
        const rad = Sf(3);
        const lw = Sf(1.5);
        const a = Sf(3);
        gr.DrawRoundRect(cx - w / 2, cy - h / 2, w, h, rad, rad, lw, col);
        gr.FillPolygon(col, 0, [
            cx + w * 0.2, cy - h / 2 - a,
            cx + w * 0.48, cy - h / 2,
            cx + w * 0.2, cy - h / 2 + a
        ]);
    },

    drawVolume(gr, cx, cy, r, col, muted) {
        gr.SetSmoothingMode(4);
        const lw = Sf(1.6);
        const pts = [
            cx - r * 0.8, cy - r * 0.35,
            cx - r * 0.35, cy - r * 0.35,
            cx + r * 0.12, cy - r * 0.78,
            cx + r * 0.12, cy + r * 0.78,
            cx - r * 0.35, cy + r * 0.35,
            cx - r * 0.8, cy + r * 0.35
        ];
        gr.FillPolygon(col, 0, pts);
        if (muted) {
            gr.DrawLine(cx + r * 0.35, cy - r * 0.4, cx + r * 0.95, cy + r * 0.4, lw, col);
            gr.DrawLine(cx + r * 0.95, cy - r * 0.4, cx + r * 0.35, cy + r * 0.4, lw, col);
        } else {
            gr.DrawLine(cx + r * 0.4, cy - r * 0.38, cx + r * 0.4, cy + r * 0.38, lw, col);
            gr.DrawLine(cx + r * 0.72, cy - r * 0.62, cx + r * 0.72, cy + r * 0.62, lw, col);
        }
    },

    drawSunMoon(gr, cx, cy, r, isDark, col, cutBg) {
        gr.SetSmoothingMode(4);
        if (isDark) {
            const ir = r * 0.45;
            gr.DrawEllipse(cx - ir, cy - ir, ir * 2, ir * 2, Sf(1.6), col);
            for (let i = 0; i < 8; i++) {
                const a = (Math.PI * 2 * i) / 8;
                gr.DrawLine(
                    cx + Math.cos(a) * (r * 0.68),
                    cy + Math.sin(a) * (r * 0.68),
                    cx + Math.cos(a) * (r * 0.96),
                    cy + Math.sin(a) * (r * 0.96),
                    Sf(1.5),
                    col
                );
            }
        } else {
            const mr = r * 0.72;
            gr.FillEllipse(cx - mr, cy - mr, mr * 2, mr * 2, col);
            gr.FillEllipse(cx - mr * 0.38, cy - mr * 1.02, mr * 1.72, mr * 1.72, cutBg !== undefined ? cutBg : Theme.c.bgHeader);
        }
    },

    drawSearch(gr, cx, cy, r, col) {
        gr.SetSmoothingMode(4);
        const cr = r * 0.56;
        gr.DrawEllipse(cx - cr - Sf(1), cy - cr - Sf(1), cr * 2, cr * 2, Sf(1.6), col);
        gr.DrawLine(cx + cr * 0.6, cy + cr * 0.6, cx + r * 0.92, cy + r * 0.92, Sf(1.8), col);
    },

    drawPlus(gr, cx, cy, r, col) {
        gr.SetSmoothingMode(4);
        gr.DrawLine(cx - r, cy, cx + r, cy, Sf(1.8), col);
        gr.DrawLine(cx, cy - r, cx, cy + r, Sf(1.8), col);
    },

    drawClose(gr, cx, cy, r, col) {
        gr.SetSmoothingMode(4);
        gr.DrawLine(cx - r, cy - r, cx + r, cy + r, Sf(1.6), col);
        gr.DrawLine(cx + r, cy - r, cx - r, cy + r, Sf(1.6), col);
    },

    drawMenu(gr, cx, cy, r, col) {
        gr.SetSmoothingMode(4);
        const w = r * 1.4;
        const lw = Sf(1.6);
        gr.DrawLine(cx - w / 2, cy - r * 0.55, cx + w / 2, cy - r * 0.55, lw, col);
        gr.DrawLine(cx - w / 2, cy, cx + w / 2, cy, lw, col);
        gr.DrawLine(cx - w / 2, cy + r * 0.55, cx + w / 2, cy + r * 0.55, lw, col);
    },

    drawStar(gr, cx, cy, r, filled, col) {
        gr.SetSmoothingMode(4);
        const pts = [];
        for (let i = 0; i < 10; i++) {
            const rad = (i % 2 === 0) ? r : r * 0.44;
            const ang = -Math.PI / 2 + (i * Math.PI) / 5;
            pts.push(cx + Math.cos(ang) * rad);
            pts.push(cy + Math.sin(ang) * rad);
        }
        if (filled) {
            gr.FillPolygon(col, 0, pts);
        } else {
            const d = Sf(3);
            gr.FillEllipse(cx - d / 2, cy - d / 2, d, d, col);
        }
    },

    drawStars(gr, x, y, rating, maxStars, size, activeCol, inactiveCol) {
        const gap = size * 2.25;
        for (let i = 0; i < maxStars; i++) {
            const filled = i < rating;
            this.drawStar(gr, x + i * gap + size, y, size, filled, filled ? activeCol : inactiveCol);
        }
    },

    drawDisc(gr, cx, cy, r, col) {
        gr.SetSmoothingMode(4);
        gr.DrawEllipse(cx - r, cy - r, r * 2, r * 2, Sf(1.8), col);
        gr.FillEllipse(cx - r * 0.25, cy - r * 0.25, r * 0.5, r * 0.5, col);
    },

    drawChevron(gr, cx, cy, r, expanded, col) {
        gr.SetSmoothingMode(4);
        const lw = Sf(1.5);
        if (expanded) {
            gr.DrawLine(cx - r, cy - r * 0.4, cx, cy + r * 0.5, lw, col);
            gr.DrawLine(cx, cy + r * 0.5, cx + r, cy - r * 0.4, lw, col);
        } else {
            gr.DrawLine(cx - r * 0.4, cy - r, cx + r * 0.5, cy, lw, col);
            gr.DrawLine(cx + r * 0.5, cy, cx - r * 0.4, cy + r, lw, col);
        }
    },

    drawCoverPlaceholder(gr, x, y, w, h) {
        const c = Theme.c;
        gr.FillSolidRect(x, y, w, h, c.coverPlaceholderBg);
        const cx = x + w / 2;
        const cy = y + h / 2;
        const r = Math.min(w, h) * 0.24;
        gr.SetSmoothingMode(4);
        gr.DrawEllipse(cx - r, cy - r, r * 2, r * 2, Sf(2), c.coverPlaceholderFg);
        gr.DrawEllipse(cx - r * 0.32, cy - r * 0.32, r * 0.64, r * 0.64, Sf(1.6), c.coverPlaceholderFg);
    }
};

// ---------------------------------------------------------------------------
// Formatting and hit testing
// ---------------------------------------------------------------------------

/** Draw an image centered inside a box using aspect-fill (cover crop) without stretching. */
function drawCoverFit(gr, img, x, y, w, h) {
    if (!img || w <= 0 || h <= 0 || img.Width <= 0 || img.Height <= 0) return;
    const iw = img.Width;
    const ih = img.Height;
    const srcRatio = iw / ih;
    const dstRatio = w / h;
    let sx = 0, sy = 0, sw = iw, sh = ih;
    if (srcRatio > dstRatio) {
        sw = ih * dstRatio;
        sx = (iw - sw) / 2;
    } else if (srcRatio < dstRatio) {
        sh = iw / dstRatio;
        sy = (ih - sh) / 2;
    }
    gr.SetInterpolationMode(7);
    gr.DrawImage(img, x, y, w, h, sx, sy, sw, sh);
}

/** Format seconds as m:ss, or h:mm:ss for long tracks. */
function formatTime(sec) {
    if (!isFinite(sec) || sec < 0) sec = 0;
    const total = Math.floor(sec);
    const h = Math.floor(total / 3600);
    const m = Math.floor((total % 3600) / 60);
    const s = total % 60;
    const ss = s < 10 ? "0" + s : "" + s;
    if (h > 0) {
        const mm = m < 10 ? "0" + m : "" + m;
        return `${h}:${mm}:${ss}`;
    }
    return `${m}:${ss}`;
}

/** Format a byte count for display; invalid or empty values yield an empty string. */
function formatBytes(bytes) {
    if (!isFinite(bytes) || bytes <= 0) return "";
    if (bytes >= 1073741824) return (bytes / 1073741824).toFixed(2) + " GB";
    if (bytes >= 1048576) return (bytes / 1048576).toFixed(1) + " MB";
    return Math.round(bytes / 1024) + " KB";
}

/** Test a point against an { x, y, w, h } rectangle. */
function pointInRect(x, y, r) {
    return r && x >= r.x && x <= r.x + r.w && y >= r.y && y <= r.y + r.h;
}
