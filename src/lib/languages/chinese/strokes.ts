// Stroke order from AnimCJK and Make Me a Hanzi. Each line has a character, the shape of each stroke and a line through its middle:
// {"character":"八","strokes":["M…"],"medians":[[[x,y],…],…]}, on a square of 1024 whose y goes up from below
import type { Stroke } from "#lib/server/dict-db.ts";
import type { Parser } from "#lib/server/pack-writer.ts";

const SIZE = 109; // the square that the drawings of kanji have
const point = (x: number, y: number) => `${((x * SIZE) / 1024).toFixed(1)},${(((900 - y) * SIZE) / 1024).toFixed(1)}`.replaceAll(".0", "");

export const brushStroke = (shape: string, middle: [x: number, y: number][]): Stroke => ({
  shape: shape.replace(/(-?[\d.]+)[ ,]+(-?[\d.]+)/g, (_, x, y) => point(Number(x), Number(y))),
  line: `M${middle.map(([x, y]) => point(x, y)).join("L")}`,
});

export const strokeOrder: Parser = (line, w) => {
  if (!line.startsWith("{")) return;
  const { character, strokes, medians } = JSON.parse(line);
  w.drawing = { literal: character, paths: strokes.map((shape: string, i: number) => brushStroke(shape, medians[i])) };
  w.strokes();
};

// The characters that simplified Chinese uses are those of the standard GB2312: two bytes each, from B0A1 to F7FE
const bytes = Array.from({ length: 72 * 94 }, (_, i) => [0xb0 + Math.floor(i / 94), 0xa1 + (i % 94)]).flat();
const SIMPLIFIED = new Set(new TextDecoder("gbk").decode(new Uint8Array(bytes)));

// A file with characters as they are written in Taiwan, for those that only traditional Chinese has
export const traditionalStrokes: Parser = (line, w) => {
  if (!SIMPLIFIED.has(line.match(/^\{"character":"(.)"/u)?.[1] ?? "")) strokeOrder(line, w);
};
