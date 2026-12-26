<p align="center">
  <img src="/assets/logo/Crop-iOS-Default-256x256@2x.png" alt="crop logo" width="128" />
</p>

# <div align="center">crop</div>

<p align="center">
  <a href="https://github.com/postmelee/crop/releases/latest"><img alt="GitHub Release" src="https://img.shields.io/github/v/release/postmelee/crop?label=release" /></a>
  <a href="LICENSE"><img alt="License" src="https://img.shields.io/github/license/postmelee/crop" /></a>
  <a href="https://chromewebstore.google.com/detail/crop/pdmniipgbjdcpnhbkkppodechbehagki"><img alt="Chrome Web Store" src="https://img.shields.io/chrome-web-store/v/pdmniipgbjdcpnhbkkppodechbehagki?label=chrome%20web%20store&logo=googlechrome&logoColor=white" /></a>
</p>

`crop` 是一个用于精确截取网页截图的 Chrome Manifest V3 扩展。打开覆盖层，
选择页面元素或拖出自定义区域，然后复制或保存生成的 PNG。

<div align="center">

[English](README.md) | [한국어](README.ko.md) | 简体中文 | [日本語](README.ja.md)

</div>

![截图](/assets/crop_screenshots/crop_chi_1.png)

## 从 Chrome Web Store 安装

1. 打开 [Chrome Web Store 上的 `crop`](https://chromewebstore.google.com/detail/crop/pdmniipgbjdcpnhbkkppodechbehagki)。
2. 点击 Add to Chrome 并确认安装。
3. 打开普通网页，然后点击 `crop` 扩展图标。

安装后，如果建议快捷键与现有浏览器或操作系统快捷键冲突，Chrome 可能会让该快捷键保持未分配状态。你可以在 `chrome://extensions/shortcuts` 中查看扩展快捷键。

## crop 能做什么

- 可通过扩展图标或 `Ctrl+Shift+S` 快捷键打开，在 macOS 上使用 `Command+Shift+S`。
- 在当前标签页上显示页面覆盖层。
- 当指针移动时高亮 DOM 元素。
- 可以点击元素、拖出自定义区域，并在截图前调整或移动选区。
- 将选中的 PNG 复制到系统剪贴板，或保存为下载的 PNG 文件。
- 直接截取当前可见视口。
- 通过滚动并拼接可见视口截图，将当前顶层文档截取为整页 PNG。
- 当 Chrome 允许内容脚本检查 iframe 文档时，支持选择同源(same-origin)和 `srcdoc` iframe 元素。
- 对延伸到当前视口外的选区，通过滚动和 stitching 截取完整的页面选区。

## 基本用法

1. 打开普通网页。
2. 点击 `crop` 扩展图标，或按 `Ctrl+Shift+S`。macOS 使用 `Command+Shift+S`。
3. 选择一种截图流程。
   - 移到元素上并点击以选择它。
   - 拖动绘制自定义区域。
   - 使用“可见区域选择”按钮截取当前视口。
   - 使用“整页选择”按钮截取当前顶层文档。
4. 如有需要，调整选区。
5. 点击 Copy 将 PNG 写入剪贴板，或点击 Save 下载 PNG。
6. 如需关闭覆盖层且不截图，按 Escape 或使用 Cancel。

## 截图前遮盖 (v0.2.0)

打开 crop，点击“遮盖”或按 `H`。选择样式后点击元素，再次点击取消，按住 Alt（Mac 上为 Option）点击可选中父元素。默认为模糊，强度从下次选择开始生效。“隐藏内容”保留背景和边框，“隐藏元素”只保留原有空间。纯色可选黑色或白色。模糊和纯色也支持拖出固定在文档上的矩形。

可以混用样式、撤销、重做或全部清除。点击“返回截图”或按 `H` 应用，按 `Esc` 取消本次编辑。文件名使用时间戳。模糊和网页样式可能使部分信息仍可辨认。请用纯色充分覆盖敏感信息，并在分享前检查 PNG。

## 开发用源码加载

当你开发 `crop`、测试本地更改，或需要手动加载未打包构建时，请使用此路径。

要求：

- Node.js 20 或更新版本
- npm
- 可以加载未打包扩展的 Google Chrome 或其他 Chromium 浏览器

构建扩展：

```bash
npm install
npm run build
```

在 Chrome 中加载：

1. 打开 `chrome://extensions`。
2. 启用 Developer mode。
3. 点击 Load unpacked。
4. 选择本仓库的 `dist/` 文件夹。
5. 打开普通网页，然后点击 `crop` 扩展图标。

## 权限

`crop` 使用以下 Chrome 扩展权限(permissions)。

| 权限 | 需要原因 |
|---|---|
| `activeTab` | 在你调用扩展后，授予对当前标签页的临时访问权限。 |
| `scripting` | 将覆盖层内容脚本注入到活动标签页。 |
| `clipboardWrite` | 允许 Copy 将生成的 PNG 写入剪贴板。 |
| `downloads` | 允许 Save 下载生成的 PNG 文件。 |

该扩展不请求 `debugger`、`<all_urls>`、宽泛的 host permissions 或 `host_permissions`。

## 隐私

截图会在你的浏览器中进行本地处理(local processing)。`crop` 不上传截图，不把页面数据发送到服务器，也不包含 telemetry。

只有当你明确使用 Copy 或 Save 时，图像才会离开页面。

- Copy 会将 PNG 写入系统剪贴板。
- Save 会请求 Chrome 下载 PNG 文件。

完整政策请参阅 [Privacy Policy](PRIVACY.md)。

## 当前限制

- Chrome 会阻止扩展注入受限制页面，例如 `chrome://` 页面和 Chrome Web Store 页面。
- 内容脚本无法检查 cross-origin iframe 内容。`crop` 可以处理同源(same-origin)和 `srcdoc` iframe 文档，但不能选择 cross-origin iframe 文档内部内容。
- 无法访问 closed shadow DOM 内部。
- 整页捕获覆盖当前顶层文档。它不会把 cross-origin iframe 文档作为独立整页进行 stitching。
- 整页捕获使用 `chrome.tabs.captureVisibleTab()` 加 scroll stitching。当 stitched output 超出浏览器 canvas 限制时，`crop` 会自动缩小 PNG，以保持单个图片输出。带有 lazy loading、animation 或 sticky layout 变化的动态页面，仍可能生成不完美的截图。
- fixed/sticky page chrome 在 stitched capture 中可能需要特殊处理。`crop` 会尽量减少重复的 fixed/sticky 元素，但不使用 privileged browser-native screenshot API。

## 开发

常用命令：

```bash
npm run build
npm run typecheck
npm test
```

源 manifest 是 `manifest.json`。构建后，在 Chrome 中加载的目标目录是 `dist/`。

仓库结构：

- `src/background/`：Chrome extension service worker。
- `src/content/`：注入的内容脚本入口。
- `src/content/overlay/`：Shadow DOM overlay UI 和捕获流程。
- `src/shared/`：message、geometry、crop、filename、clipboard helpers。
- `src/firefox-derived/`：从 Mozilla Firefox Screenshots 改编的 MPL-2.0 source。
- `tests/`：unit 和 regression tests。
- `mydocs/`：Hyper-Waterfall plans、reports、technical notes 和 task history。

本仓库遵循 Hyper-Waterfall workflow。被跟踪的工作从 GitHub Issue 开始，依次经过任务分支、今日任务、执行计划、实现计划、阶段报告、最终报告和 pull request。

## 署名与许可证

产品名是 `crop`。

`crop` 与 Mozilla 或 Firefox 没有隶属、认可或赞助关系。Mozilla 和 Firefox 名称仅用于基于事实的来源说明、license notices 和 technical references。

新的项目代码预期以 MIT License 分发。请参阅 `LICENSE`。

从 Mozilla Firefox Screenshots source 改编的文件保存在 `src/firefox-derived/` 下，并保留 Mozilla Public License 2.0 notice。详情请参阅 `LICENSE-MPL-2.0`、`NOTICE` 和 `THIRD_PARTY.md`。
