<div align="center">

# Zeotrope

**A single-panel foobar2000 v2 (x64) theme built on `foo_uie_jsplitter`**

[![Release](https://img.shields.io/badge/Release-v2.2.0-E88A2E?style=flat-square)](https://github.com/meelo-shi/Zeotrope-foobar-theme/releases)
[![foobar2000](https://img.shields.io/badge/foobar2000-v2.x%20x64-E88A2E?style=flat-square)](https://www.foobar2000.org/)
[![JSplitter](https://img.shields.io/badge/JSplitter-4.4%2B-333333?style=flat-square)](https://github.com/LUR-2022/JSplitter)
[![UI](https://img.shields.io/badge/UI-Columns%20UI-555555?style=flat-square)](#quick-start)
[![License](https://img.shields.io/badge/License-AGPL--3.0-E88A2E?style=flat-square)](LICENSE)

**English** · [Simplified Chinese](README.zh-CN.md)

</div>

---

<p align="center">
  <img src="screenshots/light.png" alt="Zeotrope Light Mode" width="49%" />
  <img src="screenshots/dark.png" alt="Zeotrope Dark Mode with Hover Waveform" width="49%" />
</p>
<p align="center">
  <img src="screenshots/settings.png" alt="Zeotrope Settings and Track Tag Toggles" width="49%" />
  <img src="screenshots/zoetrope.png" alt="Zeotrope Detail View" width="49%" />
</p>
<p align="center">
  <img src="screenshots/drag.gif" alt="Zeotrope Drag-to-Reorder Demo" width="84%" />
</p>

## Quick Start

### 1. Prerequisites
Install these `.fb2k-component` packages via **Preferences → Components → Install...**:

| Component | Required Version | Notes |
| :--- | :--- | :--- |
| **[foobar2000](https://www.foobar2000.org/download)** | `v2.x` (**x64**) | 32-bit and v1.x builds are not supported. |
| **[foo_uie_jsplitter](https://github.com/LUR-2022/JSplitter/releases)** | `v4.4+` | SMP, JSP3, and older builds are not supported; missing APIs show a notice card instead of crashing. |
| **[foo_ui_columns](https://yuo.be/columns-ui)** | Latest (x64) | Required for importing `Zeotrope.fcl`. |

### 2. Install

Extract the archive and double-click **`install.bat`**: it detects `%APPDATA%\foobar2000-v2` (or prompts for a portable path), copies the files into `themes\Zeotrope\`, and checks that the required components are installed.

### 3. Activate in foobar2000

`Ctrl + P` → **Display → Columns UI → Main** → **Import...** → select **`Zeotrope.fcl`** (uses a relative path and hides native bars automatically).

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
├── ui_playlist.js  # Multi-playlist tabs, left ×/♥, drag-sort, row sizing & track tags
├── ui_player.js    # Bottom player bar
├── ui_zoetrope.js  # Sliding detail overlay (cover + synced lyrics)
└── ui_menu.js      # Custom rounded floating menus (scroll, toggles, submenus & red Remove)
```

## License

Released under the [GNU AGPLv3](LICENSE) (Copyright (C) 2026 meelo-shi).
