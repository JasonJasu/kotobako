import assert from 'node:assert/strict';
import { after, before, test } from 'node:test';
import { call, cleanup, installFrench, installJapanese, load, openDatabase } from './setup.mjs';

let db, deck, anki;
before(async () => {
	db = await openDatabase();
	await installJapanese();
	anki = await load('/src/lib/anki.ts');
	deck = (await db.execute('SELECT id FROM decks')).rows[0].id;
	await call('import', 'POST', { body: { words: '食べる 猫', deck_id: deck } });
});
after(cleanup);
const words = async (id = deck) => (await call('cards', 'GET', { query: { deck_id: id } })).body.map((c) => c.word).sort();

test('a backup restores everything exactly', async () => {
	const id = (await call('cards', 'GET', { query: { deck_id: deck } })).body[0].id;
	await call('cards/[id]', 'POST', { params: { id }, query: { action: 'review' }, body: { quality: 4 } });
	await db.execute("INSERT INTO settings VALUES ('password', '\"secret\"')");
	const { body: backup } = await call('backup', 'GET');
	assert.ok(!JSON.stringify(backup).includes('secret'), 'the password stays out of backups');

	await call('import', 'POST', { body: { words: '図書館', deck_id: deck } });
	assert.equal((await call('backup', 'POST', { body: backup })).status, 200);
	assert.deepEqual((await call('backup', 'GET')).body.tables, backup.tables);
	assert.equal((await db.execute("SELECT 1 FROM settings WHERE key='password'")).rows.length, 1, 'and is kept on restore');
});

test('a bad backup changes nothing', async () => {
	const old = await words();
	for (const body of [{}, { app: 'kotobako', format: 1, tables: { decks: [], cards: [{ id: {} }] } }, { app: 'kotobako', format: 99, tables: { decks: [], cards: [] } }]) {
		assert.equal((await call('backup', 'POST', { body })).status, 400);
	}
	assert.deepEqual(await words(), old);
});

test('deleted decks can be restored, or removed for good', async () => {
	const { body: extra } = await call('decks', 'POST', { body: { name: 'Extra' } });
	await call('import', 'POST', { body: { words: '昼食', deck_id: extra.id } });
	const listed = async () => (await call('decks', 'GET')).body.some((d) => d.id === extra.id);
	assert.equal((await call('decks/trash', 'DELETE', { query: { id: extra.id } })).status, 404, 'only from the trash');
	await call('decks', 'DELETE', { query: { id: extra.id } });
	assert.equal(await listed(), false);
	await call('decks/trash', 'POST', { body: { id: extra.id } });
	assert.equal(await listed(), true);
	assert.deepEqual(await words(extra.id), ['昼食']);
	await call('decks', 'DELETE', { query: { id: extra.id } });
	await call('decks/trash', 'DELETE', { query: { id: extra.id } });
	assert.deepEqual(await words(extra.id), []);
});

test('Anki export reads back unchanged', () => {
	const cards = [{ word: '猫', reading: 'ねこ', meaning: '1. cat\n2. "kitty" <b>', translation: 'cat & co', examples: ['猫がいる。\nThere is a cat.', '# tag'] }];
	const parsed = anki.parseAnki(anki.toAnki(cards));
	assert.deepEqual(parsed.guess, ['word', 'reading', 'meaning', 'translation', 'example', 'notes']);
	assert.deepEqual(anki.toCards(parsed, parsed.guess), [{ word: '猫', reading: 'ねこ', meaning: cards[0].meaning, translation: 'cat & co', example: cards[0].examples.join('\n\n') }]);
});

test('reads other Anki files', () => {
	const file = '#separator:tab\n#html:true\n#tags column:4\n食[た]べる\t[sound:a.mp3]<div>to eat</div>\t"a ""b"""\tverb\n';
	const parsed = anki.parseAnki(file);
	assert.deepEqual(parsed.rows, [['食[た]べる', 'to eat', 'a "b"']]);
	assert.deepEqual(anki.toCards(parsed, ['word', 'meaning', '']), [{ word: '食べる', meaning: 'to eat', reading: 'たべる' }]);
	assert.deepEqual(anki.parseAnki('猫,ねこ,cat\n犬,いぬ,dog').guess, ['word', 'reading', 'meaning']);
});

test('Anki import fills gaps from the dictionary and skips duplicates', async () => {
	const { body } = await call('anki', 'POST', { body: { deck_id: deck, cards: [{ word: '図書館' }, { word: '猫', meaning: 'x' }, { word: 'ほげ', meaning: 'nonsense' }] } });
	assert.deepEqual(body, { added: 2, skipped: 1 });
	const cards = (await call('cards', 'GET', { query: { deck_id: deck } })).body;
	assert.equal(cards.find((c) => c.word === '図書館').meaning, 'library');
	assert.equal(cards.find((c) => c.word === 'ほげ').meaning, 'nonsense');
});

test('deleted cards go to a trash and come back with their schedule', async () => {
	const card = (await call('cards', 'GET', { query: { deck_id: deck } })).body.find((c) => c.word === '食べる');
	await call('cards/[id]', 'POST', { params: { id: card.id }, query: { action: 'review' }, body: { quality: 5 } });
	const before = (await call('cards', 'GET', { query: { deck_id: deck } })).body.find((c) => c.id === card.id);
	assert.equal((await call('cards', 'DELETE', { query: { id: card.id } })).status, 200);
	assert.ok(!(await words()).includes('食べる'));
	const { body: backup } = await call('backup', 'GET');
	assert.equal((await call('backup', 'POST', { body: backup })).status, 200, 'the trash survives a backup');
	assert.deepEqual((await call('cards/trash', 'GET')).body.map((c) => [c.word, c.deck]), [['食べる', 'My Words']]);

	await call('import', 'POST', { body: { words: '食べる', deck_id: deck } });
	assert.equal((await call('cards/trash', 'POST', { body: { id: card.id } })).status, 409, 'not next to a newer copy');
	const twin = (await call('cards', 'GET', { query: { deck_id: deck } })).body.find((c) => c.word === '食べる');
	await call('cards', 'DELETE', { query: { id: twin.id } });
	assert.equal((await call('cards/trash', 'POST', { body: { id: card.id } })).status, 200);
	assert.deepEqual((await call('cards', 'GET', { query: { deck_id: deck } })).body.find((c) => c.id === card.id), before);
	await call('cards/trash', 'DELETE');
	assert.deepEqual((await call('cards/trash', 'GET')).body, []);
	assert.ok((await words()).includes('食べる'));
});

test('word lists keep phrases together', async () => {
	await installFrench();
	const { splitWords } = await load('/src/lib/server/lookup.ts');
	assert.deepEqual(await splitWords('Au revoir maison chat\npomme de terre, pomme', 'French'), ['Au revoir', 'maison', 'chat', 'pomme de terre', 'pomme']);
	assert.deepEqual(await splitWords('猫　犬、鳥\n魚', 'Japanese'), ['猫', '犬', '鳥', '魚']);
	assert.equal((await call('dictionary', 'GET', { query: { word: 'au revoir', lang: 'French' } })).body.translation, 'goodbye');
	assert.equal((await call('dictionary', 'GET', { query: { word: 'to see again', lang: 'French' } })).body.matches[0].word, 'revoir', 'English phrases still work');
});

test('notes stay with a card through the trash, an Anki file and a backup', async () => {
	const id = (await call('decks', 'POST', { body: { name: 'Notes', language: 'Japanese' } })).body.id;
	const cards = async (deck_id = id) => (await call('cards', 'GET', { query: { deck_id } })).body;
	await call('import', 'POST', { body: { words: '猫 食べる', deck_id: id } });
	const cat = (await cards()).find((c) => c.word === '猫');
	const note = 'Looks like 描く\n"cat" & <paw>';
	assert.equal((await call('cards/[id]', 'PATCH', { params: { id: cat.id }, body: { notes: note } })).status, 200);
	assert.equal((await call('cards/[id]', 'PATCH', { params: { id: cat.id }, body: { notes: 5 } })).status, 400);
	const noteOf = async (deck_id) => (await cards(deck_id)).find((c) => c.word === '猫').notes;

	await call('cards', 'DELETE', { query: { id: cat.id } });
	await call('cards/trash', 'POST', { body: { id: cat.id } });
	assert.equal(await noteOf(), note);

	const parsed = anki.parseAnki((await call('anki', 'GET', { query: { deck_id: id } })).body);
	assert.equal(parsed.guess.at(-1), 'notes');
	const copy = (await call('decks', 'POST', { body: { name: 'Notes copy', language: 'Japanese' } })).body.id;
	await call('anki', 'POST', { body: { deck_id: copy, cards: anki.toCards(parsed, parsed.guess) } });
	assert.equal(await noteOf(copy), note);
	assert.equal((await cards(copy)).find((c) => c.word === '食べる').notes, null);

	const { exportAll, restoreAll } = await load('/src/lib/server/backup.ts');
	const backup = JSON.parse(JSON.stringify(await exportAll()));
	await call('cards/[id]', 'PATCH', { params: { id: cat.id }, body: { notes: '' } });
	await restoreAll(backup);
	assert.equal(await noteOf(), note);
	for (const c of backup.tables.cards) delete c.notes;
	await restoreAll(backup);
	assert.equal(await noteOf(), null, 'a backup from before notes still opens');
});
