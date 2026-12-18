import { expect, test, type Page } from '@playwright/test';
import { gleboka, minie, podrobGranice, przycisk } from './podrobki';

async function nagrywajAnimacje(page: Page) {
	await page.addInitScript(() => {
		const nagrane: string[] = [];
		Object.assign(window, { __animacje: nagrane });
		new MutationObserver((zmiany) => {
			for (const e of new Set(zmiany.map((z) => z.target as Element))) {
				const zdarzenie = [...e.classList].find((k) => k.startsWith('zdarzenie-'));
				if (zdarzenie) nagrane.push(`${zdarzenie}:${getComputedStyle(e).animationName}`);
			}
		}).observe(document, { subtree: true, attributes: true, attributeFilter: ['class'] });
	});
}

const animacje = (page: Page) => page.evaluate(() => (window as unknown as { __animacje: string[] }).__animacje.splice(0));

for (const ruch of ['no-preference', 'reduce'] as const) {
	test(`mikroanimacje startu, końca etapu i zakończonego bloku${ruch === 'reduce' ? ' wyłączone przy ograniczonym ruchu' : ''}`, async ({ page }) => {
		await page.emulateMedia({ reducedMotion: ruch });
		await nagrywajAnimacje(page);
		await podrobGranice(page, '2026-11-30T08:00:00');
		await page.goto('');
		await page.clock.runFor(1000);
		expect(await animacje(page)).toEqual([]);

		const gdy = (nazwa: string) => (ruch === 'reduce' ? 'none' : nazwa);
		await gleboka(page);
		expect(await animacje(page)).toEqual([`zdarzenie-start:${gdy('start-etapu')}`]);

		await minie(page, 74);
		expect(await animacje(page)).toEqual([]);
		await minie(page, 1);
		expect(await animacje(page)).toEqual([`zdarzenie-koniec:${gdy('koniec-etapu')}`]);
		await minie(page, 15);
		await expect(page.locator('.pasek-bloku').first()).toHaveAttribute('data-stan', 'trwa');
		expect(await animacje(page)).toEqual([]);
		await przycisk(page, 'Stop').click();
		await expect(page.locator('.pasek-bloku').first()).toHaveAttribute('data-stan', 'zrobiony');
		expect(await animacje(page)).toEqual([`zdarzenie-blok:${gdy('blok-zrobiony')}`]);

		await przycisk(page, 'Przerwa').click();
		await expect(page.locator('.nazwa')).toHaveText('Odpoczynek 15');
		expect(await animacje(page)).toEqual([`zdarzenie-start:${gdy('start-etapu')}`]);
		await minie(page, 14);
		expect(await animacje(page)).toEqual([]);
		await minie(page, 1);
		expect(await animacje(page)).toEqual([`zdarzenie-koniec:${gdy('koniec-etapu')}`]);
	});
}
