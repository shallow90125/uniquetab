# AGENTS.md

This file provides guidance to coding agents (Claude Code, Codex, etc.) when working with code in this repository.

## Project Overview

UniqueTab is a Chrome extension that prevents multiple tabs with the same URL as a pinned tab. When a duplicate opens, it closes the new tab and focuses the existing pinned tab. Optionally, it also closes older unpinned tabs whose URL duplicates the opened one. Each feature can be turned on or off independently, and each has a configurable URL match level (`origin` / `path` / `query` / `fragment`; default: `query`).

The extension is built with **WXT + SolidJS** and is published for Chrome only. The Firefox scripts and manifest settings are kept for a possible future release, but user-facing copy should mention only Chrome. The original Vanilla JS implementation (v1) was removed in commit `c931764`; check the git history if you need it as a reference.

## Commands

The package manager is **pnpm** (`pnpm-lock.yaml`).

- `pnpm dev` — dev server (Chrome). `pnpm dev:firefox` for Firefox
- `pnpm build` — production build. `pnpm build:firefox` for Firefox
- `pnpm zip` — create a distributable zip (`zip:firefox` also available)
- `pnpm compile` — type check with `tsc --noEmit`
- `vp check` / `vp check --fix` — format, lint and type check at once
- `vp lint` / `vp fmt` — run lint (Oxlint) / format (Oxfmt) individually
- `vp test run` — run all tests (Vitest). `vp test run <path>` for a single file, `vp test` for watch mode

On commit, `vp staged` in `.vite-hooks/pre-commit` runs `vp check --fix` on staged files.

## Architecture

WXT follows file-based conventions. Each entry under `entrypoints/` is an execution context:

- `entrypoints/background.ts` — `defineBackground()`. The service worker. A thin layer that only wires dependencies into `registerTabListeners`
- `entrypoints/popup/` — the SolidJS popup UI (`main.tsx` is the entry, `App.tsx` the body)

WXT auto-generates the `browser` global, types and the manifest, so `browser.runtime` etc. can be used without imports. The manifest is generated from `wxt.config.ts` and each entrypoint (there is no hand-written manifest.json). Static assets go in `public/`, bundled assets in `assets/`.

`docs/` holds the GitHub Pages site: a single static `index.html` (English and Japanese, switched in-page) with no build step. Keep its copy in sync with the README.

Domain logic lives in `lib/`, one function per file:

- `lib/background/` — event wiring (`registerTabListeners`)
- `lib/tab/` — the core flow (`processTabUrl`), tab operations (`switchToPinnedTab`, `removeTab`, `closeOldDuplicateTabs`) and processing decisions
- `lib/pinned/` — pinned tab cache (`createPinnedTabCache`)
- `lib/url/` — URL comparison keys per match level (`toMatchKey`) and classification (`isMergeableUrl`)
- `lib/settings/` — `wxt/utils/storage` items (`sync:enabled` = merge into pinned tabs, kept from v1 for compatibility, `sync:pinnedMatchLevel`, `sync:closeOldDuplicates`, `sync:closeOldDuplicatesMatchLevel`, `sync:language`)
- `lib/i18n/` — locale resolution, message loading and formatting for the popup
- `lib/async/` — retry, timeout and delay helpers

Performance target: merging a duplicate tab should complete within 100 ms.

## Internationalization

The extension supports English (default) and Japanese via the WebExtension i18n API.

- Messages live in `public/_locales/{en,ja}/messages.json`. `default_locale` is `en`
- The manifest uses `__MSG_*__` placeholders (`wxt.config.ts`)
- The manifest follows the browser language. The popup lets users pick `auto` (browser language), `en` or `ja`, stored in `sync:language`. Because `browser.i18n.getMessage` cannot switch locales, the popup fetches `_locales/<locale>/messages.json` (`loadMessages`) and formats it with `formatMessage`, which follows the WebExtension placeholder rules
- When adding a message, add it to every locale. `tests/locales.test.ts` fails if the keys differ

The README is written in English with a Japanese translation (`README.ja.md`). Keep both in sync.

## Code Style

Formatting and linting are unified by Vite+ (Oxlint + Oxfmt), configured in `vite.config.ts`. `fmt`: 2-space indent / single quotes / no semicolons / trailing comma es5. `lint`: correctness category as error, `sort-imports` / `sort-keys` / `sort-vars` enforced (imports, object keys and variable declarations in alphabetical order). Type-aware linting (typeAware / typeCheck) is enabled.

TypeScript JSX targets SolidJS (`jsxImportSource: "solid-js"`, `jsx: "preserve"`).

Conventions:

- Do not write code comments
- One function per file, named after the function
- Unit tests are in-source (`if (import.meta.vitest) { ... }`) in the same file; `import.meta.vitest` is stripped from production bundles
- Test names are written in English
- No classes; prefer functions and algebraic data types
- Use `neverthrow` for functions returning a `Result`
- Tests use `fakeBrowser` from `wxt/testing/fake-browser`, which is reset before each test (`tests/setup.ts`)

<!--VITE PLUS START-->

# Using Vite+, the Unified Toolchain for the Web

This project is using Vite+, a unified toolchain built on top of Vite, Rolldown, Vitest, tsdown, Oxlint, Oxfmt, and Vite Task. Vite+ wraps runtime management, package management, and frontend tooling in a single global CLI called `vp`. Vite+ is distinct from Vite, and it invokes Vite through `vp dev` and `vp build`. Run `vp help` to print a list of commands and `vp <command> --help` for information about a specific command.

Docs are local at `node_modules/vite-plus/docs` or online at https://viteplus.dev/guide/.

## Built-in Commands vs Scripts

`vp <name>` runs a built-in command. `vp run <name>` runs a `package.json` script or a `vite.config.ts` task. Scripts cannot overwrite built-ins, so `vp dev` and `vp run dev` may do different things. Check `package.json` and `vite.config.ts` first, and run `vp run <name>` when the project defines a script or task with that name.

## Imports

Import `defineConfig` from `vite-plus` in `vite.config.ts`. Import test APIs from `vite-plus/test`, for example `import { describe, expect, it } from 'vite-plus/test'`, not from `vitest`. A single `vite-plus` install provides them.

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
