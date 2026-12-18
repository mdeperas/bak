import { execFileSync } from 'node:child_process';
import { readFile, rm } from 'node:fs/promises';
import { webkit } from '@playwright/test';

const svg = await readFile('ikona.svg', 'utf8');
const zMarginesem = svg.replace('<g id="znak">', '<g id="znak" transform="translate(256 256) scale(0.8) translate(-256 -256)">');
if (zMarginesem === svg) throw new Error('ikona.svg bez <g id="znak">: ikona maskable nie dostałaby marginesu');
const [, , ikonaIos] = process.argv;

const przegladarka = await webkit.launch();
async function renderuj(zrodlo, rozmiar, sciezka, typ = 'png') {
	const strona = await przegladarka.newPage({ viewport: { width: rozmiar, height: rozmiar } });
	await strona.setContent(`<style>*{margin:0}svg{display:block;width:100vw;height:100vh}</style>${zrodlo}`);
	await strona.screenshot({ path: sciezka, type: typ, ...(typ === 'jpeg' ? { quality: 100 } : {}) });
	await strona.close();
}
for (const rozmiar of [32, 180, 192, 512]) await renderuj(svg, rozmiar, `public/ikona-${rozmiar}.png`);
await renderuj(zMarginesem, 512, 'public/ikona-maskable-512.png');
if (ikonaIos) {
	const posrednia = `${ikonaIos}.jpg`;
	await renderuj(svg, 1024, posrednia, 'jpeg');
	execFileSync('sips', ['-s', 'format', 'png', posrednia, '--out', ikonaIos], { stdio: 'ignore' });
	await rm(posrednia);
}
await przegladarka.close();
