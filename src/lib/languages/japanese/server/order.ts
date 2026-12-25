// Words that sound the same, typed in kana: きのう is 昨日 before 機能
import type { Arranged } from "../../server";
import { usualFirst } from "../../shared";
import { USUAL_MEANING } from "./usual";

// How likely each is meant. The dictionary's rank says whether a word is usually written in kana (below 5) or in kanji (5 to 6),
// and how often it is in newspapers; other spellings and rare words come from 10 on. Its JLPT level says how early it is learnt.
function points({ rank, jlpt, word_class }: Arranged): number {
  const level = Number(jlpt ?? 0), often = rank < 5 ? -rank : 6 - rank;
  if (rank >= 10) return -rank;
  // か, から and は are particles before they are 課, 空 and 歯
  if (word_class === "other" && (often >= 0.5 || (rank < 5 && level))) return 100;
  if (rank >= 5) return level || often / 10;
  if (word_class === "other") return 2;
  return level ? level + 2.5 : 2.4 + 5.5 * often;
}

export function arrange<T extends Arranged>(form: string, entries: T[]): T[] {
  const all = byLikelihood(form, entries);
  return usualFirst(USUAL_MEANING, form, all) ?? all;
}

function byLikelihood<T extends Arranged>(form: string, entries: T[]): T[] {
  if (entries.length < 2 || !/^[\u3041-\u309Fー]+$/.test(form)) return entries;
  // Those written in kana stay in their order: あの is "that" before "um"
  const read = entries.filter((e) => e.reading === form), kana = Math.max(...read.filter((e) => e.rank < 5).map(points));
  const place = new Map(entries.map((e) => [e, e.reading !== form ? -e.rank : e.rank < 5 ? kana : points(e)]));
  return entries.map((e, i) => ({ e, i })).sort((a, b) => place.get(b.e)! - place.get(a.e)! || a.i - b.i).map(({ e }) => e);
}
