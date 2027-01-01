import { expect, test } from '@playwright/test';
import { etap, gleboka, minie, okolo, podrobGranice, przycisk, sumaPracy, zMenu } from './podrobki';

test('na dole Głęboka, Odpoczynek i Stop w jednym rzędzie; stuknięcie od razu startuje, Głęboka bez pytania o krok', async ({ page }) => {
	await podrobGranice(page, '2026-11-30T08:00:00');
	await page.goto('');
	const praca = przycisk(page, 'Praca');
	const przerwa = przycisk(page, 'Przerwa');
	const stop = przycisk(page, 'Stop');
	await expect(page.getByRole('group', { name: 'Sterowanie' }).getByRole('button')).toHaveCount(3);
	await expect(przycisk(page, 'Płytka')).toHaveCount(0);
	for (const nazwa of ['Start', 'Pauza']) await expect(przycisk(page, nazwa)).toHaveCount(0);
	const ramki = await Promise.all([praca, przerwa, stop].map(async (p) => (await p.boundingBox())!));
	for (const r of ramki) {
		expect(r.height).toBeGreaterThanOrEqual(56);
		expect(Math.abs(r.y - ramki[0].y)).toBeLessThanOrEqual(3);
	}
	expect(ramki[0].x).toBeLessThan(ramki[1].x);
	expect(ramki[1].x).toBeLessThan(ramki[2].x);
	await expect(praca).toHaveAccessibleDescription('≤ 75 min');
	await expect(praca.locator('.dlugosc')).toHaveCount(0);
	await expect(przerwa).toHaveAccessibleDescription('5 bez ekranu');
	await expect(stop).toBeDisabled();

	await praca.click();
	await expect(page.locator('.nazwa')).toHaveText('Głęboka');
	await expect(page.getByRole('dialog')).toHaveCount(0);
	await expect(page.getByRole('timer')).toHaveText(okolo('0:00'));
	await expect(praca).toHaveAttribute('data-wybor', 'true');
	await expect(stop).toBeEnabled();
	await minie(page, 3);

	await przerwa.click();
	await expect(page.locator('.nazwa')).toHaveText('Odpoczynek 5');
	await expect(page.getByRole('timer')).toHaveText(okolo('0:00'));
	await expect(sumaPracy(page)).toHaveText('0:03');
	await expect(praca).toHaveAttribute('data-wybor', 'false');
	await expect(przerwa).toHaveAttribute('data-wybor', 'true');

	await stop.click();
	await expect(page.getByRole('timer')).toHaveText('—');
	await expect(stop).toBeDisabled();
});

test('stuknięcie w trwającą Głęboką nic nie zmienia; w trwający Odpoczynek rozwija długości, wybór startuje ją od nowa', async ({ page }) => {
	await podrobGranice(page, '2026-11-30T08:00:00');
	await page.goto('');
	const praca = przycisk(page, 'Praca');
	const przerwa = przycisk(page, 'Przerwa');
	const opcjePrzerwy = page.getByRole('group', { name: 'Odpoczynek' }).getByRole('button');
	await gleboka(page);
	await minie(page, 2);
	await praca.click();
	await expect(page.getByRole('dialog')).toHaveCount(0);
	await expect(page.getByRole('timer')).toHaveText(okolo('2:00'));

	await przerwa.click();
	await expect(opcjePrzerwy).toHaveCount(0);
	await przerwa.click();
	await expect(przerwa).toHaveAttribute('aria-expanded', 'true');
	await expect(przerwa.locator('.podpis-przycisku')).toHaveCSS('color', await przerwa.evaluate((p) => getComputedStyle(p).color));
	await expect(opcjePrzerwy).toHaveCount(5);
	for (const [i, dlugosc] of ['5 min', '10 min', '15 min', '20 min', 'Freestyle'].entries()) {
		await expect(opcjePrzerwy.nth(i)).toHaveAccessibleName(`Odpoczynek ${dlugosc}`);
		await expect(opcjePrzerwy.nth(i)).toBeInViewport({ ratio: 1 });
		const ramka = (await opcjePrzerwy.nth(i).boundingBox())!;
		expect(ramka.height).toBeGreaterThanOrEqual(48);
		expect(ramka.width).toBeGreaterThanOrEqual(60);
		expect(await opcjePrzerwy.nth(i).evaluate((p) => p.scrollWidth - p.clientWidth), `napis „${dlugosc}” mieści się w przycisku`).toBeLessThanOrEqual(0);
	}
	await page.keyboard.press('Escape');
	await expect(opcjePrzerwy).toHaveCount(0);
	await expect(przerwa).toBeFocused();
	await przerwa.click();
	await page.locator('.pierscien').click();
	await expect(opcjePrzerwy).toHaveCount(0);

	await minie(page, 1);
	await etap(page, 'Przerwa', 15);
	await expect(page.locator('.nazwa')).toHaveText('Odpoczynek 15');
	await expect(page.getByRole('timer')).toHaveText(okolo('0:00'));
	await expect(przerwa).toHaveAccessibleDescription('15 bez ekranu');
	await przerwa.click();
	await przycisk(page, 'Przerwa Freestyle').click();
	await expect(page.locator('.nazwa')).toHaveText('Odpoczynek');
	await expect(przerwa).toHaveAccessibleDescription('Free bez ekranu');
	await expect(przerwa.locator('.dlugosc')).toHaveCSS('font-family', /apple-system|system-ui|BlinkMacSystemFont/);
});

test('Płytka ze starego zapisu dalej liczy się i widać ją w Tygodniu, Głęboka ją kończy; „?” tłumaczy dwa rodzaje', async ({ page }) => {
	await podrobGranice(page, '2026-11-30T08:00:00');
	await page.addInitScript((start) => {
		if (!sessionStorage.getItem('zasiane')) localStorage.setItem('bak.stan', JSON.stringify({ wersja: 2, dni: {}, etap: { rodzaj: 'plytka', minuty: 0, start, zasygnalizowany: false } }));
		sessionStorage.setItem('zasiane', '1');
	}, new Date('2026-11-30T08:00:00+01:00').getTime());
	await page.goto('');
	await expect(page.locator('.nazwa')).toHaveText('Płytka');
	await expect(page.locator('.postep')).toHaveCSS('stroke', /rgb\(249, 202, 16\)/);
	await minie(page, 12);
	await expect(page.locator('[data-suma="plytka"]')).toHaveText('0:12');
	await przycisk(page, 'Praca').click();
	await expect(page.locator('.nazwa')).toHaveText('Głęboka');
	await expect(page.locator('[data-suma="plytka"]')).toHaveText('0:12');
	await zMenu(page, 'Tydzień');
	await expect(page.getByRole('list', { name: 'Tydzień w liczbach' }).getByRole('listitem').first()).toHaveText('Pn głęboka 0:00 płytka 0:12');
	await expect(page.locator('.legenda-plytkiej')).toBeVisible();
	const znaki = await page.locator('.znak-legendy').evaluateAll((z) => z.map((e) => [e.getBoundingClientRect().width > 0, getComputedStyle(e).backgroundColor]));
	expect(znaki.map(([widac]) => widac)).toEqual([true, true, true]);
	expect(new Set(znaki.map(([, kolor]) => kolor)).size).toBe(3);
	await przycisk(page, 'Wróć').click();
	await przycisk(page, 'Co robią przyciski').click();
	const pomoc = page.getByRole('dialog', { name: 'Dwa rodzaje czasu' });
	await expect(pomoc).toContainText('Głęboka');
	await expect(pomoc).not.toContainText('Płytka');
	await expect(pomoc).toContainText('Odpoczynek: przerwa bez ekranu');
	await przycisk(page, 'Rozumiem').click();
	await expect(pomoc).toBeHidden();
});

for (const [szerokosc, wysokosc, czcionka] of [[393, 852, 17], [393, 852, 24], [375, 720, 17], [375, 480, 17]] as const) {
	test(`przyciski na ${szerokosc} × ${wysokosc}, czcionka ${czcionka}: „Odpocz. N” w jednej linii, napisy i podpisy się nie stykają`, async ({ page }) => {
		await page.setViewportSize({ width: szerokosc, height: wysokosc });
		await podrobGranice(page, '2026-11-30T08:00:00', { bloki: false });
		await page.goto('');
		await page.addStyleTag({ content: `html { font-size: ${czcionka}px; }` });
		const sprawdz = async (dlugosc: string) => {
			await expect(przycisk(page, 'Przerwa').locator('.dlugosc')).toHaveText(dlugosc);
			const przyciski = await page.locator('.sterowanie').evaluate((sterowanie) =>
				[...sterowanie.querySelectorAll<HTMLElement>('.wybor > .przycisk, .stop')].map((p) => {
					const ramka = p.getBoundingClientRect();
					const napisy = [...p.querySelectorAll<HTMLElement>('.napis-przycisku, .dlugosc, .podpis-przycisku')]
						.filter((e) => e.textContent && getComputedStyle(e).display !== 'none')
						.map((e) => {
							const zakres = document.createRange();
							zakres.selectNodeContents(e);
							const { left, right, top, bottom } = zakres.getBoundingClientRect();
							return { klasa: e.className, left, right, top, bottom, czcionka: parseFloat(getComputedStyle(e).fontSize) };
						});
					return { nazwa: p.getAttribute('aria-label')!, ramka: { left: ramka.left, right: ramka.right, top: ramka.top, bottom: ramka.bottom, width: ramka.width }, napisy };
				})
			);
			for (const { nazwa, ramka, napisy } of przyciski) {
				expect(ramka.width, nazwa).toBeGreaterThanOrEqual(44);
				for (const n of napisy) {
					if (nazwa !== 'Stop') expect(n.czcionka, `${nazwa} ${n.klasa}: czytelny rozmiar`).toBeGreaterThanOrEqual(n.klasa === 'podpis-przycisku' ? 11.5 : 14);
					expect(n.left - ramka.left, `${nazwa} ${dlugosc} ${n.klasa}`).toBeGreaterThanOrEqual(3);
					expect(ramka.right - n.right, `${nazwa} ${dlugosc} ${n.klasa}`).toBeGreaterThanOrEqual(3);
				}
				for (const [i, a] of napisy.entries())
					for (const b of napisy.slice(i + 1)) expect(Math.max(b.left - a.right, b.top - a.bottom), `${nazwa} ${dlugosc}: ${a.klasa} | ${b.klasa}`).toBeGreaterThanOrEqual(0);
			}
			const [napis, cyfra] = przyciski.find((p) => p.nazwa === 'Odpoczynek')!.napisy;
			expect(cyfra.left - napis.right, dlugosc).toBeGreaterThanOrEqual(3);
			expect(cyfra.top, dlugosc).toBeLessThan(napis.bottom);
		};
		await gleboka(page);
		await sprawdz('5');
		await minie(page, 40);
		await sprawdz('10');
		await minie(page, 30);
		await sprawdz('15');
		await przycisk(page, 'Przerwa').click();
		await sprawdz('15');
		await etap(page, 'Przerwa', 20);
		await sprawdz('20');
		await etap(page, 'Przerwa', 'Freestyle');
		await sprawdz('Free');
	});
}
