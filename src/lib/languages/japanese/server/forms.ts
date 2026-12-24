// From a form back to its word: 買えなかった → 買う. The conjugation tables are turned around, and the dictionary says how each word changes.
import { getDictDB } from "#lib/server/dict-db.ts";
import { findEntries, firstEntry, isForm } from "#lib/server/entries.ts";
import { conjugate, type Kind } from "../conjugate";

interface Rule { base: string; kind: Kind; name: string; clear: boolean; again: boolean }

// What stands at the end of a form → what it stands for, worked out from examples of every kind. ＊ is the rest of the word.
const RULES = new Map<string, Rule[]>();
const EXAMPLES: [Kind, string][] = [
  ...[..."うくぐすつぬぶむる"].map((end): [Kind, string] => ["godan", end]), ["ichidan", "る"], ["iku", "く"], ["tou", "う"], ["honorific", "る"], ["aru", "ある"], ["aru", "有る"],
  ["suru", "する"], ["kuru", "くる"], ["kuru", "来る"], ["i", "い"], ["ii", "いい"], ["ii", "よい"], ["ii", "良い"],
];
// These are often words of their own: 池 is いけ, though it's also a command of 行く
const UNCLEAR = new Set(["Can", "Passive", "Make or let", "Command", "Let's"]);
for (const [kind, end] of EXAMPLES) for (const { name, yes, no } of conjugate("＊" + end, kind)) for (const form of [yes, no]) {
  const written = form.slice(1);
  if (!form || written === end || (kind === "aru" && form === no)) continue;
  const rule = { base: end, kind, name, clear: !UNCLEAR.has(name), again: ["Can", "Passive", "Make or let"].includes(name) && form === yes };
  const list = RULES.get(written) ?? [];
  if (!list.some((r) => r.base === end && r.kind === kind && r.clear === rule.clear)) RULES.set(written, [...list, rule]);
}

const WHOLE = new Set<Kind>(["suru", "kuru", "aru", "ii"]); // these are words without anything before them
type Step = Rule & { word: string };
const steps = (form: string): Step[] => [...form].flatMap((_, at) => (RULES.get(form.slice(at)) ?? []).filter((r) => at > 0 || WHOLE.has(r.kind)).map((r) => ({ ...r, word: form.slice(0, at) + r.base })));

export interface Found { word: string; written: string; id: number; name: string; clear: boolean; level: number; core: number }
// So common that their forms are meant even where there is a common noun: した isn't 下
const CORE = ["する", "来る", "いる", "ある", "行く", "言う", "見る"];

// The words that this can be a form of, the likeliest first
export async function wordsOf(form: string): Promise<Found[]> {
  // 買えた is a form of 買える, which isn't listed, but is one of 買う
  const direct = steps(form).map((s) => ({ ...s, far: 0 }));
  const further = direct.filter((s) => s.kind === "ichidan").flatMap((s) => steps(s.word).filter((r) => r.again).map((r) => ({ ...r, clear: false, far: 1 })));
  const all = [...direct, ...further];
  if (!all.length) return [];
  const db = await getDictDB();
  const { rows } = await db.execute({
    sql: `SELECT DISTINCT c.word, c.kind, c.reading, f.rank, e.id, e.jlpt, e.word written
          FROM conjugations c JOIN forms f ON f.language='Japanese' AND f.form=c.word AND f.rank=c.rank JOIN entries e ON e.id=f.entry_id AND e.word_class=c.word_class
          WHERE c.word IN (SELECT value FROM json_each(?)) AND c.word_class IN ('verb', 'adjective')
          AND EXISTS (SELECT 1 FROM conjugations k WHERE k.word=e.word AND k.word_class=c.word_class AND k.kind=c.kind)`, // 帰る and 変える are both かえる
    args: [JSON.stringify([...new Set(all.map((s) => s.word))])],
  });
  const listed = await findEntries(new Set(rows.map((r) => String(r.word))), "Japanese");
  const found = all.flatMap((s) => rows.filter((r) => r.word === s.word && r.kind === s.kind).map((r) => {
    const written = String(r.written), usual = Number(listed.get(s.word)?.[0].id) === Number(r.id), core = written === s.word && !usual ? -1 : Math.max(CORE.indexOf(written), usual ? CORE.indexOf(s.word) : -1);
    // いらない is of 要る, but いる on its own is 居る
    return { word: usual ? s.word : written, sound: String(r.reading), kind: s.kind, lost: !usual && written === s.word, written, id: Number(r.id), name: s.name, far: s.far, clear: s.clear, level: Number(r.jlpt ?? 0), rank: Number(r.rank), core: core < 0 ? 0 : CORE.length - core };
  }));
  // いたくない isn't of いる, but of 痛い
  const want = (f: { name: string }) => Number(f.name === "Want to");
  found.sort((a, b) => a.far - b.far || Number(b.clear) - Number(a.clear) || want(a) - want(b) || b.core - a.core || b.level - a.level || a.rank - b.rank);
  const words = found.filter((f, i, list) => list.findIndex((x) => x.id === f.id) === i);
  // 要る is usually written in kana too, so its kanji has to be looked for. CROSS JOIN keeps SQLite from starting with every form.
  for (const f of words.slice(0, 3).filter((f) => f.lost)) {
    const [kanji] = (await db.execute({
      sql: "SELECT c.word FROM conjugations c CROSS JOIN forms f ON f.language='Japanese' AND f.form=c.word WHERE c.reading=? AND c.kind=? AND c.word<>? AND f.entry_id=? ORDER BY f.rank LIMIT 1", args: [f.sound, f.kind, f.word, f.id],
    })).rows;
    if (kanji) f.word = f.written = String(kanji.word);
  }
  return words.filter((f, i, list) => list.findIndex((x) => x.word === f.word) === i);
}

// What can follow a て form: しています, たべてください
const AFTER_TE = /^(.+[てで])(?:い?(?:る|た|て|ます|ました|ません|ませんでした|ない|なかった|なくて|たら|れば)|ください|くださいませんか|しま(?:う|った|います|いました)|から|は|も)$/;
export async function beforeTe(form: string): Promise<Found | undefined> {
  const te = /^[\u3041-\u309Fー]+$/.test(form) && form.match(AFTER_TE)?.[1];
  return te ? (await wordsOf(te)).find((w) => w.name === "て form") : undefined;
}

// Whether a form in hiragana is meant rather than the word that sounds the same: しない is of する, not 市内
export async function isMeant(form: string, verb: Found): Promise<boolean> {
  if (!/^[\u3041-\u309Fー]+$/.test(form)) return false;
  const all = (await (await getDictDB()).execute({
    sql: "SELECT f.rank, e.jlpt, e.word_class FROM forms f JOIN entries e ON e.id=f.entry_id WHERE f.language='Japanese' AND f.form=? ORDER BY f.rank, e.id", args: [form],
  })).rows, [own] = all;
  // きこう is 気候 too, and not only 寄港
  const rank = Number(own.rank), level = Math.max(...all.filter((r) => Number(r.rank) < 10 || r === own).map((r) => Number(r.jlpt ?? 0))), basic = /(?:[ただてで]|ない|なかった|なくて|たら|だら|ければ)$/.test(form);
  // いこう is 行こう rather than 移行, but むこう isn't of 向く
  if (verb.name === "Let's") return rank >= 5 && own.word_class !== "verb" && (verb.core > 0 ? level <= 3 : !level && verb.level >= 4);
  if (!verb.clear || (level && verb.name.startsWith("Adverb"))) return false;
  // Usually written in kana, so likely meant: たった, みたい. But not ねた, or もって for 以て.
  if (rank < 5) return verb.level === 5 && level <= 1 && /[ただてで]$/.test(form) && !(own.word_class === "expression" && !level);
  if (level >= 3) return verb.core > 0 && verb.name !== "Want to" && basic;
  if (level) return verb.level >= 4;
  return rank >= 20 ? verb.level > 0 || verb.core > 0 : verb.level >= 4 || verb.core > 0;
}

// What else the typed form is: した is of する, and 下 has it as its reading
export async function related(typed: string, base: string) {
  const words = await wordsOf(typed), own = (await isForm(typed, "Japanese")) ? await firstEntry(typed, "Japanese") : undefined;
  if (typed === base) {
    const [entry] = own ? (await (await getDictDB()).execute({ sql: "SELECT word_class, jlpt FROM entries WHERE id=?", args: [own] })).rows : [], level = Number(entry?.jlpt ?? 0);
    if (level && entry.word_class === "verb") return { form_of: [] }; // 開ける needs no 開く
    return { form_of: words.filter((w) => w.clear || level < 3).slice(0, 2).map((w) => w.written) }; // nor 酒 a command of 咲く
  }
  const others = words.filter((w) => w.clear && w.level > 0 && w.word !== base).slice(0, 2).map((w) => w.written);
  return { ...(own && { own_entry: own }), form_of: others };
}
