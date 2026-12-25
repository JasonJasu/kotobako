import assert from 'node:assert/strict';
import { after, before, test } from 'node:test';
import { cleanup, load, openDatabase } from './setup.mjs';

let auth, jar;
before(async () => { await openDatabase(); auth = await load('/src/lib/server/auth.ts'); });
after(cleanup);

const event = (address, headers = {}, cookies = new Map()) => ({
	getClientAddress: () => address,
	request: new Request('http://x/', { headers: { host: '192.168.1.5:3000', ...headers } }),
	cookies: { get: (k) => cookies.get(k), set: (k, v) => cookies.set(k, v) }
});
const phone = (cookies) => event('192.168.1.20', {}, cookies);

test('only trusts requests that really come from this computer', () => {
	const local = (address, headers) => auth.isThisComputer(event(address, headers));
	assert.equal(local('127.0.0.1', { host: 'localhost:3000' }), true);
	assert.equal(local('::1', { host: 'localhost:3000' }), true);
	assert.equal(local('192.168.1.20', { host: 'localhost:3000' }), false, 'forged host');
	assert.equal(local('127.0.0.1', { host: 'evil.example:3000' }), false, 'rebound domain');
	assert.equal(local('127.0.0.1', { host: 'localhost:3000', 'x-forwarded-for': '1.2.3.4' }), false, 'proxied');
});

test('phones stay out until a password is set and entered', async () => {
	assert.equal(await auth.isAllowed(phone()), false);
	assert.equal(await auth.logIn(phone(), ''), 'Wrong password');
	await auth.setPassword('correct horse');
	jar = new Map();
	assert.equal(await auth.isAllowed(phone(jar)), false);
	assert.equal(await auth.logIn(phone(jar), 'correct horse'), null);
	assert.equal(await auth.isAllowed(phone(jar)), true);
	assert.equal(await auth.isAllowed(phone(new Map([['kotobako_session', 'made up']]))), false);
});

test('changing the password signs other devices out', async () => {
	await auth.setPassword('something else');
	assert.equal(await auth.isAllowed(phone(jar)), false);
	assert.equal(await auth.logIn(phone(jar), 'correct horse'), 'Wrong password');
});

test('slows down password guessing', async () => {
	const guesser = () => event('192.168.1.66');
	for (let i = 0; i < 5; i++) assert.equal(await auth.logIn(guesser(), 'x' + i), 'Wrong password');
	assert.match(await auth.logIn(guesser(), 'something else'), /Too many tries/);
	assert.equal(await auth.logIn(phone(new Map()), 'something else'), null, 'other devices are unaffected');
});

test('blocks changes sent by other websites', () => {
	const from = (method, origin) => auth.isCrossSite(new Request('http://x/', { method, headers: { host: 'localhost:3000', ...(origin && { origin }) } }));
	assert.equal(from('POST', 'http://localhost:3000'), false);
	assert.equal(from('POST', 'https://evil.example'), true);
	assert.equal(from('POST', 'null'), true);
	assert.equal(from('POST'), false);
	assert.equal(from('GET', 'https://evil.example'), false);
});

test('names the address a phone can reach first', async () => {
	const { networkAddresses } = await load('/src/lib/server/network.js');
	const list = await networkAddresses();
	assert.ok(list.every((a) => /^(192\.168|10|172)\./.test(a)) && new Set(list).size === list.length);
});
