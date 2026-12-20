<div align="center">

# Zeotrope（走马灯）

**为 foobar2000 v2 (x64) 打造的沉浸极简单面板主题**

[![Release](https://img.shields.io/badge/Release-v2.1.0-E88A2E?style=flat-square)](https://github.com/meelo-shi/Zeotrope-foobar-theme/releases)
[![foobar2000](https://img.shields.io/badge/foobar2000-v2.x%20x64-E88A2E?style=flat-square)](https://www.foobar2000.org/)
[![JSplitter](https://img.shields.io/badge/JSplitter-4.4%2B-333333?style=flat-square)](https://github.com/LUR-2022/JSplitter)
[![UI](https://img.shields.io/badge/UI-Columns%20UI%20%7C%20Default%20UI-555555?style=flat-square)](#快速上手)
[![License](https://img.shields.io/badge/License-AGPL--3.0-E88A2E?style=flat-square)](LICENSE)

[English](README.md) · **简体中文**

</div>

---

## 预览

<p align="center">
  <img src="screenshots/light.png" alt="Zeotrope v2 浅色模式与自定义右键菜单" width="49%" />
  <img src="screenshots/dark.png" alt="Zeotrope v2 深色模式与展开声波进度条" width="49%" />
</p>
<p align="center">
  <img src="screenshots/zoetrope.png" alt="Zeotrope v2 沉浸走马灯详情页" width="98.5%" />
</p>
<p align="center"><sub>以上为 v2 界面设计预览（浅色模式 + 自定义右键菜单、深色模式 + 展开声波进度条、走马灯详情页）；实际显示效果会因 DPI、系统字体与曲库封面/标签略有差异。</sub></p>

---

**Zeotrope（走马灯）** 是一套基于单个 `foo_uie_jsplitter` 面板原生绘制的 **foobar2000 v2** 主题，追求干净、克制、沉浸的听歌体验。

## 为什么做这个

- **干净的界面**：整套界面只用了一个 `foo_uie_jsplitter` 面板，也不用折腾一堆嵌套分栏。
- **画片式详情页**：点一下正在播的歌会切到封面 + 歌词全屏视图；切歌时封面和歌词会平滑移动。
- **按文件夹看曲库**：贴合本地下载/整理音乐的习惯——多首歌按文件夹归组；打了爱心的文件夹和单曲统一置顶在「我喜欢的」里。
- **支持列表拖放**：播放列表支持拖拽来排序歌曲。

## 快速上手

### 1. 准备环境
先安装以下三项（`.fb2k-component` 文件可在 **Preferences → Components → Install...** 中安装）：

| 组件 | 要求版本 | 说明 |
| :--- | :--- | :--- |
| **[foobar2000](https://www.foobar2000.org/download)** | `v2.x`（**x64**） | 不支持 32 位 / v1.x 旧版。 |
| **[foo_uie_jsplitter](https://github.com/LUR-2022/JSplitter/releases)** | `v4.4+` | 强依赖 `fb.Window`、`utils.GetWaveformAsync`、`StackBlur`、`ReorderPlaylistItems` 与 IME 接口（不支持 SMP / JSP3）；缺少接口时会显示双语提示卡片而非红屏崩溃。 |
| **[foo_ui_columns](https://yuo.be/columns-ui)** | 最新版（x64） | 一键导入 `Zeotrope.fcl` 所需；Default UI 用户也可手动加载 `main.js`。 |

### 2. 安装到 `themes\Zeotrope` 目录
`Zeotrope.fcl` 使用相对于 `profile` 的便携路径 `themes\Zeotrope\main.js`：

- **方式 A — 一键安装脚本（ZIP 下载推荐）**：无论解压出来的文件夹叫什么（比如 `Zeotrope-foobar-theme-main`），直接双击 **`install.bat`**，复制为 `themes\Zeotrope\`，并检查 `foo_uie_jsplitter` 与 `foo_ui_columns` 是否已安装。
- **方式 B — Git 克隆** 到 `<foobar2000>\profile\themes\`（便携版）或 `%APPDATA%\foobar2000-v2\themes\`（标准版）：

```powershell
git clone https://github.com/meelo-shi/Zeotrope-foobar-theme.git Zeotrope
```

- **方式 C — Release 压缩包**：仓库已配置 GitHub Actions，推送 `v*` 标签会自动打出顶层目录固定为 `Zeotrope/` 的 `Zeotrope.zip`。

### 3. 在 foobar2000 中启用
两者跑出来的界面一样，区别只在是否多装一个 `Columns UI` 插件：

- **Columns UI（推荐，一键导入）**：`Ctrl + P` → **Display → Columns UI → Main** → **Import...** → 选择 **`Zeotrope.fcl`**（内置相对路径并自动隐藏原生栏）。
- **Default UI（自带界面，少装插件）**：开启 **View → Layout → Enable layout editing mode** → 右键主区域 → **Replace UI Element → JSplitter** → 关闭编辑模式 → 右键面板 → **Configure...** → **Script source → File** → 选择 `main.js`。

## 快捷键与操作

| 功能 | 触发方式 |
| :--- | :--- |
| 播放 / 暂停 | `Space` |
| 搜索曲库（支持中文 IME） | `Ctrl + F` 或点击左上角放大镜 |
| 走马灯内切换上/下一幅画片 | `←` / `→` 或在封面区滚动滚轮 |
| 关闭走马灯详情页 / 搜索框 | `Esc` |
| 设置与导入菜单 | 右上角 **`⚙`**（月亮/太阳右侧）或右键空白处 |
| 自定义右键菜单（含红色「移除」） | 右键任意文件夹、单曲或播放列表行 |
| JSplitter 原生面板配置 | `Shift + 右键` |

## 文件结构

```text
.
├── Zeotrope.fcl    # 便携式 Columns UI 布局预设（无边框 + 隐藏原生工具/状态栏）
├── install.bat     # 双击启动 install.ps1 的一键安装入口
├── install.ps1     # 自动安装到 themes\Zeotrope 并检测依赖组件
├── main.js         # 入口文件、环境自检、无边框窗口、设置菜单与事件分发
├── theme.js        # 明暗配色、中英双语 i18n、HiDPI 缩放引擎与矢量图标
├── library.js      # 收藏夹、多分辨率 ArtCache（含 StackBlur）、歌词引擎与目录曲库
├── waveform.js     # 异步波形解码与 5 种进度条风格（默认两态融合）
├── ui_sidebar.js   # 可收缩文件夹/单曲侧栏 + 支持 IME 的内联搜索
├── ui_playlist.js  # 极简播放列表（悬停爱心/× + 拖拽排序与边缘自动滚动）
├── ui_player.js    # 底部流媒体播控栏（爱心/上一曲/播放/下一曲/模式/音量）
├── ui_zoetrope.js  # 走马灯歌曲详情覆盖页（左 74% 封面 / 右 26% 歌词 + 水平滑片）
└── ui_menu.js      # 自定义圆角悬浮右键与设置菜单（子菜单、开关滑块与红色「移除」）
```

## 开源协议

基于 [GNU AGPLv3](LICENSE) 开源（Copyright (C) 2026 Jeluid）。修改版分发或通过网络提供服务均须以相同协议开源。
