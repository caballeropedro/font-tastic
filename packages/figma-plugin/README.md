# Font-Tastic for Figma

A Figma plugin that turns the **Design tokens** export from the Font-Tastic widget into Figma text styles and variables.

This package is private. It is published to Figma Community from the Figma desktop app, never to npm, and `pnpm release` does not touch it.

## What it does

1. In your app, open the Font-Tastic widget, go to **Export**, choose **Design tokens** and copy.
2. Paste it into the plugin. It shows the fonts it found and whether Figma has them.
3. **Create text styles & variables** creates or updates:
   - text styles `Font-Tastic/Heading`, `Font-Tastic/Body` and `Font-Tastic/Code`
   - a `Font-Tastic` variable collection with `font/heading`, `font/body`, `font/mono` (text) and `weight/heading`, `weight/body` (number), linked to the styles
4. **Apply to selection** does the same, then styles every text layer in the selection: monospaced text gets Code, text 20px or larger gets Heading, the rest Body.

Running it again updates the same styles and variables instead of making duplicates. Figma names font styles ("Semi Bold") rather than weights (600), so the plugin picks the closest upright style the font has.

## Develop

```bash
pnpm build:figma          # from the repo root: builds dist/code.js and dist/ui.html
pnpm --filter @font-tastic/figma-plugin test
```

Then, in the **Figma desktop app**: Plugins → Development → Import plugin from manifest, and pick `packages/figma-plugin/manifest.json`. Run it from Plugins → Development → Font-Tastic. Rebuild after each change and run the plugin again.

## Files

- `src/code.ts`: runs in Figma's sandbox and talks to the Figma API
- `src/ui.html`: the panel (plain HTML, no build step; copied to `dist/`)
- `src/tokens.ts`: reads the tokens JSON (unit tested)
- `src/fonts.ts`: matches weights to Figma font style names (unit tested)
- `manifest.json`: the plugin's identity for Figma. The `id` is a placeholder: Figma gives the real one when you first publish, and it must then be pasted here.
