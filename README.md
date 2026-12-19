# Amber Studio for foobar2000

English | [简体中文](README.zh-CN.md)

A modern, lightweight, HiDPI-aware theme for **foobar2000 v2 (x64)** built as a single-panel **`foo_uie_jsplitter`** script.

Amber Studio blends **AIMP**'s crisp warm-orange 3-column layout with **MusicBee**'s charcoal dark mode and inline expandable album drawer—featuring a two-state morphing waveform seekbar, one-click Light/Dark theme switching, and bilingual English/Chinese UI.

## Features

- **Frameless Modern Window**: Automatically hides the native Windows titlebar while preserving Windows 11 rounded corners, edge resizing, and Snap Layouts. Includes enlarged top-right Sun/Moon theme icon + `— □ ×` window buttons, header drag-to-move, and double-click maximize.
- **Two-State Morphing Waveform Seekbar (Default)**:
  - **Resting**: Minimalist horizontal thin line + solid warm-orange playhead dot + bottom left/right timestamps.
  - **Hover / Drag**: After a `90ms` anti-accidental-trigger delay, smooth single-direction rounded audio waveform bars (`easeOutCubic`, `200ms`) rise upward from the baseline with a floating warm-orange time capsule (`current / total`)—rendered as a top-layer overlay with **zero layout shift**.
  - **5 Selectable Seekbar Styles** (via bottom-left `≡` menu):
    0. Thin Line + Hover Upward Waveform *(Default)*
    1. SoundCloud Bars + Reflection
    2. AIMP Mirrored Waveform
    3. MusicBee / Spotify Capsule Slider
    4. Ultra-Thin Dual-Color Line
- **Resizable 3-Column Workspace**:
  - **Left**: Collapsible Artist / Album tree with alphabetical orange index badges and `All Albums` overview (falls back to the active playlist automatically if Media Library is empty).
  - **Center**: Responsive Album Cover Grid with sortable headers (`Artist / Album / Genre / Year / Rating`), hover quick-play button, single-click inline MusicBee-style tracklist drawer, and double-click instant album playback.
  - **Right**: Multi-tab AIMP-style rich 2-line playlist with codec/sample-rate/bitrate/size specs, 5-star ratings, vibrant orange playing-track highlight, `+` new playlist button, and native foobar2000 right-click context menu.
- **Bottom Action & Quick Search Bar**: Bottom-left `≡` settings menu & `+ Import`, centered library stats, and bottom-right `Quick search (Ctrl+F)` with full CJK IME support.
- **One-Click Light / Dark & Bilingual UI**: Instant Light (AIMP warm orange) / Dark (MusicBee charcoal) toggle and English / 简体中文 switcher with persistent preferences.
- **Native HiDPI Scaling**: Automatically scales with `window.DPI`, plus manual `85% / 100% / 115% / 130%` zoom presets in the menu.

## Requirements

- **foobar2000** v2.x (64-bit recommended)
- **[JSplitter (`foo_uie_jsplitter`)](https://github.com/LUR-2022/JSplitter)** v4.4+
- **Columns UI (`foo_ui_columns`)** or Default UI

## Installation

1. Clone or download this repository **anywhere** on your PC (works with both portable and standard foobar2000 installs—no fixed folder name required):
   ```powershell
   git clone https://github.com/<your-username>/foobar2000-amber-studio.git
   ```
2. In foobar2000 (**Columns UI** or **Default UI**):
   - **Columns UI**: Open **Preferences (`Ctrl + P`) → Display → Columns UI → Layout**, set the root panel to a single **JSplitter** panel, and click **Apply**.
   - **Default UI**: Enable **View → Layout → Enable layout editing mode**, right-click the main area → **Replace UI Element → JSplitter**, then exit layout editing mode.
   - *(On first load, Amber Studio automatically hides native toolbars and status bars for a clean frameless look; you can toggle them back anytime from the bottom-left `≡` menu.)*
3. Right-click the JSplitter panel (or `Shift + Right-click` if a script is already loaded) → **Configure...** → **Script source → File**, and select `main.js` inside the cloned folder.
4. Click **OK** to activate.

## Project Structure

```text
amber_studio/
├── main.js        # Entry point, frameless window setup, and JSplitter callbacks
├── theme.js       # Light/Dark palettes, i18n (EN/ZH), HiDPI scaler, and vector icons
├── library.js     # Media Library / playlist indexer, LRU album art cache, sort & filter
├── waveform.js    # Async real-audio waveform decoder & 5 seekbar styles (default: morph)
├── ui_header.js   # Top header (cover/info, frameless controls, sun/moon) & control strip
├── ui_body.js     # Resizable 3-column layout (Artist Tree, Cover Grid + Drawer, Playlist)
└── ui_bottom.js   # Bottom bar (≡ menu, + Import, stats, and IME-aware Quick Search)
```

## Shortcuts

- `Space` — Play / Pause
- `Ctrl + F` — Focus Quick Search
- `Esc` — Clear search query / unfocus search input
- `Shift + Right-click` — Open JSplitter native panel configuration

## License

[MIT](LICENSE)
