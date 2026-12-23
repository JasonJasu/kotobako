// Builds Kotoba when the code has changed, then serves it to this computer and the home network.
import { spawn, spawnSync } from 'node:child_process';
import { existsSync, readdirSync, statSync } from 'node:fs';
import { networkInterfaces } from 'node:os';
import { dirname, join } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
process.chdir(root);

const newest = (path) => {
	const s = statSync(path);
	return s.isDirectory() ? Math.max(0, ...readdirSync(path).map((f) => newest(join(path, f)))) : s.mtimeMs;
};
const entry = join(root, 'build', 'index.js');
const sources = ['src', 'static', 'package.json', 'svelte.config.js', 'vite.config.ts'].filter(existsSync);
if (!existsSync(entry) || statSync(entry).mtimeMs < Math.max(...sources.map(newest))) {
	console.log('Preparing Kotoba…');
	const { status } = spawnSync(process.execPath, [join('node_modules', 'vite', 'bin', 'vite.js'), 'build', '--logLevel', 'error'], { stdio: 'inherit' });
	if (status) process.exit(status);
}

process.env.HOST ??= '0.0.0.0';
process.env.PORT ??= '3456'; // not 3000, which many development servers use
process.env.BODY_SIZE_LIMIT ??= '200M'; // backups can be large
await import(pathToFileURL(entry).href);

console.log(`\nKotoba is running. On this computer, open http://localhost:${process.env.PORT}`);
if (process.env.HOST === '0.0.0.0') {
	const addresses = Object.values(networkInterfaces()).flat().filter((a) => a.family === 'IPv4' && !a.internal);
	console.log('On your phone (same Wi-Fi), after choosing a password in Settings:');
	for (const a of addresses) console.log(`  http://${a.address}:${process.env.PORT}`);
}
console.log('Close this window to stop Kotoba.\n');

if (process.argv.includes('--open')) {
	const url = `http://localhost:${process.env.PORT}`;
	const [command, ...args] = { win32: ['cmd', '/c', 'start', url], darwin: ['open', url] }[process.platform] ?? ['xdg-open', url];
	spawn(command, args, { stdio: 'ignore', detached: true }).on('error', () => {}).unref();
}
