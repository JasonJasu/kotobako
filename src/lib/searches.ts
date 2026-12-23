// Adds dictionary results to the recent searches. Losing one is no reason to bother the user.
export function rememberSearch(results: any[]) {
  const words = results.filter((r) => r?.word && !r.error)
    .map(({ word, language, reading, translation, entry_id }) => ({ word, language, reading, translation, entry_id }));
  if (words.length) {
    fetch("/api/searches", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ words }) }).catch(() => {});
  }
}
