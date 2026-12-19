<div align="center">

# Zeotrope

**A clean, HiDPI-ready, single-panel theme for foobar2000 v2 (x64)**

[![foobar2000](https://img.shields.io/badge/foobar2000-v2.x%20x64-E88A2E?style=flat-square)](https://www.foobar2000.org/)
[![JSplitter](https://img.shields.io/badge/JSplitter-4.4%2B-333333?style=flat-square)](https://github.com/LUR-2022/JSplitter)
[![UI](https://img.shields.io/badge/UI-Columns%20UI%20%7C%20Default%20UI-555555?style=flat-square)](#quick-start)
[![License](https://img.shields.io/badge/License-MIT-E88A2E?style=flat-square)](LICENSE)

**English** · [简体中文](README.zh-CN.md)

</div>

---

**Zeotrope** brings a restrained, modern desktop player experience to **foobar2000**—combining **AIMP**'s crisp warm-orange three-column clarity with **MusicBee**'s charcoal dark mode and inline album drawer, all rendered natively in a single **`foo_uie_jsplitter`** panel with zero external assets.

<p align="center">
  <img src="screenshots/light.png" alt="Zeotrope Light Mode" width="100%" />
</p>
<p align="center">
  <img src="screenshots/dark.png" alt="Zeotrope Dark Mode with Inline Album Drawer" width="100%" />
</p>

## Why Zeotrope

| Area | What you get |
| :--- | :--- |
| **Frameless Shell** | Hides the native Windows titlebar while preserving Win11 rounded corners, edge resizing, and Snap Layouts. Top-right Sun/Moon toggle + `— □ ×`, header drag-to-move, double-click maximize. |
| **Morphing Waveform Seekbar** | Thin baseline at rest; on hover (`90ms` debounce) or drag, real audio waveform bars smoothly rise upward (`200ms easeOutCubic`) with a floating time capsule—zero layout shift. |
| **3-Column Workspace** | Drag-resizable **Artist Tree** → **Album Cover Grid** (sortable + inline expandable tracklist drawer) → **2-Line Playlist** (tabs, audio specs, 5-star ratings, native context menu). |
| **Light & Dark + Bilingual** | One-click Light / Dark mode and instant **English / 简体中文** switching, persisted automatically. |
| **Zero Dependencies** | Pure vector GDI+ icons, automatic `window.DPI` scaling, relative script loading—clone anywhere and run. |

## Morphing Seekbar Behavior

Zeotrope ships with **5 seekbar styles** (switchable in the bottom-left `≡` menu). The default **Morph** style balances minimal vertical height with precise waveform scrubbing:

| State | Track & Playhead | Waveform | Timestamps |
| :--- | :--- | :--- | :--- |
| **Resting** | `4.5px` baseline (warm orange played / light grey unplayed) + `14px` solid orange dot | Hidden | Shown cleanly below left & right ends |
| **Hover / Drag** | Baseline & dot stay anchored in place | Single-direction rounded bars rise upward (no reflection, clean split at playhead) | End timestamps fade out; floating orange `current / total` capsule rises above peak |

## Quick Start

### 1. Prerequisites
- **foobar2000 v2.x (x64)**
- **[foo_uie_jsplitter](https://github.com/LUR-2022/JSplitter) `v4.4+`** *(Required: Zeotrope uses `fb.Window`, `utils.GetWaveformAsync`, and IME APIs; older JSplitter, Spider Monkey Panel, and JScript Panel 3 are not supported.)*
- **[foo_ui_columns](https://yuo.be/columns-ui)** *(Required for 1-click `Zeotrope.fcl` import; Default UI users can still load `main.js` manually.)*

### 2. Clone into your foobar2000 `themes\Zeotrope` folder
`Zeotrope.fcl` references the profile-relative path `themes\Zeotrope\main.js` (zero hardcoded drive letters, 100% portable). Clone directly as `Zeotrope` into your profile's `themes` folder:

- **Portable install**: `<foobar2000>\profile\themes\`
- **Standard install**: `%APPDATA%\foobar2000-v2\themes\`

```powershell
# Run inside your foobar2000 profile\themes\ directory
git clone https://github.com/SiKaH0o0/Zeotrope-foobar-theme.git Zeotrope
```

### 3. Activate in foobar2000
- **Columns UI (Recommended — 1-Click Zero-Config)**:
  - Open `Ctrl + P` → **Display → Columns UI → Main** → click **Import...** and select **`Zeotrope.fcl`**.
  - That's it! It automatically configures the single JSplitter layout, hides native toolbars & status bars, and loads `themes\Zeotrope\main.js`.
- **Default UI (or custom folder)**:
  1. Enable **View → Layout → Enable layout editing mode** → right-click main area → **Replace UI Element → JSplitter** → exit editing mode.
  2. Right-click the panel → **Configure...** → **Script source → File** → select `main.js` → **OK**. *(Note: picking `main.js` manually writes an absolute path; if you later move drives/PCs, use the `themes\Zeotrope` folder + `.fcl` above.)*

## Controls & Shortcuts

| Action | Shortcut / Trigger |
| :--- | :--- |
| Play / Pause | `Space` |
| Focus Quick Search (CJK IME supported) | `Ctrl + F` |
| Clear search / blur input | `Esc` |
| Theme menu (Seekbar, UI Scale, Language, Preferences, Reload) | Bottom-left `≡` button or right-click empty area |
| Native JSplitter panel settings | `Shift + Right-click` |
| Resize columns | Drag vertical dividers between columns |
| Move / Maximize window | Drag empty top header / double-click empty top header |

## Architecture

```text
.
├── Zeotrope.fcl   # Portable Columns UI layout preset (frameless, toolbars/status hidden)
├── main.js        # Entry point, frameless window & event router
├── theme.js       # Light/Dark tokens, EN/ZH i18n, HiDPI scaler, vector icons
├── library.js     # Library/playlist indexer, async LRU album art cache, sort/filter
├── waveform.js    # Native GetWaveformAsync decoder & 5 seekbar renderers
├── ui_header.js   # Top header (cover/meta, frameless controls) & symmetric transport bar
├── ui_body.js     # Resizable Artist Tree, Cover Grid + Drawer, and 2-line Playlist
└── ui_bottom.js   # Bottom bar (≡ menu, + Import, stats, IME Quick Search)
```

## FAQ

- **How do I restore foobar2000's native menu or toolbars?**  
  Click the bottom-left **`≡`** button → **Show / Hide Native Toolbars** (or press `Ctrl + P` for Preferences).
- **Nothing shows up in the Cover Grid?**  
  Click **`+ Import`** at the bottom-left to add a music folder, or configure **Preferences → Media Library**. When Media Library is empty, Zeotrope automatically falls back to your active playlist.

## License

Released under the [MIT License](LICENSE).
