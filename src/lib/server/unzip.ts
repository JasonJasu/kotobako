// Reads files out of a small .zip, which Node can't open by itself
import { inflateRawSync } from "node:zlib";

export function unzip(zip: Buffer, names: string[]): Buffer[] {
  // The list of files is at the end, and says where each one starts
  const end = zip.lastIndexOf("PK\x05\x06", undefined, "latin1");
  if (end < 0) throw new Error("The download isn't a zip file");
  const files = new Map<string, Buffer>();
  for (let at = zip.readUInt32LE(end + 16), left = zip.readUInt16LE(end + 10); left > 0; left--) {
    const method = zip.readUInt16LE(at + 10), size = zip.readUInt32LE(at + 20), nameLength = zip.readUInt16LE(at + 28), start = zip.readUInt32LE(at + 42);
    const name = zip.toString("utf8", at + 46, at + 46 + nameLength);
    if (names.includes(name)) {
      const from = start + 30 + zip.readUInt16LE(start + 26) + zip.readUInt16LE(start + 28), data = zip.subarray(from, from + size);
      files.set(name, method === 8 ? inflateRawSync(data) : data);
    }
    at += 46 + nameLength + zip.readUInt16LE(at + 30) + zip.readUInt16LE(at + 32);
  }
  return names.map((name) => {
    const file = files.get(name);
    if (!file) throw new Error(`The zip file has no ${name}`);
    return file;
  });
}
