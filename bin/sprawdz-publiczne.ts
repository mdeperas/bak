import { execFileSync } from 'node:child_process';
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { homedir } from 'node:os';
import { join, relative } from 'node:path';

const cel = process.argv[2];
const lokalne = join(import.meta.dirname, '../lokalne');
const publicznyEmail = process.env.PUBLICZNY_EMAIL?.toLowerCase();

const gitConfig = (...argumenty: string[]) => {
	try {
		return execFileSync('git', ['config', ...argumenty, 'user.email']).toString().trim();
	} catch {
		return undefined;
	}
};

const wpisy = readFileSync(join(lokalne, 'zakazane.txt'), 'utf8').split('\n').map((l) => l.trim()).filter((l) => l !== '');
const dozwolone = wpisy.filter((w) => w.startsWith('!')).map((w) => w.slice(1).toLowerCase()).sort((a, b) => b.length - a.length);
const zakazane = [...wpisy.filter((w) => !w.startsWith('!')), gitConfig(), gitConfig('--global'), homedir()]
	.filter((w): w is string => !!w && w.length >= 4 && w.toLowerCase() !== publicznyEmail);

if (!existsSync(join(cel, '.git'))) {
	console.error(`${cel}: to nie jest repo gita`);
	process.exit(1);
}

const pliki = readdirSync(cel, { recursive: true, withFileTypes: true })
	.filter((w) => w.isFile() && !join(w.parentPath, w.name).includes(`${cel}/.git/`))
	.map((w) => join(w.parentPath, w.name));
const zrodla = [
	...pliki.map((plik) => ({ nazwa: relative(cel, plik), tekst: readFileSync(plik).toString('utf8') })),
	{ nazwa: 'git log', tekst: execFileSync('git', ['-C', cel, 'log', '--format=%an %ae%n%cn %ce%n%B']).toString() }
];

const trafienia = zrodla.flatMap(({ nazwa, tekst }) => {
	const male = dozwolone.reduce((t, d) => t.replaceAll(d, ' '), tekst.toLowerCase());
	return zakazane.filter((w) => male.includes(w.toLowerCase())).map((w) => `${nazwa}: prywatna wartość nr ${zakazane.indexOf(w) + 1}`);
});

if (trafienia.length) {
	for (const t of trafienia) console.error(t);
	console.error(`${cel}: ${trafienia.length} trafień, nie publikuj`);
	process.exit(1);
}
console.log(`${cel}: ${zrodla.length} plików i git log, ${zakazane.length} prywatnych wartości: zero trafień`);
