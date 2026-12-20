<div align="center">

# Zeotrope (走马灯)

**An immersive, minimalist single-panel theme for foobar2000 v2 (x64)**

[![Status](https://img.shields.io/badge/Status-Early%20Development%20(WIP)-D97706?style=flat-square)](#status--disclaimer)
[![foobar2000](https://img.shields.io/badge/foobar2000-v2.x%20x64-E88A2E?style=flat-square)](https://www.foobar2000.org/)
[![JSplitter](https://img.shields.io/badge/JSplitter-4.4%2B-333333?style=flat-square)](https://github.com/LUR-2022/JSplitter)
[![UI](https://img.shields.io/badge/UI-Columns%20UI%20%7C%20Default%20UI-555555?style=flat-square)](#quick-start)
[![License](https://img.shields.io/badge/License-MIT-E88A2E?style=flat-square)](LICENSE)

**English** · [简体中文](README.zh-CN.md)

</div>

---

> [!WARNING]
> **Early Development (WIP / Alpha) — Expect Bugs!**  
> Zeotrope v2 is under active development and is **not yet a finished release**. You may run into visual glitches, edge-case bugs, or breaking configuration changes between commits.  
> Please back up your foobar2000 `profile` before trying it. Bug reports and PRs are welcome!

## Status & Disclaimer

- **Current stage**: v2 architecture prototype / active iteration.
- **About previews**: Screenshots below are rendered previews of the current v2 design (light mode with the custom context menu, dark mode with the expanded morphing waveform, and the Zoetrope detail overlay). Actual appearance may vary slightly by DPI, system fonts, and your library covers/tags.
- **Stability**: Not yet recommended as a zero-maintenance daily driver.

## Previews

<p align="center">
  <img src="screenshots/light.png" alt="Zeotrope v2 Light Mode with Custom Context Menu" width="49%" />
  <img src="screenshots/dark.png" alt="Zeotrope v2 Dark Mode with Morphing Waveform" width="49%" />
</p>
<p align="center">
  <img src="screenshots/zoetrope.png" alt="Zeotrope v2 Immersive Cover and Lyrics Overlay" width="98.5%" />
</p>

---

**Zeotrope** (走马灯, a spinning picture-strip lantern) is a distraction-free **foobar2000 v2** theme rendered inside a single `foo_uie_jsplitter` panel with zero external image assets.

## Design & Features

- **Minimalist Main Shell**
  - **Left — Collapsible Library Sidebar (`ui_sidebar.js`)**: Pure search icon (top-left, expands inline CJK IME-aware search), sidebar collapse icon (top-right), and gear settings/import menu (bottom-left). No titles or clutter.
    - Folders (`≥ 2` tracks) sit on top sorted A–Z with a folder cover, name, and muted track count.
    - Single-track folders appear below directly with their own cover, title, and muted artist.
    - The currently playing track's folder auto-expands downward in place with subtle indentation; others stay collapsed.
    - Hover any folder for quick actions: **Favorite folder (Heart)**, **Replace playlist & play**, and **Append (`+`)**.
    - Right-click any folder, track, or playlist row to open a **custom rounded context menu (`ui_menu.js`)** with a red **`Remove`** option (safely removes items from playlists and hides them in Zeotrope Media Library view — **never deletes audio files from disk**; hidden items can be restored from the bottom-left **`⚙`** menu).
  - **Center — Spacious Current Playlist (`ui_playlist.js`)**: Cover on the left, title & muted artist, duration on the right (with non-overlapping favorite heart). Hover reveals **Heart** and **Remove (`×`)**. Supports **vertical drag-to-reorder** with edge auto-scroll and `UndoBackup`.
  - **Bottom — Streaming-Style Player Bar (`ui_player.js`)**: Left cover/title/artist (click to open Zoetrope view); centered symmetric **Heart · Prev · Play/Pause · Next · Playback Mode** (`List Repeat / Single Repeat / Shuffle`); right minimal mute toggle & volume slider.
  - **Top Edge — Morphing Waveform Seekbar (`waveform.js`)**: Thin baseline at rest; hover (`90ms` debounce) or drag smoothly raises a single-direction rounded audio waveform and floating time capsule (`200ms easeOutCubic`) with zero layout shift. Includes 5 selectable styles in the gear menu.
- **Immersive Zoetrope Detail Overlay (`ui_zoetrope.js`)**
  - Click the currently playing track (in the playlist or bottom bar) to focus on it:
    - **Left (~74%)**: Full-bleed album cover over a soft `StackBlur` ambient backdrop.
    - **Right (~26%)**: Wrapped, auto-scrolling synced lyrics (reads sidecar `.lrc` / `.txt` with auto charset detection + embedded tags; highlights bilingual lines sharing the same timestamp; click any synced line to seek).
  - Switching tracks slides the outgoing and incoming frames horizontally across a film gap (`420ms easeOutCubic`) like frames of a zoetrope.
- **Frameless Window, Light/Dark & Bilingual UI**: Hides the native title bar while preserving Windows 11 rounded corners, edge resizing, and Snap Layouts. Top-right vector Sun/Moon toggle + `— □ ×`. Built-in **English / 简体中文** switcher and automatic `window.DPI` scaling.

## Quick Start

### 1. Prerequisites
Install these three items first (drop `.fb2k-component` files into **Preferences → Components → Install...**):

| Component | Required Version | Notes |
| :--- | :--- | :--- |
| **[foobar2000](https://www.foobar2000.org/download)** | `v2.x` (**x64**) | 32-bit / v1.x builds are not supported. |
| **[foo_uie_jsplitter](https://github.com/LUR-2022/JSplitter/releases)** | `v4.4+` | Uses `fb.Window`, `utils.GetWaveformAsync`, `StackBlur`, `ReorderPlaylistItems`, and IME APIs (SMP / JSP3 are not supported). Missing APIs show a friendly notice card instead of crashing. |
| **[foo_ui_columns](https://yuo.be/columns-ui)** | Latest (x64) | Needed for 1-click `Zeotrope.fcl` import (Default UI users can load `main.js` manually). |

### 2. Install into `themes\Zeotrope`
`Zeotrope.fcl` references the profile-relative path `themes\Zeotrope\main.js` (no hardcoded drive letters):

- **Option A — One-click script (recommended for ZIP downloads)**: Extract the ZIP anywhere (even if named `Zeotrope-foobar-theme-main`) and double-click **`install.bat`**. It detects `%APPDATA%\foobar2000-v2` (or asks for your portable foobar2000 path), copies files into `themes\Zeotrope\`, and checks whether `foo_uie_jsplitter` and `foo_ui_columns` are installed.
- **Option B — Git clone** into `<foobar2000>\profile\themes\` (portable) or `%APPDATA%\foobar2000-v2\themes\` (standard):

```powershell
git clone https://github.com/meelo-shi/Zeotrope-foobar-theme.git Zeotrope
```

- **Option C — Release ZIP**: Tag pushes automatically build a `Zeotrope.zip` artifact via GitHub Actions with the top-level folder fixed to `Zeotrope/`.

### 3. Activate in foobar2000
- **Columns UI**: `Ctrl + P` → **Display → Columns UI → Main** → **Import...** → select **`Zeotrope.fcl`**.
- **Default UI**: **View → Layout → Enable layout editing mode** → right-click main area → **Replace UI Element → JSplitter** → exit editing mode → right-click panel → **Configure...** → **Script source → File** → select `main.js`.

## Shortcuts

| Action | Trigger |
| :--- | :--- |
| Play / Pause | `Space` |
| Search library (IME supported) | `Ctrl + F` (or top-left magnifying glass) |
| Previous / Next frame (in Zoetrope view) | `←` / `→` or scroll over the cover |
| Close Zoetrope view / search | `Esc` |
| Settings & Import menu | Bottom-left **`⚙`** button or right-click empty area |
| Custom context menu (with safe `Remove`) | Right-click any folder, track, or playlist row |
| Native JSplitter panel settings | `Shift + Right-click` |

## File Structure

```text
.
├── Zeotrope.fcl    # Portable Columns UI layout preset (frameless, native bars hidden)
├── install.bat     # Double-click launcher for install.ps1
├── install.ps1     # Auto-installs into themes\Zeotrope and checks required components
├── main.js         # Entry point, compatibility check, frameless window, settings menu
├── theme.js        # Light/Dark palettes, EN/ZH i18n, HiDPI scaler, vector icons
├── library.js      # Favorites, ArtCache (+StackBlur), Lyrics loader, folder Library
├── waveform.js     # Async waveform decoder & 5 seekbar styles (default: morph)
├── ui_sidebar.js   # Collapsible folder/single library sidebar + IME search
├── ui_playlist.js  # Spacious playlist with hover Heart/× & drag-to-reorder
├── ui_player.js    # Bottom streaming player bar (Heart/Prev/Play/Next/Mode/Vol)
├── ui_zoetrope.js  # Sliding film-strip song-detail overlay (74% cover / 26% lyrics)
└── ui_menu.js      # Custom rounded floating context menu (with red Remove action)
```

## License

Released under the [MIT License](LICENSE).
