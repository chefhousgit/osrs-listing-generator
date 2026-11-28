// Accounts page: hiscores parsing, the listed-accounts list, saving snapshots, and 2FA codes.
// Offline: a temp accounts folder and a fake fetch in place of the hiscores.

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs');
const os = require('os');
const path = require('path');

const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'osrs-tracker-test-'));
process.env.ACCOUNTS_DIR = tmp;
process.env.LISTED_DIR = '';
const listed = path.join(tmp, 'Listed');

const tracker = require('../tracker');
const { totp } = require('../public/totp');

test.after(() => fs.rmSync(tmp, { recursive: true, force: true }));

function write(file, text) {
  fs.mkdirSync(path.dirname(file), { recursive: true });
  fs.writeFileSync(file, text);
}

const SAMPLE = {
  name: 'Alpha',
  skills: [
    { id: 0, name: 'Overall', rank: -1, level: 598, xp: 46273970 },
    { id: 1, name: 'Attack', rank: -1, level: 52, xp: 130798 },
    { id: 2, name: 'Defence', rank: -1, level: 52, xp: 132764 },
    { id: 3, name: 'Strength', rank: -1, level: 59, xp: 255220 },
    { id: 4, name: 'Hitpoints', rank: -1, level: 55, xp: 179993 },
    { id: 5, name: 'Ranged', rank: -1, level: 20, xp: 4472 },
    { id: 6, name: 'Prayer', rank: -1, level: 38, xp: 32581 },
    { id: 7, name: 'Magic', rank: -1, level: 35, xp: 22588 },
    { id: 16, name: 'Herblore', rank: 1339, level: 99, xp: 45301710 },
    { id: 24, name: 'Sailing', rank: -1, level: 1, xp: -1 }
  ],
  activities: [
    { id: 0, name: 'Clue Scrolls (all)', rank: -1, score: -1 },
    { id: 30, name: 'Zulrah', rank: 5000, score: 12 }
  ]
};
const answer = (status, body) => async () => ({ status, ok: status >= 200 && status < 300, json: async () => body });

test('parseHiscoreJson: totals, combat, unranked as null, only scored activities', () => {
  const s = tracker.parseHiscoreJson(SAMPLE);
  assert.equal(s.totalLevel, 598);
  assert.equal(s.totalXp, 46273970);
  assert.equal(s.combatLevel, 67);
  assert.equal(s.skills.some((k) => k.name === 'Overall'), false);
  assert.deepEqual(s.skills.find((k) => k.name === 'Herblore'), { name: 'Herblore', level: 99, xp: 45301710, rank: 1339 });
  assert.deepEqual(s.skills.find((k) => k.name === 'Sailing'), { name: 'Sailing', level: 1, xp: 0, rank: null });
  assert.deepEqual(s.activities, [{ name: 'Zulrah', score: 12, rank: 5000 }]);
});

test('listAccounts: login from the .txt, blanks without one, saved snapshot', async () => {
  write(path.join(listed, 'Alpha - im', 'login.txt'), 'a@x.test:pa:ss:JBSWY3DPEHPK3PXP\r\n\r\nrecover@x.test:mail:pw\r\n');
  write(path.join(listed, 'Beta', 'bank.png'), '');
  const before = await tracker.listAccounts();
  assert.deepEqual(before, [
    { folder: 'Alpha - im', rsn: 'Alpha', email: 'a@x.test', password: 'pa:ss', key: 'JBSWY3DPEHPK3PXP', mailEmail: 'recover@x.test', mailPassword: 'mail:pw', latest: null },
    { folder: 'Beta', rsn: 'Beta', email: null, password: null, key: null, mailEmail: null, mailPassword: null, latest: null }
  ]);

  const latest = await tracker.refresh('Alpha - im', answer(200, SAMPLE));
  assert.equal(latest.totalLevel, 598);
  assert.equal((await tracker.listAccounts())[0].latest.checkedAt, latest.checkedAt);
});

test('listAccounts: no email login without a second line, or when it is the next account', async () => {
  write(path.join(listed, 'Gamma', 'export.txt'), 'g@x.test:pw:JBSWY3DPEHPK3PXP\nh@x.test:pw2:GEZDGNBVGY3TQOJQ\n');
  write(path.join(listed, 'Delta', 'login.txt'), 'd@x.test:pw:JBSWY3DPEHPK3PXP');
  const rows = await tracker.listAccounts();
  for (const name of ['Gamma', 'Delta']) {
    const row = rows.find((r) => r.folder === name);
    assert.equal(row.mailEmail, null);
    assert.equal(row.mailPassword, null);
  }
  fs.rmSync(path.join(listed, 'Gamma'), { recursive: true });
  fs.rmSync(path.join(listed, 'Delta'), { recursive: true });
});

test('refresh: a failed lookup keeps the saved snapshot and says why', async () => {
  const file = path.join(listed, 'Alpha - im', 'tracker.json');
  const saved = fs.readFileSync(file, 'utf8');
  await assert.rejects(tracker.refresh('Alpha - im', answer(404)), { status: 404, message: /not on the hiscores/ });
  await assert.rejects(tracker.refresh('Alpha - im', answer(503)), { status: 502, message: /unavailable/ });
  await assert.rejects(tracker.refresh('Alpha - im', async () => { throw new Error('timeout'); }), { status: 502 });
  assert.equal(fs.readFileSync(file, 'utf8'), saved);
});

test('refresh: a folder that is not an in-game name is refused without a lookup', async () => {
  write(path.join(listed, '1007 Total Level Ironman', 'login.txt'), 'b@x.test:pw:KEY');
  const neverCalled = async () => { throw new Error('should not fetch'); };
  await assert.rejects(tracker.refresh('1007 Total Level Ironman', neverCalled), { status: 400, message: /not a valid in-game name/ });
});

test('listAccounts: no accounts folder set', async () => {
  process.env.ACCOUNTS_DIR = '';
  await assert.rejects(tracker.listAccounts(), { status: 400 });
  process.env.ACCOUNTS_DIR = tmp;
});

// RFC 6238 test vectors (SHA-1, 8 digits there; the last 6 are what an authenticator shows).
test('totp: standard codes, however the secret is typed', async () => {
  const secret = 'GEZDGNBVGY3TQOJQGEZDGNBVGY3TQOJQ';
  assert.equal(await totp(secret, 59000), '287082');
  assert.equal(await totp(secret, 1111111109000), '081804');
  assert.equal(await totp('gezd gnbv gy3t qojq gezd gnbv gy3t qojq==', 59000), '287082');
  await assert.rejects(totp('not a key!', 59000), /valid secret key/);
});
