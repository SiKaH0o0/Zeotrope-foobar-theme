<div align="center">

# Zeotrope（走马灯）

**单面板 foobar2000 v2 (x64) 主题**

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
  <img src="screenshots/light.png" alt="Zeotrope 浅色模式" width="49%" />
  <img src="screenshots/dark.png" alt="Zeotrope 深色模式" width="49%" />
</p>
<p align="center">
  <img src="screenshots/zoetrope.png" alt="Zeotrope 走马灯详情页" width="98.5%" />
</p>

---

**Zeotrope（走马灯）** 是一套基于单个 `foo_uie_jsplitter` 面板原生绘制的 **foobar2000 v2** 主题。

## 特点

- **单面板**：所有界面都在一个 `foo_uie_jsplitter` 面板里完成，不用折腾嵌套分栏。
- **画片式详情页**：点一下正在播的歌会切到封面 + 歌词全屏视图；切歌时封面和歌词平滑横滑。
- **按文件夹看曲库**：多首歌按文件夹归组（单曲直接平铺在下方）；打了爱心的文件夹和单曲统一置顶在「我喜欢的」里。
- **多播放列表与拖放排序**：顶栏直接新建、切换、关闭播放列表；列表行支持拖拽排序，宽度和高度可在设置里调。

## 快速上手

### 1. 准备环境
下载对应的 `.fb2k-component` 文件，在 foobar2000 的 **Preferences → Components → Install...** 中安装：

| 组件 | 要求版本 | 说明 |
| :--- | :--- | :--- |
| **[foobar2000](https://www.foobar2000.org/download)** | `v2.x`（**x64**） | 不支持 32 位 / v1.x 旧版。 |
| **[foo_uie_jsplitter](https://github.com/LUR-2022/JSplitter/releases)** | `v4.4+` | 不支持 SMP / JSP3 或旧版；缺少接口时会显示提示卡片。 |
| **[foo_ui_columns](https://yuo.be/columns-ui)** | 最新版（x64） | 导入 `Zeotrope.fcl` 所需；Default UI 用户也可手动加载 `main.js`。 |

### 2. 安装主题

解压后双击 **`install.bat`**：脚本会自动识别 `%APPDATA%\foobar2000-v2`（便携版可按提示填入路径），将文件复制到 `themes\Zeotrope\` 并检查依赖组件是否已安装。

### 3. 在 foobar2000 中启用

- **Columns UI（推荐）**：`Ctrl + P` → **Display → Columns UI → Main** → **Import...** → 选择 **`Zeotrope.fcl`**（内置相对路径并自动隐藏原生栏）。
- **Default UI**：**View → Layout → Enable layout editing mode** → 右键主区域 → **Replace UI Element → JSplitter** → 关闭编辑模式 → 右键面板 → **Configure...** → **Script source → File** → 选择 `main.js`。

## 文件结构

```text
.
├── Zeotrope.fcl    # 便携式 Columns UI 布局预设（无边框 + 隐藏原生栏）
├── install.bat     # 双击启动 install.ps1 的安装入口
├── install.ps1     # 自动安装到 themes\Zeotrope 并检测依赖组件
├── main.js         # 入口、环境自检、无边框窗口、快捷/设置菜单与事件分发
├── theme.js        # 配色、中英 i18n、HiDPI 缩放与矢量图标
├── library.js      # 收藏夹、ArtCache（含 StackBlur）、歌词与目录曲库
├── waveform.js     # 细线进度条、悬浮时间胶囊与可选声波开关
├── ui_sidebar.js   # 可收缩侧栏、置顶「我喜欢的」与 IME 内联搜索
├── ui_playlist.js  # 多播放列表标签、左置 ×/♥、拖拽排序与行列尺寸模式
├── ui_player.js    # 底部播控栏
├── ui_zoetrope.js  # 走马灯详情覆盖页（封面 + 同步歌词 + 横滑切换）
└── ui_menu.js      # 自定义圆角悬浮菜单（子菜单滚动与红色「移除」）
```

## 开源协议

基于 [GNU AGPLv3](LICENSE) 开源（Copyright (C) 2026 meelo-shi）。
