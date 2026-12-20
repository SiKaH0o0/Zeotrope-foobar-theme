<div align="center">

# Zeotrope

**为 foobar2000 v2 (x64) 做的单面板主题，支持高分屏和明暗模式**

[![Status](https://img.shields.io/badge/状态-早期开发中%20(WIP)-D97706?style=flat-square)](#开发状态与说明)
[![foobar2000](https://img.shields.io/badge/foobar2000-v2.x%20x64-E88A2E?style=flat-square)](https://www.foobar2000.org/)
[![JSplitter](https://img.shields.io/badge/JSplitter-4.4%2B-333333?style=flat-square)](https://github.com/LUR-2022/JSplitter)
[![UI](https://img.shields.io/badge/UI-Columns%20UI%20%7C%20Default%20UI-555555?style=flat-square)](#快速上手)
[![License](https://img.shields.io/badge/License-MIT-E88A2E?style=flat-square)](LICENSE)

[English](README.md) · **简体中文**

</div>

---

> [!WARNING]
> **本项目仍处于早期开发阶段（WIP / Alpha），存在较多已知/未知 Bug！**  
> 当前代码仍在快速试错和调整中，**还不是正式成品**，随时可能遇到显示错位、边界未处理、功能不完善或版本间配置不兼容等问题。  
> 使用前请务必备份你自己的 foobar2000 `profile` 目录；如果遇到问题欢迎提 Issue 反馈，但暂不建议追求稳定省心的用户直接当作主力皮肤使用。

## 开发状态与说明

- **当前进度**：早期原型开发与高频迭代阶段。
- **关于预览图**：下方预览图用于展示整体设计与目标布局效果，实际运行效果会受系统 DPI、本地曲库标签规范及组件版本影响，可能与预览存在差异。
- **欢迎参与**：如果你熟悉 `foo_uie_jsplitter` 或有改进建议，非常欢迎提交 Issue 或 PR。

Zeotrope 是一个 foobar2000 v2 主题，整个界面都画在一个 `foo_uie_jsplitter` 面板里。暖橙色的三栏布局借鉴了 AIMP，深色模式和点击专辑后在原位展开的曲目列表借鉴了 MusicBee。主题不需要外置图片。

<p align="center">
  <img src="screenshots/light.png" alt="Zeotrope 浅色模式" width="100%" />
</p>
<p align="center">
  <img src="screenshots/dark.png" alt="Zeotrope 深色模式，展开专辑曲目列表" width="100%" />
</p>

## 功能

**窗口。** 系统标题栏被隐藏，但 Windows 11 的圆角、边缘缩放和贴靠布局都保留着。右上角有明暗切换和最小化、最大化、关闭按钮；拖动顶栏空白处可以移动窗口，双击则最大化。

**进度条。** 平时只显示一条细线；鼠标悬停或拖动时，真实音频的声波会向上展开，同时出现浮动的当前时间和总时长。界面其他部分不会被挤动。

**三栏。** 拖动分隔线可以调整宽度。从左到右依次是歌手树、专辑封面网格（可排序，点击专辑会在原位展开曲目列表）和双行播放列表（标签页、音频规格、五星评分、原生右键菜单）。

**明暗与语言。** 右上角的太阳 / 月亮按钮切换浅色和深色，左下角的 `≡` 菜单切换 English / 简体中文，两项选择都会自动保存。

**不用图片素材。** 图标由代码绘制成矢量，界面按 `window.DPI` 缩放，脚本使用相对路径加载。

## 进度条样式

主题有 5 种进度条样式，在左下角 `≡` 菜单里切换。默认的「细线 + 悬停声波」样式如下：

| 状态 | 细线和圆点 | 声波 | 时间 |
| :--- | :--- | :--- | :--- |
| **平时** | 4.5px 细线（已播放为暖橙色，未播放为浅灰色）加一个 14px 橙色圆点 | 不显示 | 进度条下方左右两端显示当前时间和总时长 |
| **悬停或拖动** | 保持原位 | 圆角声波柱向上展开，没有倒影；已播放和未播放以滑块为界 | 两端的时间淡出，声波上方出现橙色的「当前 / 总时长」气泡 |

## 快速上手

### 1. 需要什么

- **foobar2000 v2.x（64 位）**
- **[foo_uie_jsplitter](https://github.com/LUR-2022/JSplitter) 4.4 或更高版本。** 主题用到了 `fb.Window`、`utils.GetWaveformAsync` 和输入法（IME）接口，旧版 JSplitter、Spider Monkey Panel 和 JScript Panel 3 都用不了。
- **[foo_ui_columns](https://yuo.be/columns-ui)**，用来一键导入 `Zeotrope.fcl`。用 Default UI 的话，可以在第三步手动加载 `main.js`。

### 2. 把主题放到 `themes\Zeotrope`

`Zeotrope.fcl` 里引用的是相对 foobar2000 profile 的 `themes\Zeotrope\main.js`，没有写死盘符。只要把仓库按这个名字放进 profile 的 `themes` 文件夹，导入布局后就不用再改路径：

- **便携版**：`<foobar2000>\profile\themes\`
- **标准安装版**：`%APPDATA%\foobar2000-v2\themes\`

```powershell
# 在 profile 的 themes 目录里执行
git clone https://github.com/meelo-shi/Zeotrope-foobar-theme.git Zeotrope
```

### 3. 在 foobar2000 里加载

**Columns UI（推荐）**：按 `Ctrl + P`，打开 **Display → Columns UI → Main**，点 **Import...**，选择 `Zeotrope.fcl`。导入后会得到一个 JSplitter 面板，原生工具栏和状态栏会隐藏，脚本则从 `themes\Zeotrope\main.js` 加载。

**Default UI（或主题放在别的目录）**：

1. 打开 **View → Layout → Enable layout editing mode**，右键主区域，选择 **Replace UI Element → JSplitter**，然后退出编辑模式。
2. 右键面板，打开 **Configure...**，把 **Script source** 改成 **File**，选中 `main.js`，点 **OK**。这样会写入绝对路径；之后如果移动了主题目录或换了电脑，用 `themes\Zeotrope` 加 `Zeotrope.fcl` 的方式更省事。

## 交互与快捷键

| 功能 | 操作 |
| :--- | :--- |
| 播放 / 暂停 | `Space` |
| 快捷搜索（支持中日韩输入法） | `Ctrl + F` |
| 清空搜索 / 退出搜索框 | `Esc` |
| 打开主题菜单（进度条样式、界面缩放、语言、偏好设置、重载） | 点左下角 `≡`，或右键空白处 |
| 打开 JSplitter 面板设置 | `Shift + 右键` |
| 调整三栏宽度 | 拖动栏间分隔线 |
| 移动 / 最大化窗口 | 拖动顶栏空白处 / 双击顶栏空白处 |

## 文件说明

```text
.
├── Zeotrope.fcl   # Columns UI 布局预设（单个 JSplitter 面板，隐藏原生工具栏和状态栏）
├── main.js        # 入口、无边框窗口和事件分发
├── theme.js       # 明暗配色、中英文字符串、DPI 缩放和矢量图标
├── library.js     # 媒体库和播放列表索引、异步 LRU 封面缓存、排序和筛选
├── waveform.js    # GetWaveformAsync 波形解码和 5 种进度条样式
├── ui_header.js   # 顶栏、无边框控制按钮和播放控制区
├── ui_body.js     # 歌手树、封面网格与曲目面板、双行播放列表
└── ui_bottom.js   # 底栏：≡ 菜单、+ Import、曲目统计和快捷搜索
```

## 常见问题

- **怎么让 foobar2000 原生的工具栏和状态栏重新显示？**  
  在左下角 **`≡`** 菜单里选择 **显示 / 隐藏原生工具栏**、**显示 / 隐藏原生状态栏** 或 **显示 / 隐藏原生状态面板**。`Ctrl + P` 打开的是偏好设置。
- **专辑封面网格是空的？**  
  点左下角的 **`+ Import`** 添加音乐文件夹，或者到 **Preferences → Media Library** 里配置媒体库。媒体库为空时，主题会显示当前播放列表里的内容。

## 许可证

本项目使用 [MIT License](LICENSE)。
