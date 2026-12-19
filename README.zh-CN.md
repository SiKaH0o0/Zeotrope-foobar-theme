<div align="center">

# Zeotrope

**为 foobar2000 v2 (x64) 打造的极简高分屏单面板主题**

[![foobar2000](https://img.shields.io/badge/foobar2000-v2.x%20x64-E88A2E?style=flat-square)](https://www.foobar2000.org/)
[![JSplitter](https://img.shields.io/badge/JSplitter-4.4%2B-333333?style=flat-square)](https://github.com/LUR-2022/JSplitter)
[![UI](https://img.shields.io/badge/UI-Columns%20UI%20%7C%20Default%20UI-555555?style=flat-square)](#快速上手)
[![License](https://img.shields.io/badge/License-MIT-E88A2E?style=flat-square)](LICENSE)

[English](README.md) · **简体中文**

</div>

---

**Zeotrope** 是一套基于单个 **`foo_uie_jsplitter`** 面板原生绘制的 **foobar2000** 现代皮肤——融合 **AIMP** 清爽暖橙三栏结构与 **MusicBee** 质感暗黑模式及专辑内联抽屉，零外置图片依赖，开箱即用。

<p align="center">
  <img src="screenshots/light.png" alt="Zeotrope 浅色模式（展开声波态）" width="100%" />
</p>
<p align="center">
  <img src="screenshots/dark.png" alt="Zeotrope 深色模式（专辑内联抽屉）" width="100%" />
</p>

## 核心亮点

| 模块 | 体验说明 |
| :--- | :--- |
| **无边框现代窗口** | 自动隐藏系统标题栏并保留 Win11 圆角、边缘缩放与吸附；右上角集成太阳/月亮切换与 `— □ ×`，支持顶栏拖拽与双击最大化。 |
| **两态动态声波进度条** | 常态极简细线节省空间；悬停（`90ms` 防误触）或拖拽时平滑向上展开真实音频声波（`200ms easeOutCubic`）与悬浮时间胶囊，零布局跳动。 |
| **可拖拽三栏工作区** | **歌手折叠树** → **专辑封面网格**（支持多维排序与单击内联展开曲目抽屉）→ **双行信息播放列表**（多标签、音频规格、星级、原生右键菜单）。 |
| **明暗双色 & 中英双语** | 右上角一键切换 AIMP 浅色 / MusicBee 深色，左下角 `≡` 菜单随时切换 **English / 简体中文**，配置自动持久化。 |
| **零依赖高分屏适配** | 100% 纯代码矢量图标 + 自动 `window.DPI` 缩放 + 相对路径加载，下载到任意目录即插即用。 |

## 动态声波进度条设计

内置 **5 种进度条风格**（左下角 `≡` 菜单可随时切换），默认启用 **两态融合（Morph）**：

| 状态 | 基线与滑块 | 声波表现 | 时间显示 |
| :--- | :--- | :--- | :--- |
| **常态（Resting）** | `4.5px` 细直线（暖橙已播 / 浅灰未播）+ `14px` 暖橙实心圆点 | 完全收起隐藏 | 轨道下方左右两端显示小号时间 |
| **悬停 / 拖拽态** | 细直线与圆点保持原地不动 | 向上平滑长出单向微圆角声波（无倒影，滑块处干净双色切分） | 两端时间淡出；波峰上方浮现暖橙色 `当前 / 总时长` 胶囊（含小尖角） |

## 快速上手

### 1. 准备环境
- **foobar2000 v2.x**（推荐 64 位）
- **[foo_uie_jsplitter](https://github.com/LUR-2022/JSplitter)** `v4.4+`

### 2. 下载主题
将本仓库克隆或下载到电脑**任意目录**（便携版与标准安装版通用，不限制文件夹名）：

```powershell
git clone https://github.com/SiKaH0o0/foobar2000-amber-studio.git
```

### 3. 在 foobar2000 中加载
- **Columns UI（推荐 — 一键导入配置）**：
  1. 按 `Ctrl + P` → **Display → Columns UI → Main** → 点击底部 **Import...** 导入仓库自带的 **`Zeotrope.fcl`**（自动设为单 JSplitter 布局并隐藏原生工具栏、状态栏与状态面板）。
  2. 右键面板（已加载脚本时按 `Shift + 右键`）→ **Configure...** → **Script source → File** → 选择 `main.js` → 点 **OK**。
- **Default UI**：
  1. 开启 **View → Layout → Enable layout editing mode** → 右键主区域 → **Replace UI Element → JSplitter** → 关闭编辑模式。
  2. 右键面板 → **Configure...** → **Script source → File** → 选择 `main.js` → 点 **OK**。

## 交互与快捷键

| 功能 | 操作方式 |
| :--- | :--- |
| 播放 / 暂停 | `Space` |
| 聚焦快捷搜索（完整支持中文输入法 IME） | `Ctrl + F` |
| 清空搜索 / 退出输入框 | `Esc` |
| 打开主题菜单（进度条风格、缩放比例、语言、偏好设置、重载） | 点击左下角 **`≡`** 或右键空白处 |
| 打开 JSplitter 原生面板设置 | `Shift + 右键` |
| 调整三栏宽度 | 拖拽三栏之间的垂直分割线 |
| 移动 / 最大化窗口 | 拖拽顶部空白处 / 双击顶部空白处 |

## 文件结构

```text
.
├── Zeotrope.fcl   # 便携式 Columns UI 布局预设（单 JSplitter + 自动隐藏原生栏）
├── main.js        # 入口文件、无边框窗口初始化与回调分发
├── theme.js       # 明暗配色、中英双语 i18n、HiDPI 缩放引擎与矢量图标
├── library.js     # 媒体库/播放列表索引、异步封面 LRU 缓存、排序与搜索
├── waveform.js    # 原生 GetWaveformAsync 波形解码与 5 种进度条渲染器
├── ui_header.js   # 顶栏（封面/曲目信息、无边框按钮）与对称播控条
├── ui_body.js     # 可拖拽三栏（歌手树、封面网格与展开抽屉、双行播放列表）
└── ui_bottom.js   # 底部栏（≡ 菜单、+ Import、曲目统计、IME 快捷搜索）
```

## 常见问题

- **怎么找回 foobar2000 原生菜单栏或工具栏？**  
  点击左下角 **`≡`** → 选择 **显示 / 隐藏原生工具栏**（或直接按 `Ctrl + P` 打开偏好设置）。
- **中间专辑封面网格是空的？**  
  点击左下角 **`+ Import`** 导入音乐文件夹，或在 **Preferences → Media Library** 中配置音乐库路径；媒体库为空时会自动展示当前播放列表内容。

## 开源协议

基于 [MIT License](LICENSE) 开源。
