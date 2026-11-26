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
