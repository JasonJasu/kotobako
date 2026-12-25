import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { readdirSync, statSync } from 'node:fs';
import { createServer } from 'node:http';
import { join } from 'node:path';
import { after, before, test } from 'node:test';
import { cleanup, installJapanese, load, openDatabase } from './setup.mjs';

before(async () => { await openDatabase(); await installJapanese(); });
after(cleanup);

const API = 'src/routes/api';
const routes = (d = '') => readdirSync(join(API, d)).flatMap((f) => (statSync(join(API, d, f)).isDirectory() ? routes(join(d, f)) : f === '+server.ts' ? [d.replaceAll('\\', '/')] : []));

test('requests that make no sense get a clear answer instead of failing', async () => {
	const wrong = ['{bad', '', 'null', '5', '[]', '{}', '{"deck_id":{},"words":5,"id":[],"word":7,"level":"x","text":7,"cards":3,"file":1,"name":{},"language":4}', '{"deck_id":"nope","words":[null],"id":"nope","word":"猫","level":9,"text":"猫","cards":[null],"name":"x","language":"Klingon"}'];
	let sent = 0;
	for (const route of routes()) {
		const handlers = await load(`/src/routes/api/${route}/+server.ts`);
		for (const method of ['POST', 'PUT', 'PATCH']) for (const body of handlers[method] ? wrong : []) {
			const url = new URL(`http://localhost/api/${route}?action=review`);
			const request = new Request(url, { method, body, headers: { 'Content-Type': 'application/json' } });
			const event = { url, request, params: { id: 'nope' }, getClientAddress: () => '127.0.0.1', cookies: { get() {}, set() {} } };
			const status = await handlers[method](event).then((r) => r.status, (e) => e?.status ?? e);
			assert.ok(status < 500, `${method} ${route} ${body} → ${status?.stack ?? status}`);
			sent++;
		}
	}
	assert.ok(sent > 100);
});

const start = (port) => new Promise((resolve) => {
	const child = spawn(process.execPath, ['scripts/start.mjs'], { env: { ...process.env, PORT: String(port), HOST: '127.0.0.1' } });
	let out = '';
	for (const s of [child.stdout, child.stderr]) s.on('data', (d) => (out += d));
	child.on('exit', (code) => resolve({ code, out }));
});
async function busy(answer, check) {
	const server = createServer((_, res) => res.end(answer)).listen(0, '127.0.0.1');
	await new Promise((r) => server.once('listening', r));
	try { check(await start(server.address().port)); } finally { server.close(); }
}

test('starting Kotobako twice points to the one that is running', async () => {
	await busy('{"ready":false}', ({ code, out }) => { assert.equal(code, 0); assert.match(out, /already running/); });
	await busy('hello', ({ code, out }) => { assert.equal(code, 1); assert.match(out, /Another program is using port/); });
});
