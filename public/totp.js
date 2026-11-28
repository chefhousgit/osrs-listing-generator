// 2FA codes from a secret key (standard TOTP: base32 secret, HMAC-SHA1, 30 seconds, 6 digits).
// Used by the Accounts page; also loadable in Node for the tests.

(function (root) {
  const ALPHABET = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ234567';

  // Spaces, dashes, "=" padding and lower case are all fine. Throws on anything else.
  function base32ToBytes(secret) {
    const clean = String(secret || '').toUpperCase().replace(/[\s=-]/g, '');
    if (!clean) throw new Error('No secret key');
    const out = [];
    let bits = 0;
    let value = 0;
    for (const ch of clean) {
      const i = ALPHABET.indexOf(ch);
      if (i < 0) throw new Error('Not a valid secret key');
      value = (value << 5) | i;
      bits += 5;
      if (bits >= 8) {
        bits -= 8;
        out.push((value >>> bits) & 0xff);
      }
    }
    return new Uint8Array(out);
  }

  async function totp(secret, timeMs) {
    const counter = Math.floor((timeMs == null ? Date.now() : timeMs) / 30000);
    const msg = new Uint8Array(8);
    new DataView(msg.buffer).setUint32(4, counter >>> 0);
    new DataView(msg.buffer).setUint32(0, Math.floor(counter / 2 ** 32));
    const subtle = root.crypto.subtle;
    const key = await subtle.importKey('raw', base32ToBytes(secret), { name: 'HMAC', hash: 'SHA-1' }, false, ['sign']);
    const mac = new Uint8Array(await subtle.sign('HMAC', key, msg));
    const at = mac[19] & 0xf;
    const num = ((mac[at] & 0x7f) << 24) | (mac[at + 1] << 16) | (mac[at + 2] << 8) | mac[at + 3];
    return String(num % 1000000).padStart(6, '0');
  }

  if (typeof module !== 'undefined' && module.exports) module.exports = { totp, base32ToBytes };
  else root.totp = totp;
})(typeof globalThis !== 'undefined' ? globalThis : this);
