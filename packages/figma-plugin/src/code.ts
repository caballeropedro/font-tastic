/**
 * Font-Tastic for Figma: paste the "Design tokens" export from the Font-Tastic widget and get
 * text styles and variables, or apply the fonts to the selection.
 *
 * This file runs in Figma's plugin sandbox; the panel (ui.html) only sends the pasted text.
 */
import { familyKey, pickStyle } from './fonts';
import { FontRole, ParsedExport, TextStyleSpec, parseExport } from './tokens';

const COLLECTION_NAME = 'Font-Tastic';

type UiMessage = { type: 'preview' | 'create' | 'apply'; text: string };

type ResolvedStyle = TextStyleSpec & { fontName?: FontName };

figma.showUI(__html__, { width: 360, height: 540, themeColors: true });

/** Family name (lowercase) -> its real name and styles, as Figma knows them. */
let fontIndex: Map<string, { family: string; styles: string[] }> | null = null;

async function getFontIndex() {
  if (fontIndex) return fontIndex;
  const index = new Map<string, { family: string; styles: string[] }>();
  for (const font of await figma.listAvailableFontsAsync()) {
    const key = familyKey(font.fontName.family);
    const entry = index.get(key) ?? { family: font.fontName.family, styles: [] };
    entry.styles.push(font.fontName.style);
    index.set(key, entry);
  }
  fontIndex = index;
  return index;
}

/** Finds the Figma font (family + style) for each style. Missing fonts get no fontName. */
async function resolveFonts(parsed: ParsedExport): Promise<ResolvedStyle[]> {
  const index = await getFontIndex();
  return parsed.styles.map((spec) => {
    const entry = index.get(familyKey(spec.family));
    const style = entry ? pickStyle(entry.styles, spec.weight) : undefined;
    return entry && style ? { ...spec, family: entry.family, fontName: { family: entry.family, style } } : spec;
  });
}

function missingMessage(styles: ResolvedStyle[]): string | undefined {
  const missing = Array.from(new Set(styles.filter((s) => !s.fontName).map((s) => s.family)));
  if (missing.length === 0) return undefined;
  return `Not available in Figma: ${missing.join(', ')}. Install ${missing.length > 1 ? 'them' : 'it'} on your computer and run the plugin again.`;
}

async function findOrCreateCollection(): Promise<VariableCollection> {
  const collections = await figma.variables.getLocalVariableCollectionsAsync();
  return collections.find((c) => c.name === COLLECTION_NAME) ?? figma.variables.createVariableCollection(COLLECTION_NAME);
}

async function upsertVariable(
  collection: VariableCollection,
  name: string,
  type: 'STRING' | 'FLOAT',
  value: string | number
): Promise<Variable> {
  const existing = (await figma.variables.getLocalVariablesAsync(type)).find(
    (v) => v.variableCollectionId === collection.id && v.name === name
  );
  const variable = existing ?? figma.variables.createVariable(name, collection, type);
  variable.setValueForMode(collection.defaultModeId, value);
  return variable;
}

/** Creates or updates the "Font-Tastic" variables: font/<role> (text) and weight/<role> (number). */
async function syncVariables(parsed: ParsedExport, styles: ResolvedStyle[]) {
  const collection = await findOrCreateCollection();
  const families = new Map<FontRole, Variable>();
  const weights = new Map<FontRole, Variable>();
  for (const [role, family] of Object.entries(parsed.fonts) as [FontRole, string][]) {
    const figmaFamily = styles.find((s) => s.role === role && s.fontName)?.fontName?.family ?? family;
    families.set(role, await upsertVariable(collection, `font/${role}`, 'STRING', figmaFamily));
  }
  for (const style of styles) {
    if (style.role && style.role !== 'mono' && !weights.has(style.role)) {
      weights.set(style.role, await upsertVariable(collection, `weight/${style.role}`, 'FLOAT', style.weight));
    }
  }
  return { families, weights, count: families.size + weights.size };
}

/** Creates or updates one text style per spec. Styles are matched by name, so running twice updates them. */
async function syncTextStyles(styles: ResolvedStyle[]) {
  const local = await figma.getLocalTextStylesAsync();
  const byName = new Map<string, TextStyle>();
  let created = 0;
  let updated = 0;
  for (const spec of styles) {
    if (!spec.fontName) continue;
    await figma.loadFontAsync(spec.fontName);
    let style = local.find((s) => s.name === spec.name);
    if (style) {
      // Figma can require the style's current font to be loaded before it changes
      await figma.loadFontAsync(style.fontName).catch(() => undefined);
      updated++;
    } else {
      style = figma.createTextStyle();
      style.name = spec.name;
      created++;
    }
    style.fontName = spec.fontName;
    style.fontSize = spec.fontSize;
    style.lineHeight = { unit: 'PERCENT', value: Math.round(spec.lineHeight * 100) };
    byName.set(spec.name, style);
  }
  return { byName, created, updated };
}

async function createAll(text: string) {
  const parsed = parseExport(text);
  const styles = await resolveFonts(parsed);
  const { byName, created, updated } = await syncTextStyles(styles);
  const variables = await syncVariables(parsed, styles);

  // Link each style to its variables, so changing a variable updates the style.
  let linked = 0;
  for (const spec of styles) {
    const style = byName.get(spec.name);
    if (!style || !spec.role) continue;
    try {
      const family = variables.families.get(spec.role);
      if (family) style.setBoundVariable('fontFamily', family);
      const weight = variables.weights.get(spec.role);
      if (weight) style.setBoundVariable('fontWeight', weight);
      linked++;
    } catch {
      // Linking is a bonus: the style already has the right font without it.
    }
  }

  const plural = (n: number, word: string) => `${n} ${word}${n === 1 ? '' : 's'}`;
  const parts = [
    created ? `${plural(created, 'text style')} created` : '',
    updated ? `${plural(updated, 'text style')} updated` : '',
    `${plural(variables.count, 'variable')} in "${COLLECTION_NAME}"`
  ].filter(Boolean);
  return { message: parts.join(', ') + '.', warning: missingMessage(styles), styles: byName, specs: styles, linked };
}

/** Text in the selection: big text gets the heading style, monospaced text Code, the rest body. */
function roleFor(node: TextNode): FontRole {
  const font = node.fontName === figma.mixed ? node.getRangeFontName(0, 1) : node.fontName;
  const family = font === figma.mixed ? '' : font.family.toLowerCase();
  if (/mono|code|courier|consol/.test(family)) return 'mono';
  const size = node.fontSize === figma.mixed ? node.getRangeFontSize(0, 1) : node.fontSize;
  return typeof size === 'number' && size >= 20 ? 'heading' : 'body';
}

async function applyToSelection(text: string) {
  const selection = figma.currentPage.selection;
  if (selection.length === 0) throw new Error('Select a frame or some text layers first.');

  const textNodes: TextNode[] = [];
  for (const node of selection) {
    if (node.type === 'TEXT') textNodes.push(node);
    else if ('findAllWithCriteria' in node) textNodes.push(...node.findAllWithCriteria({ types: ['TEXT'] }));
  }
  if (textNodes.length === 0) throw new Error('There is no text in the selection.');

  // Make sure the styles exist and match the pasted fonts, then apply them.
  const result = await createAll(text);
  const styleFor = (role: FontRole) => result.specs.find((s) => s.role === role && result.styles.has(s.name));

  let applied = 0;
  let skipped = 0;
  for (const node of textNodes) {
    const spec = styleFor(roleFor(node)) ?? styleFor('body');
    const style = spec && result.styles.get(spec.name);
    if (!style || node.hasMissingFont) {
      skipped++;
      continue;
    }
    try {
      if (node.characters.length > 0) {
        await Promise.all(node.getRangeAllFontNames(0, node.characters.length).map((f) => figma.loadFontAsync(f)));
      }
      await node.setTextStyleIdAsync(style.id);
      applied++;
    } catch {
      // One layer whose font cannot load should not stop the rest
      skipped++;
    }
  }

  const message = `Applied to ${applied} text layer${applied === 1 ? '' : 's'}${skipped ? `, skipped ${skipped}` : ''}.`;
  return { message, warning: result.warning };
}

async function preview(text: string) {
  const parsed = parseExport(text);
  const styles = await resolveFonts(parsed);
  return {
    rows: styles.map((s) => ({
      name: s.name.replace(/^Font-Tastic\//, ''),
      family: s.family,
      style: s.fontName?.style ?? null,
      size: s.fontSize
    })),
    warning: missingMessage(styles)
  };
}

figma.ui.onmessage = async (msg: UiMessage) => {
  try {
    if (msg.type === 'preview') {
      figma.ui.postMessage({ type: 'preview', ...(await preview(msg.text)) });
    } else if (msg.type === 'create') {
      const { message, warning } = await createAll(msg.text);
      figma.notify(message);
      figma.ui.postMessage({ type: 'done', message, warning });
    } else if (msg.type === 'apply') {
      const { message, warning } = await applyToSelection(msg.text);
      figma.notify(message);
      figma.ui.postMessage({ type: 'done', message, warning });
    }
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    figma.ui.postMessage({ type: 'error', message, forPreview: msg.type === 'preview' });
  }
};
