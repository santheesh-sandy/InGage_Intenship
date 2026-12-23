const PER_PAGE = 25;
const KEYS = ['type', 'q', 'field', 'city', 'pay', 'sort'];
const TYPES = ['', 'Internship', 'Fresher job', 'Apprenticeship', 'saved'];
const state = { shown: PER_PAGE };
let items = [];

function matches(j, skipType) {
  if (!skipType && state.type) {
    if (state.type === 'saved' ? !saved.ids.has(j.id) : j.type !== state.type) return false;
  }
  if (state.field && j.field !== state.field) return false;
  if (state.city && !j.cities.includes(state.city)) return false;
  if (state.pay === 'paid' ? /unpaid/i.test(j.pay) : state.pay && j.monthly < Number(state.pay)) return false;
  const text = `${j.role} ${j.org} ${j.place} ${j.cities.join(' ')} ${j.field} ${j.type}`.toLowerCase();
  return state.q.toLowerCase().split(/\s+/).every(w => text.includes(w));
}

const detail = j => (j.open ? 2 : 0) + (j.monthly ? 2 : 0) + (j.closes ? 1 : 0) - (/unpaid/i.test(j.pay) ? 2 : 0);
const SORTS = {
  '': (a, b) => detail(b) - detail(a),
  deadline: (a, b) => (a.closes || 9e15) - (b.closes || 9e15),
  pay: (a, b) => b.monthly - a.monthly,
  company: (a, b) => a.org.localeCompare(b.org),
};

function render() {
  const list = items.filter(j => matches(j)).sort(SORTS[state.sort] || SORTS['']);
  $('rows').innerHTML = list.slice(0, state.shown).map(rowHtml).join('') || `<li class="empty">${
    state.type === 'saved' && !saved.ids.size ? 'You haven’t saved anything yet. Press Save on an opening to keep it here on this device.'
      : state.type === 'saved' ? 'Nothing here right now. Saved openings disappear once they close.'
        : 'Nothing matches. Try fewer words or clear the filters.'}</li>`;
  $('count').textContent = `${list.length} ${list.length === 1 ? 'opening' : 'openings'}`;
  $('more').hidden = list.length <= state.shown;
  $('clear').hidden = !(state.q || state.field || state.city || state.pay);
  const pool = items.filter(j => matches(j, true));
  document.querySelectorAll('.tabs button').forEach(b => {
    const t = b.dataset.type;
    b.setAttribute('aria-pressed', t === state.type);
    b.lastElementChild.textContent = pool.filter(j => !t || (t === 'saved' ? saved.ids.has(j.id) : j.type === t)).length;
  });
  const params = new URLSearchParams(KEYS.filter(k => state[k]).map(k => [k, state[k]]));
  try { history.replaceState(null, '', params.size ? `?${params}` : location.pathname); } catch { /* opened as a file */ }
}

function change(patch) {
  Object.assign(state, patch, { shown: PER_PAGE });
  render();
}

function fill(id, values) {
  const last = v => /^Other/.test(v);
  $(id).append(...[...new Set(values)].sort((a, b) => last(a) - last(b) || a.localeCompare(b)).map(v => new Option(v, v)));
}

start(list => {
  items = list;
  const params = new URLSearchParams(location.search);
  KEYS.forEach(k => { state[k] = (params.get(k) || '').trim(); });
  if (!TYPES.includes(state.type)) state.type = '';
  fill('field', items.map(j => j.field));
  fill('city', items.flatMap(j => j.cities));
  $('q').value = state.q;
  for (const id of ['field', 'city', 'pay', 'sort']) {
    $(id).value = state[id];
    if ($(id).selectedIndex < 0) { state[id] = ''; $(id).value = ''; }
    $(id).addEventListener('change', e => change({ [id]: e.target.value }));
  }
  $('q').addEventListener('input', e => change({ q: e.target.value.trim() }));
  $('search').addEventListener('submit', e => { e.preventDefault(); $('count').scrollIntoView({ block: 'center' }); });
  $('clear').addEventListener('click', () => {
    for (const id of ['q', 'field', 'city', 'pay']) $(id).value = '';
    change({ q: '', field: '', city: '', pay: '' });
  });
  document.querySelector('.tabs').addEventListener('click', e => {
    const b = e.target.closest('button');
    if (b) change({ type: b.dataset.type });
  });
  $('more').addEventListener('click', () => {
    const next = state.shown;
    state.shown += PER_PAGE;
    render();
    $('rows').children[next]?.querySelector('a').focus();
  });
  document.addEventListener('saved', () => {
    if (state.type === 'saved') render();
    else document.querySelector('[data-type=saved] b').textContent = items.filter(j => matches(j, true) && saved.ids.has(j.id)).length;
  });
  render();
});
