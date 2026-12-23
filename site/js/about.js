start((list, data) => {
  const log = parseCsv(data.log).slice(-8).reverse();
  $('updates').hidden = !log.length;
  $('log').innerHTML = log.map(r => `<tr>${['date', 'added', 'closed', 'open now'].map(k => `<td>${esc(r[k])}</td>`).join('')}</tr>`).join('');
});
