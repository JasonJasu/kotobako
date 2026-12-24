import assert from 'node:assert/strict';
import { gzipSync } from 'node:zlib';
import { after, before, test } from 'node:test';
import { call, cleanup, load, openDatabase } from './setup.mjs';

const real = globalThis.fetch;
before(async () => {
	await openDatabase();
	globalThis.fetch = async (_url, init) => new Response(init?.method === 'HEAD' ? null : gzipSync('好 好 [hao3] /good/\n'), { headers: { 'last-modified': 'Mon' } });
});
after(async () => { globalThis.fetch = real; await cleanup(); });
const languages = async () => (await call('decks', 'GET')).body.map((d) => `${d.name}: ${d.language}`).sort();

test('the first deck gets the language of the first dictionary', async () => {
	const { matchFirstDeck } = await load('/src/lib/server/first-deck.ts');
	assert.deepEqual(await languages(), ['My Words: Japanese']);
	await matchFirstDeck();
	assert.deepEqual(await languages(), ['My Words: Japanese'], 'nothing is installed yet');
	assert.match((await call('dictionaries', 'POST', { body: { id: 'cc-cedict' } })).body, /"status":"complete","entries":1/);
	assert.deepEqual(await languages(), ['My Words: Chinese']);
});

test('a deck that is in use keeps its language', async () => {
	const { matchFirstDeck } = await load('/src/lib/server/first-deck.ts');
	const [deck] = (await call('decks', 'GET')).body;
	await call('dictionary', 'POST', { body: { word: '好', deck_id: deck.id } });
	await call('decks', 'PATCH', { body: { id: deck.id, language: 'Japanese' } });
	await matchFirstDeck();
	assert.deepEqual(await languages(), ['My Words: Japanese'], 'it has a card');
	const [card] = (await call('cards', 'GET', { query: { deck_id: deck.id } })).body;
	await call('cards', 'DELETE', { query: { id: card.id } });
	await matchFirstDeck();
	assert.deepEqual(await languages(), ['My Words: Japanese'], 'its card is in the trash');
	await call('decks', 'POST', { body: { name: 'Zweites', language: 'German' } });
	await matchFirstDeck();
	assert.deepEqual(await languages(), ['My Words: Japanese', 'Zweites: German'], 'there are other decks');
});
