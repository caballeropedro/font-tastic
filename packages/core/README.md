<!-- Generated from the root README.md by scripts/sync-readme.mjs. Edit that file instead. -->

<p align="center">
  <img src="https://raw.githubusercontent.com/caballeropedro/font-tastic/main/web/public/logo.svg" width="72" height="72" alt="Font-Tastic logo" />
</p>

<h1 align="center">Font-Tastic</h1>

<p align="center">
  <strong>Stop guessing. Just look at it.</strong><br />
  An in-app devtool that swaps fonts on your real UI while you watch,<br />
  applies the ones you pick, and hands you the config.
</p>

<p align="center">
  <a href="https://www.npmjs.com/package/@font-tastic/devtool"><img src="https://img.shields.io/npm/v/@font-tastic/devtool?color=2563eb&label=npm" alt="npm version" /></a>
  <a href="https://www.npmjs.com/package/@font-tastic/devtool"><img src="https://img.shields.io/npm/dm/@font-tastic/devtool?color=2563eb" alt="npm downloads" /></a>
  <img src="https://img.shields.io/badge/license-MIT-2563eb" alt="MIT license" />
</p>

<p align="center">
  <a href="https://fontastic.tech">Website and docs</a> ·
  <a href="https://www.npmjs.com/package/@font-tastic/devtool">npm</a> ·
  <a href="#quick-start">Quick start</a>
</p>

<p align="center">
  <img src="https://raw.githubusercontent.com/caballeropedro/font-tastic/main/.github/assets/demo.gif" width="800" alt="Font-Tastic demo: picking fonts on a live page, applying them, and copying the config" />
</p>

## Why

Choosing a font usually means guessing. You copy a `<link>` tag, edit a config file, wait for a reload, and only then find out the font does not suit your navigation, your cards or your hero.

Font-Tastic puts the font picker inside your running app, so you judge every font on your own components instead of on a specimen page.

## Features

- **Finds your fonts for you.** Reads `:root` and your stylesheets for font variables (`--font-heading`, `--font-body`, Tailwind's `--font-sans` and `--font-mono`) and detects Tailwind v3 or v4. No configuration.
- **Three independent channels.** Change Headings (`h1` to `h6`), Body & UI, and Code / Mono separately.
- **Google Fonts, plus your own.** Browse the built-in catalog, or import a `.woff2`, `.woff`, `.ttf` or `.otf` from your machine or a URL.
- **Pairings and shuffle.** Apply a curated pairing in one click, or randomize.
- **Fine-tuning.** Drag the Spacing or Size label sideways, or type a value. Size scales each element from its original size. Double-click a label to reset it.
- **Font variants.** Open **Aa · Font variant** to set weight, italic, underline, strike, letter case, stroke, spacing, width, slant and line height. Width and slant only change fonts that include them, such as a variable font you import. Save the result with its family as a `.fontastic` file and open it in another channel or project.
- **Undo and redo.** Use the panel buttons or press Ctrl+Z and Ctrl+Shift+Z while the panel has focus. On macOS, use Cmd instead of Ctrl. A continuous drag counts as one edit.
- **Apply or discard.** Apply saves your settings in this browser across reloads. Discard returns to the last applied settings. Revisit earlier sets in Saved.
- **Edit individual elements.** In **Targets**, choose **Only selected** and pick elements on the page. Choose **Edit** or switch targets in **Fonts** to give each pick its own font, size and spacing. In **Whole page**, pick elements to ignore instead.
- **Fonts by class.** Give any CSS class, like `.card-title`, its own font, spacing and size. It is saved with Apply and included in Export.
- **Group boxes.** Outline every element each channel controls, so you can see what a change affects.
- **One-click export.** Copy the result as an HTML `<link>`, CSS variables, Tailwind v3 config, Tailwind v4 `@theme`, `@fontsource` install commands, or Next.js `next/font`.
- **Design tokens for Figma.** Choose **Export → Design tokens** and paste the JSON into [Font-Tastic for Figma](https://github.com/caballeropedro/font-tastic/tree/main/packages/figma-plugin) to create or update text styles and variables for Headings, Body and Code.
- **Development only.** Render it behind a dev check and it never ships to production.

## Quick start

### 1. Install

```bash
pnpm add -D @font-tastic/devtool
# or
npm install -D @font-tastic/devtool
```

Requires React 18 or newer.

### 2. Add it to your app

**Vite / React**

```tsx
import { FontTastic } from '@font-tastic/devtool';

export function App() {
  return (
    <>
      <YourApp />
      {import.meta.env.DEV && <FontTastic />}
    </>
  );
}
```

**Next.js (App Router)**

```tsx
// app/layout.tsx
import { FontTastic } from '@font-tastic/devtool';

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body>
        {children}
        {process.env.NODE_ENV === 'development' && <FontTastic />}
      </body>
    </html>
  );
}
```

### 3. Open it

Click the floating Font-Tastic button, or press <kbd>Ctrl</kbd> <kbd>Shift</kbd> <kbd>F</kbd> (<kbd>Cmd</kbd> <kbd>Shift</kbd> <kbd>F</kbd> on macOS).

Pick fonts, press **Apply** to keep them on while you work, then open **Export** and copy the config into your project.

## Props

| Prop | Type | Default | Description |
| :--- | :--- | :--- | :--- |
| `initialOpen` | `boolean` | `false` | Whether the drawer starts open. |
| `position` | `'bottom-right' \| 'bottom-left'` | `'bottom-right'` | Corner for the floating button and drawer. |

## Packages

| Package | Description |
| :--- | :--- |
| [`@font-tastic/devtool`](https://github.com/caballeropedro/font-tastic/tree/main/packages/devtool) | The React devtool: floating button, drawer, channels, pairings, sliders and export. |
| [`@font-tastic/core`](https://github.com/caballeropedro/font-tastic/tree/main/packages/core) | The framework-agnostic engine: font catalog, loader, CSS variable scanner, override manager and exporter. Use it to build your own tooling. |
| [`@font-tastic/ui`](https://github.com/caballeropedro/font-tastic/tree/main/packages/ui) | The font variant controls as a React component, for your own editor. |
| [`web`](https://github.com/caballeropedro/font-tastic/tree/main/web) | The website and docs at [fontastic.tech](https://fontastic.tech), with Font-Tastic running on itself. |

## Development

This is a `pnpm` monorepo. You need Node.js 24.15 or newer (22.22.2 or newer in version 22) and pnpm 12.

```bash
pnpm install   # install dependencies
pnpm dev       # run the website at http://localhost:3000
pnpm build     # build core, ui, devtool and the website
pnpm test      # run the core and Figma plugin unit tests
```

Issues and pull requests are welcome.

## License

MIT © Pedro & The Font-Tastic Open Source Contributors.
