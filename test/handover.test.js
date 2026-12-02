// Buyer handover message (public/handover.js, a browser script): the 2FA secret key goes on its line,
// except for accounts listed with email 2FA, whose message has no key and no OTP instructions.

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs');
const path = require('path');
const vm = require('vm');

const window = {};
vm.runInNewContext(fs.readFileSync(path.join(__dirname, '../public/handover.js'), 'utf8'), { window });

test('handover: Jagex message gets the RSN and the secret key', () => {
  const text = window.buildHandover('Zezima', 'ABCDEFGHIJKLMNOP', 'jagex');
  assert.match(text, /^RSN: Zezima$/m);
  assert.match(text, /^2FA Secret Key: ABCDEFGHIJKLMNOP$/m);
  assert.match(text, /OTP Generator/);
});

test('handover: listings from before the login method was saved still get the key', () => {
  assert.match(window.buildHandover('Zezima', 'ABCDEFGHIJKLMNOP'), /^2FA Secret Key: ABCDEFGHIJKLMNOP$/m);
});

test('handover: email 2FA leaves out the key and the OTP instructions, even when the .txt has a key', () => {
  const text = window.buildHandover('Zezima', 'ABCDEFGHIJKLMNOP', 'email2fa');
  assert.match(text, /^RSN: Zezima$/m);
  assert.match(text, /^2FA: by email/m);
  assert.doesNotMatch(text, /Secret Key|ABCDEFGHIJKLMNOP|OTP/);
  assert.match(text, /Thank you!$/);
});
