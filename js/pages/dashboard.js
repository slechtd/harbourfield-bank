import { requireUser } from '../auth.js';
import { openAccountsOf } from '../store.js';
import { el, renderLayout, accountCard, transactionTable, newestFirst, formatMoney } from '../ui.js';

const session = await requireUser();
if (session) {
  const { user, data } = session;
  renderLayout();
  document.querySelector('h1').textContent = `Welcome, ${user.fullName}`;
  const accounts = data.accounts.filter(a => a.userId === user.id);
  const open = openAccountsOf(data, user.id);
  document.querySelector('#total').textContent =
    formatMoney(open.reduce((sum, a) => sum + a.balanceCents, 0));
  document.querySelector('#accounts').append(...(open.length
    ? open.map(a => accountCard(a, 'h3'))
    : [el('p', {}, 'You have no open accounts.')]));
  const recent = data.transactions
    .filter(t => accounts.some(a => a.id === t.accountId))
    .sort(newestFirst)
    .slice(0, 5);
  document.querySelector('#recent').append(transactionTable(recent, 'Recent transactions', accounts));
  document.body.hidden = false;
}
