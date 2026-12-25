import { record } from "./activity";
import { preview } from "./preview";

// Adds dictionary results to the search history. Losing one is no reason to bother the user.
export function rememberSearch(results: any[]) {
  if (preview.on) return;
  const words = results.filter((r) => r?.word && !r.error)
    .map(({ word, language, reading, translation, entry_id }) => ({ word, language, reading, translation, entry_id }));
  const missed = results.filter((r) => r?.code === "not_found" && r.word.length <= 200);
  if (missed.length) record(...missed.map((r) => ({ kind: "missed" as const, detail: r.word, language: r.language })));
  if (words.length) {
    fetch("/api/searches", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ words }) }).catch(() => {});
  }
}
