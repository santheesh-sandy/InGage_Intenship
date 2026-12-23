start(list => {
  const count = t => list.filter(j => j.type === t).length;
  const dates = list.map(j => j.checked).filter(Boolean);
  $('summary').textContent = `${count('Internship')} internships, ${count('Fresher job')} fresher jobs and ${count('Apprenticeship')} apprenticeships.`
    + (dates.length ? ` Last updated ${shortDate(new Date(Math.max(...dates)))}.` : '');

  // One per company, larger employers' notices first: hand-picked openings come before the feed.
  const orgs = new Set();
  const soon = list.filter(j => j.closes && daysTo(j.closes) <= 14 && !/unpaid/i.test(j.pay) && !orgs.has(j.org) && orgs.add(j.org))
    .slice(0, 5).sort((a, b) => a.closes - b.closes);
  document.querySelector('.soon').hidden = !soon.length;
  $('soon').innerHTML = soon.map(j => `<li><time>${j.closes.getDate()}<span>${j.closes.toLocaleDateString('en-IN', { month: 'short' })}</span></time>
    <div><a href="${page(j)}">${esc(j.org)}</a><small>${esc(j.role)}</small></div><em>${daysLeft(j.closes)}</em></li>`).join('');

  const tally = values => Object.entries(values.reduce((m, v) => ({ ...m, [v]: (m[v] || 0) + 1 }), {})).sort((a, b) => b[1] - a[1]);
  const fields = tally(list.map(j => j.field)).sort((a, b) => (a[0] === 'Other') - (b[0] === 'Other'));
  const most = Math.max(...fields.map(f => f[1]));
  $('fields').innerHTML = fields.map(([f, n]) => `<li><a href="openings.html?field=${encodeURIComponent(f)}"><span>${esc(f)}</span><b>${n}</b><i style="width:${n / most * 100}%"></i></a></li>`).join('');
  $('cities').innerHTML = tally(list.flatMap(j => j.cities)).filter(c => c[0] !== OTHER_CITY)
    .map(([c, n]) => `<li><a href="openings.html?city=${encodeURIComponent(c)}">${esc(c)} <b>${n}</b></a></li>`).join('');

  const shown = new Set();
  $('rows').innerHTML = list.filter(j => j.type === 'Internship' && j.monthly && j.open).sort((a, b) => b.monthly - a.monthly)
    .filter(j => !shown.has(j.org) && shown.add(j.org)).slice(0, 6).map(rowHtml).join('');
});
