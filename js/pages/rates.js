import { requireUser } from '../auth.js';
import { el, renderLayout, formatDate } from '../ui.js';

const session = await requireUser();
if (session) {
  renderLayout();
  const field = id => document.getElementById(id);

  // Fetched on every visit, like data from a server. Never saved in localStorage.
  async function load() {
    field('load-error').hidden = true;
    field('rates').replaceChildren();
    field('loading').textContent = 'Loading exchange rates…';
    try {
      const response = await fetch('data/rates.json', { cache: 'no-store' });
      if (!response.ok) throw new Error(`HTTP ${response.status}`);
      const { date, rates } = await response.json();
      const rows = rates.map(({ code, name, rate }) => el('tr', { 'data-currency': code },
        el('td', {}, name),
        el('td', {}, code),
        el('td', { class: 'amount', 'data-field': 'rate' }, rate.toFixed(4))));
      field('rates').replaceChildren(...(rows.length
        ? [el('p', {}, `Rates for 1 EUR on ${formatDate(date)}`),
          el('div', { class: 'table-wrap' }, el('table', {},
            el('caption', { class: 'visually-hidden' }, 'Exchange rates'),
            el('thead', {}, el('tr', {},
              el('th', { scope: 'col' }, 'Currency'),
              el('th', { scope: 'col' }, 'Code'),
              el('th', { scope: 'col', class: 'amount' }, 'Rate'))),
            el('tbody', {}, ...rows)))]
        : [el('p', {}, 'No exchange rates are available.')]));
    } catch {
      field('rates').replaceChildren();
      field('load-error').hidden = false;
    }
    field('loading').textContent = '';
  }

  field('retry').addEventListener('click', load);
  document.body.hidden = false;
  load(); // Not awaited: the page shows its loading message meanwhile.
}
