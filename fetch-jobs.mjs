// Collects open internships and fresher jobs in India and updates the website's data.
// GitHub runs this every Friday (.github/workflows/fetch-jobs.yml). By hand: node fetch-jobs.mjs
// Writes site/openings.csv (everything open now), update-log.csv, and site/data.js (read by the site).
import fs from 'node:fs';
import vm from 'node:vm';
import { createHash } from 'node:crypto';

const at = f => new URL(f, import.meta.url);
const COMPANIES = JSON.parse(fs.readFileSync(at('companies.json'), 'utf8'));
const HEADERS = ['ID', 'Type', 'Role', 'Company', 'Domain', 'Location', 'Stipend', 'Experience',
  'Last date', 'Apply link', 'Source', 'First seen', 'Last checked'];
const LOG_HEADERS = ['Date', 'Open now', 'Added', 'Closed', 'Internships', 'Fresher jobs',
  'Sources that failed', 'Notes', 'MEA version'];

const INTERN = /\b(interns?|internships?|industrial trainee|apprentice(ship)?)\b/i;
const FRESHER = /\b(freshers?|new grads?|graduates?|trainee|entry[- ]level|early careers?|campus hir\w+)\b/i;
const SENIOR = /\b(senior|sr|lead|manager|head|director|principal|architect|[2-9]\+? ?(years|yrs))\b/i;
const INDIA = /\b(india|bengaluru|bangalore|mumbai|pune|hyderabad|chennai|gurgaon|gurugram|noida|delhi|kolkata|ahmedabad|jaipur|kochi|coimbatore|indore)\b/i;

// Checked in order against the role; first match wins. The website uses the same names.
const DOMAINS = [
  ['XR, AR and VR', /\b(xr|ar|vr|unity|unreal|augmented|virtual reality|3d)\b/i],
  ['AI and data', /\b(ai|ml|machine learning|computer vision|artif\w* int\w*|data|analytics|deep learning|nlp|llm)\b/i],
  ['HR and recruitment', /\b(hr|human resources?|people|talent|recruit\w*|hiring)\b/i],
  ['Design and media', /\b(design\w*|ui|ux|video|content|writ\w*|creative|graphic|photo\w*|art)\b/i],
  ['Finance and legal', /\b(financ\w*|account\w*|legal|law|compliance|audit\w*|tax|secretarial)\b/i],
  ['Sales and marketing', /\b(business|sales|sdr|growth|marketing|partnerships?|social media|seo|ambassador|tele\w*|promoter)\b/i],
  ['Engineering and software', /\b(\w*engineer\w*|\w*developer|development|software|security|devops|sde|qa|hardware|web|stack|frontend|backend|robotics)\b/i],
  ['Operations and support', /\b(operations?|support|customer|coordinat\w*|admin\w*|inventory|logistics|supply chain|product|project)\b/i],
];

const DAY = 864e5;
const PAGE = 100;
const AT_ONCE = 10;       // requests sent together
const MAX_AGE = 365;      // skip company listings older than this many days: usually abandoned
const KEEP_MISSED = 8;    // Unstop's pages shift while being read, so allow one missed week
const KEEP_FAILED = 30;   // days to keep a source's listings while it can't be read
const UNSTOP = { Internship: 'internships', 'Fresher job': 'jobs' };
const MEA = 'https://internship.mea.gov.in/internship';

// ---------- Small helpers ----------

/** Tidies text, and drops leading symbols that a spreadsheet would read as a formula. */
const text = v => String(v ?? '').replace(/\s+/g, ' ').replace(/^[\s=+\-@']+/, '').trim();
const domainOf = role => (DOMAINS.find(d => d[1].test(role)) || ['Other'])[0];
const keyOf = r => [r.Role, r.Company, r.Location].map(v => v.toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim()).join('|');

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
/** The date in India as dd-MMM-yyyy. */
function day(date) {
  const d = new Date(date.getTime() + 5.5 * 36e5);
  return `${String(d.getUTCDate()).padStart(2, '0')}-${MONTHS[d.getUTCMonth()]}-${d.getUTCFullYear()}`;
}
const toDate = s => { const [d, m, y] = s.split('-'); return Date.UTC(y, MONTHS.indexOf(m), d); };
const today = day(new Date());
const daysAgo = s => (toDate(today) - toDate(s)) / DAY;

const csv = (headers, rows) => [headers, ...rows.map(r => headers.map(h => r[h] ?? ''))]
  .map(r => r.map(v => `"${String(v).replace(/"/g, '""')}"`).join(',')).join('\n') + '\n';
function readCsv(file) {
  if (!fs.existsSync(at(file))) return [];
  const [head, ...rows] = fs.readFileSync(at(file), 'utf8').trim().split('\n')
    .map(line => line.slice(1, -1).split('","').map(v => v.replace(/""/g, '"')));
  return rows.map(r => Object.fromEntries(head.map((h, i) => [h, r[i]])));
}

/** Gives the page's text, or null if it can't be read after a second try. */
async function get(url) {
  for (let i = 0; i < 2; i++) {
    try {
      const res = await fetch(url, { signal: AbortSignal.timeout(20000) });
      if (res.ok) return await res.text();
      if (res.status === 404) return null;
    } catch { /* try again */ }
    if (i === 0) await new Promise(r => setTimeout(r, 1500));
  }
  return null;
}
async function getJson(url) {
  try { return JSON.parse(await get(url)); } catch { return null; }
}
async function eachOf(list, work) {
  const queue = [...list];
  await Promise.all(Array.from({ length: AT_ONCE }, async () => { while (queue.length) await work(queue.shift()); }));
}

// ---------- Unstop ----------

async function collectUnstop(type, found, failed) {
  const name = `Unstop ${UNSTOP[type]}`;
  const read = async page => {
    const data = await getJson(`https://unstop.com/api/public/opportunity/search-result?opportunity=${UNSTOP[type]}&oppstatus=open&per_page=${PAGE}&page=${page}`);
    const list = data?.data?.data;
    if (!Array.isArray(list)) { failed.add(name); return 0; }
    list.forEach(raw => { const r = unstopRow(raw, type); if (r) found.set(r.ID, r); });
    return data.data.last_page;
  };
  const last = Math.min(await read(1), 30);
  await eachOf(Array.from({ length: Math.max(last - 1, 0) }, (_, i) => i + 2), read);
}

function unstopRow(raw, type) {
  const d = raw.jobDetail || {};
  const role = text(raw.title);
  const company = text(raw.organisation?.name);
  const link = text(raw.seo_url);
  const country = text(raw.address_with_country_logo?.country);
  const ends = new Date(raw.regnRequirements?.end_regn_dt || raw.end_date || NaN);
  if (!role || !company || raw.regnRequirements?.reg_status !== 'STARTED' || !/^https:\/\/unstop\.com\//.test(link)) return null;
  if (country && !/india/i.test(country)) return null;
  if (type === 'Fresher job' && (SENIOR.test(role) || !(raw.filters || []).some(f => f.name === 'Fresher'))) return null;
  // A closing time of midnight means the day before is the last full day to apply.
  const lastDate = isNaN(ends) ? '' : day(new Date(ends.getTime() - 36e5));
  if (lastDate && daysAgo(lastDate) > 0) return null;
  const places = (d.locations || []).map(text).filter(Boolean).join(', ') || 'India';
  return {
    ID: `unstop:${raw.id}`, Type: type, Role: role, Company: company,
    Domain: domainOf(`${role} ${raw.workfunction?.[0]?.name || ''}`),
    Location: d.type === 'wfh' ? 'Remote' : places + (d.type === 'hybrid' ? ' (hybrid)' : ''),
    Stipend: unstopPay(d), Experience: type === 'Fresher job' ? 'Freshers can apply' : '',
    'Last date': lastDate, 'Apply link': link, Source: 'Unstop',
  };
}

function unstopPay(d) {
  if (d.paid_unpaid === 'unpaid') return 'Unpaid';
  const low = Number(d.min_salary) || 0;
  const high = Number(d.max_salary) || low;
  if (d.not_disclosed || Number(d.show_salary) === 0 || !high) return 'Paid; amount not stated';
  const rupees = n => n.toLocaleString('en-IN');
  return `Rs ${low && low !== high ? `${rupees(low)} to ` : ''}${rupees(high)} a ${d.pay_in === 'annually' ? 'year' : 'month'}`;
}

// ---------- Company job boards ----------

const BOARDS = {
  greenhouse: {
    urls: s => [`https://boards-api.greenhouse.io/v1/boards/${s}/jobs`],
    list: d => d.jobs,
    row: j => ({ role: j.title, place: j.location?.name, link: j.absolute_url, posted: j.first_published }),
  },
  lever: {
    urls: s => [`https://api.lever.co/v0/postings/${s}?mode=json`],
    list: d => d,
    row: j => {
      const p = j.salaryRange;
      const place = (j.categories?.allLocations || [j.categories?.location]).filter(Boolean).join('; ');
      return {
        role: j.text, link: j.hostedUrl, posted: j.createdAt,
        place: place + (j.country === 'IN' && !/india/i.test(place) ? ', India' : ''),
        pay: p?.min ? `${p.currency} ${p.min} to ${p.max} ${(p.interval || '').replace('per-month-salary', 'a month').replace('per-year-salary', 'a year')}` : '',
      };
    },
  },
  ashby: {
    urls: s => [`https://api.ashbyhq.com/posting-api/job-board/${s}?includeCompensation=true`],
    list: d => d.jobs,
    row: j => ({
      role: j.title, link: j.jobUrl, posted: j.publishedAt, pay: j.compensation?.compensationTierSummary,
      place: [j.location, ...(j.secondaryLocations || []).map(l => l.location), j.address?.postalAddress?.addressCountry].filter(Boolean).join('; '),
    }),
  },
  smartrecruiters: {
    urls: s => ['intern', 'apprentice', 'graduate', 'trainee', 'fresher'].map(q => `https://api.smartrecruiters.com/v1/companies/${s}/postings?country=in&q=${q}&limit=${PAGE}`),
    list: d => d.content,
    row: (j, s) => ({
      role: j.name, link: `https://jobs.smartrecruiters.com/${s}/${j.id}`, posted: j.releasedDate,
      place: j.location?.fullLocation || [j.location?.city, 'India'].filter(Boolean).join(', '),
    }),
  },
};

async function collectBoards(found, failed) {
  const boards = Object.entries(COMPANIES).flatMap(([source, list]) => Object.entries(list).map(([slug, company]) => ({ source, slug, company })));
  await eachOf(boards, async ({ source, slug, company }) => {
    const board = BOARDS[source];
    for (const url of board.urls(encodeURIComponent(slug))) {
      const data = await getJson(url);
      const list = data && board.list(data);
      if (!Array.isArray(list)) { failed.add(company); return; }
      for (const raw of list) {
        const j = board.row(raw, slug);
        const role = text(j.role);
        const place = text(j.place);
        const type = INTERN.test(role) ? 'Internship' : FRESHER.test(role) && !SENIOR.test(role) ? 'Fresher job' : '';
        if (!type || !INDIA.test(place) || !/^https:\/\//.test(j.link)) continue;
        if (Date.now() - new Date(j.posted ?? NaN) > MAX_AGE * DAY) continue;
        const id = `${source}:${slug}:${raw.id}`;
        found.set(id, {
          ID: id, Type: type, Role: role, Company: company, Domain: domainOf(role), Location: place,
          Stipend: text(j.pay), Experience: '', 'Last date': '', 'Apply link': j.link, Source: 'Company job board',
        });
      }
    }
  });
  return boards.length;
}

// ---------- MEA (one programme, so only a change to its notices is reported) ----------

async function meaVersion() {
  const links = ((await get(MEA)) || '').match(/href="[^"]*(timeline|notice|shortlist)[^"]*"/gi);
  return links ? createHash('sha256').update(links.join()).digest('hex').slice(0, 10) : '';
}

// ---------- The user's Google Sheet: a backup copy in case it can't be read ----------

async function sheetCopy(old) {
  const app = fs.readFileSync(at('site/js/common.js'), 'utf8');
  const id = app.match(/SHEET_ID = '([^']+)'/)[1];
  const tabs = vm.runInNewContext(`(${app.match(/const TABS = (\{[\s\S]*?\n\});/)[1]})`);
  return Object.fromEntries(await Promise.all(Object.entries(tabs).map(async ([key, tab]) => {
    const body = await get(`https://docs.google.com/spreadsheets/d/${id}/gviz/tq?tqx=out:csv&headers=1&sheet=${encodeURIComponent(tab.name)}`);
    const ok = body?.split('\n')[0].toLowerCase().includes(`"${tab.has}"`);
    if (!ok) console.warn(`Sheet tab "${tab.name}" could not be read. Kept the last copy.`);
    return [key, ok ? body : old[key] || ''];
  })));
}

// ---------- Run ----------

const found = new Map();
const failed = new Set();
const [boards, , , mea] = await Promise.all([
  collectBoards(found, failed), ...Object.keys(UNSTOP).map(t => collectUnstop(t, found, failed)), meaVersion(),
]);
if (!found.size || failed.size > boards / 2) {
  console.error(`Too many sources failed (${failed.size}). Nothing was changed.`);
  process.exit(1);
}

const before = readCsv('site/openings.csv');
const known = new Map(before.map(r => [r.ID, r]));
const rows = [];
const listed = new Set();
const add = r => { const k = keyOf(r); if (!listed.has(k)) { listed.add(k); rows.push(r); } };

for (const r of found.values()) add({ ...r, 'First seen': known.get(r.ID)?.['First seen'] || today, 'Last checked': today });
for (const r of before) {
  if (found.has(r.ID) || (r['Last date'] && daysAgo(r['Last date']) > 0)) continue;
  const unstop = r.Source === 'Unstop';
  const missed = failed.has(unstop ? `Unstop ${UNSTOP[r.Type]}` : r.Company);
  if (daysAgo(r['Last checked']) <= (missed ? KEEP_FAILED : unstop ? KEEP_MISSED : -1)) add(r);
}
rows.sort((a, b) => a.ID < b.ID ? -1 : 1);

const now = new Set(rows.map(r => r.ID));
const log = readCsv('update-log.csv');
const lastMea = log.findLast(r => r['MEA version'])?.['MEA version'];
const note = mea && lastMea && mea !== lastMea ? `MEA internship notices changed: ${MEA}` : '';
const entry = {
  Date: today, 'Open now': rows.length, Added: rows.filter(r => !known.has(r.ID)).length,
  Closed: before.filter(r => !now.has(r.ID)).length, Internships: rows.filter(r => r.Type === 'Internship').length,
  'Fresher jobs': rows.filter(r => r.Type === 'Fresher job').length, 'Sources that failed': [...failed].join(', '),
  Notes: note, 'MEA version': mea,
};
log.push(entry);

const box = { window: {} };
if (fs.existsSync(at('site/data.js'))) vm.runInNewContext(fs.readFileSync(at('site/data.js'), 'utf8'), box);
const openings = csv(HEADERS, rows);
const logText = csv(LOG_HEADERS, log.slice(-60));
const data = { date: today, ...await sheetCopy(box.window.DATA || {}), openings, log: logText };
fs.writeFileSync(at('site/openings.csv'), openings);
fs.writeFileSync(at('update-log.csv'), logText);
fs.writeFileSync(at('site/data.js'), `window.DATA = ${JSON.stringify(data).replace(/</g, '\\u003c')};\n`);
console.log(Object.entries(entry).map(e => e.join(': ')).join('\n'));
if (note) console.log(`::warning::${note}`);
