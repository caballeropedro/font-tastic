// Portable typography. Spacing is in hundredths of an em, width and line height in %.
export const typeRanges = {
  stroke: [0, 14, 1], weight: [100, 900, 100], letterSpacing: [-5, 20, 1], wordSpacing: [-12, 40, 1],
  width: [70, 140, 1], slant: [-20, 20, 1], lineHeight: [80, 180, 1]
} as const;
export const typeFlags = ['italic', 'underline', 'strike'] as const;
export type TypeStyle = Partial<Record<keyof typeof typeRanges, number> &
  Record<typeof typeFlags[number], boolean> & { strokeColor: string; letterCase: 'upper' | 'lower' | 'original' }>;
export interface FontVariant {
  version: 1;
  name: string;
  font: string;
  format: TypeStyle;
}

export function parseTypeStyle(value: unknown): TypeStyle | null {
  if (!value || typeof value !== 'object' || Array.isArray(value)) return null;
  const out: TypeStyle = {};
  for (const [key, v] of Object.entries(value)) {
    if (key === 'strokeColor') {
      if (typeof v !== 'string' || !/^#[0-9a-f]{6}$/i.test(v)) return null;
      out.strokeColor = v.toLowerCase();
    } else if (key === 'letterCase') {
      if (v !== 'upper' && v !== 'lower' && v !== 'original') return null;
      out.letterCase = v;
    } else if (typeFlags.includes(key as typeof typeFlags[number])) {
      if (typeof v !== 'boolean') return null;
      if (v) out[key as typeof typeFlags[number]] = true;
    } else if (Object.prototype.hasOwnProperty.call(typeRanges, key)) {
      const k = key as keyof typeof typeRanges;
      const [lo, hi, step] = typeRanges[k];
      if (typeof v !== 'number' || !Number.isInteger(v) || v < lo || v > hi || v % step) return null;
      out[k] = v;
    } else return null;
  }
  return out;
}

export function parseVariant(value: unknown): FontVariant | null {
  if (!value || typeof value !== 'object') return null;
  const { version, font, name, format } = value as FontVariant;
  const clean = parseTypeStyle(format);
  if (version !== 1 || !clean || typeof font !== 'string' || typeof name !== 'string' ||
      !name.trim() || name.trim().length > 48 || !font.trim() || font.trim().length > 64 ||
      /["'\\;{}\x00-\x1f]/.test(font)) return null;
  return { version, name: name.trim(), font: font.trim(), format: clean };
}

export function variantCSS(value?: TypeStyle): Record<string, string> {
  const s = parseTypeStyle(value);
  const css: Record<string, string> = {};
  if (!s) return css;
  if (s.letterCase) css['text-transform'] = {upper:'uppercase', lower:'lowercase', original:'none'}[s.letterCase];
  if (s.stroke !== undefined) {
    css['-webkit-text-stroke'] = s.stroke / 100 + 'em ' + (s.strokeColor ?? '#000000');
    css['paint-order'] = 'stroke fill';
  }
  if (s.weight) css['font-weight'] = String(s.weight);
  if (s.italic || s.slant) css['font-style'] = s.slant ? `oblique ${s.slant + (s.italic ? 10 : 0)}deg` : 'italic';
  if (s.width) css['font-stretch'] = s.width + '%';
  if (s.lineHeight) css['line-height'] = String(s.lineHeight / 100);
  if (s.letterSpacing !== undefined) css['letter-spacing'] = s.letterSpacing / 100 + 'em';
  if (s.wordSpacing !== undefined) css['word-spacing'] = s.wordSpacing / 100 + 'em';
  if (s.underline || s.strike) css['text-decoration-line'] =
    [s.underline && 'underline', s.strike && 'line-through'].filter(Boolean).join(' ');
  return css;
}

/** Two formats are the same when they give the same CSS, whatever the order they were set in. */
export function sameTypeStyle(a?: TypeStyle, b?: TypeStyle): boolean {
  return JSON.stringify(variantCSS(a)) === JSON.stringify(variantCSS(b));
}
