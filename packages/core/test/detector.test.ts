import { afterEach, describe, expect, it } from 'vitest';
import { detectProjectTypography } from '../src';

const root = document.documentElement;

function addStyles(css: string) {
  const style = document.createElement('style');
  style.textContent = css;
  document.head.append(style);
}

afterEach(() => {
  document.head.innerHTML = '';
  root.removeAttribute('style');
});

describe('Tailwind detection', () => {
  it('finds nothing on a page without Tailwind', () => {
    addStyles(':root { --font-body: Inter; }');
    expect(detectProjectTypography()).toMatchObject({ isTailwindDetected: false, tailwindVersion: undefined });
  });

  it('recognizes v3 by the variables it sets on every element', () => {
    addStyles('*, ::before, ::after { --tw-ring-inset: ; }');
    expect(detectProjectTypography()).toMatchObject({ isTailwindDetected: true, tailwindVersion: 'v3' });
  });

  // The compiled CSS of a v4 project has no `@theme`, only what it turns into.
  it('recognizes v4 by the font of its base styles', () => {
    root.style.setProperty('--default-font-family', 'Inter, sans-serif');
    addStyles('.shadow { --tw-shadow: none; }');
    expect(detectProjectTypography()).toMatchObject({ isTailwindDetected: true, tailwindVersion: 'v4' });
  });
});
