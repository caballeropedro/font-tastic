/**
 * Reads the design tokens JSON that Font-Tastic exports (W3C DTCG format) and turns it into
 * a plain description of the text styles to create. No Figma APIs here, so it can be unit tested.
 */
import { familyFromStack } from './fonts';

export type FontRole = 'heading' | 'body' | 'mono';

export interface TextStyleSpec {
  /** Text style name in Figma, e.g. "Font-Tastic/Heading". */
  name: string;
  /** Which font token it uses, when known. Used to link the style to a variable. */
  role?: FontRole;
  family: string;
  weight: number;
  /** In px. */
  fontSize: number;
  /** As a multiplier, e.g. 1.5. */
  lineHeight: number;
}

export interface ParsedExport {
  fonts: Partial<Record<FontRole, string>>;
  styles: TextStyleSpec[];
}

export const STYLE_PREFIX = 'Font-Tastic';

const ROLES: FontRole[] = ['heading', 'body', 'mono'];

type Json = Record<string, unknown>;

function isObject(value: unknown): value is Json {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

/** Token value: DTCG uses `$value`; older Tokens Studio files use `value`. */
function tokenValue(token: unknown): unknown {
  if (!isObject(token)) return token;
  return '$value' in token ? token.$value : token.value;
}

function fontFamilyFrom(value: unknown): string | undefined {
  // DTCG allows a single family or a list (a font stack); Figma needs one family.
  const first = Array.isArray(value) ? value[0] : value;
  if (typeof first !== 'string') return undefined;
  return familyFromStack(first);
}

/** Follows a reference like "{font.heading}" to the token it points to. */
function resolveReference(root: Json, value: unknown, depth = 0): unknown {
  if (typeof value !== 'string' || depth > 10) return value;
  const match = /^\{([^}]+)\}$/.exec(value.trim());
  if (!match) return value;
  let node: unknown = root;
  for (const part of match[1].split('.')) {
    if (!isObject(node)) return undefined;
    node = node[part];
  }
  return resolveReference(root, tokenValue(node), depth + 1);
}

function toNumber(value: unknown): number | undefined {
  if (typeof value === 'number' && Number.isFinite(value)) return value;
  if (typeof value === 'string') {
    const n = Number.parseFloat(value);
    if (Number.isFinite(n)) return n;
  }
  return undefined;
}

/** "32px" -> 32, "2rem" -> 32, 18 -> 18. DTCG's { value, unit } object is accepted too. */
export function parseFontSize(value: unknown): number | undefined {
  if (isObject(value)) {
    const n = toNumber(value.value);
    if (n === undefined) return undefined;
    return value.unit === 'rem' || value.unit === 'em' ? n * 16 : n;
  }
  const n = toNumber(value);
  if (n === undefined) return undefined;
  return typeof value === 'string' && /r?em\s*$/i.test(value) ? n * 16 : n;
}

/** 1.5 -> 1.5, "150%" -> 1.5. */
export function parseLineHeight(value: unknown): number | undefined {
  const n = toNumber(value);
  if (n === undefined) return undefined;
  return typeof value === 'string' && value.trim().endsWith('%') ? n / 100 : n;
}

function capitalize(text: string): string {
  return text.charAt(0).toUpperCase() + text.slice(1);
}

/**
 * Parses pasted text. Throws an Error with a message meant for the person using the plugin.
 */
export function parseExport(text: string): ParsedExport {
  let data: unknown;
  try {
    data = JSON.parse(text);
  } catch {
    throw new Error('That is not valid JSON. In Font-Tastic, open Export, pick "Design tokens", copy it and paste it here.');
  }
  if (!isObject(data)) {
    throw new Error('Expected a JSON object with "font" and "typography" tokens.');
  }

  const fonts: ParsedExport['fonts'] = {};
  const fontGroup = data.font;
  if (isObject(fontGroup)) {
    for (const role of ROLES) {
      const family = fontFamilyFrom(resolveReference(data, tokenValue(fontGroup[role])));
      if (family) fonts[role] = family;
    }
  }

  const styles: TextStyleSpec[] = [];
  const typography = data.typography;
  if (isObject(typography)) {
    for (const [key, token] of Object.entries(typography)) {
      const value = tokenValue(token);
      if (!isObject(value)) continue;

      const rawFamily = value.fontFamily;
      const family = fontFamilyFrom(resolveReference(data, rawFamily));
      if (!family) continue;

      const ref = typeof rawFamily === 'string' ? /^\{font\.(heading|body|mono)\}$/.exec(rawFamily.trim()) : null;
      const role = (ref?.[1] as FontRole | undefined) ?? (ROLES.includes(key as FontRole) ? (key as FontRole) : undefined);

      styles.push({
        name: `${STYLE_PREFIX}/${capitalize(key)}`,
        role,
        family,
        weight: toNumber(resolveReference(data, value.fontWeight)) ?? 400,
        fontSize: parseFontSize(resolveReference(data, value.fontSize)) ?? 16,
        lineHeight: parseLineHeight(resolveReference(data, value.lineHeight)) ?? 1.4
      });
    }
  }

  // Font-Tastic exports a mono font but no typography token for it; give it a Code style.
  if (fonts.mono && !styles.some((s) => s.role === 'mono')) {
    styles.push({ name: `${STYLE_PREFIX}/Code`, role: 'mono', family: fonts.mono, weight: 400, fontSize: 14, lineHeight: 1.5 });
  }

  if (styles.length === 0 && Object.keys(fonts).length === 0) {
    if (isObject(fontGroup) && Object.keys(fontGroup).length > 0) {
      throw new Error('These tokens only name system fonts (like system-ui or sans-serif), which Figma cannot use. Pick a font in Font-Tastic and export again.');
    }
    throw new Error('No Font-Tastic tokens found. Paste the "Design tokens" export from the Font-Tastic widget.');
  }

  return { fonts, styles };
}
