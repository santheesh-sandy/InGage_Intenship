start(list => {
  const id = new URLSearchParams(location.search).get('id');
  const j = list.find(x => x.id === id);
  if (!j) {
    $('job').innerHTML = `<h1 class="page">This opening isn’t listed any more</h1>
      <p class="lead">It has probably closed.</p><a class="more" href="openings.html">See all openings</a>`;
    return;
  }
  document.title = `${j.role} at ${j.org} | Internship`;
  let host = '';
  try { host = new URL(j.link).hostname.replace(/^www\./, ''); } catch { /* odd link */ }
  $('job').innerHTML = `<a href="openings.html">All openings</a>
    <h1 class="page">${esc(j.role)}</h1>
    <p class="lead">${esc(j.org)} · ${esc(j.place || 'Location not stated')}</p>${tags(j)}
    <div class="detail">${facts(j)}
    <div><h2>About this listing</h2><p>${esc(j.note || 'We have no note on this one. Check the details on the employer’s page.')}</p>
    <p>Found on: ${esc(j.source || 'not recorded')}.${j.checked ? ` Last checked ${shortDate(j.checked)}.` : ''}</p></div></div>
    <div class="act"><a href="${esc(j.link)}" target="_blank" rel="noopener noreferrer">Apply on ${esc(host || 'the site')}</a>${saveButton(j)}<button type="button" id="share">Share</button></div>
    <p class="warn">Never pay a fee to apply. <a href="about.html#safe">Read this before you apply</a>.</p>`;
  $('share').addEventListener('click', async () => {
    try {
      if (navigator.share) await navigator.share({ title: document.title, url: location.href });
      else { await navigator.clipboard.writeText(location.href); $('share').textContent = 'Link copied'; }
    } catch (err) { if (err.name !== 'AbortError') $('share').textContent = 'Copy the page address'; }
  });
  const near = x => (x.field === j.field ? 2 : 0) + (x.cities.some(c => j.cities.includes(c)) ? 2 : 0) + (x.type === j.type ? 1 : 0) + (x.monthly ? 1 : 0);
  const similar = list.filter(x => x !== j && x.field === j.field).sort((a, b) => near(b) - near(a)).slice(0, 4);
  $('rows').innerHTML = similar.map(rowHtml).join('');
  $('similar').hidden = !similar.length;
});
