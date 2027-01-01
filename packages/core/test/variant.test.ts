import { describe, expect, it } from 'vitest';
import { parseVariant, sameTypeStyle, variantCSS } from '../src/variant';
describe('portable formats', () => {
  const variant = { version: 1, name: 'Noche', font: 'Inter', format: { letterSpacing: -2, weight: 700, italic: true, strike: true } };
  it('preserves a variant and computes CSS in em', () => {
    expect(parseVariant(variant)).toEqual(variant);
    expect(variantCSS(variant.format)).toEqual({'letter-spacing':'-0.02em','font-weight':'700','font-style':'italic','text-decoration-line':'line-through'});
  });
  it('rejects unsafe and out of range values', () => {
    for (const format of [null, [], {weight:120}, {width:200}, {italic:1}, {slant:'0;'}, {url:'x'}])
      expect(parseVariant({...variant,format})).toBeNull();
    expect(parseVariant({...variant,font:'x";}'})).toBeNull();
  });
});

it('compares formats by their result', () => {
  expect(sameTypeStyle(undefined, {})).toBe(true);
  expect(sameTypeStyle({ italic: true, weight: 700 }, { weight: 700, italic: true })).toBe(true);
  expect(sameTypeStyle({ weight: 700 }, { weight: 800 })).toBe(false);
});

it('validates scalable text outlines before generating CSS', () => {
  expect(variantCSS({stroke:6, strokeColor:'#EE5599'})).toMatchObject({'-webkit-text-stroke':'0.06em #ee5599','paint-order':'stroke fill'});
  expect(variantCSS({stroke:20})).toEqual({});
  expect(variantCSS({stroke:4,strokeColor:'red;'})).toEqual({});
});
