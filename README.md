<div align="center">

# Zeotrope

**A single-panel theme for foobar2000 v2 (x64)**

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
  <img src="screenshots/light.png" alt="Zeotrope Light Mode" width="49%" />
  <img src="screenshots/dark.png" alt="Zeotrope Dark Mode" width="49%" />
</p>
<p align="center">
  <img src="screenshots/zoetrope.png" alt="Zeotrope Detail View" width="98.5%" />
</p>

---

**Zeotrope** is a native **foobar2000 v2** theme rendered inside a single `foo_uie_jsplitter` panel.

## Highlights

- **Single panel**: The entire UI lives inside one `foo_uie_jsplitter` panel, with no nested layout splits to maintain.
- **Sliding detail view**: Click the now-playing track to open a full-view cover and lyrics page; switching tracks slides the cover and lyrics smoothly sideways.
- **Folder-first library**: Multi-track folders stay grouped together (single tracks sit directly below); hearted folders and tracks stay pinned in **Favorites**.
- **Multi-playlist tabs & drag sorting**: Create, switch, rename, and close playlists right in the top bar; drag rows to reorder, and adjust row width and height from Settings.

## Quick Start

### 1. Prerequisites
Install these `.fb2k-component` packages via **Preferences → Components → Install...**:

| Component | Required Version | Notes |
| :--- | :--- | :--- |
| **[foobar2000](https://www.foobar2000.org/download)** | `v2.x` (**x64**) | 32-bit and v1.x builds are not supported. |
| **[foo_uie_jsplitter](https://github.com/LUR-2022/JSplitter/releases)** | `v4.4+` | SMP, JSP3, and older builds are not supported; missing APIs show a notice card instead of crashing. |
| **[foo_ui_columns](https://yuo.be/columns-ui)** | Latest (x64) | Required for importing `Zeotrope.fcl`; Default UI users can load `main.js` manually. |

### 2. Install

Extract the archive and double-click **`install.bat`**: it detects `%APPDATA%\foobar2000-v2` (or prompts for a portable path), copies the files into `themes\Zeotrope\`, and checks that the required components are installed.

### 3. Activate in foobar2000

- **Columns UI (recommended)**: `Ctrl + P` → **Display → Columns UI → Main** → **Import...** → select **`Zeotrope.fcl`** (uses a relative path and hides native bars automatically).
- **Default UI**: **View → Layout → Enable layout editing mode** → right-click the main area → **Replace UI Element → JSplitter** → exit editing mode → right-click the panel → **Configure...** → **Script source → File** → select `main.js`.

## File Structure

```text
.
├── Zeotrope.fcl    # Portable Columns UI layout preset (frameless, native bars hidden)
├── install.bat     # Double-click launcher for install.ps1
├── install.ps1     # Installs into themes\Zeotrope and checks required components
├── main.js         # Entry point, compat check, frameless window, menus & event router
├── theme.js        # Palettes, EN/ZH i18n, HiDPI scaling & vector icons
├── library.js      # Favorites, ArtCache (+StackBlur), lyrics loader & folder library
├── waveform.js     # Thin-line seekbar, hover time capsule & waveform toggle
├── ui_sidebar.js   # Collapsible sidebar, pinned Favorites & IME inline search
├── ui_playlist.js  # Multi-playlist tabs, left ×/♥, drag-sort & row size modes
├── ui_player.js    # Bottom player bar
├── ui_zoetrope.js  # Sliding detail overlay (cover + synced lyrics)
└── ui_menu.js      # Custom rounded floating menus (scrollable submenus & red Remove)
```

## License

Released under the [GNU AGPLv3](LICENSE) (Copyright (C) 2026 meelo-shi).
