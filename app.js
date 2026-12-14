import { createClient } from 'https://esm.sh/@supabase/supabase-js@2';

/* ------------------------------------------------------------------ */
/*  Config                                                             */
/* ------------------------------------------------------------------ */
const C = window.BUCKET_CONFIG || {};

const CATS = (Array.isArray(C.CATEGORIES) && C.CATEGORIES.length)
  ? C.CATEGORIES
  : ['Travel', 'Food', 'Adventure', 'Learning', 'Cute / Date ideas', 'Wildcard'];

const NAME_1 = C.NAME_1 || 'Name 1';
const NAME_2 = C.NAME_2 || 'Name 2';

const isConfigured =
  typeof C.SUPABASE_URL === 'string' && !/YOUR-PROJECT/i.test(C.SUPABASE_URL) &&
  typeof C.SUPABASE_ANON_KEY === 'string' && !/YOUR-ANON/i.test(C.SUPABASE_ANON_KEY);

let supabase = null;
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
  boot();
}

function boot() {
  supabase = createClient(C.SUPABASE_URL, C.SUPABASE_ANON_KEY);
  $('gate').classList.add('hidden');
  $('setup').classList.add('hidden');
  $('app').classList.remove('hidden');
  setupShell();
  bindEvents();
  subscribeRealtime();
  loadItems();
}

function renderSetup() {
  $('setup').classList.remove('hidden');
  $('gate').classList.add('hidden');
  $('app').classList.add('hidden');
}

function renderGate() {
  $('setup').classList.add('hidden');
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

  // Gentle polling fallback in case realtime isn't enabled.
  setInterval(loadItems, 30000);
}

function subscribeRealtime() {
  try {
    supabase
      .channel('bucket-list-rt')
      .on('postgres_changes', { event: '*', schema: 'public', table: 'bucket_items' }, () => loadItems())
      .subscribe();
  } catch (err) {
    console.warn('Realtime unavailable, using refresh fallback.', err);
  }
}

/* ------------------------------------------------------------------ */
/*  Data                                                               */
/* ------------------------------------------------------------------ */
async function loadItems() {
  if (!supabase) return;
  const { data, error } = await supabase
    .from('bucket_items')
    .select('*')
    .order('created_at', { ascending: false });
  if (error) { toast('Could not load: ' + error.message); return; }
  items = data || [];
  render();
}

async function persist(payload) {
  const res = editingId
    ? await supabase.from('bucket_items').update(payload).eq('id', editingId)
    : await supabase.from('bucket_items').insert(payload);
  if (res.error) { toast('Save failed: ' + res.error.message); return false; }
  return true;
}

async function toggleDone(it) {
  const done = it.status !== 'done';
  const patch = done
    ? { status: 'done', completed_at: new Date().toISOString() }
    : { status: 'open', completed_at: null };
  const { error } = await supabase.from('bucket_items').update(patch).eq('id', it.id);
  if (error) { toast('Could not update: ' + error.message); return; }
  if (done) confetti();
  await loadItems();
}

async function removeItem(id) {
  if (!window.confirm('Delete this item?')) return;
  const { error } = await supabase.from('bucket_items').delete().eq('id', id);
  if (error) toast('Could not delete: ' + error.message);
  await loadItems();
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
  $('fWho').value = localStorage.getItem('bl_who') || 'Both';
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
  const payload = {
    title,
    category: $('fCategory').value,
    added_by: $('fWho').value,
    note: $('fNote').value.trim() || null,
  };
  if (!editingId) payload.status = 'open';
  localStorage.setItem('bl_who', $('fWho').value);
  const ok = await persist(payload);
  if (ok) { closeModal(); await loadItems(); }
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
