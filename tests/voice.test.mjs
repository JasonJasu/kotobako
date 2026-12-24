import assert from 'node:assert/strict';
import { createServer } from 'node:http';
import { after, before, test } from 'node:test';
import { call, cleanup, installPitch, load, openDatabase } from './setup.mjs';

// A stand-in for the COEIROINK engine
const SOUNDS = { 上手: ['じょ', 'お', 'ず'], ウワテ: ['う', 'わ', 'て'], うわて: ['う', 'わ', 'て'], 図書館: ['と', 'しょ', 'か', 'ん'], ケーキ: ['け', 'え', 'き'] };
const asked = [];
const server = createServer(async (req, res) => {
	let body = '';
	for await (const chunk of req) body += chunk;
	const data = body && JSON.parse(body);
	if (data) asked.push([req.url, data]);
	if (req.url === '/v1/speakers') return res.end(JSON.stringify([{ speakerName: 'つくよみちゃん', speakerUuid: 'abc', styles: [{ styleName: 'れいせい', styleId: 0 }, { styleName: 'げんき', styleId: 6 }] }]));
	if (req.url === '/v1/estimate_prosody') return res.end(JSON.stringify({ detail: [(SOUNDS[data.text] ?? ['あ']).map((hira) => ({ phoneme: 'x', hira, accent: 0 }))] }));
	res.end('RIFF');
});

before(async () => {
	await openDatabase();
	await new Promise((r) => server.listen(0, '127.0.0.1', r));
	process.env.VOICE_URL = `http://127.0.0.1:${server.address().port}`;
	await installPitch();
});
after(() => { server.close(); return cleanup(); });

const natural = (word, reading = '') => call('audio', 'GET', { query: { natural: '', lang: 'Japanese', word, reading } });

test('marks the high and low sounds from the pitch accent', async () => {
	const { prosody } = await load('/src/lib/languages/japanese/server/voice.ts');
	const marks = async (...args) => (await prosody(...args)).map((p) => p.map((m) => m.hira + m.accent).join(' ')).join(' | ');
	assert.equal(await marks('図書館', 'としょかん'), 'と0 しょ1 か0 ん0');
	assert.equal(await marks('上手', 'じょうず'), 'じょ0 お1 ず1');
	assert.equal(await marks('上手', 'うわて'), 'う0 わ1 て1', 'the reading decides, not the kanji');
	assert.equal(await marks('ケーキ', null), 'け1 え0 き0', 'long vowels match however they are spelled');
});

test('speaks with the chosen voice, and remembers recent words', async () => {
	const { saveSettings } = await load('/src/lib/server/settings.ts');
	assert.deepEqual((await call('voices', 'GET')).body.map((v) => v.name), ['つくよみちゃん (れいせい)', 'つくよみちゃん (げんき)']);
	const synths = () => asked.filter(([url]) => url === '/v1/synthesis');
	assert.equal((await natural('図書館', 'としょかん')).status, 200);
	await natural('図書館', 'としょかん');
	assert.equal(synths().length, 1);
	await saveSettings({ voice: 'abc/6' });
	await natural('図書館', 'としょかん');
	assert.equal(synths().at(-1)[1].styleId, 6);
	await saveSettings({ voice: 'off' });
	assert.equal((await natural('図書館', 'としょかん')).status, 404, 'the browser then uses its own voice');
});
