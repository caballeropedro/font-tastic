import { describe, expect, it } from 'vitest';
import { parseExport, parseFontSize, parseLineHeight } from '../src/tokens';

// The exact shape the Font-Tastic widget exports (packages/core/src/exporter.ts)
const FONT_TASTIC_EXPORT = JSON.stringify({
  font: {
    heading: { $type: 'fontFamily', $value: 'Playfair Display' },
    body: { $type: 'fontFamily', $value: 'Inter' },
    mono: { $type: 'fontFamily', $value: 'JetBrains Mono' }
  },
  typography: {
    heading: {
      $type: 'typography',
      $value: { fontFamily: '{font.heading}', fontWeight: 700, fontSize: '32px', lineHeight: 1.2 }
    },
    body: {
      $type: 'typography',
      $value: { fontFamily: '{font.body}', fontWeight: 400, fontSize: '16px', lineHeight: 1.5 }
    }
  }
});

describe('parseExport', () => {
  it('reads the Font-Tastic design tokens export', () => {
    const parsed = parseExport(FONT_TASTIC_EXPORT);

    expect(parsed.fonts).toEqual({ heading: 'Playfair Display', body: 'Inter', mono: 'JetBrains Mono' });
    expect(parsed.styles).toEqual([
      { name: 'Font-Tastic/Heading', role: 'heading', family: 'Playfair Display', weight: 700, fontSize: 32, lineHeight: 1.2 },
      { name: 'Font-Tastic/Body', role: 'body', family: 'Inter', weight: 400, fontSize: 16, lineHeight: 1.5 },
      { name: 'Font-Tastic/Code', role: 'mono', family: 'JetBrains Mono', weight: 400, fontSize: 14, lineHeight: 1.5 }
    ]);
  });

  it('accepts older Tokens Studio files that use "value"', () => {
    const parsed = parseExport(
      JSON.stringify({
        font: { heading: { type: 'fontFamilies', value: 'Lora' } },
        typography: { heading: { type: 'typography', value: { fontFamily: '{font.heading}', fontWeight: '600', fontSize: '2rem', lineHeight: '130%' } } }
      })
    );
    expect(parsed.styles[0]).toMatchObject({ family: 'Lora', weight: 600, fontSize: 32, lineHeight: 1.3 });
  });

  it('takes the first family of a font stack', () => {
    const parsed = parseExport(JSON.stringify({ font: { body: { $value: ['Inter', 'sans-serif'] }, heading: { $value: "'DM Serif Display', serif" } } }));
    expect(parsed.fonts).toEqual({ body: 'Inter', heading: 'DM Serif Display' });
  });

  it('gives a clear error for text that is not JSON', () => {
    expect(() => parseExport(':root { --font-body: Inter; }')).toThrow(/not valid JSON/);
  });

  it('gives a clear error for JSON without font tokens', () => {
    expect(() => parseExport('{"color": {"primary": {"$value": "#000"}}}')).toThrow(/No Font-Tastic tokens/);
  });

  it('skips typography tokens whose font cannot be resolved', () => {
    const parsed = parseExport(
      JSON.stringify({ font: { body: { $value: 'Inter' } }, typography: { heading: { $value: { fontFamily: '{font.missing}' } } } })
    );
    expect(parsed.styles).toEqual([]);
    expect(parsed.fonts).toEqual({ body: 'Inter' });
  });
});

describe('parseFontSize / parseLineHeight', () => {
  it('handles px, rem, numbers and DTCG dimension objects', () => {
    expect(parseFontSize('32px')).toBe(32);
    expect(parseFontSize('1.5rem')).toBe(24);
    expect(parseFontSize(18)).toBe(18);
    expect(parseFontSize({ value: 2, unit: 'rem' })).toBe(32);
    expect(parseFontSize('big')).toBeUndefined();
  });

  it('handles multipliers and percentages', () => {
    expect(parseLineHeight(1.5)).toBe(1.5);
    expect(parseLineHeight('120%')).toBe(1.2);
    expect(parseLineHeight('1.4')).toBe(1.4);
  });
});

describe('fonts detected from a web app', () => {
  it('reads Next.js font names', () => {
    const parsed = parseExport(JSON.stringify({
      font: { heading: { $type: 'fontFamily', $value: '__Space_Grotesk_d65c78' }, body: { $type: 'fontFamily', $value: '__Inter_aaf875' } },
      typography: { body: { $type: 'typography', $value: { fontFamily: '{font.body}', fontWeight: 400, fontSize: '16px', lineHeight: 1.5 } } }
    }));
    expect(parsed.fonts).toEqual({ heading: 'Space Grotesk', body: 'Inter' });
    expect(parsed.styles[0].family).toBe('Inter');
  });

  it('explains when the app only uses system fonts', () => {
    expect(() => parseExport(JSON.stringify({ font: { body: { $value: 'system-ui' } } }))).toThrow(/system fonts/);
  });
});
