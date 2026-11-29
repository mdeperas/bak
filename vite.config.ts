import { execSync } from 'node:child_process';
import { readdirSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { defineConfig, type Plugin } from 'vitest/config';
import { kodServiceWorkera, plikServiceWorkera, plikiDoPrecache } from './src/precache.ts';

const base = '/bak/';

function zGita(polecenie: string, env: NodeJS.ProcessEnv = process.env) {
	try {
		return execSync(polecenie, { stdio: ['ignore', 'pipe', 'ignore'], env }).toString().trim();
	} catch {
		return 'dev';
	}
}

const wersja = process.env.BAK_WERSJA ?? zGita('git rev-parse --short HEAD');
const dataWydania = process.env.BAK_DATA_WYDANIA ?? zGita("git log -1 --format=%cd --date=format-local:'%d.%m.%Y %H:%M'", { ...process.env, TZ: 'Europe/Warsaw' });

function serviceWorker(): Plugin {
	let katalog = '';
	return {
		name: 'bak-service-worker',
		apply: 'build',
		configResolved: (config) => void (katalog = resolve(config.root, config.build.outDir)),
		closeBundle() {
			const sciezki = readdirSync(katalog, { recursive: true, withFileTypes: true })
				.filter((wpis) => wpis.isFile())
				.map((wpis) => join(wpis.parentPath, wpis.name).slice(katalog.length + 1));
			writeFileSync(join(katalog, plikServiceWorkera), kodServiceWorkera(wersja, base, plikiDoPrecache(base, sciezki)));
		}
	};
}

export default defineConfig({
	base,
	define: { __WERSJA__: JSON.stringify(wersja), __DATA_WYDANIA__: JSON.stringify(dataWydania) },
	plugins: [serviceWorker()],
	test: { include: ['src/**/*.test.ts'], testTimeout: 30_000 }
});
