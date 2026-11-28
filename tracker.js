// Accounts page: every listed account (folder in LISTED_DIR) with the login from its .txt file
// and its latest hiscores snapshot, kept as tracker.json inside the folder so it moves with it.
// Nothing here logs file contents.

const folders = require('./folders');

const HISCORES_URL = 'https://secure.runescape.com/m=hiscore_oldschool/index_lite.json';

function computeCombatLevel(levelByName) {
  const atk = levelByName.Attack || 1;
  const str = levelByName.Strength || 1;
  const def = levelByName.Defence || 1;
  const hp = levelByName.Hitpoints || 10;
  const pray = levelByName.Prayer || 1;
  const ranged = levelByName.Ranged || 1;
  const magic = levelByName.Magic || 1;
  const base = 0.25 * (def + hp + Math.floor(pray / 2));
  const melee = 0.325 * (atk + str);
  const range = 0.325 * (Math.floor(ranged / 2) + ranged);
  const mage = 0.325 * (Math.floor(magic / 2) + magic);
  return Math.floor(base + Math.max(melee, range, mage));
}

const ranked = (n) => (Number.isFinite(n) && n >= 0 ? n : null);

// The hiscores' JSON ({ skills: [{name, rank, level, xp}], activities: [{name, rank, score}] },
// -1 = unranked) as a snapshot. Activities and bosses without a score are left out.
function parseHiscoreJson(json) {
  const all = (json.skills || []).map((s) => ({ name: s.name, level: s.level, xp: ranked(s.xp) || 0, rank: ranked(s.rank) }));
  const overall = all.find((s) => s.name === 'Overall') || {};
  const skills = all.filter((s) => s.name !== 'Overall');
  const levels = Object.fromEntries(skills.map((s) => [s.name, s.level]));
  return {
    totalLevel: overall.level || null,
    totalXp: overall.xp || 0,
    overallRank: overall.rank || null,
    combatLevel: computeCombatLevel(levels),
    skills,
    activities: (json.activities || []).filter((a) => a.score > 0).map((a) => ({ name: a.name, score: a.score, rank: ranked(a.rank) }))
  };
}

const fail = (status, message) => Object.assign(new Error(message), { status });

// Every account type is on the main board, so that is the only one read.
async function lookup(rsn, fetchImpl = fetch) {
  if (!/^[A-Za-z0-9 _-]{1,12}$/.test(rsn)) throw fail(400, `"${rsn}" is not a valid in-game name (the folder name must start with the RSN).`);
  let res;
  try {
    res = await fetchImpl(`${HISCORES_URL}?player=${encodeURIComponent(rsn)}`, {
      headers: { 'User-Agent': 'osrs-listing-generator/1.0' },
      signal: AbortSignal.timeout(10000)
    });
  } catch (e) {
    throw fail(502, 'The hiscores did not answer. Try again in a minute.');
  }
  if (res.status === 404) throw fail(404, `"${rsn}" is not on the hiscores (check the name, or the account is unranked).`);
  if (!res.ok) throw fail(502, `The hiscores are unavailable right now (${res.status}). Try again in a minute.`);
  let json;
  try {
    json = await res.json();
  } catch (e) {
    throw fail(502, 'The hiscores sent an unreadable answer. Try again in a minute.');
  }
  return { ...parseHiscoreJson(json), checkedAt: new Date().toISOString() };
}

async function listAccounts() {
  if (!folders.isConfigured()) throw fail(400, 'Set the accounts folder in Settings first.');
  const listed = await folders.listedFolders();
  const rows = await Promise.all(listed.map(async (f) => {
    const login = await folders.readListedOrSoldLogin('listed', f.name).catch(() => null);
    const mail = await folders.readListedEmailLogin(f.name).catch(() => null);
    return {
      folder: f.name,
      rsn: f.rsn,
      email: login ? login.email : null,
      password: login ? login.password : null,
      key: login ? login.key : null,
      // The email's own login (second line of the .txt), when its password differs from the game's.
      mailEmail: mail ? mail.email : null,
      mailPassword: mail ? mail.password : null,
      latest: await folders.readTracker(f.name).catch(() => null)
    };
  }));
  return rows.sort((a, b) => a.rsn.localeCompare(b.rsn));
}

// Look the account up and save the snapshot. A failed lookup leaves the saved one alone.
async function refresh(folder, fetchImpl = fetch) {
  const listed = (await folders.listedFolders()).find((f) => f.name === folder);
  if (!listed) throw fail(404, `"${folder}" is no longer in the listed folder. Reload the page.`);
  const latest = await lookup(listed.rsn, fetchImpl);
  await folders.writeTracker(folder, latest);
  return latest;
}

module.exports = { computeCombatLevel, parseHiscoreJson, lookup, listAccounts, refresh };
