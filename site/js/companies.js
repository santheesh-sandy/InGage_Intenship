start(list => {
  const orgs = new Map();
  list.forEach(j => orgs.set(j.org, [...(orgs.get(j.org) || []), j]));
  const all = [...orgs].sort((a, b) => b[1].length - a[1].length || a[0].localeCompare(b[0]));
  const render = () => {
    const q = $('q').value.trim().toLowerCase();
    const shown = all.filter(([org]) => org.toLowerCase().includes(q));
    $('count').textContent = `${shown.length} ${shown.length === 1 ? 'company' : 'companies'}`;
    $('companies').innerHTML = shown.map(([org, jobs]) => `<li><a href="${jobs.length === 1 ? page(jobs[0]) : `openings.html?q=${encodeURIComponent(org)}`}">
      <strong>${esc(org)}</strong><span>${jobs.length === 1 ? esc(jobs[0].role) : `${jobs.length} openings`}</span></a></li>`).join('');
  };
  $('q').addEventListener('input', render);
  render();
});
