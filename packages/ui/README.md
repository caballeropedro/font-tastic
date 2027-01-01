# Font-Tastic UI

React controls to edit, save and open portable font variants. They are the same controls as **Aa · Font variant** in [`@font-tastic/devtool`](https://www.npmjs.com/package/@font-tastic/devtool), ready for your own editor.

```bash
npm install @font-tastic/ui @font-tastic/core
```

Requires React 18 or newer.

## VariantControls

```tsx
'use client';
import { useState } from 'react';
import { VariantControls } from '@font-tastic/ui';
import { variantCSS, type TypeStyle } from '@font-tastic/core';

export function HeadingEditor() {
  const [font, setFont] = useState('Inter');
  const [format, setFormat] = useState<TypeStyle>({ weight: 800 });
  const css = Object.entries(variantCSS(format)).map(([name, value]) => `${name}: ${value};`).join(' ');

  return (
    <>
      <style>{`.preview { ${css} }`}</style>
      <h1 className="preview" style={{ fontFamily: `'${font}'` }}>
        Night drive
      </h1>
      <VariantControls
        font={font}
        value={format}
        onChange={setFormat}
        onImport={(variant) => {
          setFont(variant.font);
          setFormat(variant.format);
        }}
      />
    </>
  );
}
```

| Prop | Type | Default | Description |
| :--- | :--- | :--- | :--- |
| `font` | `string` | | Family name saved with the variant. |
| `value` | `TypeStyle` | | Current format. An empty object means no changes. |
| `onChange` | `(format: TypeStyle) => void` | | Called on every edit. |
| `onImport` | `(variant: FontVariant) => void` | | Called with the family and the format of an opened file. |
| `lang` | `'en' \| 'es'` | `'en'` | Language of the labels. |
| `showLineHeight` | `boolean` | `true` | Set it to `false` for a single line of text. |

Set `--ft-accent` and `--ft-on-accent` in CSS on any parent to change the highlight and the text on it. The controls expect a dark background.

## Variant files

**Save variant** downloads a `.fontastic` file with one family and its format:

```json
{
  "version": 1,
  "name": "Night",
  "font": "Inter",
  "format": { "weight": 800, "italic": true, "letterSpacing": -2, "width": 90 }
}
```

Letter spacing, word spacing and stroke are in hundredths of an em, width and line height are percentages, and slant is in degrees. Leave `stroke` out to keep the default of the page, or set it to zero to remove it.

The file does not include the font itself, so the family has to be available where you open it. Weight, width and slant depend on the faces that the family has.

`parseVariant` from `@font-tastic/core` checks a file and returns `null` if it is not valid. `variantCSS` turns a format into CSS declarations.
