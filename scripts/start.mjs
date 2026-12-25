// Builds Kotobako when the code has changed, then serves it to this computer and the home network.
import { spawn, spawnSync } from 'node:child_process';
import { existsSync, readdirSync, statSync } from 'node:fs';
import { connect } from 'node:net';
import { dirname, join } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { networkAddresses } from '../src/lib/server/network.js';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
process.chdir(root);

process.env.HOST ??= '0.0.0.0';
process.env.PORT ??= '3456'; // not 3000, which many development servers use
process.env.BODY_SIZE_LIMIT ??= '200M'; // backups can be large
const address = `http://localhost:${process.env.PORT}`;

function openBrowser() {
	if (!process.argv.includes('--open')) return;
	const [command, ...args] = { win32: ['cmd', '/c', 'start', address], darwin: ['open', address] }[process.platform] ?? ['xdg-open', address];
	spawn(command, args, { stdio: 'ignore', detached: true }).on('error', () => {}).unref();
}

// Checked before building, because building would replace the files a running Kotobako is using
const taken = await new Promise((resolve) => {
	const socket = connect(Number(process.env.PORT), process.env.HOST === '0.0.0.0' ? '127.0.0.1' : process.env.HOST);
	const done = (answer) => { socket.destroy(); resolve(answer); };
	socket.once('connect', () => done(true)).once('error', () => done(false)).setTimeout(3000, () => done(false));
});
if (taken) {
	const info = await fetch(`${address}/api/login`, { signal: AbortSignal.timeout(5000) }).then((r) => r.json()).catch(() => null);
	if (typeof info?.ready === 'boolean') {
		console.log(`\nKotobako is already running: ${address}\nTo restart it, close the window it runs in first.\n`);
		openBrowser();
		process.exit(0);
	}
	console.error(`\nAnother program is using port ${process.env.PORT}, so Kotobako can't start.\nClose that program, or set PORT to another number.\n`);
	process.exit(1);
}

const newest = (path) => {
	const s = statSync(path);
	return s.isDirectory() ? Math.max(0, ...readdirSync(path).map((f) => newest(join(path, f)))) : s.mtimeMs;
};
const entry = join(root, 'build', 'index.js');
const sources = ['src', 'static', 'package.json', 'vite.config.ts'].filter(existsSync);
if (!existsSync(entry) || statSync(entry).mtimeMs < Math.max(...sources.map(newest))) {
	console.log('Preparing Kotobako…');
	const { status } = spawnSync(process.execPath, [join('node_modules', 'vite', 'bin', 'vite.js'), 'build', '--logLevel', 'error'], { stdio: 'inherit' });
	if (status) process.exit(status);
}

await import(pathToFileURL(entry).href);

console.log(`\nKotobako is running. On this computer, open ${address}`);
if (process.env.HOST === '0.0.0.0') {
	const [main, ...others] = (await networkAddresses()).map((a) => `http://${a}:${process.env.PORT}`);
	if (main) console.log(`On your phone (same Wi-Fi), after choosing a password in Settings: ${main}`);
	if (others.length) console.log(`If that doesn't load, try ${others.join(' or ')}`);
}
console.log('Close this window to stop Kotobako.\n');

openBrowser();
