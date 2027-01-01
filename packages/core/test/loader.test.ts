import { expect, it } from 'vitest';
import { loadGoogleFont } from '../src/loader';

it('asks Google for every weight unless told otherwise', () => {
  const href = (key: string) => document.querySelector<HTMLLinkElement>(`link[data-font-tastic="${key}"]`)?.href;
  void loadGoogleFont('Roboto');
  void loadGoogleFont('Lora', ['700', '400']);
  expect(href('roboto')).toContain('family=Roboto:wght@100;200;300;400;500;600;700;800;900&');
  expect(href('lora')).toContain('family=Lora:wght@400;700&');
});
