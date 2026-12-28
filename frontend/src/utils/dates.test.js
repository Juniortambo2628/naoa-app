import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { formatEventDate } from './events';

const SRC = join(import.meta.dirname, '..');
const files = readdirSync(SRC, { recursive: true }).filter((f) => /\.jsx?$/.test(f) && !/\.test\./.test(f));

describe('dates', () => {
  // Without a language, a date reads 1/5/2027 on a computer set to American English: May here, January there.
  it('are never left to the browser’s language: use the kit’s formatDay or formatDayTime', () => {
    const left = files.filter((f) => /toLocaleDateString\((undefined|\[\]|\))|\bDate\([^)]*\)\.toLocaleString\((undefined|\[\]|\))/.test(readFileSync(join(SRC, f), 'utf8')));
    expect(left).toEqual([]);
  });

  it('keep an event on its own day', () => {
    expect(formatEventDate('2026-11-14T00:00:00.000000Z')).toMatch(/^Sat,? 14 Nov 2026$/);
    expect(formatEventDate(null)).toBe('');
  });
});
