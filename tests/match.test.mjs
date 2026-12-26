import assert from 'node:assert/strict';
import { after, before, test } from 'node:test';
import { cleanup, load } from './setup.mjs';

let match;
before(async () => { match = await load('/src/lib/match.ts'); });
after(cleanup);
const card = (id, translation, values = {}) => ({ id, word: id, translation, last_quality: -1, ease_factor: 2.5, ...values });
const many = (n, name, values) => Array.from({ length: n }, (_, i) => card(name + i, `${name} meaning ${i}`, values));

test('a round never has two right answers', () => {
	const cards = [card('故郷', 'hometown; birthplace'), card('ふるさと', 'birthplace; hometown'), card('辛い', 'spicy'), card('辛い2', 'painful', { word: '辛い' }), card('猫', 'Cat (animal)'), card('ねこ', 'cat')];
	for (let i = 0; i < 50; i++) assert.equal(match.pickRound(cards).length, 3);
});

test('cards without a meaning are left out, and the long one stands in for the short one', () => {
	const cards = [card('a', ''), card('b', null, { meaning: 'to eat\nto live on' }), card('c', null)];
	assert.deepEqual(match.pickRound(cards).map((c) => c.id), ['b']);
	assert.equal(match.gloss(cards[1]), 'to eat');
});

test('studied cards come before new ones, and the harder ones before the easy', () => {
	const hard = many(12, 'hard', { last_quality: 1, ease_factor: 1.5 }), easy = many(12, 'easy', { last_quality: 5, ease_factor: 2.8 }), fresh = many(20, 'new');
	for (let i = 0; i < 20; i++) assert.ok(match.pickRound([...fresh, ...easy, ...hard]).every((c) => c.id.startsWith('hard')));
	const filled = match.pickRound([...fresh, ...hard.slice(0, 2)]);
	assert.equal(filled.length, match.PAIRS);
	assert.equal(filled.filter((c) => c.id.startsWith('hard')).length, 2);
});

test('wrong pairs add to the time', () => {
	assert.equal(match.score(12_340, 0), 12.3);
	assert.equal(match.score(12_340, 2), 12.3 + 2 * match.PENALTY);
});
