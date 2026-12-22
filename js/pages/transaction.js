import { requireUser } from '../auth.js';
import { el, renderLayout, detailRows, formatDate, formatSigned, TYPES } from '../ui.js';

const session = await requireUser();
if (session) {
  const { user, data } = session;
  renderLayout();
  const id = new URLSearchParams(location.search).get('id');
  const transaction = data.transactions.find(t => t.id === id);
  // Another user's transaction is treated the same as a missing one.
  const account = transaction &&
    data.accounts.find(a => a.id === transaction.accountId && a.userId === user.id);
  const content = document.querySelector('#content');

  if (account) {
    content.append(el('dl', { class: 'card narrow' }, ...detailRows([
      ['Description', transaction.description, 'description'],
      ['Date', formatDate(transaction.date), 'date'],
      ['Amount', formatSigned(transaction.amountCents), 'amount'],
      ['Type', TYPES[transaction.type], 'type'],
      ['Account', el('a', { href: `account.html?id=${account.id}` }, account.name), 'account'],
      ['Transaction ID', transaction.id, 'id'],
      ...(transaction.reference ? [['Reference', transaction.reference, 'reference']] : [])])));
    if (transaction.reference) {
      content.append(el('p', {}, el('a', { href: `receipt.html?id=${transaction.id}`, target: '_blank' },
        'View receipt (opens in a new tab)')));
    }
  } else {
    document.querySelector('h1').textContent = 'Transaction not found';
    document.title = 'Transaction not found | Harbourfield Bank';
  }
  document.body.hidden = false;
}
