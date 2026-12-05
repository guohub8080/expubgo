# ExPubGo

现代化 SVG 动画编辑和发布工具，基于 React + TypeScript + Vite 构建。同一份网页代码既部署为纯 Web 应用，也打包为桌面应用（Tauri 2）。

## 特性

- **SVG 动画编辑** - 强大的 SVG 动画创作和编辑功能
- **实时预览** - 即时查看动画效果
- **多格式导出** - 支持导出到公众号等平台
- **React 组件转换** - 将原生 SVG 转换为 React 函数组件
- **色彩工具** - Material Design 配色方案，支持多种颜色格式
- **Publisher 内容系统** - 多公众号内容隔离 + 选择性构建
- **现代化 UI** - 使用 Tailwind CSS v4 和 shadcn/ui 构建
- **桌面版** - Tauri 壳 + 同一套网页代码；纯 Web 包里不含任何桌面专属代码

## 技术栈

- **前端框架**: React 19 + TypeScript
- **构建工具**: Vite
- **样式**: Tailwind CSS v4
- **UI 组件**: shadcn/ui + Radix UI
- **路由**: React Router v7（真路径路由；单文件产物走 Hash Router；首屏外页面懒加载）
- **状态管理**: Jotai（atomWithStorage 分字段持久化）
- **工具库**: es-toolkit（禁用 lodash）
- **动画**: Motion + 自定义 SVG 动画
- **包管理**: pnpm
- **桌面壳**: Tauri 2（Rust，`src-tauri/`）

## 仓库布局

```
expubgo/                 仓库根 = 桌面工程
├── src-tauri/           Tauri 壳（Rust）
├── package.json         转发 Web 命令 + tauri 命名空间
└── webview/             独立的 Vite + React 工程（自己的 package.json / 锁文件 / node_modules）
    ├── src/
    └── publishers/      publisher 内容与组件（文章 + tools + config）
```

## 快速开始

### 安装依赖

两个包根各装一次（互相独立，不是 pnpm workspace）：

```bash
pnpm install               # 仓库根：Tauri CLI
pnpm -C webview install    # Web 工程
```

### 启动开发服务器

```bash
pnpm dev          # Web：Vite 开发服务器，http://localhost:6768
pnpm tauri dev    # 桌面：Rust 壳 + 同一个 6768 服务，打开桌面窗口（需要 Rust 工具链）
```

### 构建

```bash
pnpm build        # Web 全量构建（产物 → webview/dist/）
pnpm gh           # GitHub Pages 构建（base: /expubgo/）
PUBLISHERS=<name> pnpm pkg  # 选择性构建：只打包指定 publisher 的单文件产物（dist-single-html/）
pnpm tauri build  # 桌面安装包（→ src-tauri/target/release/bundle/）
```

Web 命令在仓库根由根 `package.json` 原样转发到 `webview/`；进 `webview/` 直接跑效果相同。

### 代码检查

```bash
pnpm lint
```

## 开发指南

详细的架构规范、代码约定与工作流见 [AGENTS.md](./AGENTS.md)，要点：

- **状态管理**：统一 Jotai，禁止 Zustand；持久化用 atomWithStorage 一字段一 key
- **工具库**：统一 es-toolkit，禁止 lodash（谓词走 `/predicate`，defaultTo/isArray 等走 `/compat`）
- **导入**：使用路径别名（`@dev`、`@apps` 等），禁止三层以上相对路径
- **微信公众号兼容**：position/calc 会被过滤，叠加布局用负 margin；SVG 属性白名单见 pubUtils
