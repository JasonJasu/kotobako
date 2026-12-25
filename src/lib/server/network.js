// Where other devices on the home network can open Kotobako. Plain JavaScript, because scripts/start.mjs uses it too.
import { createSocket } from "node:dgram";
import { networkInterfaces } from "node:os";

const PRIVATE = /^(192\.168|10|172\.(1[6-9]|2\d|3[01]))\./;

// The address used to reach the rest of the network. "Connecting" only asks the system for its route; nothing is sent.
/** @returns {Promise<string | null>} */
const mainAddress = () => new Promise((resolve) => {
  const socket = createSocket("udp4");
  /** @param {string | null} answer */
  const done = (answer) => { socket.close(); resolve(answer); };
  socket.once("error", () => done(null));
  socket.connect(9, "192.0.2.1", () => done(socket.address().address));
});

// The likeliest one first. Virtual machines and VPNs add others that a phone can't reach.
/** @returns {Promise<string[]>} */
export async function networkAddresses() {
  const all = Object.values(networkInterfaces()).flatMap((list) => list ?? []).filter((a) => a.family === "IPv4" && !a.internal && PRIVATE.test(a.address)).map((a) => a.address);
  const main = await mainAddress();
  return main && all.includes(main) ? [main, ...all.filter((a) => a !== main)] : all;
}
