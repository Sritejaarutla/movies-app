import { expect, test } from 'vitest';
import { clock, runtime, seeded } from './format.js';

test('formats running times', () => {
  expect(runtime(128)).toBe('2 h 8 min');
  expect(runtime(120)).toBe('2 h');
  expect(clock(65.9)).toBe('1:05');
});
test('artwork numbers repeat per film and stay in range', () => {
  const take = (s) => { const r = seeded(s); return Array.from({ length: 50 }, r); };
  expect(take('freight')).toEqual(take('freight'));
  expect(take('freight')).not.toEqual(take('mango-season'));
  expect(take('freight').every((n) => n >= 0 && n < 1)).toBe(true);
});
