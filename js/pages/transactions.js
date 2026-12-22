import { requireUser } from '../auth.js';
import { el, renderLayout, transactionTable, newestFirst, TYPES } from '../ui.js';

const PAGE_SIZE = 10;
const FILTERS = ['q', 'account', 'type', 'from', 'to', 'sort'];
// Amounts are signed, so "low to high" starts with the largest payment out.
const SORTS = {
  newest: newestFirst,
  oldest: (a, b) => newestFirst(b, a),
  highest: (a, b) => b.amountCents - a.amountCents || newestFirst(a, b),
  lowest: (a, b) => a.amountCents - b.amountCents || newestFirst(a, b),
};

const session = await requireUser();
if (session) {
  const { user, data } = session;
  renderLayout();
  const field = id => document.getElementById(id);
  const accounts = data.accounts.filter(a => a.userId === user.id);
  const own = data.transactions.filter(t => accounts.some(a => a.id === t.accountId));
  field('account').append(...accounts.map(a =>
    el('option', { value: a.id }, a.closed ? `${a.name} (closed)` : a.name)));
  field('type').append(...Object.entries(TYPES).map(([value, label]) => el('option', { value }, label)));

  // Filters are kept in the address, so Back and reload restore them.
  const params = new URLSearchParams(location.search);
  for (const id of FILTERS) if (params.has(id)) field(id).value = params.get(id);
  for (const id of ['account', 'type', 'sort']) {
    if (field(id).selectedIndex < 0) field(id).selectedIndex = 0;
  }
  let page = Math.max(1, parseInt(params.get('page'), 10) || 1);

  const render = () => {
    const [q, account, type, from, to, sort] = FILTERS.map(id => field(id).value);
    const badDates = from && to && from > to;
    field('to-error').textContent = badDates ? 'The From date must not be after the To date.' : '';
    field('to').setAttribute('aria-invalid', String(Boolean(badDates)));

    const search = q.trim().toLowerCase();
    const found = badDates ? [] : own.filter(t =>
      (!search || `${t.description} ${t.reference ?? ''}`.toLowerCase().includes(search)) &&
      (!account || t.accountId === account) &&
      (!type || t.type === type) &&
      (!from || t.date >= from) &&
      (!to || t.date <= to)).sort(SORTS[sort]);

    const pages = Math.max(1, Math.ceil(found.length / PAGE_SIZE));
    page = Math.min(page, pages);
    const start = (page - 1) * PAGE_SIZE;
    const shown = found.slice(start, start + PAGE_SIZE);

    field('count').textContent = found.length
      ? `Showing ${start + 1}–${start + shown.length} of ${found.length} transactions`
      : 'Showing 0 transactions';
    field('results').replaceChildren(shown.length
      ? transactionTable(shown, 'Transaction history', accounts)
      : el('p', {}, 'No transactions match these filters.'));
    field('page-number').textContent = `Page ${page} of ${pages}`;
    field('previous').disabled = page === 1;
    field('next').disabled = page === pages;

    const query = new URLSearchParams();
    for (const id of FILTERS) {
      const value = field(id).value;
      if (value && value !== 'newest') query.set(id, value);
    }
    if (page > 1) query.set('page', page);
    const text = query.toString();
    history.replaceState(null, '', text ? `?${text}` : location.pathname);
  };

  const filters = field('filters');
  filters.addEventListener('submit', event => event.preventDefault());
  filters.addEventListener('input', () => { page = 1; render(); });
  field('clear').addEventListener('click', () => { filters.reset(); page = 1; render(); });
  field('previous').addEventListener('click', () => { page -= 1; render(); });
  field('next').addEventListener('click', () => { page += 1; render(); });
  render();
  document.body.hidden = false;
}
