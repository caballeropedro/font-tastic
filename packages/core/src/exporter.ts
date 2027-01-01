import { GOOGLE_FONTS_CATALOG } from './catalog';
import { ExportSnippetOptions } from './types';
import { getCustomFont } from './loader';
import { variantCSS } from './variant';

type Role = 'heading' | 'body' | 'mono';
const ROLES: Role[] = ['heading', 'body', 'mono'];
const ROLE_SELECTORS: Record<Role, string> = {
  heading: 'h1, h2, h3, h4, h5, h6',
  body: 'body, p',
  mono: 'code, pre'
};

function cleanFontFamilyName(rawFont: string, fallback: string): string {
  if (!rawFont) return fallback;
  const primary = rawFont.split(',')[0]?.trim().replace(/^['"]+|['"]+$/g, '');
  return primary || fallback;
}

/** Maps a weight to the closest one the family has. next/font and Fontsource do not build with one that is missing. */
function closestWeightIn(family: string) {
  const weights = GOOGLE_FONTS_CATALOG.find((f) => f.family === family)?.variants.map(Number);
  return (weight: number) =>
    (weights ?? [weight]).reduce((best, w) => (Math.abs(w - weight) <= Math.abs(best - weight) ? w : best));
}

/** The names end up in a terminal command, and a family can come from a file someone else made. */
function fontsourceSlug(family: string): string {
  return family.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
}

function cssRule(selector: string, declarations: Record<string, string>): string {
  const lines = Object.entries(declarations).map(([property, value]) => `\n  ${property}: ${value};`);
  return lines.length ? `${selector} {${lines.join('')}\n}` : '';
}

/**
 * Generates ready-to-use export snippets for various frameworks and setups.
 */
export function generateFontExport(options: ExportSnippetOptions) {
  const {
    headingFont: rawHeadingFont = 'Space Grotesk',
    bodyFont: rawBodyFont = 'Inter',
    monoFont: rawMonoFont = 'JetBrains Mono',
    headingVar = '--font-heading',
    bodyVar = '--font-body',
    monoVar = '--font-mono',
    headingWeight = '700',
    bodyWeight = '400'
  } = options;

  const headingFont = cleanFontFamilyName(rawHeadingFont, 'Space Grotesk');
  const bodyFont = cleanFontFamilyName(rawBodyFont, 'Inter');
  const monoFont = cleanFontFamilyName(rawMonoFont, 'JetBrains Mono');
  const fonts: Record<Role, string> = { heading: headingFont, body: bodyFont, mono: monoFont };
  const variables: Record<Role, string> = { heading: headingVar, body: bodyVar, mono: monoVar };

  const fontFamilies = Array.from(new Set([headingFont, bodyFont, monoFont].filter(Boolean)));
  const googleFamilies = fontFamilies.filter((f) => !getCustomFont(f));
  const customFonts = fontFamilies
    .map((f) => getCustomFont(f))
    .filter((f): f is NonNullable<ReturnType<typeof getCustomFont>> => Boolean(f));

  // The weights a snippet loads by default, plus the ones picked in the formats of those roles
  const weightsFor = (roles: Role[], defaults: number[], fit = (weight: number) => weight) => {
    const picked = roles.flatMap((role) => options.formats?.[role]?.weight ?? []);
    return Array.from(new Set([...defaults, ...picked].map((weight) => fit(weight)))).sort((a, b) => a - b);
  };
  const rolesOf = (family: string) => ROLES.filter((role) => fonts[role] === family);

  const roleCss = (role: Role, base: Record<string, string> = {}) => {
    const css = { ...base, ...variantCSS(options.formats?.[role]) };
    const line = css['text-decoration-line'];
    if (role !== 'body' || !line) return cssRule(ROLE_SELECTORS[role], css);
    // Drawn from <body>, a line would also cross the headings, which cannot remove it
    delete css['text-decoration-line'];
    return [cssRule(ROLE_SELECTORS.body, css), cssRule('p', { 'text-decoration-line': line })].filter(Boolean).join('\n\n');
  };

  // The format of each role as plain CSS. Empty when nothing was changed.
  const variantCssSnippet = ROLES.map((role) => roleCss(role)).filter(Boolean).join('\n\n');

  // 1. Google Fonts + Custom Stylesheet HTML Link
  const headLines: string[] = ['<!-- Add to your HTML <head> or RootLayout -->'];
  if (googleFamilies.length > 0) {
    const fontParams = googleFamilies
      .map((f) => {
        const weights = weightsFor(rolesOf(f), [400, 500, 600, 700]).join(';');
        return `family=${encodeURIComponent(f).replace(/%20/g, '+')}:wght@${weights}`;
      })
      .join('&');
    const googleFontsUrl = `https://fonts.googleapis.com/css2?${fontParams}&display=swap`;
    headLines.push(
      '<link rel="preconnect" href="https://fonts.googleapis.com">',
      '<link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>',
      `<link href="${googleFontsUrl}" rel="stylesheet">`
    );
  }
  for (const cf of customFonts) {
    if (cf.sourceType === 'stylesheet') {
      headLines.push(`<link href="${cf.sourceUrl}" rel="stylesheet">`);
    }
  }
  const htmlHeadSnippet = headLines.join('\n');

  // Optional @font-face blocks for custom file / direct font-url fonts
  const customFontFaceBlocks = customFonts
    .filter((cf) => cf.sourceType === 'file' || cf.sourceType === 'font-url')
    .map((cf) => {
      const urlForExport = cf.sourceType === 'file' ? `/fonts/${cf.fileName || `${cf.family.replace(/\s+/g, '-')}.woff2`}` : cf.sourceUrl;
      const formatStr = cf.format ? ` format('${cf.format}')` : '';
      return `@font-face {
  font-family: '${cf.family}';
  src: url('${urlForExport}')${formatStr};
  font-weight: 100 900;
  font-style: normal;
  font-display: swap;
}\n\n`;
    })
    .join('');

  // 2. CSS Variables
  const cssVariablesSnippet = `${customFontFaceBlocks}:root {
  ${headingVar}: '${headingFont}', sans-serif;
  ${bodyVar}: '${bodyFont}', sans-serif;
  ${monoVar}: '${monoFont}', monospace;
}

${ROLES.map((role) => roleCss(role, { 'font-family': `var(${variables[role]})` })).join('\n\n')}`;

  // 3. Tailwind CSS v3 Config
  const tailwindV3Snippet = `// tailwind.config.js
/** @type {import('tailwindcss').Config} */
module.exports = {
  theme: {
    extend: {
      fontFamily: {
        heading: ['"${headingFont}"', 'sans-serif'],
        sans: ['"${bodyFont}"', 'sans-serif'],
        mono: ['"${monoFont}"', 'monospace'],
      },
    },
  },
};`;

  // 4. Tailwind CSS v4 Theme
  const tailwindV4Snippet = `/* In your main CSS file (globals.css / main.css) */
${customFontFaceBlocks}@theme {
  --font-heading: '${headingFont}', sans-serif;
  --font-sans: '${bodyFont}', sans-serif;
  --font-mono: '${monoFont}', monospace;
}${variantCssSnippet && `\n\n${variantCssSnippet}`}`;

  // 5. Fontsource (pnpm) commands and imports
  const fontsourcePkgs = fontFamilies
    .map((f) => `@fontsource/${fontsourceSlug(f)}`)
    .join(' ');
  const fontsourceInstallCmd = `pnpm add ${fontsourcePkgs}`;

  const fontsourceImports = fontFamilies
    .flatMap((f) =>
      weightsFor(rolesOf(f), [400, 700], closestWeightIn(f)).map(
        (weight) => `import '@fontsource/${fontsourceSlug(f)}/${weight}.css';`
      )
    )
    .join('\n');

  // 6. Next.js next/font/google snippet
  const nextWeights = (role: Role, defaults: number[]) =>
    weightsFor([role], defaults, closestWeightIn(fonts[role]))
      .map((weight) => `'${weight}'`)
      .join(', ');
  const nextImports = fontFamilies.map((f) => f.replace(/\s+/g, '_')).join(', ');
  const nextConfigSnippet = `// app/layout.tsx
import { ${nextImports} } from 'next/font/google';

const headingFont = ${headingFont.replace(/\s+/g, '_')}({
  subsets: ['latin'],
  variable: '${headingVar}',
  weight: [${nextWeights('heading', [500, 700])}],
});

const bodyFont = ${bodyFont.replace(/\s+/g, '_')}({
  subsets: ['latin'],
  variable: '${bodyVar}',
  weight: [${nextWeights('body', [400, 600])}],
});

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" className={\`\${headingFont.variable} \${bodyFont.variable}\`}>
      <body className="font-sans antialiased">{children}</body>
    </html>
  );
}`;

  // 7. Design tokens (W3C DTCG format), for Figma via Tokens Studio, Style Dictionary and similar tools.
  // fontFamily tokens become Figma variables; typography tokens reference them and become text styles.
  const toWeight = (weight: string, fallback: number) => {
    const n = Number.parseInt(weight, 10);
    return Number.isFinite(n) ? n : fallback;
  };
  const designTokens = {
    font: {
      heading: { $type: 'fontFamily', $value: headingFont },
      body: { $type: 'fontFamily', $value: bodyFont },
      mono: { $type: 'fontFamily', $value: monoFont }
    },
    typography: {
      heading: {
        $type: 'typography',
        $value: {
          fontFamily: '{font.heading}',
          fontWeight: options.formats?.heading?.weight ?? toWeight(headingWeight, 700),
          fontSize: '32px',
          lineHeight: (options.formats?.heading?.lineHeight ?? 120) / 100
        }
      },
      body: {
        $type: 'typography',
        $value: {
          fontFamily: '{font.body}',
          fontWeight: options.formats?.body?.weight ?? toWeight(bodyWeight, 400),
          fontSize: '16px',
          lineHeight: (options.formats?.body?.lineHeight ?? 150) / 100
        }
      }
    }
  };
  const designTokensSnippet = JSON.stringify(designTokens, null, 2);

  return {
    htmlHeadSnippet,
    designTokensSnippet,
    cssVariablesSnippet,
    variantCssSnippet,
    tailwindV3Snippet,
    tailwindV4Snippet,
    fontsourceInstallCmd,
    fontsourceImports,
    nextConfigSnippet,
    fonts
  };
}
