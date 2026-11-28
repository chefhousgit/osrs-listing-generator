// Accounts page: every listed account with its login (from the folder's .txt), a live 2FA code,
// and its latest hiscores snapshot. Data from /tracker/accounts (tracker.js on the server), which
// only answers on the PC running the app.

(function () {
  const $ = (id) => document.getElementById(id);
  const num = (n) => (n == null ? '-' : Number(n).toLocaleString('en-US'));
  let accounts = [];
  let selected = null; // folder name of the account shown in the detail panel
  let showSecrets = false;
  let busy = false;
  // Hiscores lookups (Refresh all, the stats columns, the skills panel) are switched off until
  // lookups can go through proxies. Set to true to bring them back; the server side is still there.
  const HISCORES = false;

  function el(tag, cls, text) {
    const e = document.createElement(tag);
    if (cls) e.className = cls;
    if (text != null) e.textContent = text;
    return e;
  }

  function status(kind, text) {
    const s = $('accStatus');
    s.className = 'status-box ' + kind;
    s.textContent = text;
    s.classList.toggle('hidden', !text);
  }

  async function api(url, method) {
    const res = await fetch(url, { method: method || 'GET' });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) throw Object.assign(new Error(data.error || `Request failed (${res.status})`), { status: res.status });
    return data;
  }

  function ago(iso) {
    if (!iso) return 'never';
    const mins = Math.floor((Date.now() - new Date(iso).getTime()) / 60000);
    if (mins < 1) return 'just now';
    if (mins < 60) return mins + 'm ago';
    if (mins < 1440) return Math.floor(mins / 60) + 'h ago';
    return Math.floor(mins / 1440) + 'd ago';
  }

  function copyButton(getText) {
    const b = el('button', 'acc-copy', 'copy');
    b.type = 'button';
    b.addEventListener('click', async (e) => {
      e.stopPropagation();
      try {
        await navigator.clipboard.writeText(await getText());
        b.textContent = 'copied';
      } catch (err) {
        b.textContent = 'failed';
      }
      setTimeout(() => { b.textContent = 'copy'; }, 1200);
    });
    return b;
  }

  // A value with a copy button; hidden as dots unless "Show passwords" is on.
  function secretCell(value, secret) {
    const td = el('td');
    if (!value) {
      td.appendChild(el('span', 'acc-dim', '-'));
      return td;
    }
    td.appendChild(el('span', 'acc-mono', secret && !showSecrets ? '••••••••' : value));
    td.appendChild(copyButton(() => value));
    return td;
  }

  // The email's own password (second line of the .txt). The email is shown too when it is a
  // different address than the login.
  function mailCell(a) {
    const td = secretCell(a.mailPassword, true);
    if (a.mailPassword && a.mailEmail && a.mailEmail.toLowerCase() !== (a.email || '').toLowerCase()) {
      const mail = el('div', 'acc-mail');
      mail.append(el('span', 'acc-mono', a.mailEmail), copyButton(() => a.mailEmail));
      td.prepend(mail);
    }
    return td;
  }

  function codeCell(a) {
    const td = el('td');
    if (!a.key) {
      td.appendChild(el('span', 'acc-dim', '-'));
      return td;
    }
    const code = el('span', 'acc-mono acc-code', '······');
    code.dataset.key = a.key;
    td.append(code, copyButton(() => window.totp(a.key)), el('span', 'acc-left'));
    return td;
  }

  function render() {
    const q = $('accSearch').value.trim().toLowerCase();
    const shown = accounts.filter((a) => !q || a.rsn.toLowerCase().includes(q) || (a.email || '').toLowerCase().includes(q));
    const body = $('accRows');
    body.innerHTML = '';
    for (const a of shown) {
      const s = a.latest || {};
      const tr = el('tr', (HISCORES ? 'acc-row' : '') + (a.folder === selected ? ' selected' : ''));
      tr.title = a.folder;
      const name = el('td', 'acc-name', a.rsn);
      tr.append(name, secretCell(a.email, false), secretCell(a.password, true), mailCell(a), secretCell(a.key, true), codeCell(a));
      if (HISCORES) {
        tr.append(
          el('td', null, num(s.totalLevel)), el('td', null, num(s.combatLevel)), el('td', null, num(s.totalXp)),
          el('td', 'acc-dim', ago(s.checkedAt))
        );
        tr.addEventListener('click', () => {
          selected = selected === a.folder ? null : a.folder;
          render();
        });
      }
      body.appendChild(tr);
    }
    if (!shown.length) {
      const td = el('td', 'acc-dim', accounts.length ? 'No account matches the search.' : 'No listed accounts yet. Accounts show up here once you publish them.');
      td.colSpan = HISCORES ? 10 : 6;
      body.appendChild(el('tr')).appendChild(td);
    }
    $('accCount').textContent = accounts.length ? `${accounts.length} listed account${accounts.length === 1 ? '' : 's'}` : '';
    renderDetail();
    tick();
  }

  function renderDetail() {
    const box = $('accDetail');
    const a = accounts.find((x) => x.folder === selected);
    box.classList.toggle('hidden', !a);
    if (!a) return;
    box.innerHTML = '';
    const s = a.latest;
    const refresh = el('button', 'acc-copy', 'Refresh now');
    refresh.type = 'button';
    refresh.addEventListener('click', () => refreshOne(a));
    const sub = el('div', 'acc-detail-sub', s ? `Checked ${ago(s.checkedAt)}` : 'Not looked up yet');
    sub.appendChild(refresh);
    box.append(el('h3', null, a.rsn), sub);
    if (!s) return;

    const grid = el('div', 'acc-skills');
    const tile = (name, level, xp, rank) => {
      const t = el('div', 'acc-skill');
      t.append(
        el('div', 'acc-skill-name', name), el('div', 'acc-skill-level', num(level)),
        el('div', 'acc-skill-sub', num(xp) + ' xp'), el('div', 'acc-skill-sub', 'rank ' + (rank == null ? '-' : num(rank)))
      );
      return t;
    };
    grid.appendChild(tile('Overall', s.totalLevel, s.totalXp, s.overallRank));
    s.skills.forEach((k) => grid.appendChild(tile(k.name, k.level, k.xp, k.rank)));
    box.appendChild(grid);

    const acts = el('details');
    acts.appendChild(el('summary', null, `Activities & bosses (${s.activities.length} with a score)`));
    if (s.activities.length) {
      const g = el('div', 'acc-skills');
      s.activities.forEach((x) => {
        const t = el('div', 'acc-skill');
        t.append(
          el('div', 'acc-skill-name', x.name), el('div', 'acc-skill-level', num(x.score)),
          el('div', 'acc-skill-sub', 'rank ' + (x.rank == null ? '-' : num(x.rank)))
        );
        g.appendChild(t);
      });
      acts.appendChild(g);
    }
    box.appendChild(acts);
  }

  // Every second: the 6-digit codes and how long each still lasts.
  async function tick() {
    const left = 30 - (Math.floor(Date.now() / 1000) % 30);
    for (const code of document.querySelectorAll('.acc-code')) {
      try {
        code.textContent = await window.totp(code.dataset.key);
        code.parentNode.querySelector('.acc-left').textContent = left + 's';
      } catch (e) {
        code.textContent = 'bad key';
      }
    }
  }

  async function refreshOne(a) {
    if (busy) return;
    busy = true;
    status('loading', `Looking up ${a.rsn}...`);
    try {
      a.latest = (await api(`/tracker/accounts/${encodeURIComponent(a.folder)}/refresh`, 'POST')).latest;
      status('ok', `Saved a new snapshot for ${a.rsn}.`);
    } catch (err) {
      status('error', err.message);
    }
    busy = false;
    render();
  }

  // One at a time with a pause, so the hiscores don't block us. Stops if they stop answering;
  // an account that just isn't ranked is skipped.
  async function refreshAll() {
    if (busy || !accounts.length) return;
    busy = true;
    const failed = [];
    let stopped = '';
    for (let i = 0; i < accounts.length; i++) {
      const a = accounts[i];
      status('loading', `Refreshing ${i + 1} / ${accounts.length}: ${a.rsn}...`);
      try {
        a.latest = (await api(`/tracker/accounts/${encodeURIComponent(a.folder)}/refresh`, 'POST')).latest;
      } catch (err) {
        if (err.status !== 404 && err.status !== 400) {
          stopped = err.message;
          break;
        }
        failed.push(a.rsn);
      }
      render();
      if (i < accounts.length - 1) await new Promise((r) => setTimeout(r, 1000));
    }
    busy = false;
    if (stopped) status('error', `Stopped: ${stopped}`);
    else if (failed.length) status('error', `Done. Not found on the hiscores: ${failed.join(', ')}.`);
    else status('ok', 'All accounts refreshed.');
    render();
  }

  async function load() {
    status('loading', 'Loading accounts...');
    try {
      accounts = (await api('/tracker/accounts')).accounts;
      status('', '');
    } catch (err) {
      status('error', err.message);
    }
    render();
  }

  document.querySelectorAll('.acc-hiscores').forEach((e) => e.classList.toggle('hidden', !HISCORES));
  $('accSearch').addEventListener('input', render);
  $('accRefreshAll').addEventListener('click', refreshAll);
  $('accShow').addEventListener('click', () => {
    showSecrets = !showSecrets;
    $('accShow').textContent = showSecrets ? 'Hide passwords' : 'Show passwords';
    render();
  });
  setInterval(tick, 1000);
  load();
})();
