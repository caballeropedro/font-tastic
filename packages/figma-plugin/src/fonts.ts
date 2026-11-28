/**
 * Figma names font styles ("Regular", "Semi Bold", "ExtraBold Italic"...), not numeric weights.
 * These helpers pick the style that matches a CSS weight. No Figma APIs, so they can be tested.
 */

const WEIGHT_WORDS: [RegExp, number][] = [
  // Longer names first, so "semibold" is not read as "bold" and "extralight" not as "light"
  [/(extra|ultra)black/, 950],
  [/(extra|ultra)bold/, 800],
  [/(semi|demi)bold/, 600],
  [/(extra|ultra)light/, 200],
  [/black|heavy/, 900],
  [/bold/, 700],
  [/medium/, 500],
  [/light/, 300],
  [/thin|hairline/, 100]
];

function normalize(style: string): string {
  return style.toLowerCase().replace(/[\s_-]+/g, '');
}

export function isItalic(style: string): boolean {
  return /italic|oblique/.test(normalize(style));
}

/** "Semi Bold" -> 600, "Regular" -> 400, "Black Italic" -> 900. Unknown names count as 400. */
export function styleWeight(style: string): number {
  const name = normalize(style);
  for (const [pattern, weight] of WEIGHT_WORDS) {
    if (pattern.test(name)) return weight;
  }
  return 400;
}

/**
 * The style closest to `weight`, preferring upright styles. On a tie the lighter one wins.
 * Returns undefined when the family has no styles.
 */
export function pickStyle(styles: string[], weight: number): string | undefined {
  const upright = styles.filter((s) => !isItalic(s));
  const pool = upright.length > 0 ? upright : styles;
  let best: string | undefined;
  let bestDistance = Infinity;
  let bestWeight = Infinity;
  for (const style of pool) {
    const w = styleWeight(style);
    const distance = Math.abs(w - weight);
    if (distance < bestDistance || (distance === bestDistance && w < bestWeight)) {
      best = style;
      bestDistance = distance;
      bestWeight = w;
    }
  }
  return best;
}
