// Refreshes site/saved-copy.js, the backup the site shows if the Google Sheet can't be reached.
// Run: node update-saved-copy.mjs
import fs from 'node:fs';
import vm from 'node:vm';
const at = f => new URL(f, import.meta.url);
const app = fs.readFileSync(at('site/js/common.js'), 'utf8');
const id = app.match(/SHEET_ID = '([^']+)'/)[1];
const tabs = vm.runInNewContext('(' + app.match(/const TABS = (\{[\s\S]*?\n\});/)[1] + ')');
const box = { window: {} };
if (fs.existsSync(at('site/saved-copy.js'))) vm.runInNewContext(fs.readFileSync(at('site/saved-copy.js'), 'utf8'), box);
const out = { ...box.window.SAVED_COPY };
await Promise.all(Object.entries(tabs).map(async ([key, tab]) => {
  const url = `https://docs.google.com/spreadsheets/d/${id}/gviz/tq?tqx=out:csv&headers=1&sheet=${encodeURIComponent(tab.name)}`
    + (tab.query ? `&tq=${encodeURIComponent(tab.query)}` : '');
  const res = await fetch(url, { signal: AbortSignal.timeout(30000) });
  const text = await res.text();
  if (res.ok && text.split('\n')[0].toLowerCase().includes(`"${tab.has}"`)) out[key] = text;
  else console.warn(`Kept the old copy of "${tab.name}": the tab could not be read.`);
}));
out.date = new Date().toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' });
fs.writeFileSync(at('site/saved-copy.js'), 'window.SAVED_COPY = ' + JSON.stringify(out).replace(/</g, '\\u003c') + ';\n');
console.log('Saved copy updated', out.date);
