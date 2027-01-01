import { describe, expect, it } from 'vitest';
import { generateFontExport } from '../src/exporter';

describe('designTokensSnippet', () => {
  it('is valid JSON with fontFamily tokens for heading, body and mono', () => {
    const out = generateFontExport({
      headingFont: 'Playfair Display',
      bodyFont: 'Inter',
      monoFont: 'JetBrains Mono'
    });
    const tokens = JSON.parse(out.designTokensSnippet);

    expect(tokens.font.heading).toEqual({ $type: 'fontFamily', $value: 'Playfair Display' });
    expect(tokens.font.body).toEqual({ $type: 'fontFamily', $value: 'Inter' });
    expect(tokens.font.mono).toEqual({ $type: 'fontFamily', $value: 'JetBrains Mono' });
  });

  it('has typography tokens that reference the font tokens', () => {
    const tokens = JSON.parse(generateFontExport({}).designTokensSnippet);

    expect(tokens.typography.heading).toEqual({
      $type: 'typography',
      $value: { fontFamily: '{font.heading}', fontWeight: 700, fontSize: '32px', lineHeight: 1.2 }
    });
    expect(tokens.typography.body).toEqual({
      $type: 'typography',
      $value: { fontFamily: '{font.body}', fontWeight: 400, fontSize: '16px', lineHeight: 1.5 }
    });
  });

  it('uses the chosen weights and cleans full font stacks', () => {
    const tokens = JSON.parse(
      generateFontExport({
        headingFont: "'Space Grotesk', sans-serif",
        headingWeight: '600',
        bodyWeight: '300'
      }).designTokensSnippet
    );

    expect(tokens.font.heading.$value).toBe('Space Grotesk');
    expect(tokens.typography.heading.$value.fontWeight).toBe(600);
    expect(tokens.typography.body.$value.fontWeight).toBe(300);
  });

  it('falls back to default weights when the weight is not a number', () => {
    const tokens = JSON.parse(generateFontExport({ headingWeight: 'bold' }).designTokensSnippet);
    expect(tokens.typography.heading.$value.fontWeight).toBe(700);
  });
});

it('keeps a family name out of the terminal command', () => {
  const { fontsourceInstallCmd, fontsourceImports } = generateFontExport({ headingFont: 'inter|id>/dev/stderr', bodyFont: '$(id) & x' });
  expect(fontsourceInstallCmd).toMatch(/^pnpm add( @fontsource\/[a-z0-9-]+)+$/);
  expect(fontsourceImports).toMatch(/^(import '@fontsource\/[a-z0-9-]+\/\d+\.css';\n?)+$/);
});

describe('formats', () => {
  const plain = generateFontExport({});
  const out = generateFontExport({ formats: { heading: { weight: 900, strike: true, lineHeight: 130 } } });
  const rule = `h1, h2, h3, h4, h5, h6 {
  font-weight: 900;
  line-height: 1.3;
  text-decoration-line: line-through;
}`;

  it('go into the CSS, Tailwind v4 and typography token snippets', () => {
    expect(out.variantCssSnippet).toBe(rule);
    expect(out.tailwindV4Snippet).toBe(`${plain.tailwindV4Snippet}\n\n${rule}`);
    expect(out.cssVariablesSnippet).toContain('text-decoration-line: line-through;');
    expect(JSON.parse(out.designTokensSnippet).typography.heading.$value).toMatchObject({ fontWeight: 900, lineHeight: 1.3 });
  });

  it('load the picked weight, only for the family that uses it', () => {
    const { htmlHeadSnippet, fontsourceImports, nextConfigSnippet } = generateFontExport({
      headingFont: 'Outfit',
      formats: { heading: { weight: 900 } }
    });
    expect(htmlHeadSnippet).toContain('family=Outfit:wght@400;500;600;700;900&family=Inter:wght@400;500;600;700&');
    expect(fontsourceImports).toContain("import '@fontsource/outfit/900.css';");
    expect(fontsourceImports).not.toContain('inter/900');
    expect(nextConfigSnippet).toContain("weight: ['500', '700', '900']");
    expect(nextConfigSnippet).toContain("weight: ['400', '600']");
  });

  it('never import a weight the family does not have', () => {
    expect(out.fontsourceImports).toContain('space-grotesk/700');
    expect(out.fontsourceImports).not.toContain('space-grotesk/900');
    expect(out.nextConfigSnippet).toContain("weight: ['500', '700']");
    const single = generateFontExport({ headingFont: 'Bebas Neue' });
    expect(single.nextConfigSnippet).toContain("weight: ['400'],");
    expect(single.fontsourceImports).not.toContain('bebas-neue/700');
  });

  it('draw a line on the text, not on <body>, where it would cross the headings', () => {
    const { variantCssSnippet } = generateFontExport({ formats: { body: { weight: 500, underline: true } } });
    expect(variantCssSnippet).toBe('body, p {\n  font-weight: 500;\n}\n\np {\n  text-decoration-line: underline;\n}');
  });

  it('add nothing when they are empty', () => {
    expect(generateFontExport({ formats: { heading: {}, body: undefined } })).toEqual(plain);
    expect(plain.variantCssSnippet).toBe('');
  });
});
