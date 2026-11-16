# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## プロジェクト概要

UniqueTab は、ピン留め (またはブックマーク) されたサイトと同一 URL のタブが複数開かれることを防ぐブラウザ拡張機能。新しく開かれた重複タブを閉じ、既存のタブにフォーカスを移す。

このディレクトリ (`v2`) は **WXT + SolidJS による作り直し版**。機能ロジックは未移植で、現状は WXT-Solid スターターテンプレートの状態。プロダクト仕様とリファレンス実装は `v1/` (旧 Vanilla JS / Manifest V3 版) にある。

## コマンド

パッケージマネージャは **Bun** (`bun.lock`)。`bunfig.toml` で依存は公開から 7 日経過したものだけインストールされる設定。

- `bun run dev` — 開発サーバ (Chrome)。`bun run dev:firefox` で Firefox
- `bun run build` — 本番ビルド。`bun run build:firefox` で Firefox
- `bun run zip` — 配布用 zip 生成 (`zip:firefox` あり)
- `bun run compile` — `tsc --noEmit` による型チェック
- `vp check` / `vp check --fix` — 整形・lint・型検査をまとめて実行
- `vp lint` / `vp fmt` — lint (Oxlint) / 整形 (Oxfmt) を個別に実行
- `vp test run` — テスト一括実行 (Vitest)。単一テストは `vp test run <path>`、ウォッチは `vp test`

コミット時は `.vite-hooks/pre-commit` の `vp staged` が、ステージ済みファイルに `vp check --fix` を実行する。

## アーキテクチャ

### v2 (WXT + SolidJS)

WXT のファイルベース規約に従う。`entrypoints/` 配下が各実行コンテキストのエントリ:

- `entrypoints/background.ts` — `defineBackground()`。Service Worker。タブ監視・重複判定の中核ロジックがここに入る予定
- `entrypoints/content.ts` — `defineContentScript()`。`matches` で対象 URL を指定
- `entrypoints/popup/` — SolidJS 製のポップアップ UI (`main.tsx` がエントリ、`App.tsx` が本体)

WXT が `browser` グローバル・型・manifest を自動生成するため、`browser.runtime` 等は import 不要で使える。manifest は `wxt.config.ts` と各 entrypoint の定義から生成される (手書きの manifest.json は無い)。静的アセットは `public/`、バンドル対象アセットは `assets/`。

### v1 (リファレンス実装 / 旧版)

`v1/` は Manifest V3 + Vanilla JS の完成済み実装。lint/fmt の対象外 (`ignorePatterns`)。サービス層アーキテクチャを採用:

- `services/TabManager.js` — タブ管理・統合の統合サービス。`processingTabs` で処理中タブの二重処理を防止、リトライ機構あり
- `services/PinnedTabService.js` — ピン留めタブ判定 (キャッシュ機構付き)
- `services/BookmarkService.js` — ブックマーク URL 判定
- `services/SettingsService.js` — `chrome.storage.sync` による設定永続化・統計

v2 で機能を実装する際は、これらの判定ロジック・パフォーマンス要件 (タブ統合 < 100ms 等) を踏襲する。仕様の詳細は `v1/.kiro/specs/unique-tab-extension/` (requirements / design / tasks) を参照。

## コードスタイル

Vite+ (Oxlint + Oxfmt) で統一し、設定は `vite.config.ts` に集約。`fmt`: スペース 2 インデント / シングルクォート / セミコロン無し / trailing comma es5。`lint`: correctness カテゴリを error、`sort-imports` / `sort-keys` / `sort-vars` を強制 (import・オブジェクトキー・変数宣言はアルファベット順)。型認識リント (typeAware / typeCheck) 有効。

TypeScript の JSX は SolidJS 用 (`jsxImportSource: "solid-js"`、`jsx: "preserve"`)。

<!--VITE PLUS START-->

# Using Vite+, the Unified Toolchain for the Web

This project is using Vite+, a unified toolchain built on top of Vite, Rolldown, Vitest, tsdown, Oxlint, Oxfmt, and Vite Task. Vite+ wraps runtime management, package management, and frontend tooling in a single global CLI called `vp`. Vite+ is distinct from Vite, and it invokes Vite through `vp dev` and `vp build`. Run `vp help` to print a list of commands and `vp <command> --help` for information about a specific command.

Docs are local at `node_modules/vite-plus/docs` or online at https://viteplus.dev/guide/.

## Built-in Commands vs Scripts

`vp <name>` runs a built-in command. `vp run <name>` runs a `package.json` script or a `vite.config.ts` task. Scripts cannot overwrite built-ins, so `vp dev` and `vp run dev` may do different things. Check `package.json` and `vite.config.ts` first, and run `vp run <name>` when the project defines a script or task with that name.

## Running Scripts

Run TypeScript and JavaScript files with `vpx <file>`, for example `vpx ./scripts/seed.ts --dry-run`. It handles enums, decorators, JSX, and tsconfig `paths`, so do not add `tsx` or `ts-node` to run scripts. `vpx --watch <file>` reruns the file when a file it uses changes, in place of `tsx watch`. `vp node <file>` runs plain Node.js.

## Tool Versions

Run `vp toolchain` to show versions and relationships in the active Vite+
release. Add a tool name to select part of the graph. For example, run
`vp toolchain vite`. Use `--global` to ignore the local `vite-plus` package. Use
`vp why <package>` to show the package-manager dependency graph.

## Review Checklist

- [ ] Run `vp install` after pulling remote changes and before getting started.
- [ ] Run `vp check` and `vp test` to format, lint, type check and test changes.
- [ ] Check if there are `vite.config.ts` tasks or `package.json` scripts necessary for validation, run via `vp run <script>`.
- [ ] If setup, runtime, or package-manager behavior looks wrong, run `vp env doctor` and include its output when asking for help.

<!--VITE PLUS END-->
