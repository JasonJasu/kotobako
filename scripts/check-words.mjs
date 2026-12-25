// Checks what look-ups show against the installed dictionaries, for the words of all levels and the most used ones:
//   npm run check:words                      all languages that are installed
//   npm run check:words -- Japanese French   only these
// It types each word in every way people do. What it finds is either fixed (see usual.ts and names.ts of the language) or,
// when it is right as it is, listed in check-words.reviewed.txt. Which meaning comes first is up to first-meanings.mjs.
import { spawn } from "node:child_process";
import { existsSync, mkdtempSync, readFileSync, rmSync } from "node:fs";
import { availableParallelism, tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const here = dirname(fileURLToPath(import.meta.url)), root = dirname(here);
const CHECKS = {
  itself: "opens another word", letters: "opens another word in small letters or with a capital", accents: "not offered without its accents",
  kana: "not offered when typed in kana", latin: "not found in Latin letters", forms: "a form of it leads nowhere",
  names: "a name that doesn't open", chosen: "the meaning chosen for it is no longer in the dictionary", old: "starts with an old or rare meaning", empty: "says only which word it belongs to", english: "not found by its English meaning",
};
// "(obsolete) To conquer"
const OLD = /^\((?!for non-)[^)]*\b(?:obsolete|archaic|dated|rare|historical)\b(?! (?:in|outside|elsewhere|everywhere))[^)]*\)/;

const MEANINGS = JSON.parse(readFileSync(join(root, "src/lib/languages/first-meanings.json"), "utf8"));
const PARTS = 6;
const [mode, ...rest] = process.argv.slice(2);
if (mode === "--one") await checkLanguage(rest[0], Number(rest[1] ?? 0), Number(rest[2] ?? 1));
else await checkAll(process.argv.slice(2));

// Each language in several parts, as many at a time as half of the processor can take
async function checkAll(wanted) {
  const reviewed = new Set(readFileSync(join(here, "check-words.reviewed.txt"), "utf8").split("\n").filter((l) => l && !l.startsWith("#")).flatMap((l) => {
    const [language, check, words] = l.split("|");
    return words.split(" ").map((w) => `${language}|${check}|${w.replaceAll("_", " ")}`);
  }));
  const run = (args) => new Promise((done) => {
    let out = "";
    const child = spawn(process.execPath, [fileURLToPath(import.meta.url), "--one", ...args], { cwd: root, stdio: ["ignore", "pipe", "inherit"] });
    child.stdout.on("data", (d) => (out += d)).setEncoding("utf8");
    child.on("close", () => { try { done(JSON.parse(out.split("\n").findLast((l) => l.startsWith("{")))); } catch { done(null); } });
  });
  const { languages } = await run(["?"]), chosen = wanted.length ? wanted : languages, parts = new Map(chosen.map((l) => [l, []]));
  const queue = chosen.flatMap((l) => Array.from({ length: PARTS }, (_, i) => [l, String(i), String(PARTS)]));
  let left = 0;
  await Promise.all(Array.from({ length: Math.max(1, Math.min(8, availableParallelism() >> 1)) }, async () => {
    for (let job; (job = queue.shift());) {
      const [language] = job, done = parts.get(language);
      done.push(await run(job));
      if (done.length === PARTS) report(language, done);
    }
  }));
  function report(language, results) {
    if (results.includes(null)) { left++; console.log(`\n${language}: the check failed`); return; }
    const all = results.flatMap((r) => r.found), found = all.filter(([check, word]) => !reviewed.has(`${language}|${check}|${word}`));
    const sum = (key) => results.reduce((n, r) => n + r[key], 0);
    left += found.length;
    console.log(`\n${language}: ${sum("words")} words, ${sum("tests")} tests, ${found.length ? `${found.length} to look at` : "all fine"}`);
    for (const [check, about] of Object.entries(CHECKS)) {
      const list = found.filter(([c]) => c === check).sort((x, y) => (x[1] < y[1] ? -1 : 1));
      if (list.length) console.log(` ${check} (${about}): ${list.length}\n${list.map(([, word, note]) => `   ${word}${note ? `  ${note}` : ""}`).join("\n")}`);
    }
  }
  console.log(left ? `\n${left} to look at` : "\nEverything is fine");
  process.exitCode = left ? 1 : 0;
}

async function checkLanguage(lang, part, parts) {
  const dir = mkdtempSync(join(tmpdir(), "kotobako-check-"));
  process.env.DB_PATH = join(dir, "kotobako.db"); // the dictionaries are only read
  process.env.VOICE_ENGINE = "";
  const { createServer } = await import("vite");
  const vite = await createServer({ root, server: { middlewareMode: true, hmr: false, ws: false, watch: null }, appType: "custom", logLevel: "error", optimizeDeps: { noDiscovery: true }, cacheDir: join(dir, "vite") });
  const load = (path) => vite.ssrLoadModule(`/src/lib/${path}`);
  const end = async (result) => { console.log(JSON.stringify(result)); await vite.close(); try { rmSync(dir, { recursive: true, force: true }); } catch { /* still open */ } process.exit(0); };
  const db = await opened((await load("server/dict-db.ts")).getDictDB);
  if (lang === "?") return end({ languages: (await db.execute("SELECT DISTINCT language FROM packs WHERE id LIKE 'wiktionary-%' OR id IN ('jmdict','cc-cedict')")).rows.map((r) => String(r.language)) });

  const { findBaseForm, lookup, searchEnglish } = await load("server/lookup.ts"), { findEntries, pointsTo } = await load("server/entries.ts"), { gradedWords } = await load("server/levels.ts");
  const { rules } = await load("languages/server.ts"), { language } = await load("languages/index.ts"), { typedAs } = await load("languages/typing.ts");
  const own = rules(lang), found = [];
  let tests = 0;
  const check = (name, word, ok, note = "") => { tests++; if (!ok) found.push([name, word, note]); };

  // The words of all levels, and those used most in sentences
  const ids = new Map((await gradedWords(lang)).map(({ word, id }) => [word, id])), leveled = new Set(ids.keys());
  const used = (await db.execute({ sql: "SELECT word FROM sentence_words WHERE language=? GROUP BY word ORDER BY COUNT(*) DESC, word LIMIT 8000", args: [lang] })).rows;
  for (const r of used) { const word = await findBaseForm(String(r.word), lang); if (word && !ids.has(word)) ids.set(word, undefined); }
  const listed = new Set(ids.keys()), words = [...ids.keys()].map((word) => ({ word })).filter((_, i) => i % parts === part);
  const entries = await findEntries(words.map((w) => w.word), lang);
  const first = (word) => JSON.parse(entries.get(word)?.[0]?.senses ?? "[]")[0] ?? "";
  // The names of the language, and the meanings that were chosen for words
  const file = `languages/${lang.toLowerCase()}/names.ts`, names = existsSync(join(root, "src/lib", file)) ? await load(file).then(({ NAMES, ALSO_WORDS }) => ({ has: (word) => NAMES.has(word) || !!ALSO_WORDS?.has(word) })) : undefined;
  if (part === 0) for (const [word, meaning] of Object.entries(MEANINGS[lang] ?? {})) {
    const at = (await findEntries([word], lang)).get(word)?.[0];
    check("chosen", word, !!at && JSON.parse(at.senses)[0].startsWith(meaning), meaning);
  }
  // Meanings as the dictionary has them: those written by hand can't be searched for
  const raw = new Map();
  for (const list of entries.values()) for (const e of list) raw.set(Number(e.id), []);
  for (const r of (await db.execute({ sql: "SELECT id, senses FROM entries WHERE id IN (SELECT value FROM json_each(?))", args: [JSON.stringify([...raw.keys()])] })).rows) raw.set(Number(r.id), JSON.parse(String(r.senses)));
  const inflected = new Map(); // the index is by form, so all are read at once
  if (!own.conjugation) for (const r of (await db.execute({ sql: "SELECT DISTINCT lemma, form FROM inflections WHERE language=? AND form<>lemma AND lemma IN (SELECT value FROM json_each(?))", args: [lang, JSON.stringify(words.map((w) => w.word))] })).rows) inflected.set(r.lemma, [...(inflected.get(r.lemma) ?? []), String(r.form)]);
  const short = (s) => (s.length > 60 ? `${s.slice(0, 58)}…` : s);

  for (const { word } of words) {
    const all = entries.get(word) ?? [];
    if (!all.length) continue;
    const ids = new Set(all.map((e) => Number(e.id))), opened = await findBaseForm(word, lang, true, true), isIt = (x) => x.word === word || x.word === opened || ids.has(Number(x.entry_id));
    if (leveled.has(word)) check("itself", word, opened === word || names?.has(opened), `→ ${opened}`);

    // Small letters and capitals. "polish" may open polish, when that is a word to learn too.
    if (language(lang).latin || /\p{Script=Cyrillic}/u.test(word)) for (const typed of new Set([word.toLowerCase(), word.charAt(0).toUpperCase() + word.slice(1)])) {
      if (typed === word) continue;
      const other = await findBaseForm(typed, lang, true, true);
      // A capital that was typed on purpose opens the name; at the start of a sentence, only words to learn give way
      check("letters", word, other === word || names?.has(other) || (other === typed && (lang === "German" || listed.has(typed) || !leveled.has(word))) || (!leveled.has(word) && other !== null) || other === opened, `${typed} → ${other}`);
    }

    // Typed as people do without the right keyboard
    for (const { kind, text } of typedAs(lang, { word, reading: all.find((e) => Number(e.id) === ids.values().next().value)?.reading ?? all[0].reading })) {
      if (kind === "latin") { const list = (await own.searchTyped?.(text, true)) ?? []; check(kind, word, list.some(isIt), `${text} → ${list.slice(0, 3).map((m) => m.word)}`); continue; }
      const d = await lookup(text, lang, 0, true), offered = d ? [d, ...d.others, ...((await own.alike?.(text, d.word)) ?? [])] : [];
      check(kind, word, offered.some(isIt), `${text} → ${d?.word ?? "nothing"}`);
    }

    // Meanings
    const original = new Set(all.flatMap((e) => raw.get(Number(e.id)) ?? []));
    const senses = all.flatMap((e) => JSON.parse(e.senses).slice(0, 8)), [start] = senses;
    const said = (await own.explain?.([start]))?.[0] ?? start;
    check("empty", word, !pointsTo(said), short(said));
    check("old", word, !OLD.test(start) || senses.slice(1).every((s) => OLD.test(s)), short(start));
    if (!language(lang).explainsItself) {
      const gloss = start.replace(/\((?:[^()]|\([^()]*\))*\)/g, " ").split(/[;,:]/).map((g) => g.trim()).find(Boolean);
      if (gloss && gloss.split(" ").length < 4) { const list = await searchEnglish(gloss, lang); check("english", word, list.length === 20 || list.some(isIt) || !original.has(start), `${gloss} → ${list.slice(0, 3).map((m) => m.word)}`); }
    }

    // Some of its forms
    const forms = own.conjugation ? ((await own.conjugation({ word, reading: all[0].reading, word_class: all[0].word_class, entry_id: all[0].id })) ?? []).flatMap((f) => [f.yes, f.no]).map((t) => (typeof t === "string" ? t : (t ?? []).map(([text]) => text).join(""))).filter(Boolean) : (inflected.get(word) ?? []);
    const step = Math.max(1, Math.floor(forms.length / 4));
    for (const form of forms.filter((_, i) => i % step === 0).slice(0, 4)) check("forms", word, !!(await findBaseForm(form, lang, true, true)), form);
  }
  return end({ words: words.length, tests, found });
}

// Another part may be opening the database at this moment
async function opened(open) {
  for (let i = 0; ; i++) try { return await open(); } catch (e) { if (i === 60 || e.code !== "SQLITE_BUSY") throw e; await new Promise((r) => setTimeout(r, 250)); }
}
