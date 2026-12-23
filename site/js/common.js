// Shared by every page. Reads the Google Sheet when a page opens, so changes to the sheet show
// up here without touching the site. The sheet must stay shared as "Anyone with the link: Viewer".
const SHEET_ID = '1zyoLl4LD04ItGSYkZo5orrUD9txcIcffRbvA4ya0EX4';
const TABS = {
  internships: { name: 'Internships', has: 'organisation' },
  freshers: { name: 'Fresher Jobs', has: 'experience' },
  active: { name: 'Active Internships', has: 'first seen', query: "select * where L = 'Open'" },
  feed: { name: 'Make Feed', has: 'apply link' },
  log: { name: 'Update Log', has: 'open now' },
};
const CACHE_MINUTES = 10;

const $ = id => document.getElementById(id);
const esc = s => String(s).replace(/[&<>"']/g, c => `&#${c.charCodeAt(0)};`);

// ---------- Saved openings (kept in this browser only) ----------

const saved = {
  ids: new Set(),
  load() { try { this.ids = new Set(JSON.parse(localStorage.getItem('saved-openings') || '[]')); } catch { /* storage is off */ } },
  toggle(id) {
    this.ids.has(id) ? this.ids.delete(id) : this.ids.add(id);
    try { localStorage.setItem('saved-openings', JSON.stringify([...this.ids])); } catch { /* storage is off */ }
  },
};
saved.load();

// ---------- Reading the sheet ----------

function parseCsv(text) {
  const rows = [];
  let row = [], cell = '', quoted = false;
  for (let i = 0; i < text.length; i++) {
    const c = text[i];
    if (quoted) {
      if (c !== '"') cell += c;
      else if (text[i + 1] === '"') { cell += '"'; i++; } else quoted = false;
    } else if (c === '"') quoted = true;
    else if (c === ',') { row.push(cell); cell = ''; }
    else if (c === '\n') { row.push(cell); rows.push(row); row = []; cell = ''; }
    else if (c !== '\r') cell += c;
  }
  if (cell || row.length) { row.push(cell); rows.push(row); }
  const head = (rows.shift() || []).map(h => h.trim().toLowerCase());
  return rows.map(r => Object.fromEntries(head.map((h, i) => [h, (r[i] || '').replace(/\s+/g, ' ').trim()])));
}

const tabUrl = (tab, format) => `https://docs.google.com/spreadsheets/d/${SHEET_ID}/gviz/tq?tqx=${format}&headers=1&sheet=${encodeURIComponent(tab.name)}`
  + (tab.query ? `&tq=${encodeURIComponent(tab.query)}` : '');

function addScript(src, onload, onerror) {
  const s = document.createElement('script');
  Object.assign(s, { src, onload, onerror });
  document.head.append(s);
}

async function loadTab(tab) {
  if (location.protocol === 'file:') return loadTabAsScript(tab);
  const res = await fetch(tabUrl(tab, 'out:csv'), { signal: AbortSignal.timeout(15000) });
  const text = await res.text();
  // Google sends the first tab if this one doesn't exist, and a web page if the sheet is private.
  if (!res.ok || !text.split('\n')[0].toLowerCase().includes(`"${tab.has}"`)) throw new Error(`Can't read "${tab.name}"`);
  return text;
}

/** Google refuses normal requests from a page opened by double-clicking, but allows a script. */
function loadTabAsScript(tab) {
  return new Promise((resolve, reject) => {
    const done = `sheet_${tab.has.replace(/\W/g, '')}`;
    const fail = () => reject(new Error(`Can't read "${tab.name}"`));
    const timer = setTimeout(fail, 15000);
    window[done] = ({ table }) => {
      clearTimeout(timer);
      if (!table || !table.cols.some(c => c.label.trim().toLowerCase() === tab.has)) { fail(); return; }
      const line = cells => cells.map(v => `"${String(v).replace(/"/g, '""')}"`).join(',');
      resolve([line(table.cols.map(c => c.label)),
        ...table.rows.map(row => line(row.c.map(c => (c ? c.f ?? c.v ?? '' : ''))))].join('\n'));
    };
    addScript(tabUrl(tab, `responseHandler:${done}`), null, () => { clearTimeout(timer); fail(); });
  });
}

const loadCopy = () => new Promise((resolve, reject) => {
  addScript('saved-copy.js', () => resolve(window.SAVED_COPY), () => reject(new Error('No saved copy')));
});

async function readSheet() {
  try {
    const kept = JSON.parse(sessionStorage.getItem('sheet'));
    if (kept && Date.now() - kept.at < CACHE_MINUTES * 60000) return kept;
  } catch { /* nothing kept */ }
  const names = Object.keys(TABS);
  const results = await Promise.allSettled(names.map(n => loadTab(TABS[n])));
  const data = { at: Date.now(), copied: [] };
  const missing = names.filter((n, i) => {
    if (results[i].status === 'fulfilled') data[n] = results[i].value;
    return results[i].status === 'rejected';
  });
  if (missing.length) {
    const copy = await loadCopy();
    missing.forEach(n => { data[n] = copy[n] || ''; });
    data.copied = missing;
    data.copyDate = copy.date;
  }
  // Don't keep a failed load, so reloading the page tries the sheet again.
  if (missing.includes('internships') || missing.includes('freshers')) return data;
  try { sessionStorage.setItem('sheet', JSON.stringify(data)); } catch { /* too big or storage is off */ }
  return data;
}

// ---------- Turning rows into openings ----------

const MONTHS = ['jan', 'feb', 'mar', 'apr', 'may', 'jun', 'jul', 'aug', 'sep', 'oct', 'nov', 'dec'];
function parseDate(text) {
  const m = /(\d{1,2})[-\s]([a-z]{3})[a-z]*[-\s](\d{4})/i.exec(text || '');
  const month = m ? MONTHS.indexOf(m[2].toLowerCase()) : -1;
  return month < 0 ? null : new Date(+m[3], month, +m[1]);
}
const today = new Date();
today.setHours(0, 0, 0, 0);
const daysTo = d => Math.round((d - today) / 864e5);
const shortDate = d => d.toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' });
const daysLeft = d => { const n = daysTo(d); return n === 0 ? 'Closes today' : n === 1 ? '1 day left' : `${n} days left`; };

// The pipeline writes these names itself. The patterns sort the tabs that are filled in by hand.
const FIELDS = [
  ['XR, AR and VR', /\b(xr|ar|vr|3d|unity)\b/i],
  ['AI and data', /\b(ai|ml|machine learning|data)\b/i],
  ['HR and recruitment', /\b(hr|human resources?|recruit\w*)\b/i],
  ['Design and media', /\bdesign and media\b/i],
  ['Finance and legal', /\bfinance and legal\b/i],
  ['Sales and marketing', /\b(business|sales|marketing)\b/i],
  ['Engineering and software', /engineer|software/i],
  ['Operations and support', /\boperations and support\b/i],
];
const fieldOf = text => (FIELDS.find(f => f[0] === text) || FIELDS.find(f => f[1].test(text)) || ['Other'])[0];

const CITIES = [
  ['Remote', /remote|virtual/i], ['Bengaluru', /bengaluru|bangalore/i], ['Hyderabad', /hyderabad/i],
  ['Chennai', /chennai/i], ['Pune', /pune/i], ['Mumbai', /mumbai|thane/i],
  ['Delhi NCR', /delhi|gurugram|gurgaon|noida|faridabad|ghaziabad/i], ['Ahmedabad', /ahmedabad/i],
  ['Kolkata', /kolkata/i], ['Kochi', /kochi/i], ['Jaipur', /jaipur/i], ['Indore', /indore/i],
  ['Lucknow', /lucknow/i], ['Coimbatore', /coimbatore/i], ['Salem', /salem/i],
];
const OTHER_CITY = 'Other or not stated';
const citiesOf = place => {
  const hits = CITIES.filter(c => c[1].test(place)).map(c => c[0]);
  return hits.length ? hits : [OTHER_CITY];
};

const known = v => (/^(|not (stated|confirmed|checked|clear).*)$/i.test(v || '') ? '' : v);
const webLink = v => (/^https?:\/\//i.test(v || '') ? v : '');
// The same job can be linked with different tracking text after the address.
const linkKey = url => url.toLowerCase().replace(/[?#].*$/, m => (/gh_jid|jobid|\/careers/i.test(m) ? m : '')).replace(/\/+$/, '');
function shortId(text) {
  let a = 0x811c9dc5, b = 0x1000193;
  for (const c of text) { a = Math.imul(a ^ c.charCodeAt(0), 16777619); b = Math.imul(b ^ c.charCodeAt(0), 2246822519); }
  return (a >>> 0).toString(36) + (b >>> 0).toString(36);
}

/** Lowest monthly rupee figure, or 0 if the listing doesn't give a clear one. */
function monthlyPay(pay) {
  const m = /(?:rs|inr)\.? ?([\d,]+)/i.exec(pay);
  const n = m ? Number(m[1].replace(/,/g, '')) : 0;
  return n < 100 ? 0 : /a year/i.test(pay) ? Math.round(n / 12) : n;
}

function toOpening(row, base) {
  const role = row.role || row.title;
  const org = row.organisation || row.company;
  const link = webLink(row.link || row['apply link']);
  if (!role || !org || !link) return null;
  const auto = 'status' in row;
  const note = auto ? `Listed on ${row.source === 'Unstop' ? 'Unstop' : 'the company’s job board'} when last checked. We haven’t contacted the employer.`
    : row['check before sharing'] || (row.title ? 'Collected automatically from the company’s job board. We haven’t contacted the employer.' : '');
  const last = known(row['last date']);
  const place = known(row.location);
  const pay = known(row.stipend || row['stipend (per month)'] || row.salary);
  return {
    id: shortId(`${org}|${role}|${linkKey(link)}`), role, org, link, note, last, place, pay,
    monthly: monthlyPay(pay),
    type: /apprentic/i.test(role) ? 'Apprenticeship' : base,
    field: fieldOf(row.domain || role),
    cities: citiesOf(place),
    experience: known(row.experience),
    closes: parseDate(last),
    source: auto ? row.source : row['where i found it'] || '',
    checked: parseDate(row['last checked'] || row['date checked']),
    open: auto || (/appears open|apply button present/i.test(note) && !/possibly old|unusual/i.test(note)),
  };
}

function build(data) {
  const seen = new Set();
  return [
    ...parseCsv(data.internships).map(r => toOpening(r, 'Internship')),
    ...parseCsv(data.freshers).map(r => toOpening(r, 'Fresher job')),
    ...parseCsv(data.active).filter(r => r.status === 'Open').map(r => toOpening(r, 'Internship')),
    ...parseCsv(data.feed).filter(r => /\b(intern|internship|apprentice|apprenticeship|trainee)\b/i.test(r.title)).map(r => toOpening(r, 'Internship')),
  ].filter(j => {
    if (!j || (j.closes && daysTo(j.closes) < 0) || seen.has(linkKey(j.link) + j.role)) return false;
    // Hand-written titles differ from the feed's, so a job's own page counts once whatever the title.
    if (/\d{6}|[0-9a-f]{8}-[0-9a-f]{4}/i.test(j.link) && seen.has(linkKey(j.link))) return false;
    seen.add(linkKey(j.link) + j.role).add(linkKey(j.link));
    return true;
  });
}

// ---------- Shared pieces of page ----------

const page = j => `opening.html?id=${j.id}`;
const saveButton = j => { const on = saved.ids.has(j.id); return `<button type="button" data-save="${j.id}" aria-pressed="${on}" aria-label="Save ${esc(j.role)} at ${esc(j.org)}">${on ? 'Saved' : 'Save'}</button>`; };
const tags = j => `<span class="tag">${esc(j.type)}</span><span class="tag">${esc(j.field)}</span><span class="tag ${j.open ? 'ok">Seen open' : 'check">Check if open'}</span>`;
function facts(j) {
  const extra = j.last.replace(/^\s*\d{1,2}[-\s]\w+[-\s]\d{4}\s*/, '');
  const closes = j.closes ? `<dd class="${daysTo(j.closes) <= 3 ? 'hot' : ''}">${shortDate(j.closes)} ${esc(extra)}<br>${daysLeft(j.closes)}</dd>`
    : `<dd class="${j.last ? '' : 'none'}">${esc(j.last || 'No date given')}</dd>`;
  return `<dl><dt>${j.type === 'Fresher job' ? 'Salary' : 'Stipend'}</dt><dd class="${j.pay ? '' : 'none'}">${esc(j.pay || 'Not stated')}</dd>
    ${j.experience ? `<dt>Experience</dt><dd>${esc(j.experience)}</dd>` : ''}<dt>Closes</dt>${closes}</dl>`;
}
const rowHtml = j => `<li><div><h3><a href="${page(j)}">${esc(j.role)}</a></h3>
  <p class="org">${esc(j.org)} <span>· ${esc(j.place || 'Location not stated')}</span></p>${tags(j)}</div>
  ${facts(j)}<div class="act"><a href="${page(j)}" aria-label="Details of ${esc(j.role)} at ${esc(j.org)}">Details</a>${saveButton(j)}</div></li>`;

const showSavedCount = () => { $('savedcount').textContent = saved.ids.size || ''; };
showSavedCount();
document.addEventListener('click', e => {
  const b = e.target.closest('[data-save]');
  if (!b) return;
  saved.toggle(b.dataset.save);
  const on = saved.ids.has(b.dataset.save);
  b.setAttribute('aria-pressed', on);
  b.textContent = on ? 'Saved' : 'Save';
  showSavedCount();
  document.dispatchEvent(new Event('saved'));
});

$('menu').addEventListener('click', () => {
  const open = $('menu').getAttribute('aria-expanded') !== 'true';
  $('menu').setAttribute('aria-expanded', open);
  $('nav').classList.toggle('open', open);
});
const here = location.pathname.split('/').pop() || 'index.html';
document.querySelectorAll('#nav a:not(.savedlink)').forEach(a => { if (a.getAttribute('href') === here) a.setAttribute('aria-current', 'page'); });

/** Loads the openings, shows a notice if any are from the saved copy, then runs the page. */
async function start(show) {
  try {
    const data = await readSheet();
    const list = build(data);
    const old = data.copied.filter(n => n !== 'log');
    // A recent copy of the pipeline's own tab is fine. Older than 8 days means a Friday was missed.
    if (old.includes('internships') || old.includes('freshers') || (old.length && daysTo(parseDate(data.copyDate)) < -8)) {
      $('notice').textContent = `${old.length === Object.keys(TABS).length - 1 ? 'We can’t reach the live list right now. This is' : 'Some of this list is'} a saved copy from ${data.copyDate}.`;
      $('notice').hidden = false;
    }
    show(list, data);
  } catch (err) {
    console.error(err);
    $('notice').textContent = 'The list couldn’t load. Check your connection and reload the page.';
    $('notice').hidden = false;
  }
}
