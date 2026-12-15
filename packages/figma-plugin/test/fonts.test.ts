import { describe, expect, it } from 'vitest';
import { cleanFamily, familyFromStack, familyKey, isItalic, pickStyle, styleWeight } from '../src/fonts';

describe('styleWeight', () => {
  it('reads Figma style names as CSS weights', () => {
    expect(styleWeight('Thin')).toBe(100);
    expect(styleWeight('ExtraLight')).toBe(200);
    expect(styleWeight('Light')).toBe(300);
    expect(styleWeight('Regular')).toBe(400);
    expect(styleWeight('Medium')).toBe(500);
    expect(styleWeight('Semi Bold')).toBe(600);
    expect(styleWeight('SemiBold')).toBe(600);
    expect(styleWeight('Bold')).toBe(700);
    expect(styleWeight('Extra Bold')).toBe(800);
    expect(styleWeight('Black Italic')).toBe(900);
    expect(styleWeight('Book')).toBe(400);
  });

  it('detects italic styles', () => {
    expect(isItalic('Bold Italic')).toBe(true);
    expect(isItalic('Oblique')).toBe(true);
    expect(isItalic('Bold')).toBe(false);
  });
});

describe('pickStyle', () => {
  const inter = ['Regular', 'Italic', 'Medium', 'Semi Bold', 'Bold', 'Bold Italic', 'Black'];

  it('picks the exact weight when it exists', () => {
    expect(pickStyle(inter, 700)).toBe('Bold');
    expect(pickStyle(inter, 600)).toBe('Semi Bold');
    expect(pickStyle(inter, 400)).toBe('Regular');
  });

  it('picks the closest upright style otherwise', () => {
    expect(pickStyle(['Regular', 'Bold'], 600)).toBe('Bold');
    expect(pickStyle(['Regular', 'Bold', 'Bold Italic'], 800)).toBe('Bold');
  });

  it('prefers the lighter style on a tie', () => {
    expect(pickStyle(['Regular', 'Semi Bold'], 500)).toBe('Regular');
  });

  it('falls back to italic styles when there is nothing else', () => {
    expect(pickStyle(['Italic', 'Bold Italic'], 700)).toBe('Bold Italic');
  });

  it('returns undefined for a family with no styles', () => {
    expect(pickStyle([], 400)).toBeUndefined();
  });
});

describe('web font names', () => {
  it('cleans framework family names', () => {
    expect(cleanFamily('__Inter_d65c78')).toBe('Inter');
    expect(cleanFamily("'__Space_Grotesk_a1b2c3'")).toBe('Space Grotesk');
    expect(cleanFamily('Inter Variable')).toBe('Inter');
    expect(cleanFamily('"JetBrains Mono"')).toBe('JetBrains Mono');
  });

  it('picks the first real family of a stack', () => {
    expect(familyFromStack('__Inter_d65c78, __Inter_Fallback_d65c78')).toBe('Inter');
    expect(familyFromStack('system-ui, -apple-system, "Roboto", sans-serif')).toBe('Roboto');
    expect(familyFromStack('ui-sans-serif, system-ui, sans-serif')).toBeUndefined();
    expect(familyFromStack('Inter Fallback')).toBeUndefined();
  });

  it('matches names regardless of spacing and case', () => {
    expect(familyKey('JetBrains Mono')).toBe(familyKey('jetbrains-mono'));
    expect(familyKey('__Space_Grotesk_d65c78')).toBe(familyKey('Space Grotesk'));
  });
});
