# Amber Studio for foobar2000

一套为 **foobar2000 v2 (x64)** 量身定制的轻量、高分屏自适应现代主题，基于 `foo_uie_jsplitter` 单面板渲染。

视觉上主参考 **AIMP** 的清爽暖橙三栏布局，同时融合 **MusicBee** 的质感深色模式与内联专辑展开抽屉，支持一键切换深/浅配色与多种进度条风格。

## 主要特性

- **一键明暗切换**：AIMP 暖橙浅色 / MusicBee 炭灰深色即时切换并自动记忆
- **无标题栏现代窗口**：自动隐藏系统原生标题栏（保留 Win11 圆角与吸附），顶栏右上角自带极简 `— □ ×`，支持按住顶栏拖拽移动、双击最大化
- **4 种可选进度条风格**（右上角 `≡` 菜单随时切换）：
  1. SoundCloud 柱状波形 + 底部倒影（真实音频波形解码）
  2. AIMP 经典通栏镜像波形（真实音频波形解码）
  3. MusicBee / Spotify 极简胶囊滑块
  4. 超薄极简双色进度线
- **可拖拽宽度的经典三栏**：
  - 左栏：带首字母角标的歌手 / 专辑折叠树
  - 中栏：可排序专辑封面网格（Cover Grid），单击内联展开曲目详情与大图，双击直接播放整张专辑
  - 右栏：双行信息播放列表（多标签页 + 新建按钮 + 右键原生菜单）
- **底部快捷搜索与状态栏**：支持 `Ctrl+F` 与完整中文输入法（IME）实时过滤
- **原生 HiDPI 缩放**：自动适配 `window.DPI`，并支持在菜单内微调 `85% / 100% / 115% / 130%` 缩放比例

## 运行环境与依赖

- **foobar2000** v2.x（推荐 64 位）
- **[JSplitter (`foo_uie_jsplitter`)](https://github.com/LUR-2022/JSplitter)** v4.4+
- **Columns UI (`foo_ui_columns`)** 或 Default UI 均可

## 安装与使用

1. 将本仓库克隆或复制到 foobar2000 的配置目录：
   ```text
   <foobar2000>/profile/themes/amber_studio/
   ```
2. 在 foobar2000 中（以 Columns UI 为例）：
   - 按 `Ctrl + P` → **Display → Columns UI → Layout**，将根面板设为单个 **JSplitter** 并应用。
   - （可选）在 **Display → Columns UI → Main window** 中取消勾选 **Show toolbars** 和 **Show status bar** 以获得最纯净的无冗余边框界面。
3. 右键 JSplitter 面板（已加载脚本时按 `Shift + 右键`）→ **Configure...** → **Script source → File**，选择：
   ```text
   <foobar2000>/profile/themes/amber_studio/main.js
   ```
4. 点击 **OK** 即可生效。

## 目录结构

```text
amber_studio/
├── main.js        # 主题入口、无边框窗口与回调调度
├── theme.js       # 明暗配色、HiDPI 缩放引擎、矢量图标库
├── library.js     # 媒体库/播放列表索引、异步封面 LRU 缓存与排序过滤
├── waveform.js    # 异步音频波形解码与 4 种进度条样式
├── ui_header.js   # 顶部播控栏、音量条、主题切换与无边框窗口按钮
├── ui_body.js     # 三栏布局（歌手树 / 专辑封面网格与抽屉 / 播放列表）
└── ui_bottom.js   # 底部快捷搜索栏（支持中文 IME）与统计信息
```

## 快捷键

- `Space`：播放 / 暂停
- `Ctrl + F`：聚焦底部快捷搜索栏
- `Esc`：清空搜索词 / 退出搜索框焦点
- `Shift + 右键`：打开 JSplitter 原生面板配置菜单

## License

[MIT](LICENSE)
