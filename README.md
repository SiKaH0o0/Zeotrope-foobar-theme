<div align="center">

# Zeotrope

**A single-panel theme for foobar2000 v2 (x64), with light and dark modes and HiDPI support**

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
> This project is still under active development and is **not a finished release**. You will likely encounter visual glitches, missing edge-case handling, or breaking layout/config changes between commits.  
> Please back up your foobar2000 `profile` before trying it, and feel free to open an issue if you hit a bug or have suggestions.

## Status & Disclaimer

- **Current stage**: Early prototype / active iteration.
- **Screenshots**: The preview images below show the target design and layout direction; actual rendering on your setup may vary depending on DPI, library tags, and `foo_uie_jsplitter` / `foo_ui_columns` versions.
- **Stability**: Not yet recommended for users looking for a polished, zero-maintenance daily-driver skin.

Zeotrope draws its whole interface inside one `foo_uie_jsplitter` panel. The warm-orange, three-column layout takes cues from AIMP; the dark mode and the tracklist that opens in place under an album take cues from MusicBee. The theme doesn't use any external image files.

<p align="center">
  <img src="screenshots/light.png" alt="Zeotrope in light mode" width="100%" />
</p>
<p align="center">
  <img src="screenshots/dark.png" alt="Zeotrope in dark mode with the album tracklist open" width="100%" />
</p>

## What it does

**Window.** The Windows title bar is hidden, but Windows 11's rounded corners, edge resizing, and Snap Layouts still work. The top-right corner has a light/dark toggle and the minimize, maximize, and close buttons. Drag the empty part of the header to move the window; double-click it to maximize.

**Seekbar.** At rest, it's a thin line. Hover over it or drag it, and a real audio waveform expands upward with a floating time readout. The rest of the UI doesn't move.

**Three columns.** Drag the dividers to resize them. From left to right: an artist tree, an album cover grid (sortable, with a tracklist that opens in place when you click an album), and a two-line playlist with tabs, audio specs, five-star ratings, and the native context menu.

**Light/dark and language.** The Sun/Moon button in the top right switches between light and dark. The `≡` menu in the bottom left switches between English and 简体中文. Both choices are saved.

**No image assets.** Icons are drawn in code as vectors, the UI scales with `window.DPI`, and scripts load from relative paths.

## Seekbar styles

There are five seekbar styles; pick one from the `≡` menu at the bottom left. The default, **Thin Line + Hover Waveform**, works like this:

| State | Line and dot | Waveform | Time labels |
| :--- | :--- | :--- | :--- |
| **At rest** | 4.5px line (warm orange for played, light grey for unplayed) and a 14px solid orange dot | Hidden | Current and total time below the left and right ends |
| **Hover or drag** | Both stay in place | Rounded bars grow upward from the line, with no reflection; played and unplayed meet at the playhead | The end labels fade out, and an orange `current / total` bubble appears above the waveform |

## Quick start

### 1. What you need

- **foobar2000 v2.x (64-bit)**
- **[foo_uie_jsplitter](https://github.com/LUR-2022/JSplitter) 4.4 or newer.** The theme uses `fb.Window`, `utils.GetWaveformAsync`, and input method (IME) support. Older JSplitter versions, Spider Monkey Panel, and JScript Panel 3 won't work.
- **[foo_ui_columns](https://yuo.be/columns-ui)** for the one-click `Zeotrope.fcl` import. With Default UI, you can load `main.js` manually in step 3.

### 2. Put the theme in your profile's `themes\Zeotrope` folder

`Zeotrope.fcl` points to `themes\Zeotrope\main.js` relative to your foobar2000 profile, with no hardcoded drive letter. Clone the repo as `Zeotrope` inside your profile's `themes` folder, and the imported layout will find it without any path changes:

- **Portable install**: `<foobar2000>\profile\themes\`
- **Standard install**: `%APPDATA%\foobar2000-v2\themes\`

```powershell
# Run from your profile's themes folder
git clone https://github.com/meelo-shi/Zeotrope-foobar-theme.git Zeotrope
```

### 3. Load it in foobar2000

**Columns UI (recommended).** Press `Ctrl + P`, open **Display → Columns UI → Main**, click **Import...**, and choose `Zeotrope.fcl`. The import creates a single JSplitter panel, hides the native toolbars and status bar, and loads `themes\Zeotrope\main.js`.

**Default UI, or another folder.**

1. Turn on **View → Layout → Enable layout editing mode**, right-click the main area, choose **Replace UI Element → JSplitter**, and leave editing mode.
2. Right-click the panel, open **Configure...**, set **Script source** to **File**, choose `main.js`, and click **OK**. This saves an absolute path; if you later move the theme or switch PCs, the `themes\Zeotrope` folder plus `Zeotrope.fcl` is the easier option.

## Controls

| Action | How |
| :--- | :--- |
| Play / pause | `Space` |
| Focus the quick search box (CJK input methods supported) | `Ctrl + F` |
| Clear the search / leave the search box | `Esc` |
| Open the theme menu (seekbar style, UI scale, language, preferences, reload) | Bottom-left `≡` button, or right-click empty space |
| JSplitter panel settings | `Shift + Right-click` |
| Resize the columns | Drag the dividers |
| Move / maximize the window | Drag / double-click the empty header |

## Files

```text
.
├── Zeotrope.fcl   # Columns UI layout preset (one JSplitter panel, native bars hidden)
├── main.js        # Entry point, frameless window, event routing
├── theme.js       # Light/dark colors, EN/ZH strings, HiDPI scaling, vector icons
├── library.js     # Library/playlist index, async LRU cover cache, sorting/filtering
├── waveform.js    # GetWaveformAsync decoding and the five seekbar styles
├── ui_header.js   # Header, frameless controls, and transport bar
├── ui_body.js     # Artist tree, cover grid + tracklist drawer, two-line playlist
└── ui_bottom.js   # Bottom bar: ≡ menu, + Import, stats, quick search
```

## FAQ

- **How do I show foobar2000's native toolbars or status bar again?**  
  Use **Show / Hide Native Toolbars**, **Show / Hide Native Status Bar**, or **Show / Hide Native Status Pane** from the bottom-left **`≡`** menu. `Ctrl + P` opens Preferences.
- **The cover grid is empty.**  
  Click **`+ Import`** at the bottom left to add a music folder, or set up **Preferences → Media Library**. When the Media Library is empty, the theme falls back to the active playlist.

## License

Released under the [MIT License](LICENSE).
