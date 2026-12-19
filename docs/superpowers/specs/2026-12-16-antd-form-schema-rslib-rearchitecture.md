# antd-form-schema 重构方案：迁移到 http-schema 的单包 + rslib + Rspress 架构

- 日期：2026-12-16
- 目标仓库：`afeiship/antd-form-schema`
- 参考仓库：`afeiship/http-schema`（已完成同类迁移：单包 + rslib + Rspress 文档站 + GitHub Pages）
- 上游模板：`aric-tpls/typescript-tsup-library`（构建用 rslib）、`aric-tpls/react-rslib-library`（React 库的 rslib 用法）

## 1. 目标

把 `antd-form-schema` 从「pnpm workspace monorepo + tsup 构建 + README 由脚本生成」重构为「仓库根即库本体 + rslib 构建 + Rspress v2 文档站（含 PWA）+ GitHub Pages 部署」，与 `@jswork/*` 其他库的工程形态一致。

**对外 API 与运行时行为不变**：所有导出符号（`useFormSchema` / `SchemaForm` / `SchemaFields` / `validateMeta` / `normalizeMeta` / `evaluateCondition` / `collectWatchPaths` / `configureSchemaForm` / `getSchemaFormDefaults` / `resetSchemaFormDefaults` / 全部类型）、schema 语义、widget 表、条件与转换器行为全部保持。这是工程结构迁移，不是重写。

### 非目标

- 不改源码逻辑、不改导出符号、不新增功能
- 不改版本号（保持 `1.0.4`），发版由用户执行
- 不 push、不开 MR（只本地分支 + commit）
- 不引入在线 demo（Rspress `plugin-preview`）、不引入 Tailwind 进文档站

## 2. 现状 vs 目标

| | 现状 | 目标 |
|---|---|---|
| 结构 | `packages/lib` + `packages/example`（pnpm workspace） | 仓库根即库本体，单 `package.json` |
| 构建 | tsup（cjs/esm + `@jswork/tsup-plugin-lightningcss`） | rslib（esm/cjs + dts，`pluginReact`，banner 由 package.json 生成） |
| 产物名 | `index.mjs` / `index.cjs` | `index.mjs` / `index.cjs`（保持不变，见 3.2） |
| TS 目标 | `target: es2020` / `moduleResolution: bundler` | 保持 es2020 / Bundler，`types: ["node"]` |
| 测试 | vitest + jsdom + Testing Library（18 个 spec） | **保持不变**，脚本统一为 `pnpm test` |
| 文档 | `README.md` 由 `scripts/markdown.js` 从 `TEMPLATE.md` + `app.tsx` 生成 | `__sites__/*.mdx` Rspress 多页 + 手写 README + `llms.txt` |
| 发版 | release-it + `vst sync`（vstamp 已失效，见 3.6） | release-it + `pnpm run build` |
| CI | 无 | `.github/workflows/deploy-docs.yml` |
| 包管理 | pnpm workspace | pnpm 单包，锁文件入库 |

## 3. 关键决策（含实测依据）

### 3.1 测试框架保持 vitest，不改成 Bun test

`http-schema` 用 `bun test` 是因为它是纯 TS 库。本库不同：18 个 spec、2683 行测试全部依赖 `jsdom` + `@testing-library/react` + 真实 `antd` 渲染（`Form`、`Descriptions`、`useWatch`）。

Bun test 的 DOM 只能靠 `@happy-dom/global-registrator` 预加载，`@testing-library/react@16` + antd v5 在这个组合下没有官方支持，`ResizeObserver`/`matchMedia`/antd 的 CSS-in-JS 注入都要额外打桩——换来的收益是零（rslib 只管构建，与测试框架无关）。**结论：保留 vitest，`vitest.config.mts` + `vitest.setup.ts` 原样搬到根目录。**

### 3.2 产物后缀用 `.mjs` / `.cjs`，不跟 http-schema 的 `.esm.js` / `.cjs.js`

`http-schema` 没有 `"type": "module"` 字段，`dist/index.esm.js` 在 Node 的 ESM 解析器里会被当成 CJS —— 它是靠 bundler 读 `exports.import` 才没暴露问题。

本库是 React 包且当前 `package.json` 有 `"type": "module"`。已在 `/tmp/rslib-probe` 用真实源码验证过 rslib 1.1.2 的两种产物：

- `dist/index.cjs.js`（`.js` + `type: module`）→ `require()` **静默拿到 `{}`**（10 个导出全部丢失），最坏的一类故障：不报错、只是功能消失
- `dist/index.cjs` + `dist/index.mjs` → `require()` 拿到 10 个命名导出，`import` 拿到 10 个导出，双向正常

**结论：`type: "module"` 保留，产物固定 `index.mjs` / `index.cjs`，`exports` 映射同步。**

### 3.3 rslib 配置要点（已实测可构建）

```ts
source: { entry: { index: './src/index.tsx' } },
plugins: [pluginReact()],
output: { target: 'web', sourceMap: true, minify: false },
banner: { js: BANNER, dts: BANNER },   // 读 package.json 生成，替代 tsup 的 __VERSION__ define
lib: [
  { format: 'esm', dts: true,  output: { filename: { js: '[name].mjs' } } },
  { format: 'cjs', dts: false, output: { filename: { js: '[name].cjs' } } },
]
```

- `dts` 只开在 esm 项：两种格式共用同一批 `.d.ts`，两边都开会并发写同一批文件
- `react` / `react-dom` / `antd` / `classnames` / `dayjs` / `@jswork/react-list` 由 rslib 依 `package.json` 的 deps + peerDeps 自动 external（实测产物里是 `import ... from "antd"`）
- 产出的 `.d.ts` 按模块图拆成多文件（`dist/index.d.ts` + `components/` `core/` `widgets/`），tsup 是单文件；`exports.types` 指向 `dist/index.d.ts` 不变，使用方无感
- **不再覆写 `output.library.export: 'default'`**：入口只有命名导出，没有 default，覆写会让命名导出静默丢失

### 3.4 `style.css` 作为兼容位保留，但不进 CSS 处理管线

`src/style.css` 目前只有一行被注释掉的内容（PRD 明确「不接管样式系统，`style.css` 仅保留脚手架兼容位」）。rslib 的 `copy` 把它原样送到 `dist/style.css`，`exports["./style.css"]` 保持，老代码里的 `import '@jswork/antd-form-schema/style.css'` 不会断。`@jswork/tsup-plugin-lightningcss`、`lightningcss`、`svgo` 相关 loader 全部删除。

### 3.5 删除 `scripts/markdown.js` 与 README 生成模板

`scripts/markdown.js` 用 `@jswork/next` + `indent-string` 从 `scripts/TEMPLATE.md` 复制并注入 `app.tsx`——这套机制的前提是「README 里嵌 demo 源码」，现在 README 已手写成文档（含 headless / SchemaForm / presets / slots 四段），生成脚本只会覆盖它。**删除 `scripts/`，同时移除根 devDependencies 的 `@jswork/next`、`@jswork/next-replace-in-file`、`indent-string`。**

### 3.6 删除 `vstamp.yaml`，release-it hooks 换成模板版

`vstamp.yaml` 的 target 是 `src/index.tsx` 里的 `static version = 'x.y.z'`，但 `index.tsx` 现在只是一堆 `export`，没有 version 字段——`vst sync` 早已空转。version 由 banner 承载，`vst` 链路整体删除。

### 3.7 文档站形态：`__sites__/` 存内容，`rspress.config.ts` 放仓库根

对齐 http-schema 的最新形态（Rspress CLI 默认在根发现配置），配置里 `root: __sites__`；不需要 `route.exclude`。PWA 四件套（`_pwa-update.tsx`、`public/sw.js`、manifest、图标）从模板拷入，`scripts/stamp.mjs` 在 `docs:build` 后写入构建指纹。

### 3.8 保留本地 `.prettierrc`，不切 `@jswork/style-guide`

切 style-guide 会重排全仓 30+ 文件，与本次结构迁移无关。`.prettierrc` 原样留在根。

## 4. 迁移映射

### 4.1 搬到仓库根（内容不改）

| 从 | 到 |
|---|---|
| `packages/lib/src/**` | `src/**` |
| `packages/lib/__tests__/**` | `__tests__/**` |
| `packages/lib/vitest.config.mts`、`vitest.setup.ts` | 根 |
| `packages/lib/tsconfig.json`（按 4.3 调整） | 根 `tsconfig.json` |
| `packages/lib/.ncurc.json`、`.release-it.json` | 根（按 4.3 调整） |
| `packages/lib/README.md` | 根 `README.md`（按 4.2 改写） |

### 4.2 新建

- `package.json`（单包，见 4.3）
- `rslib.config.ts`（见 3.3）
- `rspress.config.ts`、`__sites__/`（`_meta.json`、`index.mdx`、各章节 mdx、`_pwa-update.tsx`、`public/{sw.js,manifest.webmanifest,icon-192.png,icon-512.png}`、`tsconfig.json`）
- `scripts/stamp.mjs`、`.github/workflows/deploy-docs.yml`（`DOC_BASE=/antd-form-schema/`）
- `CLAUDE.md`、`llms.txt`
- `.editorconfig`、`.gitignore`（补 `doc_build`、`.rspress`）

### 4.3 配置改动明细

`package.json`：

```jsonc
{
  "name": "@jswork/antd-form-schema",
  "version": "1.0.4",
  "type": "module",
  "main": "dist/index.cjs",
  "module": "dist/index.mjs",
  "types": "dist/index.d.ts",
  "exports": {
    ".": { "types": "./dist/index.d.ts", "import": "./dist/index.mjs", "require": "./dist/index.cjs" },
    "./style.css": "./dist/style.css",
    "./package.json": "./package.json"
  },
  "files": ["dist", "llms.txt"],
  "sideEffects": ["**/*.css"],
  "scripts": {
    "build": "rslib",
    "dev": "rslib --watch",
    "typecheck": "tsc --noEmit",
    "test": "vitest run",
    "test:watch": "vitest",
    "docs:dev": "rspress dev",
    "docs:build": "rspress build && node scripts/stamp.mjs",
    "docs:preview": "rspress preview",
    "release": "release-it",
    "prepublishOnly": "pnpm typecheck && pnpm test && pnpm build"
  }
}
```

- 移除：`workspaces`、`private`、`scripts.markdown`、`scripts.{dev,docs}` 旧实现、`@jswork/tsup-plugin-lightningcss`、`tsup`、`lightningcss`、`@jswork/next*`、`indent-string`
- 保留：`dependencies`（`@jswork/react-list`、`dayjs`）、`peerDependencies`（antd / classnames / react / react-dom）、`publishConfig`、`homepage`、`license`
- 新增 devDependencies：`@rslib/core`、`@rsbuild/plugin-react`、`@rspress/core`、`@jswork/build-stamp`、`@jswork/react-pwa-promotion`、`@types/node`；既有 `vitest`、`@vitejs/plugin-react`、`@testing-library/*`、`jsdom`、`antd`、`react@18` 全部保留

`tsconfig.json`：`jsx: react-jsx`、`lib: [ES2020, DOM]`、`moduleResolution: Bundler`、`types: ["node"]`、`include: ["src", "__tests__"]`；删除 `tsconfig.test.json` 与 `src/globals.d.ts`（`__VERSION__` 已废弃，`process` 由 `@types/node` 提供）。

`.release-it.json`：改成 http-schema 形态（`before:init: pnpm run test`、`after:init: t2k`、`after:bump: pnpm run build`、`after:release: cnpm sync`、GitHub release + proxy）。保留现有 `git.tagName` / `releaseNotes` 习惯。

### 4.4 删除

`packages/`（含 `example`，见待确认项）、`pnpm-workspace.yaml`、`scripts/markdown.js`、`scripts/TEMPLATE.md`、`packages/lib/{tsup.config.ts,tsconfig.test.json,vstamp.yaml,.prettierrc,.ncurc.json,.release-it.json,.gitignore}`、根 `package.json` 的 `workspaces`。

`docs/requirements/**`、`docs/superpowers/**` 保留原位置（内部设计资料，不进文档站）。

### 4.5 文档站页面（`__sites__/_meta.json` 顺序）

| 文件 | 内容 |
|---|---|
| `index.mdx` | 定位、安装、三条使用路径（headless / SchemaForm / SchemaFields）、schema 边界（只描述是什么） |
| `headless-usage.mdx` | `useFormSchema` 签名、`BoundField` 字段、itemProps 边界、自由渲染示例 |
| `schema-form.mdx` | `SchemaForm` / `SchemaFields`、`classNames`、`initialValues`、异步 meta、`hidden`、`normalizeValues` |
| `presets.mdx` | key presets、locale 回退链、优先级 |
| `widgets.mdx` | 内置 widget id 表、自定义 `WidgetDef`、`metaConverter`、`widgetProps` / `viewWidget` |
| `conditions.mdx` | `condition` 比较符、`and/or/not`、函数式 condition 与 `watch` |
| `converters.mdx` | `valueType` / `valueFormat`、字段级与全局 converter 链、读写方向 |
| `view-mode.mdx` | `viewMode`、`SchemaView`、`ViewConfig` |
| `slots.mdx` | label / control / field 三种 slot 与三种写法 |
| `defaults.mdx` | `configureSchemaForm` 全局默认、优先级 |
| `api.mdx` | 全部导出符号与类型签名 |

README 收敛为：定位 + 安装 + 最小示例 + 文档站链接；`llms.txt` 输出完整 API 摘要 + 目录结构。

## 5. 执行步骤

1. `gfl start refactor/rslib-architecture`
2. 搬迁 `src/`、`__tests__/`、vitest 配置到根
3. 写根 `package.json`、`rslib.config.ts`、`tsconfig.json`
4. 拷入 `__sites__/`、`rspress.config.ts`、`scripts/stamp.mjs`、workflow、`CLAUDE.md` 骨架
5. 按第 4.5 节把 README 内容拆成 mdx 页面（新增 converters / view-mode / defaults 三页需据源码补充）
6. 删除 `packages/`、`pnpm-workspace.yaml`、`scripts/markdown.js`、`scripts/TEMPLATE.md`
7. `pnpm install` → `pnpm typecheck` → `pnpm test` → `pnpm build` → `pnpm docs:build`
8. 产物校验：`node -e "require('./dist/index.cjs')"`、`node --input-type=module -e "import('./dist/index.mjs')"`、`ls dist/style.css`
9. 重写 `README.md`、`llms.txt`，补 `CLAUDE.md`
10. 本地 commit（英文 message，如 `refactor: migrate to rslib single-package architecture`），不 push

## 6. 验收标准

- [ ] `pnpm typecheck` 通过（src + tests）
- [ ] `pnpm build` 产出 `dist/index.mjs`、`dist/index.cjs`、`dist/index.d.ts`（均带 banner）、`dist/style.css`
- [ ] `require('@jswork/antd-form-schema')` 与 `import` 均拿到 10 个命名导出（实测 rslib 1.1.2 可行）
- [ ] `pnpm test` 18 个 spec 全绿，用例数与迁移前一致
- [ ] `pnpm docs:build` 成功，`doc_build/sw.js` 已写构建指纹
- [ ] 仓库根不再有 workspace 文件、tsup 配置、README 生成脚本
- [ ] 运行时行为与 1.0.4 一致（不升级版本号）

## 7. 风险

| 风险 | 影响 | 处理 |
|---|---|---|
| rslib dts 多文件 vs tsup 单文件 | 使用方若写 `dist/index.d.ts` 深路径引用会受影响 | 只承诺 `exports.types`；README 不暴露深路径 |
| `type: "module"` + 产物后缀改动 | 已确认 `.mjs/.cjs` 双向可用；`main/module/exports` 同步改 | 实测校验 |
| React 18 类型 + Rspress（React 19 运行时）共存 | 文档构建可能类型冲突 | Rspress 只构建 mdx，`tsconfig` 只 include `src`/`__tests__`，站点单独 `__sites__/tsconfig.json` |
| pnpm install 需要重新生成锁文件 | 首次安装耗时 | 锁文件入库，CI `--frozen-lockfile` |
| 删除 example 后无可视化验证环境 | 改 UI 只能靠测试与文档 | 见待确认项 |

## 8. 待确认项

**`packages/example`（Vite + Tailwind + 6 个 demo 页）的去留**。http-schema 当时的结论是直接删除、把 demo 代码片段搬进文档。本库的 demo（schema-form / presets / detail-edit / converters / global-defaults / custom-widgets / slots / step-form / card-groups / basic-grid / view-edit / conditional-form）是这 18 个 spec 之外唯一的运行时验证手段。

- 方案 A（默认，对齐 http-schema）：删除 `packages/example`，文档页只放代码片段
- 方案 B：保留为根下独立的 `playground/`（自带 `package.json` + lock，不进 workspace、不进 CI），文档仍放片段

其余决策（vitest 保留、产物后缀、style.css 兼容位、vstamp 删除）如无异议按本文执行。

## 9. 追加变更：antd 6 / React 19（同批次执行）

执行过程中确认把 antd 升到 v6，随之带来三处必须处理的破坏点：

1. **`Form.useWatch([], form)` 失效**。antd v6 用 `@rc-component/form@1.8.6` 替换 `rc-field-form`，空 namePath 求值得 `undefined`，watch 回调不再触发（条件字段永远显示旧状态）。改为 selector 形态 `Form.useWatch((values) => values, form)`，v5/v6 都成立。
2. **`classNames` 撞名**。v6 的 `Form` 自己有语义化 `classNames`，与库的 `FormClassNames` 冲突，`SchemaFormProps` 从 `FormProps` 里剔除该键，库的字段级 classNames 保持原语义。
3. **React 19 的 `act` 必须 await**。watch 驱动的重渲染落在微任务里，`__tests__/05-hook.spec.tsx` 里 3 个条件用例改为 `await act(async () => …)` + `waitFor`。

依赖变化：devDependencies `antd@^6`、`react`/`react-dom`/`@types/react`/`@types/react-dom` 升到 19（Rspress 2.2 的运行时要 React 19，混用 React 18 会让 SSG-MD 阶段在 `ReactSharedInternals.S` 上炸）；peerDependencies 收窄为 `antd >=6`、`react >=18`、`react-dom >=18`。文档站构建与 195 个测试在 antd 6 + React 19 下全绿。
