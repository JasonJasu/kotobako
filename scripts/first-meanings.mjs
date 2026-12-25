// Works out which meaning of a word people usually have in mind, for every word with enough example sentences:
//   npm run first-meanings                 all languages, and writes src/lib/languages/first-meanings.json
//   npm run first-meanings -- --test       compares the result with the meanings that were chosen by hand, and writes nothing
// Dictionaries often start with the oldest or the most general meaning: 肉 "flesh", tienda "tent". The translations of the
// sentences with a word show which of its meanings is meant, so that one comes first. Run it again after dictionaries have changed.
// Where the sentences mislead, the word goes into first-meanings.keep.txt.
import { spawn } from "node:child_process";
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const root = dirname(dirname(fileURLToPath(import.meta.url))), FILE = join(root, "src/lib/languages/first-meanings.json");
const LANGUAGES = ["Japanese", "Chinese", "Korean", "Indonesian", "German", "French", "Spanish", "Russian", "Ukrainian"]; // English sentences have no translation
const ENOUGH = 5; // sentences
const COMMON = new Set("the and for with from that this these those not one out into something someone somebody thing person usually also etc used very being have has had are was were his her its their them they him she you your who which what when where there here than then more most such any all may can will would should could make made get got take took put set form part way kind sort type act state quality use some own other each both about over only just".split(" "));
// Meanings that are no answer to "what does it mean": measure words, surnames and other spellings
const NO_MEANING = /classifier|counter for|surname|variant of|^(?:\([^)]*\) )*[\p{L} -]*(?:form|spelling|clipping|abbreviation|ellipsis|synonym|equivalent|plural|participle) of |^\((?:[^)]*\b(?:obsolete|archaic|dated|rare|historical|Tw|bound form|literary|slang|Internet|vulgar|derogatory|by extension|figuratively|proscribed)\b)/iu;

const stem = (w) => w.replace(/(?:ing|ed|es|s|ly|er)$/, "").slice(0, 6);
const stems = (text) => new Set((text.toLowerCase().match(/[a-z]{2,}/g) ?? []).filter((w) => w.length > 2 || /^(?:go|do|up|ox)$/.test(w)).filter((w) => !COMMON.has(w)).map(stem));

const args = process.argv.slice(2), test = args.includes("--test"), chosen = args.filter((a) => !a.startsWith("--"));
if (args[0] === "--one") await oneLanguage(args[1], args[2] === "test");
else {
  const all = {};
  await Promise.all((chosen.length ? chosen : LANGUAGES).map(async (language, i) => {
    await new Promise((r) => setTimeout(r, i * 700));
    const out = await new Promise((done) => {
      let text = "";
      const child = spawn(process.execPath, [fileURLToPath(import.meta.url), "--one", language, test ? "test" : ""], { cwd: root, stdio: ["ignore", "pipe", "inherit"] });
      child.stdout.setEncoding("utf8").on("data", (d) => (text += d));
      child.on("close", () => done(text));
    });
    const result = JSON.parse(out.split("\n").findLast((l) => l.startsWith("{")) ?? '{"note":"failed"}');
    console.log(`${language}: ${result.note}`);
    if (result.words) all[language] = result.words;
    if (test && result.wrong) console.log(result.wrong.map((w) => `   ${w}`).join("\n"));
  }));
  if (!test && !chosen.length) writeFileSync(FILE, `${JSON.stringify(Object.fromEntries(LANGUAGES.filter((l) => all[l]).map((l) => [l, all[l]])), null, "\t")}\n`);
}

async function oneLanguage(lang, testing) {
  const dir = mkdtempSync(join(tmpdir(), "kotobako-meanings-"));
  process.env.DB_PATH = join(dir, "kotobako.db");
  process.env.VOICE_ENGINE = "";
  const { createServer } = await import("vite");
  const vite = await createServer({ root, server: { middlewareMode: true, hmr: false, ws: false, watch: null }, appType: "custom", logLevel: "error", optimizeDeps: { noDiscovery: true }, cacheDir: join(dir, "vite") });
  const load = (path) => vite.ssrLoadModule(`/src/lib/${path}`);
  const { getDictDB } = await load("server/dict-db.ts"), { findBaseForm } = await load("server/lookup.ts"), { rules } = await load("languages/server.ts");
  let db;
  for (let i = 0; !db; i++) try { db = await getDictDB(); } catch (e) { if (i > 40) throw e; await new Promise((r) => setTimeout(r, 250)); }
  const byHand = (await load(`languages/${lang.toLowerCase()}/${lang === "Japanese" ? "server/usual.ts" : "usual.ts"}`).catch(() => ({}))).USUAL_MEANING ?? new Map();

  // Every sentence, and how often a word is in any of them
  const english = new Map(), often = new Map();
  for (const r of (await db.execute({ sql: "SELECT rowid id, id own, text, en FROM sentences WHERE language=? AND en<>''", args: [lang] })).rows) {
    const words = stems(String(r.en));
    english.set(Number(r.own ?? r.id), { words, text: String(r.text) });
    for (const w of words) often.set(w, (often.get(w) ?? 0) + 1);
  }
  // The sentences of each word
  const found = new Map();
  const add = (word, id) => { const list = found.get(word); if (!list) found.set(word, [id]); else if (list.length < 40 && !list.includes(id)) list.push(id); };
  const { segment, wordsIn } = rules(lang);
  if (segment) { // no list of the words in each sentence
    const ids = [...english.keys()];
    for (let i = 0; i < ids.length; i += 2000) { const part = ids.slice(i, i + 2000); (await segment(part.map((id) => english.get(id).text))).forEach((words, n) => words.forEach((w) => add(w, part[n]))); }
  } else {
    const bases = new Map();
    for (const r of (await db.execute({ sql: "SELECT word, sentence FROM sentence_words WHERE language=? ORDER BY sentence", args: [lang] })).rows) {
      const word = String(r.word);
      if (!bases.has(word)) bases.set(word, wordsIn ? word : await findBaseForm(word, lang, false));
      if (bases.get(word)) add(bases.get(word), Number(r.sentence));
    }
  }

  const keep = new Set(readFileSync(join(root, "scripts/first-meanings.keep.txt"), "utf8").split("\n").filter((l) => l.startsWith(`${lang}|`)).flatMap((l) => l.split("|")[1].trim().split(" ")));
  const words = {}, wrong = [], count = { tried: 0, same: 0, other: 0, silent: 0 };
  const all = [...found].filter(([, ids]) => ids.length >= ENOUGH).map(([word]) => word);
  const entries = new Map();
  for (const r of (await db.execute({ sql: "SELECT f.form, e.senses FROM json_each(?) j CROSS JOIN forms f ON f.language=? AND f.form=j.value CROSS JOIN entries e ON e.id=f.entry_id ORDER BY f.rank, e.id", args: [JSON.stringify(all), lang] })).rows) entries.set(r.form, [...(entries.get(r.form) ?? []), { senses: r.senses }]);
  for (const word of all) {
    const rows = entries.get(word), hand = byHand.get(word);
    if (!rows || keep.has(word) || (hand && !testing) || (testing && !hand)) continue;
    const arranged = testing ? rows : (rules(lang).arrange?.(word, rows) ?? rows); // before this file is used
    // Which of several words is written this way isn't for the sentences to say in Japanese: 空く is あく or すく
    const senses = (lang === "Japanese" ? arranged.slice(0, 1) : arranged).flatMap((e) => JSON.parse(e.senses).slice(0, 8));
    count.tried++;
    const usual = usualMeaning(senses, found.get(word).map((id) => english.get(id)).filter(Boolean).map((s) => s.words), often, english.size);
    if (testing) {
      const fits = (s) => s.startsWith(hand.start) || s.replace(/^(?:\((?:[^()]|\([^()]*\))*\) )+/, "").startsWith(hand.start);
      const right = senses.findIndex(fits), mine = usual ?? 0;
      if (!usual) count.silent++; else if (mine === right || !hand.start) count.same++; else { count.other++; wrong.push(`${word}: ${senses[0].slice(0, 40)} | by hand ${(senses[right] ?? "?").slice(0, 40)} | found ${senses[mine].slice(0, 40)}`); }
    } else if (usual) words[word] = senses[usual].slice(0, 60);
  }
  const sorted = Object.fromEntries(Object.entries(words).sort(([a], [b]) => (a < b ? -1 : 1)));
  console.log(JSON.stringify(testing ? { note: `${count.tried} chosen by hand: the same ${count.same}, another ${count.other}, undecided ${count.silent}`, wrong } : { note: `${count.tried} words with enough sentences, another meaning first for ${Object.keys(sorted).length}`, words: sorted }));
  await vite.close();
  try { rmSync(dir, { recursive: true, force: true }); } catch { /* still open */ }
  process.exit(0);
}

// The place of the meaning that the sentences are about, or null when it is the first one or isn't clear.
// A word that is in many sentences anyway, such as "time", says less than a rare one, such as "grandchild".
function usualMeaning(senses, sentences, often, total) {
  if (senses.length < 2 || sentences.length < ENOUGH) return null;
  if (!stems(senses[0].replace(/\((?:[^()]|\([^()]*\))*\)/g, " ")).size) return null; // "his, her" is in too many sentences to tell
  const strength = senses.map((s) => {
    const keys = [...stems(s.replace(/\((?:[^()]|\([^()]*\))*\)/g, " "))];
    if (!keys.length) return 0;
    const expected = 1 - keys.reduce((p, k) => p * (1 - (often.get(k) ?? 0) / total), 1);
    return sentences.filter((words) => keys.some((k) => words.has(k))).length / sentences.length - expected;
  });
  const best = senses.reduce((b, s, i) => (strength[i] > (b < 0 ? 0 : strength[b]) + 0.001 && !NO_MEANING.test(s) ? i : b), -1);
  return best > 0 && strength[best] >= 0.3 && strength[0] < 0.12 && strength[best] > strength[0] + 0.25 ? best : null;
}
