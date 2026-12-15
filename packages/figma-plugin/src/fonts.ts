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

/**
 * Turns the family name a web app uses into the name Figma knows:
 * Next.js "__Space_Grotesk_d65c78" -> "Space Grotesk", @fontsource "Inter Variable" -> "Inter".
 */
export function cleanFamily(name: string): string {
  let family = name.trim().replace(/^['"]+|['"]+$/g, '').trim();
  const next = /^__(.+?)(?:_Fallback)?_[0-9a-f]{5,}$/i.exec(family);
  if (next) family = next[1].replace(/_/g, ' ');
  return family.replace(/\s+variable$/i, '').trim();
}

const GENERIC = /^(serif|sans-serif|monospace|cursive|fantasy|emoji|math|fangsong|system-ui|ui-[a-z-]+|-apple-system|blinkmacsystemfont|inherit|initial|unset)$/i;

/** True for CSS generic families and framework fallbacks, which are no font Figma can use. */
export function isGenericFamily(name: string): boolean {
  const family = name.trim().replace(/^['"]+|['"]+$/g, '');
  return GENERIC.test(family) || /(^__.+_Fallback_[0-9a-f]+$)|\sfallback$/i.test(family);
}

/** Key for comparing family names: "JetBrains Mono", "jetbrains-mono" and "JetBrainsMono" match. */
export function familyKey(name: string): string {
  return cleanFamily(name).toLowerCase().replace(/[^a-z0-9]/g, '');
}

/** First usable family of a CSS font stack, cleaned; undefined when it only has generic families. */
export function familyFromStack(stack: string): string | undefined {
  for (const part of stack.split(',')) {
    if (!part.trim() || isGenericFamily(part)) continue;
    const family = cleanFamily(part);
    if (family) return family;
  }
  return undefined;
}
