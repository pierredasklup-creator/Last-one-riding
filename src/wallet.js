// Connect + sign in with a message. This file never builds, signs or sends a transaction.
import { getWallets } from '@wallet-standard/app';
import { ed25519 } from '@noble/curves/ed25519';
import { BRAND } from './brand.js';

const B58 = '123456789ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz';
export function b58(bytes) { let n = 0n, s = ''; for (const b of bytes) n = n * 256n + BigInt(b); while (n > 0n) { s = B58[Number(n % 58n)] + s; n /= 58n; } for (const b of bytes) { if (b) break; s = '1' + s; } return s; }
export const short = (a) => `${a.slice(0, 4)}…${a.slice(-4)}`;
const KNOWN = [
  { name: 'Phantom', get: () => window.phantom?.solana, site: 'https://phantom.com/download', open: (u) => `https://phantom.app/ul/browse/${u}?ref=${u}` },
  { name: 'Solflare', get: () => window.solflare, site: 'https://solflare.com/download', open: (u) => `https://solflare.com/ul/v1/browse/${u}?ref=${u}` },
  { name: 'Backpack', get: () => window.backpack, site: 'https://backpack.app/download', open: (u) => `https://backpack.app/ul/v1/browse/${u}?ref=${u}` },
];
const registry = getWallets();
export const onWallets = (fn) => registry.on('register', fn);
const isSolana = (w) => w.chains.some((c) => c.startsWith('solana:')) && 'standard:connect' in w.features && ('solana:signIn' in w.features || 'solana:signMessage' in w.features);

/** Everything the person could use, installed first. */
export function listWallets() {
  const std = registry.get().filter(isSolana).map((w) => ({ name: w.name, icon: w.icon, ready: true, std: w }));
  const url = encodeURIComponent(location.href), phone = /android|iphone|ipad/i.test(navigator.userAgent);
  for (const k of KNOWN) {
    if (std.some((w) => w.name.toLowerCase() === k.name.toLowerCase())) continue;
    const p = k.get(); std.push(p ? { name: k.name, ready: true, legacy: p } : { name: k.name, ready: false, href: phone ? k.open(url) : k.site, note: phone ? `open in ${k.name}` : 'get it' });
  }
  return std.sort((a, b) => b.ready - a.ready);
}
const nonce = () => Array.from(crypto.getRandomValues(new Uint8Array(12)), (b) => b.toString(36).padStart(2, '0')).join('').slice(0, 16);
function message(address, n, at) { return `${location.host || BRAND.name} wants you to sign in with your Solana account:\n${address}\n\n${BRAND.statement}\n\nURI: ${location.origin}\nVersion: 1\nNonce: ${n}\nIssued At: ${at}`; }
const same = (a, b) => a.length === b.length && a.every((x, i) => x === b[i]);

export async function connect(w) {
  const n = nonce(), at = new Date().toISOString(); let address, key, msg, sig;
  if (w.std) {
    const f = w.std.features;
    if (f['solana:signIn']) {
      const input = { domain: location.host, statement: BRAND.statement, uri: location.origin, version: '1', nonce: n, issuedAt: at };
      const [o] = await f['solana:signIn'].signIn(input);
      address = o.account.address; key = o.account.publicKey; msg = o.signedMessage; sig = o.signature;
      const text = new TextDecoder().decode(msg);
      if (!text.includes(n) || !text.includes(address) || !text.startsWith(location.host + ' ')) throw new Error('the wallet signed something else');
    } else {
      const { accounts } = await f['standard:connect'].connect(); const acc = accounts.find((a) => a.chains.some((c) => c.startsWith('solana:'))) ?? accounts[0];
      if (!acc) throw new Error('no account shared');
      address = acc.address; key = acc.publicKey; const want = new TextEncoder().encode(message(address, n, at));
      const [o] = await f['solana:signMessage'].signMessage({ account: acc, message: want }); msg = o.signedMessage; sig = o.signature;
      if (!same(msg, want)) throw new Error('the wallet signed something else');
    }
  } else {
    const p = w.legacy, r = await p.connect(), pk = r?.publicKey ?? p.publicKey; key = pk.toBytes(); address = pk.toString();
    msg = new TextEncoder().encode(message(address, n, at)); const o = await p.signMessage(msg, 'utf8'); sig = o.signature ?? o;
  }
  key = Uint8Array.from(key);
  if (b58(key) !== address || !ed25519.verify(Uint8Array.from(sig), Uint8Array.from(msg), key)) throw new Error('that signature did not check out');
  return { address, wallet: w.name };
}
export async function disconnect(name) { try { const w = registry.get().find((x) => x.name === name); await w?.features['standard:disconnect']?.disconnect(); await KNOWN.find((k) => k.name === name)?.get()?.disconnect?.(); } catch { /* signing out here is enough */ } }
