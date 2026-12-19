# Amber Studio for foobar2000

[English](README.md) | 简体中文

一套为 **foobar2000 v2 (x64)** 量身定制的轻量、高分屏自适应现代主题，基于单面板 **`foo_uie_jsplitter`** 渲染。

视觉上主参考 **AIMP** 的清爽暖橙三栏布局，同时融合 **MusicBee** 的质感深色模式与内联专辑展开抽屉，内置两态融合动态声波进度条、一键明暗切换与中英双语界面。

## 主要特性

- **无标题栏现代窗口**：自动隐藏系统原生标题栏（保留 Win11 圆角、边缘缩放与吸附），右上角配备放大版太阳/月亮明暗切换图标与 `— □ ×` 按钮，支持按住顶栏拖拽移动、双击最大化。
- **两态融合动态声波进度条（默认）**：
  - **常态**：极简细水平直线 + 实心暖橙圆点滑块 + 轨道底部左右小号时间。
  - **悬停 / 拖拽态**：`90ms` 防误触停留后，以 `200ms` `easeOutCubic` 缓动从细基线向上平滑长出单向微圆角真实音频声波，并同步上浮淡入暖橙色时间胶囊（`当前时间 / 总时长`，带向下小尖角），以顶层悬浮绘制实现**零布局跳动**。
  - **支持 5 种进度条风格**（左下角 `≡` 菜单随时切换）：
    0. 极简细线 + 悬停向上展开声波（默认）
    1. SoundCloud 柱状波形 + 底部倒影
    2. AIMP 经典通栏镜像波形
    3. MusicBee / Spotify 极简胶囊滑块
    4. 超薄极简双色进度线
- **可拖拽宽度的经典三栏布局**：
  - **左栏**：带首字母暖橙角标的歌手 / 专辑折叠树与 `All Albums` 全览（媒体库为空时自动回退显示当前播放列表）。
  - **中栏**：响应式专辑封面网格（Cover Grid），支持按 `Artist / Album / Genre / Year / Rating` 排序；悬停显示快捷播放键，单击内联展开 MusicBee 风格曲目抽屉，双击直接播放整张专辑。
  - **右栏**：AIMP 风格双行信息播放列表（多标签页 + `+` 新建 + 音频规格 + 五星评分 + 暖橙高亮正在播放 + 原生右键菜单）。
- **底部操作与快捷搜索栏**：左下角 **`≡` 菜单**与 **`+ Import`**、居中曲目统计、右下角 **`Quick search (Ctrl+F)`**（完整支持中文 IME 输入法）。
- **一键明暗切换 & 中英双语**：右上角太阳/月亮一键切换浅色（AIMP 暖橙）/ 深色（MusicBee 炭灰），左下角 `≡` 菜单支持 **English / 简体中文** 即时切换并自动记忆。
- **原生 HiDPI 缩放**：自动适配 `window.DPI`，并在菜单内提供 `85% / 100% / 115% / 130%` 缩放档位。

## 运行环境与依赖

- **foobar2000** v2.x（推荐 64 位）
- **[JSplitter (`foo_uie_jsplitter`)](https://github.com/LUR-2022/JSplitter)** v4.4+
- **Columns UI (`foo_ui_columns`)** 或 Default UI 均可

## 安装与使用

1. 将本仓库克隆或下载到电脑上的**任意位置**（支持便携版与标准安装版，不限制目录名）：
   ```powershell
   git clone https://github.com/<your-username>/foobar2000-amber-studio.git
   ```
2. 在 foobar2000 中添加单个 **JSplitter** 面板（Columns UI 或 Default UI 均可）：
   - **Columns UI**：按 `Ctrl + P` → **Display → Columns UI → Layout**，将根面板设为单个 **JSplitter** 并点 **Apply**。
   - **Default UI**：开启 **View → Layout → Enable layout editing mode**，右键主区域 → **Replace UI Element → JSplitter**，再关闭编辑模式。
   - *（首次加载时脚本会自动隐藏原生工具栏与状态栏以呈现纯净无边框效果；随时可在左下角 `≡` 菜单中重新切换显示。）*
3. 右键 JSplitter 面板（已加载脚本时按 `Shift + 右键`）→ **Configure...** → **Script source → File**，选择刚才下载目录里的 `main.js`。
4. 点击 **OK** 即可生效。

## 目录结构

```text
amber_studio/
├── main.js        # 主题入口、无边框窗口与 JSplitter 回调调度
├── theme.js       # 明暗配色、中英双语（i18n）、HiDPI 缩放引擎与矢量图标库
├── library.js     # 媒体库/播放列表索引、异步封面 LRU 缓存与排序过滤
├── waveform.js    # 异步真实音频波形解码与 5 种进度条样式（默认两态融合）
├── ui_header.js   # 顶栏（封面/信息、无边框按钮、太阳月亮）与居中对称播控条
├── ui_body.js     # 可拖拽三栏布局（歌手树 / 专辑封面网格与抽屉 / 播放列表）
└── ui_bottom.js   # 底部栏（≡ 菜单、+ Import、统计与支持中文 IME 的快捷搜索）
```

## 快捷键

- `Space`：播放 / 暂停
- `Ctrl + F`：聚焦底部快捷搜索栏
- `Esc`：清空搜索词 / 退出搜索框焦点
- `Shift + 右键`：打开 JSplitter 原生面板配置菜单

## License

[MIT](LICENSE)
