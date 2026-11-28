import { describe, expect, it } from 'vitest';
import { isItalic, pickStyle, styleWeight } from '../src/fonts';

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
