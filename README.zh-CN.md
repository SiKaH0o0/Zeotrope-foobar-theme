<div align="center">

# Zeotrope（走马灯）

**为 foobar2000 v2 (x64) 打造的沉浸极简单面板主题**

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
> Zeotrope v2 仍在快速迭代中，**还不是正式成品**，可能会遇到显示细节问题、边界情况异常或配置变更。  
> 试用前请务必备份你的 foobar2000 `profile` 目录；非常欢迎提 Issue 反馈或提交 PR。

## 开发状态与说明

- **当前阶段**：v2 走马灯架构原型与持续打磨阶段。
- **关于预览图**：下方预览图展示当前 v2 设计效果（浅色模式 + 自定义右键菜单、深色模式 + 展开声波进度条、走马灯封面与歌词详情页）；实际显示效果会因 DPI、系统字体与曲库封面/标签略有差异。
- **稳定性**：暂不建议追求零维护稳定主力皮肤的用户直接使用。

## 预览

<p align="center">
  <img src="screenshots/light.png" alt="Zeotrope v2 浅色模式与自定义右键菜单" width="49%" />
  <img src="screenshots/dark.png" alt="Zeotrope v2 深色模式与展开声波进度条" width="49%" />
</p>
<p align="center">
  <img src="screenshots/zoetrope.png" alt="Zeotrope v2 沉浸走马灯详情页" width="98.5%" />
</p>

---

**Zeotrope（走马灯）** 是一套基于单个 `foo_uie_jsplitter` 面板原生绘制的 **foobar2000 v2** 主题——零外置图片依赖，追求干净、克制、沉浸的画片式听歌体验。

## 设计与功能

- **极简主界面**
  - **左侧 — 可收缩曲库侧栏（`ui_sidebar.js`）**：无标题、无多余干扰。左上角仅放放大镜图标（点击展开支持中文 IME 的内联搜索框），右上角放收缩图标，左下角放齿轮 **`⚙`** 设置与导入菜单。
    - 多首歌曲的文件夹排在最上方，按字母排序，显示文件夹图标封面、名称与灰色歌曲数。
    - 单首歌曲不套文件夹，直接显示歌曲封面、标题与淡灰色作者，排在文件夹下方。
    - 正在播放歌曲所属的文件夹自动原地向下展开并缩进，其他文件夹默认收起。
    - 悬停文件夹右侧依次显示：**爱心（收藏整夹）**、**替换播放列表并播放**、**加号 `+`（追加到当前播放列表不清空）**。
    - 右键任意文件夹、单曲或播放列表行会弹出**自定义圆角右键菜单（`ui_menu.js`）**，内置红色 **`移除`** 选项（仅从播放列表移除并在媒体库视图中隐藏，**绝不会删除硬盘上的音频文件**；被隐藏的曲目可在左下角 **`⚙`** 菜单中一键恢复）。
  - **中间 — 当前播放列表（`ui_playlist.js`）**：最左侧圆角封面、标题与淡色作者、右侧时长（红心与时长互不重叠）。悬停右侧显示 **爱心** 与 **`×`（移除）**。支持**上下拖拽排序**（含边缘自动滚动与撤销备份）。
  - **底部 — 流媒体播控栏（`ui_player.js`）**：左侧封面、歌名与歌手（点击打开走马灯详情页）；正中对称 **爱心 · 上一曲 · 播放/暂停 · 下一曲 · 播放模式**（列表循环 / 单曲循环 / 列表随机）；右侧极简静音与音量滑块。
  - **顶边 — 两态动态声波进度条（`waveform.js`）**：常态为贴边极简细线；悬停（`90ms` 防误触）或拖拽时平滑向上展开单向圆角真实音频声波与暖橙色时间胶囊（`200ms easeOutCubic`，零布局跳动）。菜单内共提供 5 种风格切换。
- **沉浸「走马灯」歌曲详情覆盖页（`ui_zoetrope.js`）**
  - 点击播放列表或底部栏中**正在播放的歌曲**即可打开：
    - **左侧约 3/4**：大幅高清封面铺满左侧（搭配柔和 `StackBlur` 氛围底图）。
    - **右侧约 1/4**：自动换行、平滑滚动的歌词区（自动读取 `.lrc` / `.txt` 与内嵌歌词标签，支持双语同时间戳双行高亮与点击歌词跳转进度）。
  - 切歌时，上一首与下一首完整画片连同封面和歌词隔着细胶片间隙像走马灯一样**水平平滑滑动切换**（`420ms easeOutCubic`）。
- **无边框窗口、明暗双色 & 中英双语**：隐藏系统标题栏并保留 Win11 圆角、边缘缩放与吸附；右上角真矢量月牙/太阳图标 + `— □ ×`；支持 **简体中文 / English** 与自动 `window.DPI` 缩放。

## 快速上手

### 1. 准备环境
先安装以下三项（`.fb2k-component` 文件可在 **Preferences → Components → Install...** 中安装）：

| 组件 | 要求版本 | 说明 |
| :--- | :--- | :--- |
| **[foobar2000](https://www.foobar2000.org/download)** | `v2.x`（**x64**） | 不支持 32 位 / v1.x 旧版。 |
| **[foo_uie_jsplitter](https://github.com/LUR-2022/JSplitter/releases)** | `v4.4+` | 强依赖 `fb.Window`、`utils.GetWaveformAsync`、`StackBlur`、`ReorderPlaylistItems` 与 IME 接口（不支持 SMP / JSP3）；缺少接口时会显示双语提示卡片而非红屏崩溃。 |
| **[foo_ui_columns](https://yuo.be/columns-ui)** | 最新版（x64） | 一键导入 `Zeotrope.fcl` 所需；Default UI 用户也可手动加载 `main.js`。 |

### 2. 安装到 `themes\Zeotrope` 目录
`Zeotrope.fcl` 使用相对于 `profile` 的便携路径 `themes\Zeotrope\main.js`（不写死盘符）：

- **方式 A — 一键安装脚本（ZIP 下载推荐）**：无论解压出来的文件夹叫什么（比如 `Zeotrope-foobar-theme-main`），直接双击 **`install.bat`**，会自动探测 `%APPDATA%\foobar2000-v2`（或手动输入便携版目录），复制为 `themes\Zeotrope\`，并检查 `foo_uie_jsplitter` 与 `foo_ui_columns` 是否已安装。
- **方式 B — Git 克隆** 到 `<foobar2000>\profile\themes\`（便携版）或 `%APPDATA%\foobar2000-v2\themes\`（标准版）：

```powershell
git clone https://github.com/meelo-shi/Zeotrope-foobar-theme.git Zeotrope
```

- **方式 C — Release 压缩包**：仓库已配置 GitHub Actions，推送 `v*` 标签会自动打出顶层目录固定为 `Zeotrope/` 的 `Zeotrope.zip`。

### 3. 在 foobar2000 中启用
- **Columns UI**：`Ctrl + P` → **Display → Columns UI → Main** → **Import...** → 选择 **`Zeotrope.fcl`**。
- **Default UI**：开启 **View → Layout → Enable layout editing mode** → 右键主区域 → **Replace UI Element → JSplitter** → 关闭编辑模式 → 右键面板 → **Configure...** → **Script source → File** → 选择 `main.js`。

## 快捷键与操作

| 功能 | 触发方式 |
| :--- | :--- |
| 播放 / 暂停 | `Space` |
| 搜索曲库（支持中文 IME） | `Ctrl + F` 或点击左上角放大镜 |
| 走马灯内切换上/下一幅画片 | `←` / `→` 或在封面区滚动滚轮 |
| 关闭走马灯详情页 / 搜索框 | `Esc` |
| 设置与导入菜单 | 左下角 **`⚙`** 或右键空白处 |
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
└── ui_menu.js      # 自定义圆角悬浮右键菜单（含红色「移除」操作）
```

## 开源协议

基于 [MIT License](LICENSE) 开源。
