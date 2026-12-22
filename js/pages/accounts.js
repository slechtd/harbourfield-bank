import { requireUser } from '../auth.js';
import { openAccountsOf } from '../store.js';
import { el, renderLayout, accountCard } from '../ui.js';

const session = await requireUser();
if (session) {
  renderLayout();
  const { user, data } = session;
  const open = openAccountsOf(data, user.id);
  document.querySelector('#accounts').append(...(open.length
    ? open.map(a => accountCard(a, 'h2'))
    : [el('p', {}, 'You have no open accounts.')]));

  const closed = data.accounts.filter(a => a.userId === user.id && a.closed);
  if (closed.length) {
    document.querySelector('#closed').append(
      el('h2', {}, 'Closed accounts'),
      el('ul', {}, ...closed.map(a => el('li', {}, el('a', { href: `account.html?id=${a.id}` }, a.name)))));
  }
  const justClosed = closed.find(a => a.id === new URLSearchParams(location.search).get('closed'));
  if (justClosed) document.querySelector('#status').textContent = `${justClosed.name} has been closed.`;
  document.body.hidden = false;
}
