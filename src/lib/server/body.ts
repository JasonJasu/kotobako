// Reads the JSON sent with a request. Anything missing or of the wrong type gets a clear 400 instead of failing further on.
import { error } from "@sveltejs/kit";

const CHECKS = {
  text: (v: unknown) => typeof v === "string",
  number: (v: unknown) => typeof v === "number" && Number.isFinite(v),
  list: (v: unknown) => Array.isArray(v),
};
// "text?" may also be left out
type Shape = Record<string, keyof typeof CHECKS | `${keyof typeof CHECKS}?`>;

export async function readBody(request: Request, shape: Shape = {}): Promise<any> {
  const body = await request.json().catch(() => error(400, "The request isn't valid JSON"));
  if (typeof body !== "object" || body === null || Array.isArray(body)) error(400, "The request should be a JSON object");
  for (const [key, kind] of Object.entries(shape)) {
    if (kind.endsWith("?") && body[key] == null) continue;
    if (!CHECKS[kind.replace("?", "") as keyof typeof CHECKS](body[key])) error(400, `${key} is missing or not valid`);
  }
  return body;
}
