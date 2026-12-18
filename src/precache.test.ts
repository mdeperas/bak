import { describe, expect, it } from 'vitest';
import { kodServiceWorkera, nazwaCache, plikiDoPrecache } from './precache';

describe('precache', () => {
	it('bierze pliki builda pod base, index jako start, bez samego workera i map', () => {
		expect(plikiDoPrecache('/bak/', ['sw.js', 'index.html', 'assets/a-1.js', 'assets/a-1.js.map', 'ikona-180.png'])).toEqual([
			'/bak/assets/a-1.js',
			'/bak/ikona-180.png',
			'/bak/'
		]);
	});

	it('nazwa cache zależy od wersji i od plików builda, więc każdy nowy build ma nowy cache', () => {
		expect(kodServiceWorkera('abc', '/b/', ['/b/a-1.js'])).toContain(`"${nazwaCache('abc', ['/b/a-1.js'])}"`);
		expect(nazwaCache('abc', ['/b/a-1.js'])).toMatch(/^bak-abc-/);
		expect(nazwaCache('def', ['/b/a-1.js'])).not.toBe(nazwaCache('abc', ['/b/a-1.js']));
		expect(nazwaCache('abc', ['/b/a-2.js'])).not.toBe(nazwaCache('abc', ['/b/a-1.js']));
	});
});
