import { json } from "@sveltejs/kit";
import { getDictDB } from "#lib/server/dict-db.ts";

// The parts file uses whole kanji to stand for parts that are hard to type: [how it looks, strokes]
const LOOKS: Record<string, [string, number]> = {
  "｜": ["｜", 1], 化: ["亻", 2], 个: ["𠆢", 2], 并: ["丷", 2], 刈: ["刂", 2], 乞: ["𠂉", 2], 込: ["⻌", 3], 尚: ["⺌", 3], 忙: ["忄", 3], 扎: ["扌", 3], 汁: ["氵", 3],
  犯: ["犭", 3], 艾: ["艹", 3], 邦: ["⻏ right", 3], 阡: ["⻖ left", 3], 老: ["耂", 4], 杰: ["灬", 4], 礼: ["礻", 4], 初: ["衤", 5], 疔: ["疒", 5], 禹: ["禸", 5], 買: ["罒", 5], 滴: ["啇", 11],
};

let all: { part: string; label: string; strokes: number }[] = [];
async function allParts() {
  if (all.length) return all;
  const { rows } = await (await getDictDB()).execute(
    `SELECT DISTINCT p.part, k.strokes, json_array_length(s.paths) paths FROM parts p LEFT JOIN kanji k ON k.literal=p.part LEFT JOIN strokes s ON s.literal=p.part AND s.pack=p.pack`,
  );
  return (all = rows.map((r) => {
    const part = String(r.part);
    const [label, strokes] = LOOKS[part] ?? [part, Number(r.strokes ?? r.paths ?? 0)];
    return { part, label, strokes };
  }).sort((a, b) => a.strokes - b.strokes || (a.part < b.part ? -1 : 1)));
}

// ?parts=汁毎 → the kanji with all of those parts, and the parts that can still narrow them down
export async function GET({ url }) {
  const parts = await allParts();
  if (!parts.length) return json({ error: "Install Stroke order + kanji parts under Dictionary → Dictionaries to search this way." }, { status: 404 });
  const chosen = [...new Set(url.searchParams.get("parts") ?? "")].filter((p) => parts.some((x) => x.part === p));
  if (!chosen.length) return json({ parts, kanji: [], possible: null, total: 0 });

  const having = `SELECT literal FROM parts WHERE part IN (${chosen.map(() => "?").join(",")}) GROUP BY literal HAVING COUNT(*)=${chosen.length}`;
  const db = await getDictDB();
  const [kanji, possible] = await db.batch([
    { sql: `SELECT literal, strokes, meanings FROM kanji WHERE literal IN (${having}) ORDER BY grade IS NULL, strokes, grade`, args: chosen },
    { sql: `SELECT DISTINCT part FROM parts WHERE literal IN (${having}) AND literal IN (SELECT literal FROM kanji)`, args: chosen },
  ], "read");
  return json({ parts, kanji: kanji.rows.slice(0, 150), total: kanji.rows.length, possible: possible.rows.map((r) => r.part) });
}
