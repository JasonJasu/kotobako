import { json, error } from '@sveltejs/kit';
import { getDB } from '$lib/server/db';
import { sm2, isStruggling, difficultyToSRS } from '$lib/server/srs';
import { kanjiHint } from '$lib/server/lookup';

// Column names can't be bound as SQL parameters, so PATCH only accepts these.
const PATCHABLE = new Set([
	'deck_id', 'word', 'language', 'meaning', 'reading', 'examples', 'words', 'translation',
	'difficulty_hint', 'frequency_hint', 'word_class', 'interval', 'ease_factor', 'repetitions',
	'due_date', 'last_quality', 'is_discovery'
]);

export async function POST({ params, url, request }) {
	const db = getDB();
	const action = url.searchParams.get('action');
	const { id } = params;

	if (action === 'review') {
		const { quality } = await request.json();
		const r = await db.execute({ sql: 'SELECT * FROM cards WHERE id=?', args: [id] });
		if (!r.rows.length) throw error(404, 'Not found');
		const card = r.rows[0] as any;
		const struggling = isStruggling(card.repetitions, card.last_quality, quality);
		const updated = sm2(card, quality);
		await db.execute({
			sql: 'UPDATE cards SET interval=?,ease_factor=?,repetitions=?,due_date=?,last_quality=? WHERE id=?',
			args: [updated.interval, updated.ease_factor, updated.repetitions, updated.due_date, quality, id]
		});
		return json({ ...updated, needs_hint: struggling });
	}

	if (action === 'hint') {
		const r = await db.execute({ sql: 'SELECT word, language FROM cards WHERE id=?', args: [id] });
		if (!r.rows.length) throw error(404, 'Not found');
		const card = r.rows[0] as any;
		return json({ hint: card.language === 'Japanese' ? await kanjiHint(card.word) : null });
	}

	if (action === 'mark-forgotten') {
		const r = await db.execute({ sql: 'SELECT * FROM cards WHERE id=?', args: [id] });
		if (!r.rows.length) throw error(404, 'Not found');
		const card = r.rows[0] as any;
		const srsParams = difficultyToSRS(card.difficulty_hint);
		const due_date = Math.floor(Date.now() / 1000) + 86400;
		await db.execute({
			sql: 'UPDATE cards SET interval=1,ease_factor=?,repetitions=0,due_date=?,last_quality=0 WHERE id=?',
			args: [srsParams.ease_factor, due_date, id]
		});
		return json({ ok: true });
	}

	throw error(400, 'Unknown action');
}

export async function PATCH({ params, request }) {
	const db = getDB();
	const body = await request.json();
	const sets: string[] = []; const args: any[] = [];
	for (const [k, v] of Object.entries(body)) {
		if (!PATCHABLE.has(k)) throw error(400, 'Unknown or read-only field');
		sets.push(`${k}=?`);
		args.push(Array.isArray(v) ? JSON.stringify(v) : v);
	}
	args.push(params.id);
	if (sets.length) await db.execute({ sql: `UPDATE cards SET ${sets.join(',')} WHERE id=?`, args });
	return json({ ok: true });
}
