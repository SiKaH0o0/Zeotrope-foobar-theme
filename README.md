<div align="center">

# Zeotrope

**An immersive, minimalist single-panel theme for foobar2000 v2 (x64)**

[![Release](https://img.shields.io/badge/Release-v2.1.0-E88A2E?style=flat-square)](https://github.com/meelo-shi/Zeotrope-foobar-theme/releases)
[![foobar2000](https://img.shields.io/badge/foobar2000-v2.x%20x64-E88A2E?style=flat-square)](https://www.foobar2000.org/)
[![JSplitter](https://img.shields.io/badge/JSplitter-4.4%2B-333333?style=flat-square)](https://github.com/LUR-2022/JSplitter)
[![UI](https://img.shields.io/badge/UI-Columns%20UI%20%7C%20Default%20UI-555555?style=flat-square)](#quick-start)
[![License](https://img.shields.io/badge/License-AGPL--3.0-E88A2E?style=flat-square)](LICENSE)

**English** · [Simplified Chinese](README.zh-CN.md)

</div>

---

## Previews

<p align="center">
  <img src="screenshots/light.png" alt="Zeotrope v2 Light Mode with Custom Context Menu" width="49%" />
  <img src="screenshots/dark.png" alt="Zeotrope v2 Dark Mode with Morphing Waveform" width="49%" />
</p>
<p align="center">
  <img src="screenshots/zoetrope.png" alt="Zeotrope v2 Immersive Cover and Lyrics Overlay" width="98.5%" />
</p>
<p align="center"><sub>Preview renders of the v2 layout (light mode with custom context menu, dark mode with morphing waveform, and the Zoetrope overlay). Actual appearance may vary slightly by DPI, system fonts, and your library covers/tags.</sub></p>

---

**Zeotrope** is a clean, distraction-free **foobar2000 v2** theme rendered natively inside a single `foo_uie_jsplitter` panel.

## What's different

- **Clean interface**: The whole UI lives inside a single `foo_uie_jsplitter` panel, with no nested layout splits to juggle.
- **Frame-style detail view**: Click the now-playing track to open a full-view cover and lyrics page; switching tracks slides the cover and lyrics smoothly.
- **Folder-first library**: Matches how local downloads and libraries are organized on disk — multi-track folders stay grouped together, and hearted folders and singles stay pinned in **Favorites**.
- **Drag-and-drop playlist**: Drag tracks to reorder your playlist.

## Quick Start

### 1. Prerequisites
Install these three items first (drop `.fb2k-component` files into **Preferences → Components → Install...**):

| Component | Required Version | Notes |
| :--- | :--- | :--- |
| **[foobar2000](https://www.foobar2000.org/download)** | `v2.x` (**x64**) | 32-bit / v1.x builds are not supported. |
| **[foo_uie_jsplitter](https://github.com/LUR-2022/JSplitter/releases)** | `v4.4+` | Uses `fb.Window`, `utils.GetWaveformAsync`, `StackBlur`, `ReorderPlaylistItems`, and IME APIs (SMP / JSP3 are not supported). Missing APIs show a friendly notice card instead of crashing. |
| **[foo_ui_columns](https://yuo.be/columns-ui)** | Latest (x64) | Needed for 1-click `Zeotrope.fcl` import (Default UI users can load `main.js` manually). |

### 2. Install into `themes\Zeotrope`
`Zeotrope.fcl` references the profile-relative path `themes\Zeotrope\main.js`:

- **Option A — One-click script (recommended for ZIP downloads)**: Extract the ZIP anywhere (even if named `Zeotrope-foobar-theme-main`) and double-click **`install.bat`**. It copies files into `themes\Zeotrope\` and checks whether `foo_uie_jsplitter` and `foo_ui_columns` are installed.
- **Option B — Git clone** into `<foobar2000>\profile\themes\` (portable) or `%APPDATA%\foobar2000-v2\themes\` (standard):

```powershell
git clone https://github.com/meelo-shi/Zeotrope-foobar-theme.git Zeotrope
```

- **Option C — Release ZIP**: Tag pushes automatically build a `Zeotrope.zip` artifact via GitHub Actions with the top-level folder fixed to `Zeotrope/`.

### 3. Activate in foobar2000
Both render the exact same theme — pick whichever shell you use:

- **Columns UI (recommended, 1-click)**: `Ctrl + P` → **Display → Columns UI → Main** → **Import...** → select **`Zeotrope.fcl`** (uses a portable relative path and hides native bars automatically).
- **Default UI (built-in, no extra UI plugin)**: **View → Layout → Enable layout editing mode** → right-click the main area → **Replace UI Element → JSplitter** → exit editing mode → right-click the panel → **Configure...** → **Script source → File** → select `main.js`.

## Shortcuts

| Action | Trigger |
| :--- | :--- |
| Play / Pause | `Space` |
| Search library (IME supported) | `Ctrl + F` (or top-left magnifying glass) |
| Previous / Next frame (in Zoetrope view) | `←` / `→` or scroll over the cover |
| Close Zoetrope view / search | `Esc` |
| Settings & Import menu | Top-right **`⚙`** button (next to Sun/Moon) or right-click empty area |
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
└── ui_menu.js      # Custom rounded floating context & settings menus (submenus, toggles, red Remove)
```

## License

Released under the [GNU AGPLv3 License](LICENSE) (Copyright (C) 2026 Jeluid). Modified versions distributed or offered over a network must be open-sourced under the same license.
