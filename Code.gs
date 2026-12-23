/**
 * Weekly internship pipeline for Google Sheets. Free, no API keys.
 * Collects open India internships from Unstop's public listing API and from the public job
 * feeds of the companies below, and adds new ones to the "Active Internships" tab.
 * Paste into Extensions > Apps Script. Setup steps are in README.md.
 */
const TAB = 'Active Internships';
const HEADERS = ['ID', 'Role', 'Company', 'Domain', 'Location', 'Stipend', 'Last date',
  'Apply link', 'Source', 'First seen', 'Last checked', 'Status'];
const COL = { role: 1, company: 2, location: 4, lastDate: 6, checked: 10, status: 11 };
const LOG_TAB = 'Update Log';
const LOG_HEADERS = ['Date', 'Open now', 'Added', 'Closed', 'From Unstop',
  'From company boards', 'Sources that failed', 'Notes'];
const TIMEZONE = 'Asia/Kolkata';

// To add a company, open its careers page and look at a job link:
//   greenhouse.io/<name>/jobs/...        -> greenhouse
//   jobs.lever.co/<name>/...             -> lever
//   jobs.ashbyhq.com/<name>/...          -> ashby
//   jobs.smartrecruiters.com/<name>/...  -> smartrecruiters
// Then add '<name>': 'Company Name' to the matching list.
const COMPANIES = {
  greenhouse: {
    cloudsek: 'CloudSEK', rubrik: 'Rubrik', scopely: 'Scopely',
    towerresearchcapital: 'Tower Research Capital', sigmoid: 'Sigmoid', groww: 'Groww',
    razorpaysoftwareprivatelimited: 'Razorpay', druva: 'Druva', databricks: 'Databricks',
    stripe: 'Stripe', airbnb: 'Airbnb', coinbase: 'Coinbase', mongodb: 'MongoDB', okta: 'Okta',
    twilio: 'Twilio', gitlab: 'GitLab', elastic: 'Elastic', hackerrank: 'HackerRank',
    inmobi: 'InMobi', glance: 'Glance', highradius: 'HighRadius', observeai: 'Observe.AI',
    turing: 'Turing', samsara: 'Samsara', purestorage: 'Pure Storage', toast: 'Toast',
    netskope: 'Netskope', zscaler: 'Zscaler', agoda: 'Agoda', figma: 'Figma',
    anthropic: 'Anthropic', jumio: 'Jumio', rockstargames: 'Rockstar Games', roblox: 'Roblox',
    imc: 'IMC Trading', gravitonresearchcapital: 'Graviton Research Capital',
    squarepointcapital: 'Squarepoint Capital', worldquant: 'WorldQuant',
    jumptrading: 'Jump Trading', instawork: 'Instawork', landor: 'Landor', enterpret: 'Enterpret',
    freshprints: 'Fresh Prints', sambanovasystems: 'SambaNova', karya: 'Karya', zinnov: 'Zinnov',
    '66degrees': '66degrees', ivalua: 'Ivalua', formaaiinc3: 'Forma.ai', capco: 'Capco',
    fictiv: 'Fictiv', truecaller: 'Truecaller', zenoti: 'Zenoti', chargepoint: 'ChargePoint',
    clearwater: 'Clearwater', commvault: 'Commvault', deepintent: 'DeepIntent', devrev: 'DevRev',
    fivetran: 'Fivetran', fourkites: 'FourKites', graphcore: 'Graphcore',
    logicmonitor: 'LogicMonitor', pubmatic: 'PubMatic', zinier: 'Zinier', zuora: 'Zuora',
    zoominfo: 'ZoomInfo', newrelic: 'New Relic', sumologic: 'Sumo Logic',
    pingidentity: 'Ping Identity', bitgo: 'BitGo', smartsheet: 'Smartsheet', mixpanel: 'Mixpanel',
    celonis: 'Celonis', tenstorrent: 'Tenstorrent', adyen: 'Adyen', payoneer: 'Payoneer',
    taboola: 'Taboola', appsflyer: 'AppsFlyer', crunchyroll: 'Crunchyroll',
    alphasense: 'AlphaSense', point72: 'Point72', earnin: 'EarnIn', project44: 'project44',
    gleanwork: 'Glean', guidepoint: 'Guidepoint', crashplan: 'CrashPlan',
    neuraflash: 'NeuraFlash', schrdinger: 'Schrödinger', lynxanalytics: 'Lynx Analytics',
    miqdigital: 'MiQ Digital', arcesiumllc: 'Arcesium', simpplr: 'Simpplr',
    energyexemplarllc: 'Energy Exemplar', particle41llc: 'Particle41',
    theknotworldwide: 'The Knot Worldwide', olivai: 'Oliv AI', mdbgeneralreferrals: 'MongoDB',
  },
  lever: {
    paytm: 'Paytm', zeta: 'Zeta', fampay: 'FamPay', cred: 'CRED', meesho: 'Meesho',
    hevodata: 'Hevo Data', mindtickle: 'Mindtickle', safe: 'Safe Security', netomi: 'Netomi',
    nium: 'Nium', pocketfm: 'Pocket FM', weekdayworks: 'Weekday (recruiter)',
    drivetrain: 'Drivetrain', mactores: 'Mactores',
    Wayground: 'Wayground', thinkahead: 'AHEAD',
    paytmpayments: 'Paytm Payments Services', Sprinto: 'Sprinto', merklescience: 'Merkle Science',
    shyftlabs: 'ShyftLabs', saviynt: 'Saviynt', jumpcloud: 'JumpCloud', acceldata: 'Acceldata',
    tala: 'Tala', outreach: 'Outreach', 'cargo-partner': 'cargo-partner',
    'smart-working-solutions': 'Smart Working Solutions', weloglobal: 'Welo Global',
    lingarogroup: 'Lingaro', rws: 'RWS', tsmg: 'TSMG', epifi: 'epiFi',
  },
  ashby: {
    tekion: 'Tekion', sarvam: 'Sarvam AI', notion: 'Notion', openai: 'OpenAI', atlan: 'Atlan',
    snowflake: 'Snowflake', clickhouse: 'ClickHouse', spotdraft: 'SpotDraft',
    airwallex: 'Airwallex', thoughtworks: 'Thoughtworks', lyzr: 'Lyzr', smallest: 'Smallest.ai',
    'interview-kickstart': 'Interview Kickstart', atlys: 'Atlys', humanarchive: 'Human Archive',
    cynlr: 'CynLr', airbound: 'Airbound', composio: 'Composio', hirehangar: 'Hire Hangar',
    bolna: 'Bolna AI', coderabbit: 'CodeRabbit', 'pramaana-labs': 'Pramaana Labs',
    'Meraki-Labs': 'Meraki Labs', ema: 'Ema', elevenlabs: 'ElevenLabs', lyric: 'Lyric',
    rezolv: 'Rezolv AI', kantiv: 'Kantiv', aiprise: 'AiPrise', Kognitos: 'Kognitos',
    parspec: 'Parspec', 'The-Flex': 'The Flex', g2: 'G2', headout: 'Headout', uipath: 'UiPath',
    cerebras: 'Cerebras', idinsight: 'IDinsight', '3y-health': '3Y Health',
    altimate: 'Altimate AI', 'bidgely-inc': 'Bidgely', axelera: 'Axelera AI',
  },
  smartrecruiters: {
    swiggy: 'Swiggy', boschgroup: 'Bosch', freshworks: 'Freshworks', grab: 'Grab',
    westerndigital: 'Western Digital', nielseniq: 'NielsenIQ', experian: 'Experian',
    ubisoft2: 'Ubisoft', endava: 'Endava', aecom2: 'AECOM', continental: 'Continental',
    wise: 'Wise', ixigo: 'ixigo', Eurofins: 'Eurofins',
    DrReddysLaboratoriesLimited: "Dr. Reddy's", AveryDennison: 'Avery Dennison', vegrow: 'Vegrow',
    Version1: 'Version 1', Sutherland: 'Sutherland', PlaytoLabs: 'Playto Labs',
    Miratech1: 'Miratech', WNSGlobalServices144: 'WNS', SopraSteria1: 'Sopra Steria',
    HitachiSolutions: 'Hitachi Solutions', MastersIndiaPrivateLimited: 'Masters India',
    CheckPointSoftwareTechnologies2: 'Check Point', IQEQ: 'IQ-EQ', HMGroup: 'H&M Group',
    Colliers1: 'Colliers',
  },
};

const INTERN = /\b(interns?|internships?|industrial trainee|apprentice(ship)?)\b/i;
const INDIA = /\b(india|bengaluru|bangalore|mumbai|pune|hyderabad|chennai|gurgaon|gurugram|noida|delhi|kolkata|ahmedabad|jaipur|kochi|coimbatore|indore)\b/i;

// Checked in order against the role; first match wins. The website uses the same names.
const DOMAINS = [
  ['XR, AR and VR', /\b(xr|ar|vr|unity|unreal|augmented|virtual reality|3d)\b/i],
  ['AI and data', /\b(ai|ml|machine learning|computer vision|artif\w* int\w*|data|analytics|deep learning|nlp|llm)\b/i],
  ['HR and recruitment', /\b(hr|human resources?|people|talent|recruit\w*|hiring)\b/i],
  ['Design and media', /\b(design\w*|ui|ux|video|content|writ\w*|creative|graphic|photo\w*|art)\b/i],
  ['Finance and legal', /\b(financ\w*|account\w*|legal|law|compliance|audit\w*|tax|secretarial)\b/i],
  ['Sales and marketing', /\b(business|sales|sdr|growth|marketing|partnerships?|social media|seo|ambassador|telecall\w*|promoter)\b/i],
  ['Engineering and software', /\b(\w*engineer\w*|\w*developer|development|software|security|devops|sde|qa|hardware|web|stack|frontend|backend|robotics)\b/i],
  ['Operations and support', /\b(operations?|support|customer|coordinat\w*|admin\w*|inventory|logistics|supply chain|product|project)\b/i],
];

const MAX_AGE_DAYS = 365; // older listings are usually abandoned, so skip them
const PAGE = 100;
const MAX_PAGES = 5;          // per company on SmartRecruiters
const MAX_UNSTOP_PAGES = 15;
const BATCH = 20;             // requests sent at once
const UNSTOP = 'https://unstop.com/api/public/opportunity/search-result' +
  '?opportunity=internships&oppstatus=open&per_page=' + PAGE + '&page=';
const MEA = 'https://internship.mea.gov.in/internship';

function fetchInternships() {
  const boards = collectBoards_();
  const unstop = collectUnstop_();
  const failed = boards.failed.concat(unstop.failed);
  // Throwing marks the run as failed, so Google emails you about it.
  if (boards.failed.length === boards.total && !unstop.jobs.size) {
    throw new Error('Every source failed. Nothing was changed.');
  }
  const jobs = new Map([...boards.jobs, ...unstop.jobs]);

  const sheet = getSheet_(TAB, HEADERS);
  const today = day_(new Date());
  const old = sheet.getDataRange().getValues().slice(1);
  const known = new Set(old.map(r => String(r[0])));
  const listed = new Set();
  let closed = 0;

  // Update "Last checked", "Status" and "Last date" on the rows already in the sheet.
  const checks = old.map(r => {
    const id = String(r[0]);
    let checked = r[COL.checked];
    let status = r[COL.status];
    let lastDate = r[COL.lastDate];
    if (jobs.has(id)) {
      checked = today;
      status = 'Open';
      lastDate = jobs.get(id).lastDate || ''; // deadlines get extended
    } else if (isPast_(r[COL.lastDate]) || boards.complete.has(id.split(':').slice(0, 2).join(':'))) {
      // The last date has gone, or the company has taken the listing down. Unstop's pages can
      // shift while they are being read, so a missing Unstop listing waits for its last date.
      status = 'Closed';
    }
    if (status === 'Closed' && r[COL.status] !== 'Closed') closed++;
    if (status === 'Open') listed.add(key_(r[COL.role], r[COL.company], r[COL.location]));
    return { checked, status, lastDate };
  });
  if (checks.length) {
    sheet.getRange(2, COL.checked + 1, checks.length, 2)
      .setValues(checks.map(c => [c.checked, c.status]));
    sheet.getRange(2, COL.lastDate + 1, checks.length, 1).setValues(checks.map(c => [c.lastDate]));
  }

  // Add what is new. The same role, company and place is added once, whatever the source.
  const rows = [];
  jobs.forEach(j => {
    const key = key_(j.role, j.company, j.location);
    if (known.has(j.id) || listed.has(key)) return;
    listed.add(key);
    rows.push([j.id, j.role, j.company, domainOf_(j.role + ' ' + (j.hint || '')), j.location,
      j.pay, j.lastDate || '', j.url, j.source, today, today, 'Open']);
  });
  append_(sheet, rows);

  const count = source => [...jobs.values()].filter(j => (j.source === 'Unstop') === source).length;
  append_(getSheet_(LOG_TAB, LOG_HEADERS), [[today, String(listed.size), String(rows.length),
    String(closed), String(count(true)), String(count(false)), failed.join(', '), checkMea_()]]);
  console.log('Added ' + rows.length + ', closed ' + closed + ', open now ' + listed.size +
    (failed.length ? '. Failed: ' + failed.join(', ') : ''));
}

/** Run once. Runs fetchInternships every Friday at about 9:00 AM IST (Google allows +/- 15 min). */
function createFridayTrigger() {
  ScriptApp.getProjectTriggers()
    .filter(t => t.getHandlerFunction() === 'fetchInternships')
    .forEach(t => ScriptApp.deleteTrigger(t));
  ScriptApp.newTrigger('fetchInternships').timeBased()
    .onWeekDay(ScriptApp.WeekDay.FRIDAY).atHour(9).nearMinute(0)
    .inTimezone(TIMEZONE).create();
}

// ---------- Sheet ----------

function getSheet_(name, headers) {
  const ss = SpreadsheetApp.getActive();
  const sheet = ss.getSheetByName(name) || ss.insertSheet(name);
  if (sheet.getLastRow() === 0) {
    append_(sheet, [headers]);
    sheet.setFrozenRows(1);
  } else if (String(sheet.getRange(1, 1, 1, headers.length).getValues()[0]) !== String(headers)) {
    throw new Error('The "' + name + '" tab has different columns. Rename that tab and run again.');
  }
  return sheet;
}

/** Adds rows as plain text, so Sheets does not reformat dates or run text as a formula. */
function append_(sheet, rows) {
  if (!rows.length) return;
  const range = sheet.getRange(sheet.getLastRow() + 1, 1, rows.length, rows[0].length);
  range.setNumberFormat('@');
  range.setValues(rows);
}

// ---------- Unstop ----------

function collectUnstop_() {
  const jobs = new Map();
  const failed = [];
  const read = (data, page) => {
    const list = data && data.data && data.data.data;
    if (!Array.isArray(list)) {
      failed.push('Unstop page ' + page);
      return;
    }
    list.forEach(raw => {
      const job = unstopJob_(raw);
      if (job) jobs.set(job.id, job);
    });
  };
  const first = fetchBatch_([UNSTOP + 1])[0];
  read(first, 1);
  const last = Math.min(Number(first && first.data && first.data.last_page) || 1, MAX_UNSTOP_PAGES);
  const pages = [];
  for (let p = 2; p <= last; p++) pages.push(p);
  while (pages.length) {
    const some = pages.splice(0, 5); // a few at a time, to go easy on the site
    fetchBatch_(some.map(p => UNSTOP + p)).forEach((data, i) => read(data, some[i]));
  }
  return { jobs, failed };
}

/** Converts an Unstop listing, or gives null if it is closed or not usable. */
function unstopJob_(raw) {
  const role = text_(raw.title);
  const company = text_(raw.organisation && raw.organisation.name);
  const url = text_(raw.seo_url);
  const country = text_((raw.address_with_country_logo || {}).country);
  const ends = new Date((raw.regnRequirements || {}).end_regn_dt || raw.end_date || NaN);
  if (!role || !company || Number(raw.regn_open) !== 1 || !/^https:\/\/unstop\.com\//.test(url)) return null;
  if (country && !/india/i.test(country)) return null;
  // A closing time of midnight means the day before is the last full day to apply.
  const lastDate = isNaN(ends) ? '' : day_(new Date(ends.getTime() - 60 * 60 * 1000));
  if (isPast_(lastDate)) return null;
  const d = raw.jobDetail || {};
  const places = (d.locations || []).map(text_).filter(Boolean).join(', ');
  const kind = { wfh: 'Remote', hybrid: 'hybrid' }[d.type] || '';
  return {
    id: 'unstop:' + raw.id, role, company, url, lastDate, source: 'Unstop',
    location: kind === 'Remote' ? 'Remote' : places ? places + (kind ? ' (' + kind + ')' : '') : 'India',
    pay: unstopPay_(d),
    hint: ((raw.workfunction || [])[0] || {}).name || '',
  };
}

function unstopPay_(d) {
  if (d.paid_unpaid === 'unpaid') return 'Unpaid';
  const low = Number(d.min_salary) || 0;
  const high = Number(d.max_salary) || low;
  if (d.not_disclosed || Number(d.show_salary) === 0 || !high) return 'Paid; amount not stated';
  const rupees = n => String(n).replace(/\B(?=(\d\d)*\d{3}$)/g, ',');
  return 'Rs ' + (low && low !== high ? rupees(low) + ' to ' : '') + rupees(high) +
    (d.pay_in === 'annually' ? ' a year' : ' a month');
}

// ---------- MEA ----------

/** The MEA runs one programme, not a list of openings, so this only reports a changed notice. */
function checkMea_() {
  try {
    const res = UrlFetchApp.fetch(MEA, { muteHttpExceptions: true });
    if (res.getResponseCode() !== 200) return 'MEA page could not be read';
    const links = (res.getContentText().match(/href="[^"]*(timeline|notice|shortlist)[^"]*"/gi) || []);
    const now = links.join(' ').slice(0, 8000);
    const props = PropertiesService.getScriptProperties();
    const before = props.getProperty('MEA_LINKS');
    props.setProperty('MEA_LINKS', now);
    return before !== null && before !== now ? 'MEA internship notices changed: check ' + MEA : '';
  } catch (e) {
    return 'MEA page could not be read';
  }
}

// ---------- Company job boards ----------

/** Reads every company feed. "complete" holds feeds that were read to the end. */
function collectBoards_() {
  const queue = [];
  Object.keys(COMPANIES).forEach(source =>
    Object.keys(COMPANIES[source]).forEach(slug => queue.push({ source, slug, page: 0 })));
  const total = queue.length;
  const jobs = new Map();
  const complete = new Set();
  const failed = [];

  while (queue.length) {
    const batch = queue.splice(0, BATCH);
    fetchBatch_(batch.map(feedUrl_)).forEach((data, i) => {
      const feed = batch[i];
      const name = feed.source + ':' + feed.slug;
      const list = data && (feed.source === 'lever' ? data
        : feed.source === 'smartrecruiters' ? data.content : data.jobs);
      if (!Array.isArray(list)) {
        failed.push(COMPANIES[feed.source][feed.slug]);
        return;
      }
      list.forEach(raw => {
        const job = PARSERS[feed.source](raw, feed.slug);
        if (!INTERN.test(job.role) || !INDIA.test(job.location)) return;
        if (!/^https:\/\//.test(job.url) || isOld_(raw)) return;
        job.id = name + ':' + raw.id;
        job.company = COMPANIES[feed.source][feed.slug];
        job.source = 'Company job board';
        jobs.set(job.id, job);
      });
      const more = feed.source === 'smartrecruiters' &&
        data.totalFound > (feed.page + 1) * PAGE;
      if (!more) complete.add(name);
      else if (feed.page + 1 < MAX_PAGES) queue.push({ ...feed, page: feed.page + 1 });
    });
  }
  return { jobs, complete, failed, total };
}

function feedUrl_(feed) {
  const s = encodeURIComponent(feed.slug);
  switch (feed.source) {
    case 'greenhouse': return 'https://boards-api.greenhouse.io/v1/boards/' + s + '/jobs';
    case 'lever': return 'https://api.lever.co/v0/postings/' + s + '?mode=json';
    case 'ashby':
      return 'https://api.ashbyhq.com/posting-api/job-board/' + s + '?includeCompensation=true';
    default:
      return 'https://api.smartrecruiters.com/v1/companies/' + s +
        '/postings?country=in&q=intern&limit=' + PAGE + '&offset=' + feed.page * PAGE;
  }
}

/** Fetches URLs together. A failed one gives null. */
function fetchBatch_(urls) {
  const request = url => ({ url, muteHttpExceptions: true });
  const read = res => {
    try {
      return res.getResponseCode() === 200 ? JSON.parse(res.getContentText()) : null;
    } catch (e) {
      return null;
    }
  };
  try {
    return UrlFetchApp.fetchAll(urls.map(request)).map(read);
  } catch (e) {
    // One unreachable site fails the whole batch, so retry one at a time.
    return urls.map(url => {
      try {
        return read(UrlFetchApp.fetch(url, { muteHttpExceptions: true }));
      } catch (err) {
        return null;
      }
    });
  }
}

const PARSERS = {
  greenhouse: j => ({
    role: text_(j.title), location: text_(j.location && j.location.name),
    url: text_(j.absolute_url), pay: '',
  }),
  lever: j => {
    const c = j.categories || {};
    const p = j.salaryRange;
    const places = (c.allLocations || [c.location]).filter(Boolean).join('; ');
    return {
      role: text_(j.text), url: text_(j.hostedUrl),
      location: places + (j.country === 'IN' && !/india/i.test(places) ? ', India' : ''),
      pay: p && p.min ? [p.currency, p.min + ' to ' + p.max, (p.interval || '')
        .replace('per-month-salary', 'a month').replace('per-year-salary', 'a year')].join(' ').trim() : '',
    };
  },
  ashby: j => ({
    role: text_(j.title), url: text_(j.jobUrl),
    location: [j.location, ...(j.secondaryLocations || []).map(l => l.location),
      j.address && j.address.postalAddress && j.address.postalAddress.addressCountry]
      .filter(Boolean).join('; '),
    pay: text_(j.compensation && j.compensation.compensationTierSummary),
  }),
  smartrecruiters: (j, slug) => {
    const l = j.location || {};
    return {
      role: text_(j.name), pay: '',
      location: text_(l.fullLocation || [l.city, 'India'].filter(Boolean).join(', ')),
      url: 'https://jobs.smartrecruiters.com/' + slug + '/' + j.id,
    };
  },
};

/** True if the listing was posted too long ago. Undated listings are kept. */
function isOld_(raw) {
  const posted = new Date(
    raw.first_published || raw.createdAt || raw.publishedAt || raw.releasedDate || NaN);
  return Date.now() - posted.getTime() > MAX_AGE_DAYS * 24 * 60 * 60 * 1000;
}

function domainOf_(role) {
  const hit = DOMAINS.find(d => d[1].test(role));
  return hit ? hit[0] : 'Other';
}

function day_(date) {
  return Utilities.formatDate(date, TIMEZONE, 'dd-MMM-yyyy');
}

/** True if a dd-MMM-yyyy date is before today in India. */
function isPast_(text) {
  const sortable = t => {
    const m = /^(\d{2})-([A-Z][a-z]{2})-(\d{4})/.exec(String(t));
    return m ? m[3] + ('JanFebMarAprMayJunJulAugSepOctNovDec'.indexOf(m[2]) / 3 + 10) + m[1] : '';
  };
  return sortable(text) !== '' && sortable(text) < sortable(day_(new Date()));
}

/** Tidies text, and drops leading symbols that a spreadsheet would read as a formula. */
function text_(value) {
  return String(value || '').replace(/\s+/g, ' ').replace(/^[\s=+\-@']+/, '').trim();
}

function key_(role, company, location) {
  return [role, company, location].map(v => String(v).toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim()).join('|');
}
