# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## 项目定位

`@jswork/antd-form-schema` 是一个已发布的 NPM 库：把声明式 form schema 编译成 antd `Form` 的绑定 props、默认控件与可见性。仓库根即库本体，**没有 workspace 子包**；构建用 rslib，文档站用 Rspress v2，测试用 vitest。

核心边界：schema 只描述「字段是什么」，不描述「长什么样」。库不产出布局 DOM，不做主题、不做适配器、不接管表单状态。

## 常用命令

- `pnpm typecheck` — TypeScript 类型检查（`src` + `__tests__`）
- `pnpm test` — vitest（jsdom + Testing Library），不是 Jest/Bun test
- `pnpm test:watch` — vitest watch
- `pnpm build` — rslib 构建（ESM + CJS + 单文件 d.ts）
- `pnpm dev` — rslib watch
- `pnpm docs:dev` — Rspress v2 文档站
- `pnpm docs:build` — 构建到 `doc_build/`，再由 `scripts/stamp.mjs` 写入 SW 构建指纹
- `pnpm release` — release-it（测试 → 版本 → 构建 → GitHub Release）

## 架构

- `src/index.tsx` — 唯一公开出口：`SchemaForm`、`SchemaFields`、`useFormSchema`、`normalizeMeta`、`validateMeta`、`evaluateCondition`、`collectWatchPaths`、`configureSchemaForm`/`getSchemaFormDefaults`/`resetSchemaFormDefaults`，以及 `export type * from './core/types'`。**没有 default export**
- `src/useFormSchema.ts` — 唯一 hook：订阅整表变更 → 应用 presets → 校验 → normalize → 逐字段求可见性、解析 widget、套 converter、生成 `itemProps`/`control`
- `src/core/*` — 纯函数层：`types`（全部公开类型）、`normalize`、`validate`、`condition`（比较符 + and/or/not + watch 路径）、`presets`（label/widget 字典与 locale 回退）、`defaults`（全局默认）、`converters`（读写转换链）、`bind`（Form.Item props 组装）
- `src/components/*` — 渲染层：`SchemaFields`（字段集）、`SchemaForm`（自带 Form）、`SchemaView`（查看态 Descriptions，内部使用不导出）、`slots`
- `src/widgets/*` — 内置 widget 表（`WIDGETS`）、`metaConverter`、`FormClassNames`

## 构建配置（rslib.config.ts）

- `index.mjs` / `index.cjs` / `index.d.ts`（api-extractor 压成单文件，`tsconfig.build.json` 限定范围，避免把测试与配置文件出成声明）
- 包是 `"type": "module"`，**CJS 必须用 `.cjs` 后缀**：`.cjs.js` 在 `type: module` 下被 `require()` 会静默返回 `{}`
- 入口只有命名导出，**不要**覆写 `output.library.export: 'default'`，否则命名导出全部丢失
- `dts` 只开在 esm 项（两个 format 并发写同一批声明会打架）
- CSS：`src/style.css` 只是空兼容位，用 `copy` 送到 `dist/style.css`，不进 CSS 处理管线
- banner 由 `package.json` 生成，替代旧的 `__VERSION__` define

## 测试约定

- React 19 + `@testing-library/react` 16：`act()` 必须 `await`，watch 驱动的重渲染落在微任务里；断言渲染结果用 `waitFor`
- `Form.useWatch` 在 antd v6（`@rc-component/form`）下对空 namePath 求值为 `undefined`，`useWatch([], form)` 不再触发更新；hook 里用 selector 形态 `useWatch((values) => values, form)`
- `SchemaFormProps` 从 `FormProps` 剔除了 `classNames`：antd v6 的 `Form` 自己也有语义化 `classNames`，与本库的 `FormClassNames` 撞名
- `__tests__/04-widgets.spec.tsx` 从 `05-hook.spec.tsx` 导入 `Harness`（会连带执行 05 的用例），改 Harness 时注意两处都会跑

## 文档站与 PWA

- `rspress.config.ts` 在仓库根（Rspress CLI 默认发现），`root` 指向 `__sites__/`
- 页面顺序由 `__sites__/_meta.json` 控制；`README.md`、`llms.txt` 与 `__sites__/*.mdx` 必须与真实导出一致
- `__sites__/public/sw.js` + `_pwa-update.tsx` 提供 PWA 更新提示；SW 不调 `skipWaiting()`，由 `@jswork/react-pwa-promotion/native` 在用户确认后发 `SKIP_WAITING`
- GitHub Actions 用官方 Pages artifact 部署（`DOC_BASE=/antd-form-schema/`），不建 `gh-pages` 分支

## 约定

- 包管理器：**pnpm**，锁文件入库，CI 使用 `--frozen-lockfile`
- `docs/requirements/**`、`docs/superpowers/**` 是内部需求与设计记录，不进文档站
- 发版由用户自己执行；代码改动本地 commit（英文 message），不 push
