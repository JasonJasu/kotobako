// Reads the progress messages a long-running request sends back, one at a time
export async function* sse(res: Response) {
  if (!res.ok) {
    const data = await res.json().catch(() => null);
    throw new Error(data?.error ?? data?.message ?? "Something went wrong");
  }
  const reader = res.body!.getReader();
  const dec = new TextDecoder();
  let buf = "";
  while (true) {
    const { done, value } = await reader.read();
    if (done) break;
    buf += dec.decode(value, { stream: true });
    const events = buf.split("\n\n");
    buf = events.pop()!;
    for (const e of events) yield JSON.parse(e.slice(6));
  }
}
