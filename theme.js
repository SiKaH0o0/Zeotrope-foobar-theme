"use strict";

/**
 * Zeotrope theme layer: calm gallery palettes (light/dark), DPI & user zoom
 * scaling, bilingual i18n (EN/ZH), font fallback, image fitting helpers, and
 * pure vector GDI+ icons.
 */

const DT_LEFT = 0x00000000;
const DT_CENTER = 0x00000001;
const DT_RIGHT = 0x00000002;
const DT_VCENTER = 0x00000004;
const DT_WORDBREAK = 0x00000010;
const DT_SINGLELINE = 0x00000020;
const DT_NOPREFIX = 0x00000800;
const DT_END_ELLIPSIS = 0x00008000;

function RGBA(r, g, b, a) {
    return (((a === undefined ? 255 : a) & 0xFF) << 24) | ((r & 0xFF) << 16) | ((g & 0xFF) << 8) | (b & 0xFF);
}

function RGB(r, g, b) {
    return RGBA(r, g, b, 255);
}

function withAlpha(col, a) {
    return ((Math.max(0, Math.min(255, Math.round(a))) & 0xFF) << 24) | (col & 0x00FFFFFF);
}

function lerpColor(c1, c2, t) {
    const k = Math.max(0, Math.min(1, t));
    const a1 = (c1 >>> 24) & 0xFF, r1 = (c1 >>> 16) & 0xFF, g1 = (c1 >>> 8) & 0xFF, b1 = c1 & 0xFF;
    const a2 = (c2 >>> 24) & 0xFF, r2 = (c2 >>> 16) & 0xFF, g2 = (c2 >>> 8) & 0xFF, b2 = c2 & 0xFF;
    return RGBA(
        Math.round(r1 + (r2 - r1) * k),
        Math.round(g1 + (g2 - g1) * k),
        Math.round(b1 + (b2 - b1) * k),
        Math.round(a1 + (a2 - a1) * k)
    );
}

function easeOutCubic(t) {
    const c = Math.max(0, Math.min(1, t));
    return 1 - Math.pow(1 - c, 3);
}

// ---------------------------------------------------------------------------
// Palettes (quiet, immersive gallery light + deep cinema dark)
// ---------------------------------------------------------------------------

const THEMES = {
    light: {
        name: "light",
        bg: RGB(255, 255, 255),
        bgSidebar: RGB(247, 246, 243),
        bgPlayer: RGB(255, 255, 255),
        bgHover: RGB(240, 238, 233),
        bgRowHover: RGB(247, 246, 243),
        bgSelectedSoft: RGB(252, 239, 224),
        bgInput: RGB(236, 234, 228),
        bgScrollThumb: RGBA(31, 31, 30, 48),
        bgScrollThumbHover: RGBA(232, 138, 46, 170),
        border: RGB(234, 232, 227),
        borderStrong: RGB(214, 210, 203),
        divider: RGB(236, 234, 229),
        accent: RGB(232, 138, 46),
        accentHover: RGB(214, 118, 28),
        accentSoft: RGBA(232, 138, 46, 28),
        accentText: RGB(212, 116, 26),
        text: RGB(31, 31, 30),
        textSecondary: RGB(118, 116, 112),
        textMuted: RGB(164, 160, 153),
        textOnAccent: RGB(255, 255, 255),
        playBtnBg: RGB(31, 31, 30),
        playBtnFg: RGB(255, 255, 255),
        playBtnHover: RGB(232, 138, 46),
        heartActive: RGB(232, 93, 74),
        heartBg: RGBA(232, 93, 74, 24),
        danger: RGB(220, 68, 56),
        dangerBg: RGBA(220, 68, 56, 22),
        waveBg: RGB(214, 212, 208),
        wavePlayed: RGB(232, 138, 46),
        folderBg: RGB(238, 232, 223),
        folderFg: RGB(196, 134, 68),
        coverPlaceholderBg: RGB(238, 236, 231),
        coverPlaceholderFg: RGB(178, 173, 165),
        iconMain: RGB(48, 48, 46),
        iconMuted: RGB(138, 134, 128),
        shadow: RGBA(0, 0, 0, 28),
        shadowStrong: RGBA(0, 0, 0, 56),
        menuBg: RGB(255, 255, 255),
        menuBorder: RGB(223, 221, 214),
        menuSwitchOff: RGB(214, 210, 203),
        zoetropeBg: RGB(244, 242, 238),
        zoetropeScrim: RGBA(244, 242, 238, 206),
        zoetropeGap: RGB(228, 224, 218),
        zoetropeLyricActive: RGB(28, 28, 26),
        zoetropeLyricDim: RGBA(64, 62, 58, 120),
        zoetropeArrowBg: RGBA(255, 255, 255, 185),
        imeUnderline: RGB(232, 138, 46)
    },
    dark: {
        name: "dark",
        bg: RGB(22, 24, 28),
        bgSidebar: RGB(17, 19, 22),
        bgPlayer: RGB(16, 18, 21),
        bgHover: RGB(32, 35, 41),
        bgRowHover: RGB(29, 32, 38),
        bgSelectedSoft: RGB(48, 36, 24),
        bgInput: RGB(32, 35, 42),
        bgScrollThumb: RGBA(255, 255, 255, 44),
        bgScrollThumbHover: RGBA(240, 147, 54, 190),
        border: RGB(38, 41, 48),
        borderStrong: RGB(58, 62, 72),
        divider: RGB(34, 37, 43),
        accent: RGB(240, 147, 54),
        accentHover: RGB(250, 164, 76),
        accentSoft: RGBA(240, 147, 54, 34),
        accentText: RGB(246, 164, 82),
        text: RGB(240, 241, 244),
        textSecondary: RGB(150, 154, 164),
        textMuted: RGB(99, 103, 114),
        textOnAccent: RGB(255, 255, 255),
        playBtnBg: RGB(240, 241, 244),
        playBtnFg: RGB(18, 20, 24),
        playBtnHover: RGB(240, 147, 54),
        heartActive: RGB(238, 102, 86),
        heartBg: RGBA(238, 102, 86, 36),
        danger: RGB(242, 98, 86),
        dangerBg: RGBA(242, 98, 86, 32),
        waveBg: RGB(66, 71, 80),
        wavePlayed: RGB(240, 147, 54),
        folderBg: RGB(36, 33, 29),
        folderFg: RGB(224, 146, 68),
        coverPlaceholderBg: RGB(34, 37, 43),
        coverPlaceholderFg: RGB(88, 94, 106),
        iconMain: RGB(226, 229, 235),
        iconMuted: RGB(130, 136, 148),
        shadow: RGBA(0, 0, 0, 96),
        shadowStrong: RGBA(0, 0, 0, 140),
        menuBg: RGB(28, 31, 37),
        menuBorder: RGB(50, 54, 64),
        menuSwitchOff: RGB(66, 71, 82),
        zoetropeBg: RGB(12, 13, 16),
        zoetropeScrim: RGBA(12, 13, 16, 198),
        zoetropeGap: RGB(6, 7, 9),
        zoetropeLyricActive: RGB(248, 249, 252),
        zoetropeLyricDim: RGBA(210, 214, 224, 108),
        zoetropeArrowBg: RGBA(24, 26, 32, 175),
        imeUnderline: RGB(240, 147, 54)
    }
};

// ---------------------------------------------------------------------------
// Bilingual i18n
// ---------------------------------------------------------------------------

const I18N = {
    en: {
        emptyLibrary: "Click ⚙ at top-right to add music",
        emptySearch: "No matching results",
        favCollection: "Favorites",
        emptyFavorites: "Heart tracks or folders to pin them here",
        emptyPlaylist: "Playlist is empty",
        searchPlaceholder: "Search...",
        tracksCount: "tracks",
        trackSingular: "track",
        noLyrics: "No lyrics",
        idleTitle: "Zeotrope",
        menuAddFolder: "Add Folder...",
        menuAddFiles: "Add Files...",
        menuNewPlaylist: "New Playlist",
        menuSwitchPlaylist: "Switch Playlist",
        menuFavoritesToPlaylist: "Play Favorites",
        plRename: "Rename",
        plRenamePrompt: "Enter playlist name:",
        plDelete: "Delete playlist",
        plAllPlaylists: "All playlists",
        menuDarkMode: "Dark Mode",
        menuNativeBars: "Native UI Bars",
        barToolbars: "Toolbars",
        barMainMenu: "Menu Bar",
        barStatusBar: "Status Bar",
        barStatusPane: "Status Pane",
        menuWaveform: "Seekbar Waveform",
        menuRowWidth: "Row Width",
        rowWidthShort: "Short",
        rowWidthMedium: "Medium",
        rowWidthFull: "Full",
        rowWidthBadgeShort: "Short",
        rowWidthBadgeMedium: "Medium",
        rowWidthBadgeFull: "Full",
        menuRowHeight: "Row Height",
        rowHeightShort: "Compact",
        rowHeightMedium: "Medium",
        rowHeightTall: "Tall",
        rowHeightBadgeShort: "Compact",
        rowHeightBadgeMedium: "Medium",
        rowHeightBadgeTall: "Tall",
        menuTrackTags: "Track Tags",
        tagCountOff: "Off",
        tagCountFmt: "{n}",
        tagCodec: "Codec",
        tagBits: "Bit Depth",
        tagSampleRate: "Sample Rate",
        tagBitrate: "Bitrate",
        tagChannels: "Channels",
        tagEncoding: "Encoding",
        tagFileSize: "File Size",
        tagYear: "Year",
        tagGenre: "Genre",
        tagAllOn: "Enable All",
        tagAllOff: "Disable All",
        tagReset: "Reset Defaults",
        tagStereo: "Stereo",
        tagMono: "Mono",
        tagLossless: "Lossless",
        tagLossy: "Lossy",
        menuZoom: "UI Scale",
        zoomCompact: "Compact (85%)",
        zoomDefault: "Auto DPI (100%)",
        zoomLarge: "Large (115%)",
        zoomXL: "Extra Large (130%)",
        menuLang: "Language / 语言",
        menuRefresh: "Refresh Library",
        menuMainMenu: "foobar2000 Menu...",
        menuPrefs: "foobar2000 Preferences",
        menuReload: "Reload Theme",
        tipSearch: "Search library",
        tipCollapse: "Collapse sidebar",
        tipExpand: "Expand sidebar",
        tipSettings: "Settings & Import",
        tipTheme: "Toggle Light / Dark",
        tipMin: "Minimize",
        tipMax: "Maximize / Restore",
        tipClose: "Close",
        tipPlay: "Play / Pause",
        tipPrev: "Previous",
        tipNext: "Next",
        tipFav: "Favorite",
        tipUnfav: "Remove Favorite",
        tipReplacePlay: "Replace playlist & play",
        tipAppend: "Append to playlist",
        tipRemove: "Remove from playlist",
        menuPlayNow: "Play now",
        menuOpenZoetrope: "Open Zoetrope view",
        menuRemoveFromLib: "Remove",
        menuRestoreHidden: "Restore hidden items",
        menuMoreNative: "Properties & more...",
        tipModeDefault: "Sequential",
        tipModeRepeatOne: "Repeat track",
        tipModeShuffle: "Shuffle",
        tipMute: "Mute / Unmute",
        tipAudioSpec: "Open Preferences (Output / DSP)",
        tipDetails: "Open Zoetrope view",
        tipCloseDetails: "Back to playlist (Esc)"
    },
    zh: {
        emptyLibrary: "点击右上角 ⚙ 导入音乐",
        emptySearch: "无匹配结果",
        favCollection: "我喜欢的",
        emptyFavorites: "给歌曲或文件夹点爱心即可置顶到这里",
        emptyPlaylist: "播放列表为空",
        searchPlaceholder: "搜索...",
        tracksCount: "首",
        trackSingular: "首",
        noLyrics: "暂无歌词",
        idleTitle: "Zeotrope",
        menuAddFolder: "导入文件夹...",
        menuAddFiles: "导入单个文件...",
        menuNewPlaylist: "新建播放列表",
        menuSwitchPlaylist: "切换播放列表",
        menuFavoritesToPlaylist: "播放我收藏的歌曲",
        plRename: "重命名",
        plRenamePrompt: "请输入新的播放列表名称：",
        plDelete: "删除播放列表",
        plAllPlaylists: "全部播放列表",
        menuDarkMode: "深色模式",
        menuNativeBars: "原生界面栏",
        barToolbars: "工具栏",
        barMainMenu: "菜单栏",
        barStatusBar: "状态栏",
        barStatusPane: "状态面板",
        menuWaveform: "进度条声波",
        menuRowWidth: "列表宽度",
        rowWidthShort: "短",
        rowWidthMedium: "中",
        rowWidthFull: "长",
        rowWidthBadgeShort: "短",
        rowWidthBadgeMedium: "中",
        rowWidthBadgeFull: "长",
        menuRowHeight: "列表高度",
        rowHeightShort: "紧凑",
        rowHeightMedium: "适中",
        rowHeightTall: "宽松",
        rowHeightBadgeShort: "紧凑",
        rowHeightBadgeMedium: "适中",
        rowHeightBadgeTall: "宽松",
        menuTrackTags: "歌曲标签",
        tagCountOff: "关闭",
        tagCountFmt: "{n} 项",
        tagCodec: "格式",
        tagBits: "位深",
        tagSampleRate: "采样率",
        tagBitrate: "码率",
        tagChannels: "声道",
        tagEncoding: "编码属性",
        tagFileSize: "文件大小",
        tagYear: "年份",
        tagGenre: "流派",
        tagAllOn: "全部开启",
        tagAllOff: "全部关闭",
        tagReset: "恢复默认",
        tagStereo: "立体声",
        tagMono: "单声道",
        tagLossless: "无损",
        tagLossy: "有损",
        menuZoom: "界面缩放",
        zoomCompact: "紧凑 (85%)",
        zoomDefault: "自动 DPI (100%)",
        zoomLarge: "稍大 (115%)",
        zoomXL: "超大 (130%)",
        menuLang: "Language / 语言",
        menuRefresh: "刷新曲库",
        menuMainMenu: "foobar2000 主菜单...",
        menuPrefs: "foobar2000 偏好设置",
        menuReload: "重新加载主题",
        tipSearch: "搜索曲库",
        tipCollapse: "收起侧栏",
        tipExpand: "展开侧栏",
        tipSettings: "设置与导入",
        tipTheme: "切换浅色 / 深色",
        tipMin: "最小化",
        tipMax: "最大化 / 还原",
        tipClose: "关闭",
        tipPlay: "播放 / 暂停",
        tipPrev: "上一曲",
        tipNext: "下一曲",
        tipFav: "收藏",
        tipUnfav: "取消收藏",
        tipReplacePlay: "替换播放列表并播放",
        tipAppend: "添加到当前播放列表",
        tipRemove: "从播放列表移除",
        menuPlayNow: "立即播放",
        menuOpenZoetrope: "打开走马灯详情",
        menuRemoveFromLib: "移除",
        menuRestoreHidden: "恢复已隐藏曲目",
        menuMoreNative: "属性与更多...",
        tipModeDefault: "顺序播放",
        tipModeRepeatOne: "单曲循环",
        tipModeShuffle: "列表随机",
        tipMute: "静音 / 取消静音",
        tipAudioSpec: "打开偏好设置（输出 / DSP）",
        tipDetails: "打开走马灯详情页",
        tipCloseDetails: "返回播放列表 (Esc)"
    }
};

// ---------------------------------------------------------------------------
// Active Theme State & HiDPI Scaling
// ---------------------------------------------------------------------------

const Theme = {
    mode: "light",
    lang: "zh",
    c: THEMES.light,
    dpiScale: 1,
    userZoom: 1,
    scale: 1,
    fonts: {},

    init() {
        const saved = window.GetProperty("Zeotrope.ThemeMode", "light");
        this.setMode(saved === "dark" ? "dark" : "light", false);
        const savedLang = window.GetProperty("Zeotrope.Lang", "zh");
        this.lang = (savedLang === "en") ? "en" : "zh";
        this.dpiScale = (typeof window.DPI === "number" && window.DPI > 0) ? (window.DPI / 96) : 1;
        const z = parseFloat(window.GetProperty("Zeotrope.UserZoom", "1.0"));
        this.userZoom = (isFinite(z) && z >= 0.7 && z <= 2.0) ? z : 1.0;
        this.rebuildScale();
    },

    setLang(lang) {
        this.lang = (lang === "en") ? "en" : "zh";
        window.SetProperty("Zeotrope.Lang", this.lang);
        this.rebuildScale();
    },

    setUserZoom(z) {
        this.userZoom = Math.max(0.7, Math.min(2.0, z));
        window.SetProperty("Zeotrope.UserZoom", String(this.userZoom));
        this.rebuildScale();
        if (typeof updateWindowSizeLimits === "function") updateWindowSizeLimits();
    },

    pickFontFamily() {
        if (this.lang === "zh") {
            try {
                if (utils.CheckFont("Microsoft YaHei UI", 1)) return "Microsoft YaHei UI";
                if (utils.CheckFont("Microsoft YaHei", 1)) return "Microsoft YaHei";
            } catch (e) {}
        }
        return "Segoe UI";
    },

    rebuildScale() {
        this.scale = this.dpiScale * this.userZoom;
        const fam = this.pickFontFamily();
        const numFam = "Segoe UI";
        const fs = (px) => Math.max(9, Math.round(px * this.scale));
        this.fonts = {
            titleXl: gdi.Font(fam, fs(20), 1),
            titleLg: gdi.Font(fam, fs(16), 1),
            titleMd: gdi.Font(fam, fs(14), 1),
            rowTitle: gdi.Font(fam, fs(15), 0),
            rowTitleBold: gdi.Font(fam, fs(15), 1),
            rowTitleLg: gdi.Font(fam, fs(16), 0),
            body: gdi.Font(fam, fs(13), 0),
            bodyBold: gdi.Font(fam, fs(13), 1),
            menu: gdi.Font(fam, fs(14), 0),
            menuBold: gdi.Font(fam, fs(14), 1),
            small: gdi.Font(fam, fs(12), 0),
            smallBold: gdi.Font(fam, fs(12), 1),
            tiny: gdi.Font(numFam, fs(10.5), 0),
            tinyBold: gdi.Font(numFam, fs(10.5), 1),
            lyric: gdi.Font(fam, fs(15), 0),
            lyricActive: gdi.Font(fam, fs(18), 1),
            search: gdi.Font(fam, fs(12), 0)
        };
        if (typeof resetTooltip === "function") resetTooltip();
    },

    setMode(mode, save = true) {
        this.mode = mode === "dark" ? "dark" : "light";
        this.c = THEMES[this.mode];
        if (save) window.SetProperty("Zeotrope.ThemeMode", this.mode);
    },

    toggle() {
        this.setMode(this.mode === "light" ? "dark" : "light", true);
    }
};

function T(key) {
    const dict = I18N[Theme.lang] || I18N.zh;
    return dict[key] !== undefined ? dict[key] : (I18N.en[key] || key);
}

function S(v) {
    return Math.round(v * Theme.scale);
}

function Sf(v) {
    return v * Theme.scale;
}

// ---------------------------------------------------------------------------
// Crisp Anti-Aliased Vector Icons (no external assets)
// ---------------------------------------------------------------------------

function safeFillRoundRect(gr, x, y, w, h, rx, ry, col) {
    if (w <= 0 || h <= 0) return;
    const arx = Math.min(rx, w * 0.49);
    const ary = Math.min(ry, h * 0.49);
    if (arx <= 0.25 || ary <= 0.25) {
        gr.FillSolidRect(x, y, w, h, col);
    } else {
        gr.FillRoundRect(x, y, w, h, arx, ary, col);
    }
}

const Icons = {
    drawPlay(gr, cx, cy, r, col) {
        gr.SetSmoothingMode(4);
        const ox = cx + r * 0.14;
        gr.FillPolygon(col, 0, [
            ox - r * 0.62, cy - r * 0.72,
            ox + r * 0.76, cy,
            ox - r * 0.62, cy + r * 0.72
        ]);
    },

    drawPause(gr, cx, cy, r, col) {
        gr.SetSmoothingMode(4);
        const bw = Math.max(Sf(2.4), r * 0.34);
        const bh = r * 1.28;
        const gap = r * 0.22;
        const rad = Math.min(Sf(1.4), bw * 0.45);
        safeFillRoundRect(gr, cx - gap - bw, cy - bh / 2, bw, bh, rad, rad, col);
        safeFillRoundRect(gr, cx + gap, cy - bh / 2, bw, bh, rad, rad, col);
    },

    drawPrev(gr, cx, cy, r, col) {
        gr.SetSmoothingMode(4);
        const bw = Math.max(Sf(1.9), r * 0.24);
        const bh = r * 1.22;
        const rad = Math.min(Sf(1), bw * 0.45);
        safeFillRoundRect(gr, cx - r * 0.74, cy - bh / 2, bw, bh, rad, rad, col);
        gr.FillPolygon(col, 0, [
            cx + r * 0.72, cy - r * 0.62,
            cx - r * 0.40, cy,
            cx + r * 0.72, cy + r * 0.62
        ]);
    },

    drawNext(gr, cx, cy, r, col) {
        gr.SetSmoothingMode(4);
        const bw = Math.max(Sf(1.9), r * 0.24);
        const bh = r * 1.22;
        const rad = Math.min(Sf(1), bw * 0.45);
        safeFillRoundRect(gr, cx + r * 0.74 - bw, cy - bh / 2, bw, bh, rad, rad, col);
        gr.FillPolygon(col, 0, [
            cx - r * 0.72, cy - r * 0.62,
            cx + r * 0.40, cy,
            cx - r * 0.72, cy + r * 0.62
        ]);
    },

    drawShuffle(gr, cx, cy, r, col) {
        gr.SetSmoothingMode(4);
        const w = r * 1.45;
        const h = r * 0.92;
        const lw = Sf(1.6);
        const ah = Sf(3.6);
        gr.DrawLine(cx - w / 2, cy - h / 2, cx + w / 2, cy + h / 2, lw, col);
        gr.DrawLine(cx - w / 2, cy + h / 2, cx + w / 2, cy - h / 2, lw, col);
        gr.DrawLine(cx + w / 2 - ah, cy - h / 2, cx + w / 2, cy - h / 2, lw, col);
        gr.DrawLine(cx + w / 2, cy - h / 2, cx + w / 2, cy - h / 2 + ah, lw, col);
        gr.DrawLine(cx + w / 2 - ah, cy + h / 2, cx + w / 2, cy + h / 2, lw, col);
        gr.DrawLine(cx + w / 2, cy + h / 2, cx + w / 2, cy + h / 2 - ah, lw, col);
    },

    drawSequential(gr, cx, cy, r, col) {
        // Two stacked horizontal right-pointing arrows (top upper barb, bottom lower barb).
        gr.SetSmoothingMode(4);
        const lw = Sf(1.6);
        const xL = cx - r * 0.88;
        const xR = cx + r * 0.88;
        const dy = r * 0.38;
        const ah = r * 0.36;
        // Top arrow (single upper barb)
        gr.DrawLine(xL, cy - dy, xR, cy - dy, lw, col);
        gr.DrawLine(xR, cy - dy, xR - ah, cy - dy - ah * 0.85, lw, col);
        // Bottom arrow (single lower barb)
        gr.DrawLine(xL, cy + dy, xR, cy + dy, lw, col);
        gr.DrawLine(xR, cy + dy, xR - ah, cy + dy + ah * 0.85, lw, col);
    },

    drawRepeat(gr, cx, cy, r, col) {
        // Open rounded loop with opposing outward curved arrows and a centered "1".
        gr.SetSmoothingMode(4);
        const lw = Sf(1.55);
        const hw = r * 0.88;
        const hh = r * 0.62;
        const cr = r * 0.30;
        const ah = r * 0.28;
        const steps = 8;

        const drawQuad = (x0, y0, x1, y1, x2, y2) => {
            let px = x0;
            let py = y0;
            for (let i = 1; i <= steps; i++) {
                const t = i / steps;
                const mt = 1 - t;
                const nx = mt * mt * x0 + 2 * mt * t * x1 + t * t * x2;
                const ny = mt * mt * y0 + 2 * mt * t * y1 + t * t * y2;
                gr.DrawLine(px, py, nx, ny, lw, col);
                px = nx;
                py = ny;
            }
        };

        // Upper-right path: top -> rounded top-right corner -> down right side + outer barb
        gr.DrawLine(cx - hw + cr * 0.55, cy - hh, cx + hw - cr, cy - hh, lw, col);
        drawQuad(cx + hw - cr, cy - hh, cx + hw, cy - hh, cx + hw, cy - hh + cr);
        gr.DrawLine(cx + hw, cy - hh + cr, cx + hw, cy + hh * 0.52, lw, col);
        gr.DrawLine(cx + hw, cy + hh * 0.52, cx + hw + ah, cy + hh * 0.52 - ah * 0.9, lw, col);

        // Lower-left path: bottom -> rounded bottom-left corner -> up left side + outer barb
        gr.DrawLine(cx + hw - cr * 0.55, cy + hh, cx - hw + cr, cy + hh, lw, col);
        drawQuad(cx - hw + cr, cy + hh, cx - hw, cy + hh, cx - hw, cy + hh - cr);
        gr.DrawLine(cx - hw, cy + hh - cr, cx - hw, cy - hh * 0.52, lw, col);
        gr.DrawLine(cx - hw, cy - hh * 0.52, cx - hw - ah, cy - hh * 0.52 + ah * 0.9, lw, col);

        // Centered "1"
        gr.DrawLine(cx, cy - r * 0.30, cx, cy + r * 0.32, lw, col);
    },

    drawHeart(gr, cx, cy, r, filled, col) {
        gr.SetSmoothingMode(4);
        // Smooth symmetric heart built from parametric points.
        const pts = [];
        const steps = 20;
        for (let i = 0; i < steps; i++) {
            const t = (Math.PI * 2 * i) / steps;
            const px = 16 * Math.pow(Math.sin(t), 3);
            const py = -(13 * Math.cos(t) - 5 * Math.cos(2 * t) - 2 * Math.cos(3 * t) - Math.cos(4 * t));
            pts.push(cx + (px / 17) * r);
            pts.push(cy + ((py - 1.2) / 16) * r);
        }
        if (filled) {
            gr.FillPolygon(col, 0, pts);
        } else {
            gr.DrawPolygon(col, Sf(1.5), pts);
        }
    },

    drawReplacePlay(gr, cx, cy, r, col) {
        // Minimal "replace playlist & play" glyph: triangle + two short queue bars.
        gr.SetSmoothingMode(4);
        const lw = Sf(1.5);
        gr.FillPolygon(col, 0, [
            cx - r * 0.85, cy - r * 0.55,
            cx - r * 0.05, cy,
            cx - r * 0.85, cy + r * 0.55
        ]);
        gr.DrawLine(cx + r * 0.15, cy - r * 0.45, cx + r * 0.9, cy - r * 0.45, lw, col);
        gr.DrawLine(cx + r * 0.15, cy, cx + r * 0.9, cy, lw, col);
        gr.DrawLine(cx + r * 0.15, cy + r * 0.45, cx + r * 0.72, cy + r * 0.45, lw, col);
    },

    drawFolder(gr, x, y, w, h, bgCol, fgCol) {
        gr.SetSmoothingMode(4);
        const rad = Sf(6);
        gr.FillRoundRect(x, y, w, h, rad, rad, bgCol);
        const fw = w * 0.54;
        const fh = h * 0.38;
        const fx = x + (w - fw) / 2;
        const fy = y + (h - fh) / 2 + h * 0.04;
        // Folder tab
        safeFillRoundRect(gr, fx, fy - fh * 0.24, fw * 0.44, fh * 0.40, Sf(2), Sf(2), fgCol);
        // Folder body
        safeFillRoundRect(gr, fx, fy, fw, fh, Sf(2.5), Sf(2.5), fgCol);
    },

    drawSidebarToggle(gr, cx, cy, r, collapsed, col) {
        gr.SetSmoothingMode(4);
        const w = r * 1.9;
        const h = r * 1.55;
        const lw = Sf(1.5);
        const x0 = cx - w / 2;
        const y0 = cy - h / 2;
        gr.DrawRoundRect(x0, y0, w, h, Sf(2.8), Sf(2.8), lw, col);
        const splitX = x0 + w * 0.36;
        gr.DrawLine(splitX, y0, splitX, y0 + h, lw, col);
        if (!collapsed) {
            gr.FillSolidRect(x0 + Sf(2), y0 + Sf(2), Math.max(Sf(2), splitX - x0 - Sf(3)), h - Sf(4), withAlpha(col, 65));
        }
    },

    drawGear(gr, cx, cy, r, col) {
        // Classic 6-tooth mechanical cogwheel silhouette (clearly distinct from the Sun icon).
        gr.SetSmoothingMode(4);
        const lw = Sf(1.45);
        const teeth = 6;
        const step = (Math.PI * 2) / teeth;
        const rOuter = r * 1.02;
        const rInner = r * 0.72;
        const pts = [];
        for (let i = 0; i < teeth; i++) {
            const base = i * step - Math.PI / 2;
            const a0 = base - step * 0.25;
            const a1 = base - step * 0.14;
            const a2 = base + step * 0.14;
            const a3 = base + step * 0.25;
            pts.push(cx + Math.cos(a0) * rInner, cy + Math.sin(a0) * rInner);
            pts.push(cx + Math.cos(a1) * rOuter, cy + Math.sin(a1) * rOuter);
            pts.push(cx + Math.cos(a2) * rOuter, cy + Math.sin(a2) * rOuter);
            pts.push(cx + Math.cos(a3) * rInner, cy + Math.sin(a3) * rInner);
        }
        gr.DrawPolygon(col, lw, pts);
        const boreR = r * 0.30;
        gr.DrawEllipse(cx - boreR, cy - boreR, boreR * 2, boreR * 2, lw, col);
    },

    drawVolume(gr, cx, cy, r, col, muted) {
        gr.SetSmoothingMode(4);
        const lw = Sf(1.5);
        gr.FillPolygon(col, 0, [
            cx - r * 0.8, cy - r * 0.34,
            cx - r * 0.35, cy - r * 0.34,
            cx + r * 0.12, cy - r * 0.76,
            cx + r * 0.12, cy + r * 0.76,
            cx - r * 0.35, cy + r * 0.34,
            cx - r * 0.8, cy + r * 0.34
        ]);
        if (muted) {
            gr.DrawLine(cx + r * 0.36, cy - r * 0.36, cx + r * 0.92, cy + r * 0.36, lw, col);
            gr.DrawLine(cx + r * 0.92, cy - r * 0.36, cx + r * 0.36, cy + r * 0.36, lw, col);
        } else {
            gr.DrawLine(cx + r * 0.42, cy - r * 0.35, cx + r * 0.42, cy + r * 0.35, lw, col);
            gr.DrawLine(cx + r * 0.74, cy - r * 0.58, cx + r * 0.74, cy + r * 0.58, lw, col);
        }
    },

    drawSunMoon(gr, cx, cy, r, isDark, col) {
        gr.SetSmoothingMode(4);
        if (isDark) {
            const ir = r * 0.45;
            gr.DrawEllipse(cx - ir, cy - ir, ir * 2, ir * 2, Sf(1.5), col);
            for (let i = 0; i < 8; i++) {
                const a = (Math.PI * 2 * i) / 8;
                gr.DrawLine(
                    cx + Math.cos(a) * r * 0.68,
                    cy + Math.sin(a) * r * 0.68,
                    cx + Math.cos(a) * r * 0.95,
                    cy + Math.sin(a) * r * 0.95,
                    Sf(1.4),
                    col
                );
            }
        } else {
            // Exact circle-circle intersection crescent (no opaque cutout hack).
            const R = r * 0.76;
            const rc = r * 0.64;
            const d = r * 0.42;
            const dir = -Math.PI * 0.22; // cutout faces upper-right
            const ix = cx + Math.cos(dir) * d;
            const iy = cy + Math.sin(dir) * d;
            const a = (R * R - rc * rc + d * d) / (2 * d);
            const alpha = Math.acos(Math.max(-1, Math.min(1, a / R)));
            const beta = Math.acos(Math.max(-1, Math.min(1, (d - a) / rc)));
            const pts = [];
            const steps = 16;
            // Outer arc going the long way around the left/bottom from (dir + alpha) to (dir + 2*PI - alpha)
            for (let i = 0; i <= steps; i++) {
                const ang = (dir + alpha) + ((Math.PI * 2 - 2 * alpha) * i) / steps;
                pts.push(cx + Math.cos(ang) * R);
                pts.push(cy + Math.sin(ang) * R);
            }
            // Inner concave arc returning from top horn (dir + PI + beta) back to bottom horn (dir + PI - beta)
            for (let i = 0; i <= steps; i++) {
                const ang = (dir + Math.PI + beta) - ((2 * beta) * i) / steps;
                pts.push(ix + Math.cos(ang) * rc);
                pts.push(iy + Math.sin(ang) * rc);
            }
            gr.FillPolygon(col, 0, pts);
        }
    },

    drawSearch(gr, cx, cy, r, col) {
        gr.SetSmoothingMode(4);
        const cr = r * 0.56;
        gr.DrawEllipse(cx - cr - Sf(0.8), cy - cr - Sf(0.8), cr * 2, cr * 2, Sf(1.6), col);
        gr.DrawLine(cx + cr * 0.6, cy + cr * 0.6, cx + r * 0.92, cy + r * 0.92, Sf(1.8), col);
    },

    drawPlus(gr, cx, cy, r, col) {
        gr.SetSmoothingMode(4);
        gr.DrawLine(cx - r, cy, cx + r, cy, Sf(1.6), col);
        gr.DrawLine(cx, cy - r, cx, cy + r, Sf(1.6), col);
    },

    drawClose(gr, cx, cy, r, col) {
        gr.SetSmoothingMode(4);
        gr.DrawLine(cx - r, cy - r, cx + r, cy + r, Sf(1.5), col);
        gr.DrawLine(cx + r, cy - r, cx - r, cy + r, Sf(1.5), col);
    },

    drawChevronLeft(gr, cx, cy, r, col) {
        gr.SetSmoothingMode(4);
        const lw = Sf(1.8);
        gr.DrawLine(cx + r * 0.4, cy - r, cx - r * 0.45, cy, lw, col);
        gr.DrawLine(cx - r * 0.45, cy, cx + r * 0.4, cy + r, lw, col);
    },

    drawChevronRight(gr, cx, cy, r, col) {
        gr.SetSmoothingMode(4);
        const lw = Sf(1.8);
        gr.DrawLine(cx - r * 0.4, cy - r, cx + r * 0.45, cy, lw, col);
        gr.DrawLine(cx + r * 0.45, cy, cx - r * 0.4, cy + r, lw, col);
    },

    drawChevronDown(gr, cx, cy, r, col) {
        gr.SetSmoothingMode(4);
        const lw = Sf(1.8);
        gr.DrawLine(cx - r, cy - r * 0.35, cx, cy + r * 0.48, lw, col);
        gr.DrawLine(cx, cy + r * 0.48, cx + r, cy - r * 0.35, lw, col);
    },

    drawChevronUp(gr, cx, cy, r, col) {
        gr.SetSmoothingMode(4);
        const lw = Sf(1.8);
        gr.DrawLine(cx - r, cy + r * 0.35, cx, cy - r * 0.48, lw, col);
        gr.DrawLine(cx, cy - r * 0.48, cx + r, cy + r * 0.35, lw, col);
    },

    drawTrash(gr, cx, cy, r, col) {
        gr.SetSmoothingMode(4);
        const lw = Sf(1.45);
        const tw = r * 1.18;
        const topY = cy - r * 0.46;
        const botY = cy + r * 0.78;
        gr.DrawLine(cx - tw * 0.62, topY, cx + tw * 0.62, topY, lw, col);
        gr.DrawLine(cx - tw * 0.24, topY - r * 0.26, cx + tw * 0.24, topY - r * 0.26, lw, col);
        gr.DrawLine(cx - tw * 0.44, topY, cx - tw * 0.36, botY, lw, col);
        gr.DrawLine(cx + tw * 0.44, topY, cx + tw * 0.36, botY, lw, col);
        gr.DrawLine(cx - tw * 0.36, botY, cx + tw * 0.36, botY, lw, col);
        gr.DrawLine(cx - tw * 0.14, topY + r * 0.3, cx - tw * 0.12, botY - r * 0.22, Sf(1.1), col);
        gr.DrawLine(cx + tw * 0.14, topY + r * 0.3, cx + tw * 0.12, botY - r * 0.22, Sf(1.1), col);
    },

    drawFolderOutline(gr, cx, cy, r, col) {
        gr.SetSmoothingMode(4);
        const lw = Sf(1.4);
        const w = r * 1.95;
        const h = r * 1.38;
        const x = cx - w / 2;
        const y = cy - h / 2 + r * 0.08;
        const tabW = w * 0.44;
        const tabH = h * 0.22;
        const pts = [
            x, y - tabH,
            x + tabW * 0.85, y - tabH,
            x + tabW, y,
            x + w, y,
            x + w, y + h,
            x, y + h
        ];
        gr.DrawPolygon(col, lw, pts);
    },

    drawMusicNote(gr, cx, cy, r, col) {
        gr.SetSmoothingMode(4);
        const lw = Sf(1.45);
        const rx = r * 0.36;
        const ry = r * 0.28;
        const hx1 = cx - r * 0.46;
        const hy1 = cy + r * 0.56;
        const hx2 = cx + r * 0.48;
        const hy2 = cy + r * 0.40;
        gr.FillEllipse(hx1 - rx, hy1 - ry, rx * 2, ry * 2, col);
        gr.FillEllipse(hx2 - rx, hy2 - ry, rx * 2, ry * 2, col);
        gr.DrawLine(hx1 + rx * 0.78, hy1 - ry * 0.1, hx1 + rx * 0.78, cy - r * 0.66, lw, col);
        gr.DrawLine(hx2 + rx * 0.78, hy2 - ry * 0.1, hx2 + rx * 0.78, cy - r * 0.82, lw, col);
        gr.DrawLine(hx1 + rx * 0.78, cy - r * 0.66, hx2 + rx * 0.78, cy - r * 0.82, Sf(2.0), col);
    },

    drawList(gr, cx, cy, r, col) {
        gr.SetSmoothingMode(4);
        const lw = Sf(1.45);
        const ys = [cy - r * 0.55, cy, cy + r * 0.55];
        for (const yy of ys) {
            gr.FillEllipse(cx - r * 0.85 - Sf(1), yy - Sf(1), Sf(2), Sf(2), col);
            gr.DrawLine(cx - r * 0.42, yy, cx + r * 0.88, yy, lw, col);
        }
    },

    drawWaveIcon(gr, cx, cy, r, col) {
        gr.SetSmoothingMode(4);
        const heights = [0.46, 1.0, 0.72, 1.18, 0.52];
        const step = r * 0.44;
        const bw = Math.max(Sf(1.5), r * 0.24);
        for (let i = 0; i < heights.length; i++) {
            const bx = cx + (i - 2) * step - bw / 2;
            const bh = r * heights[i] * 1.12;
            safeFillRoundRect(gr, bx, cy - bh / 2, bw, bh, bw / 2, bw / 2, col);
        }
    },

    drawScale(gr, cx, cy, r, col) {
        gr.SetSmoothingMode(4);
        const lw = Sf(1.4);
        const d = r * 0.78;
        gr.DrawLine(cx - d, cy + d, cx + d, cy - d, lw, col);
        // top-right arrow
        gr.DrawLine(cx + d - r * 0.55, cy - d, cx + d, cy - d, lw, col);
        gr.DrawLine(cx + d, cy - d, cx + d, cy - d + r * 0.55, lw, col);
        // bottom-left arrow
        gr.DrawLine(cx - d + r * 0.55, cy + d, cx - d, cy + d, lw, col);
        gr.DrawLine(cx - d, cy + d, cx - d, cy + d - r * 0.55, lw, col);
    },

    drawGlobe(gr, cx, cy, r, col) {
        gr.SetSmoothingMode(4);
        const lw = Sf(1.3);
        const grR = r * 0.86;
        gr.DrawEllipse(cx - grR, cy - grR, grR * 2, grR * 2, lw, col);
        gr.DrawEllipse(cx - grR * 0.44, cy - grR, grR * 0.88, grR * 2, lw, col);
        gr.DrawLine(cx - grR, cy, cx + grR, cy, lw, col);
    },

    drawRefresh(gr, cx, cy, r, col) {
        gr.SetSmoothingMode(4);
        const lw = Sf(1.45);
        const rad = r * 0.8;
        const pts = [];
        const steps = 16;
        const startA = -Math.PI * 0.22;
        const endA = Math.PI * 1.48;
        for (let i = 0; i <= steps; i++) {
            const a = startA + ((endA - startA) * i) / steps;
            pts.push(cx + Math.cos(a) * rad);
            pts.push(cy + Math.sin(a) * rad);
        }
        for (let i = 0; i < pts.length - 2; i += 2) {
            gr.DrawLine(pts[i], pts[i + 1], pts[i + 2], pts[i + 3], lw, col);
        }
        const ax = cx + Math.cos(startA) * rad;
        const ay = cy + Math.sin(startA) * rad;
        gr.DrawLine(ax, ay, ax - r * 0.44, ay + r * 0.04, lw, col);
        gr.DrawLine(ax, ay, ax - r * 0.06, ay - r * 0.44, lw, col);
    },

    drawRestore(gr, cx, cy, r, col) {
        gr.SetSmoothingMode(4);
        const lw = Sf(1.45);
        const rad = r * 0.78;
        const steps = 14;
        const startA = Math.PI * 1.15;
        const endA = -Math.PI * 0.42;
        let px = cx + Math.cos(startA) * rad;
        let py = cy + Math.sin(startA) * rad;
        for (let i = 1; i <= steps; i++) {
            const a = startA + ((endA - startA) * i) / steps;
            const nx = cx + Math.cos(a) * rad;
            const ny = cy + Math.sin(a) * rad;
            gr.DrawLine(px, py, nx, ny, lw, col);
            px = nx; py = ny;
        }
        const ax = cx + Math.cos(startA) * rad;
        const ay = cy + Math.sin(startA) * rad;
        gr.DrawLine(ax, ay, ax + r * 0.42, ay - r * 0.08, lw, col);
        gr.DrawLine(ax, ay, ax + r * 0.08, ay - r * 0.44, lw, col);
    },

    drawLayoutBars(gr, cx, cy, r, col) {
        gr.SetSmoothingMode(4);
        const lw = Sf(1.35);
        const w = r * 1.82;
        const h = r * 1.48;
        const x = cx - w / 2;
        const y = cy - h / 2;
        gr.DrawRoundRect(x, y, w, h, Sf(2.2), Sf(2.2), lw, col);
        gr.DrawLine(x, y + h * 0.34, x + w, y + h * 0.34, lw, col);
        gr.DrawLine(x, y + h * 0.70, x + w, y + h * 0.70, lw, col);
    },

    drawSliders(gr, cx, cy, r, col) {
        gr.SetSmoothingMode(4);
        const lw = Sf(1.4);
        const x1 = cx - r * 0.88;
        const x2 = cx + r * 0.88;
        const y1 = cy - r * 0.42;
        const y2 = cy + r * 0.42;
        const k1 = cx - r * 0.25;
        const k2 = cx + r * 0.32;
        const kr = Sf(2.2);
        gr.DrawLine(x1, y1, k1 - kr, y1, lw, col);
        gr.DrawLine(k1 + kr, y1, x2, y1, lw, col);
        gr.DrawEllipse(k1 - kr, y1 - kr, kr * 2, kr * 2, lw, col);
        gr.DrawLine(x1, y2, k2 - kr, y2, lw, col);
        gr.DrawLine(k2 + kr, y2, x2, y2, lw, col);
        gr.DrawEllipse(k2 - kr, y2 - kr, kr * 2, kr * 2, lw, col);
    },

    drawCheck(gr, cx, cy, r, col) {
        gr.SetSmoothingMode(4);
        const lw = Sf(1.75);
        gr.DrawLine(cx - r * 0.72, cy + r * 0.05, cx - r * 0.16, cy + r * 0.62, lw, col);
        gr.DrawLine(cx - r * 0.16, cy + r * 0.62, cx + r * 0.78, cy - r * 0.56, lw, col);
    },

    drawRowWidth(gr, cx, cy, r, col) {
        // Horizontal double-arrow icon for playlist row width setting.
        gr.SetSmoothingMode(4);
        const lw = Sf(1.4);
        const xL = cx - r * 0.92;
        const xR = cx + r * 0.92;
        const ah = r * 0.42;
        gr.DrawLine(xL, cy, xR, cy, lw, col);
        gr.DrawLine(xL + ah, cy - ah, xL, cy, lw, col);
        gr.DrawLine(xL + ah, cy + ah, xL, cy, lw, col);
        gr.DrawLine(xR - ah, cy - ah, xR, cy, lw, col);
        gr.DrawLine(xR - ah, cy + ah, xR, cy, lw, col);
    },

    drawRowHeight(gr, cx, cy, r, col) {
        // Vertical double-arrow icon for playlist row height setting.
        gr.SetSmoothingMode(4);
        const lw = Sf(1.4);
        const yT = cy - r * 0.92;
        const yB = cy + r * 0.92;
        const ah = r * 0.42;
        gr.DrawLine(cx, yT, cx, yB, lw, col);
        gr.DrawLine(cx - ah, yT + ah, cx, yT, lw, col);
        gr.DrawLine(cx + ah, yT + ah, cx, yT, lw, col);
        gr.DrawLine(cx - ah, yB - ah, cx, yB, lw, col);
        gr.DrawLine(cx + ah, yB - ah, cx, yB, lw, col);
    },

    drawTag(gr, cx, cy, r, col) {
        // Minimal horizontal tag outline with eyelet dot.
        gr.SetSmoothingMode(4);
        const lw = Sf(1.35);
        const x0 = cx - r * 0.88;
        const x1 = cx - r * 0.24;
        const x2 = cx + r * 0.86;
        const hy = r * 0.60;
        gr.DrawLine(x0, cy, x1, cy - hy, lw, col);
        gr.DrawLine(x1, cy - hy, x2, cy - hy, lw, col);
        gr.DrawLine(x2, cy - hy, x2, cy + hy, lw, col);
        gr.DrawLine(x2, cy + hy, x1, cy + hy, lw, col);
        gr.DrawLine(x1, cy + hy, x0, cy, lw, col);
        const dr = Math.max(Sf(0.95), r * 0.16);
        gr.FillEllipse(cx - r * 0.28 - dr, cy - dr, dr * 2, dr * 2, col);
    },

    drawCoverPlaceholder(gr, x, y, w, h, radius) {
        const c = Theme.c;
        const rad = radius !== undefined ? radius : Sf(6);
        gr.SetSmoothingMode(4);
        gr.FillRoundRect(x, y, w, h, rad, rad, c.coverPlaceholderBg);
        const cx = x + w / 2;
        const cy = y + h / 2;
        const r = Math.min(w, h) * 0.28;
        gr.DrawEllipse(cx - r, cy - r, r * 2, r * 2, Sf(Math.max(1.5, w * 0.025)), c.coverPlaceholderFg);
        gr.DrawEllipse(cx - r * 0.30, cy - r * 0.30, r * 0.60, r * 0.60, Sf(Math.max(1.2, w * 0.02)), c.coverPlaceholderFg);
    }
};

// ---------------------------------------------------------------------------
// Image Fitting, Formatting & Hit-Test Helpers
// ---------------------------------------------------------------------------

/** Aspect-fill draw (center-cropped, never stretched). */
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

/** Aspect-contain draw centered inside a rectangle (preserves full cover art in Zoetrope frame). */
function drawCoverContainRect(img, x, y, w, h) {
    if (!img || w <= 0 || h <= 0 || img.Width <= 0 || img.Height <= 0) {
        return { x, y, w, h };
    }
    const iw = img.Width;
    const ih = img.Height;
    const scale = Math.min(w / iw, h / ih);
    const dw = Math.round(iw * scale);
    const dh = Math.round(ih * scale);
    return {
        x: x + Math.round((w - dw) / 2),
        y: y + Math.round((h - dh) / 2),
        w: dw,
        h: dh
    };
}

function drawScrollbar(gr, rightX, topY, height, scroll, maxScroll) {
    if (maxScroll <= 0 || height < S(24)) return;
    const barW = Math.max(3, S(4));
    const bx = rightX - barW - S(3);
    const ratio = height / (height + maxScroll);
    const thumbH = Math.max(S(24), Math.round(height * ratio));
    const thumbY = topY + Math.round((scroll / maxScroll) * (height - thumbH));
    gr.SetSmoothingMode(4);
    safeFillRoundRect(gr, bx, thumbY, barW, thumbH, barW / 2, barW / 2, Theme.c.bgScrollThumb);
}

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

function pointInRect(x, y, r) {
    return r && x >= r.x && x <= r.x + r.w && y >= r.y && y <= r.y + r.h;
}

function trackKeyOf(handle) {
    if (!handle) return "";
    return handle.RawPath + "|" + handle.SubSong;
}
