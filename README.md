# Luma · Gradient Studio

一个三色渐变编辑器。选择预设或输入 6 位 HEX 色值，调节方向和中间色位置，然后复制 CSS 或导出 1500 × 1000 的 SVG。预览中的辅助线不会写入图形。

![Luma 桌面版，暮光预设](docs/desktop.jpg)

[查看手机布局截图](docs/mobile.jpg) · [查看自动化测试记录](https://github.com/lovart/test-repo/actions?query=branch%3Atest%2Fgradient-studio)

## 快速体验

打开这个测试分支在 GitHub Actions 中最近一次通过的 **Gradient Studio checks**，下载 **gradient-studio**，解压后用浏览器打开 `dist/index.html`。同一压缩包的 `screenshots` 目录中有桌面和手机宽度下的截图。构建产物可以离线使用，浏览器限制剪贴板权限时可以手动复制已选中的 CSS。

在画布中拖动两端的圆点可以旋转方向，拖动中间圆点可以移动中间色。也可以使用下方的滑块和键盘方向键。点击画布右上角的按钮可以隐藏辅助线。

## 在 Windows 或其他系统上运行

使用 Node.js 22 或更高版本和 npm，自动化浏览器测试另外需要 Google Chrome。CI 使用 Node.js 24。

```sh
npm ci --ignore-scripts
npm run build
npm start
```

用浏览器访问 [127.0.0.1:4173](http://127.0.0.1:4173)。按 Ctrl+C 结束服务。每次改动源码后请重新构建并重启服务。

## 验证

安装依赖后运行 `npm run check`，依次执行以下步骤。

| 命令 | 检查内容 |
| --- | --- |
| `npm run build` | 严格检查并编译 TypeScript，把样式和脚本嵌入一个 HTML 文件 |
| `npm test` | 使用 Node 测试颜色解析、反转、渐变方向和 SVG 坐标 |
| `npm run test:browser` | 启动临时 HTTP 服务，使用 Playwright 驱动 Chrome，测试桌面交互、下载、触控布局和离线文件，随后关闭服务 |

后两项也可以在构建后分别运行。若 Chrome 位于非标准位置，将 `CHROME_BIN` 设置为浏览器可执行文件的绝对路径。手机布局测试使用桌面版 Chrome 的触控模拟。

## 项目结构

- `src/studio.ts` 包含渐变计算、SVG 导出和界面事件。
- `src/index.html` 和 `src/style.css` 定义页面结构和响应式布局。
- `scripts/` 提供构建和本地预览服务，`tests/` 包含单元与浏览器测试。

工作流只响应 `test/gradient-studio` 分支的项目文件变更，使用只读仓库权限，保留构建产物 7 天。它不会部署网站或合并分支。
