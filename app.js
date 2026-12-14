/* ============================================================
   Our Bucket List — GitHub-backed storage (no server needed)
   Data lives in data.json inside this repo; every save is a
   real commit through the GitHub Contents API.
   ============================================================ */

const C = window.BUCKET_CONFIG || {};

const CATS = (Array.isArray(C.CATEGORIES) && C.CATEGORIES.length)
  ? C.CATEGORIES
  : ['Travel', 'Food', 'Adventure', 'Learning', 'Cute / Date ideas', 'Wildcard'];

const NAME_1 = C.NAME_1 || 'Name 1';
const NAME_2 = C.NAME_2 || 'Name 2';

const isConfigured =
  typeof C.REPO_OWNER === 'string' && !!C.REPO_OWNER &&
  typeof C.REPO_NAME === 'string' && !!C.REPO_NAME;

const TOKEN_KEY = 'bl_token';
function getToken() { return C.GITHUB_TOKEN || localStorage.getItem(TOKEN_KEY) || ''; }
function clearToken() { localStorage.removeItem(TOKEN_KEY); }

const ME_KEY = 'bl_me';

const API = `https://api.github.com/repos/${C.REPO_OWNER}/${C.REPO_NAME}/contents/${C.DATA_PATH || 'data.json'}`;
const BRANCH = C.BRANCH || 'main';

let items = [];
let editingId = null;

const state = { category: 'All', who: 'All', status: 'All', sort: 'newest' };

const $ = (id) => document.getElementById(id);

/* ------------------------------------------------------------------ */
/*  Helpers                                                            */
/* ------------------------------------------------------------------ */
function esc(s) {
  return String(s ?? '').replace(/[&<>"']/g, (c) => (
    { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]
  ));
}

function fmtDate(iso) {
  if (!iso) return '';
  return new Date(iso).toLocaleDateString(undefined, { month: 'short', day: 'numeric', year: 'numeric' });
}

function genId() {
  if (window.crypto && typeof crypto.randomUUID === 'function') return crypto.randomUUID();
  return 'id-' + Date.now().toString(36) + '-' + Math.random().toString(36).slice(2, 10);
}

function b64encode(str) {
  const bytes = new TextEncoder().encode(str);
  let bin = '';
  for (let i = 0; i < bytes.length; i++) bin += String.fromCharCode(bytes[i]);
  return btoa(bin);
}

function b64decode(str) {
  const bin = atob(String(str).replace(/\s+/g, ''));
  const bytes = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
  return new TextDecoder().decode(bytes);
}

const PALETTE = ['#f6b8c1', '#f9d8a6', '#c3e6cb', '#bcd4f5', '#d7c7f0', '#f7d0e0', '#c9f0e8', '#f0d9a8'];
function catColor(cat) {
  let h = 0;
  const s = String(cat || '');
  for (let i = 0; i < s.length; i++) h = (h * 31 + s.charCodeAt(i)) >>> 0;
  return PALETTE[h % PALETTE.length];
}

let toastTimer;
function toast(msg, html = false) {
  const t = $('toast');
  if (html) t.innerHTML = msg; else t.textContent = msg;
  t.classList.remove('hidden');
  t.classList.add('show');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => {
    t.classList.remove('show');
    t.classList.add('hidden');
  }, 2800);
}

/* ------------------------------------------------------------------ */
/*  Boot                                                               */
/* ------------------------------------------------------------------ */
function init() {
  if (!isConfigured) { renderSetup(); return; }
  if (C.PASSPHRASE && localStorage.getItem('bl_pass') !== C.PASSPHRASE) { renderGate(); return; }
  if (!getToken()) { renderToken(); return; }
  if (!localStorage.getItem(ME_KEY)) { renderIdentity(); return; }
  boot();
}

function boot() {
  $('gate').classList.add('hidden');
  $('setup').classList.add('hidden');
  $('token').classList.add('hidden');
  $('identity').classList.add('hidden');
  $('app').classList.remove('hidden');
  setupShell();
  bindEvents();
  loadItems();
}

function renderSetup() {
  $('setup').classList.remove('hidden');
  $('gate').classList.add('hidden');
  $('token').classList.add('hidden');
  $('identity').classList.add('hidden');
  $('app').classList.add('hidden');
}

function renderGate() {
  $('setup').classList.add('hidden');
  $('token').classList.add('hidden');
  $('identity').classList.add('hidden');
  $('app').classList.add('hidden');
  $('gate').classList.remove('hidden');
  $('gateSubmit').onclick = () => {
    if ($('gateInput').value === C.PASSPHRASE) {
      localStorage.setItem('bl_pass', C.PASSPHRASE);
      boot();
    } else {
      toast("That password didn't match. Try again.");
      $('gateInput').value = '';
    }
  };
  $('gateInput').onkeydown = (e) => { if (e.key === 'Enter') $('gateSubmit').click(); };
}

function renderToken() {
  $('setup').classList.add('hidden');
  $('gate').classList.add('hidden');
  $('identity').classList.add('hidden');
  $('app').classList.add('hidden');
  $('token').classList.remove('hidden');
  $('tokenSubmit').onclick = () => {
    const v = $('tokenInput').value.trim();
    if (/^github_pat_/.test(v)) {
      localStorage.setItem(TOKEN_KEY, v);
      $('tokenInput').value = '';
      if (!localStorage.getItem(ME_KEY)) renderIdentity(); else boot();
    } else {
      toast("That doesn't look like a GitHub access key (it should start with github_pat_).");
    }
  };
  $('tokenInput').onkeydown = (e) => { if (e.key === 'Enter') $('tokenSubmit').click(); };
}

function renderIdentity() {
  $('setup').classList.add('hidden');
  $('gate').classList.add('hidden');
  $('token').classList.add('hidden');
  $('app').classList.add('hidden');
  $('identity').classList.remove('hidden');
  $('me1').textContent = NAME_1;
  $('me2').textContent = NAME_2;
  $('me1').onclick = () => { localStorage.setItem(ME_KEY, NAME_1); boot(); };
  $('me2').onclick = () => { localStorage.setItem(ME_KEY, NAME_2); boot(); };
}

/* ------------------------------------------------------------------ */
/*  Shell & events                                                     */
/* ------------------------------------------------------------------ */
function setupShell() {
  const title = C.LIST_TITLE || 'Our Bucket List';
  document.title = title;
  $('listTitle').textContent = title;
  $('subtitle').textContent = C.SUBTITLE || `${NAME_1} & ${NAME_2}`;

  fillSelect($('filterCategory'), [['All', 'All categories'], ...CATS.map((c) => [c, c])]);
  fillSelect($('filterWho'), [['All', 'Everyone'], [NAME_1, NAME_1], [NAME_2, NAME_2], ['Both', 'Both']]);
  fillSelect($('filterStatus'), [['All', 'All'], ['open', 'Still dreaming'], ['done', 'Done']]);
  fillSelect($('sortSelect'), [['newest', 'Newest first'], ['oldest', 'Oldest first'], ['az', 'A → Z']]);

  fillSelect($('fCategory'), CATS.map((c) => [c, c]));
  fillSelect($('fWho'), [[NAME_1, NAME_1], [NAME_2, NAME_2], ['Both', 'Both']]);
}

function fillSelect(sel, pairs) {
  sel.innerHTML = pairs.map(([v, l]) => `<option value="${esc(v)}">${esc(l)}</option>`).join('');
}

function bindEvents() {
  $('filterCategory').addEventListener('change', (e) => { state.category = e.target.value; render(); });
  $('filterWho').addEventListener('change', (e) => { state.who = e.target.value; render(); });
  $('filterStatus').addEventListener('change', (e) => { state.status = e.target.value; render(); });
  $('sortSelect').addEventListener('change', (e) => { state.sort = e.target.value; render(); });

  $('fab').addEventListener('click', openAdd);
  $('surpriseBtn').addEventListener('click', surprise);
  $('cancelBtn').addEventListener('click', closeModal);
  $('pickClose').addEventListener('click', () => $('pick').classList.add('hidden'));

  $('itemForm').addEventListener('submit', submitForm);
  $('list').addEventListener('click', onListClick);

  window.addEventListener('focus', loadItems);
  document.addEventListener('visibilitychange', () => { if (!document.hidden) loadItems(); });

  // Poll for the other person's edits (GitHub storage has no push/websocket).
  setInterval(loadItems, 10000);
}

/* ------------------------------------------------------------------ */
/*  Data (GitHub Contents API)                                         */
/* ------------------------------------------------------------------ */
async function getFile() {
  const res = await fetch(`${API}?ref=${encodeURIComponent(BRANCH)}`, {
    headers: {
      Authorization: `Bearer ${getToken()}`,
      Accept: 'application/vnd.github+json',
      'X-GitHub-Api-Version': '2022-11-28'
    },
    cache: 'no-store'
  });
  if (res.status === 401) { clearToken(); renderToken(); throw new Error('Access key rejected.'); }
  if (res.status === 404) return { sha: null, data: { items: [] } };
  if (!res.ok) {
    const e = new Error('GitHub read failed (' + res.status + ')');
    e.status = res.status;
    throw e;
  }
  const j = await res.json();
  return { sha: j.sha, data: JSON.parse(b64decode(j.content)) };
}

async function putFile(data, sha) {
  const body = {
    message: 'Update bucket list',
    content: b64encode(JSON.stringify(data, null, 2)),
    branch: BRANCH
  };
  if (sha) body.sha = sha;

  const res = await fetch(API, {
    method: 'PUT',
    headers: {
      Authorization: `Bearer ${getToken()}`,
      Accept: 'application/vnd.github+json',
      'X-GitHub-Api-Version': '2022-11-28',
      'Content-Type': 'application/json'
    },
    body: JSON.stringify(body)
  });
  if (res.status === 401) { clearToken(); renderToken(); const e = new Error('Access key rejected.'); e.status = 401; throw e; }
  if (!res.ok) {
    const j = await res.json().catch(() => ({}));
    const e = new Error(j.message || 'GitHub write failed (' + res.status + ')');
    e.status = res.status;
    throw e;
  }
  return res.json();
}

// Apply a mutation to data.json; retry a few times on concurrent-edit conflicts.
async function mutate(mutator) {
  let lastErr;
  for (let attempt = 0; attempt < 5; attempt++) {
    const { sha, data } = await getFile();
    mutator(data);
    try {
      await putFile(data, sha);
      return;
    } catch (err) {
      lastErr = err;
      if (err.status === 409) {
        await new Promise((r) => setTimeout(r, 300 * (attempt + 1)));
        continue;
      }
      throw err;
    }
  }
  throw lastErr || new Error('Could not save');
}

async function save(mutator) {
  try {
    await mutate(mutator);
    await loadItems();
    return true;
  } catch (err) {
    toast('Save failed: ' + err.message);
    return false;
  }
}

async function loadItems() {
  try {
    const { data } = await getFile();
    items = data.items || [];
    render();
  } catch (err) {
    toast('Could not load: ' + err.message);
  }
}

async function toggleDone(it) {
  const done = it.status !== 'done';
  const patch = done
    ? { status: 'done', completed_at: new Date().toISOString() }
    : { status: 'open', completed_at: null };
  const ok = await save((d) => {
    const t = d.items.find((x) => x.id === it.id);
    if (t) Object.assign(t, patch);
  });
  if (ok && done) confetti();
}

async function removeItem(id) {
  if (!window.confirm('Delete this item?')) return;
  await save((d) => { d.items = d.items.filter((x) => x.id !== id); });
}

/* ------------------------------------------------------------------ */
/*  Add / edit modal                                                   */
/* ------------------------------------------------------------------ */
function openModal() { $('modal').classList.remove('hidden'); }
function closeModal() { $('modal').classList.add('hidden'); editingId = null; }

function openAdd() {
  editingId = null;
  $('modalTitle').textContent = 'Add a dream';
  $('itemForm').reset();
  $('fWho').value = localStorage.getItem(ME_KEY) || 'Both';
  openModal();
  $('fTitle').focus();
}

function openEdit(it) {
  editingId = it.id;
  $('modalTitle').textContent = 'Edit item';
  $('fTitle').value = it.title;
  $('fCategory').value = it.category;
  $('fWho').value = it.added_by;
  $('fNote').value = it.note || '';
  openModal();
  $('fTitle').focus();
}

async function submitForm(e) {
  e.preventDefault();
  const title = $('fTitle').value.trim();
  if (!title) return;
  const patch = {
    title,
    category: $('fCategory').value,
    added_by: $('fWho').value,
    note: $('fNote').value.trim() || null,
  };

  let ok;
  if (editingId) {
    ok = await save((d) => {
      const it = d.items.find((x) => x.id === editingId);
      if (it) Object.assign(it, patch);
    });
  } else {
    ok = await save((d) => {
      d.items.unshift({
        id: genId(),
        status: 'open',
        created_at: new Date().toISOString(),
        completed_at: null,
        ...patch
      });
    });
  }
  if (ok) closeModal();
}

function onListClick(e) {
  const btn = e.target.closest('[data-act]');
  if (!btn) return;
  const card = btn.closest('.card');
  const it = items.find((x) => x.id === card.dataset.id);
  if (!it) return;
  const act = btn.dataset.act;
  if (act === 'toggle') toggleDone(it);
  else if (act === 'edit') openEdit(it);
  else if (act === 'delete') removeItem(it.id);
}

/* ------------------------------------------------------------------ */
/*  Render                                                             */
/* ------------------------------------------------------------------ */
function filtered() {
  let out = items.slice();
  if (state.category !== 'All') out = out.filter((i) => i.category === state.category);
  if (state.who !== 'All') out = out.filter((i) => i.added_by === state.who);
  if (state.status === 'done') out = out.filter((i) => i.status === 'done');
  else if (state.status === 'open') out = out.filter((i) => i.status !== 'done');

  if (state.sort === 'newest') out.sort((a, b) => new Date(b.created_at) - new Date(a.created_at));
  else if (state.sort === 'oldest') out.sort((a, b) => new Date(a.created_at) - new Date(b.created_at));
  else out.sort((a, b) => String(a.title).localeCompare(String(b.title)));
  return out;
}

function render() {
  const total = items.length;
  const done = items.filter((i) => i.status === 'done').length;
  const pct = total ? Math.round((done / total) * 100) : 0;
  $('progressBar').style.width = pct + '%';
  $('progressText').textContent = total
    ? `${done} of ${total} done · ${pct}%`
    : 'No dreams yet — add the first one!';

  const list = filtered();
  $('list').innerHTML = list.map(itemCard).join('');

  const filtering = state.category !== 'All' || state.who !== 'All' || state.status !== 'All';
  $('empty').classList.toggle('hidden', list.length !== 0);
  if (!list.length) {
    $('empty').innerHTML = filtering
      ? '<div class="big">🔍</div><p>Nothing matches those filters.</p>'
      : '<div class="big">✨</div><p>Your shared bucket list is empty.<br>Tap <strong>+</strong> to add your first dream together.</p>';
  }
}

function itemCard(it) {
  const done = it.status === 'done';
  return `
  <article class="card${done ? ' done' : ''}" data-id="${esc(it.id)}">
    <button class="check${done ? ' checked' : ''}" data-act="toggle" aria-label="${done ? 'Mark as not done' : 'Mark as done'}">${done ? '✓' : ''}</button>
    <div class="card-body">
      <div class="card-top">
        <span class="cat" style="--c:${catColor(it.category)}">${esc(it.category)}</span>
        <span class="who">by ${esc(it.added_by)}</span>
      </div>
      <h3 class="title">${esc(it.title)}</h3>
      ${it.note ? `<p class="note">${esc(it.note)}</p>` : ''}
      <div class="meta">${done ? `✅ done ${fmtDate(it.completed_at)}` : `✨ added ${fmtDate(it.created_at)}`}</div>
    </div>
    <div class="card-actions">
      <button class="icon" data-act="edit" aria-label="Edit">✏️</button>
      <button class="icon" data-act="delete" aria-label="Delete">🗑️</button>
    </div>
  </article>`;
}

/* ------------------------------------------------------------------ */
/*  Extras                                                             */
/* ------------------------------------------------------------------ */
function surprise() {
  const open = filtered().filter((i) => i.status !== 'done');
  if (!open.length) { toast('Add a few dreams first! ✨'); return; }
  const pick = open[Math.floor(Math.random() * open.length)];
  $('pickTitle').textContent = '“' + pick.title + '”';
  $('pickNote').textContent = [pick.category, pick.note].filter(Boolean).join(' · ');
  $('pick').classList.remove('hidden');
}

function confetti() {
  const EMOJI = ['🎉', '✨', '💖', '🌟', '🥳', '💫'];
  for (let i = 0; i < 26; i++) {
    const s = document.createElement('span');
    s.className = 'confetti';
    s.textContent = EMOJI[Math.floor(Math.random() * EMOJI.length)];
    s.style.left = Math.random() * 100 + 'vw';
    s.style.animationDelay = Math.random() * 0.4 + 's';
    s.style.fontSize = 14 + Math.random() * 24 + 'px';
    document.body.appendChild(s);
    setTimeout(() => s.remove(), 2300);
  }
}

init();
