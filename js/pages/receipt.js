import { requireUser } from '../auth.js';
import { el, detailRows, formatDate, formatMoney } from '../ui.js';

const session = await requireUser();
if (session) {
  const { user, data } = session;
  const id = new URLSearchParams(location.search).get('id');
  const own = data.accounts.filter(a => a.userId === user.id).map(a => a.id);
  // Only the user's own side of a transfer can be opened.
  const transaction = data.transactions.find(t => t.id === id && t.reference && own.includes(t.accountId));
  const content = document.querySelector('#content');

  document.querySelector('header').append(el('span', { class: 'brand' },
    el('img', { src: 'logo.svg', alt: '', width: '40', height: '40' }), 'Harbourfield Bank'));

  if (transaction) {
    // Both sides of a transfer share one reference.
    const sides = data.transactions.filter(t => t.reference === transaction.reference);
    const party = isSide => {
      const account = data.accounts.find(a => a.id === sides.find(isSide).accountId);
      const holder = data.users.find(u => u.id === account.userId);
      return `${holder.fullName}, ${account.iban}`;
    };
    content.append(el('dl', { class: 'card narrow' }, ...detailRows([
      ['Reference', transaction.reference, 'reference'],
      ['Date', formatDate(transaction.date), 'date'],
      ['From', party(t => t.amountCents < 0), 'from'],
      ['To', party(t => t.amountCents > 0), 'to'],
      ['Amount', formatMoney(Math.abs(transaction.amountCents)), 'amount'],
      ['Description', transaction.description, 'description']])));
  } else {
    content.append(el('p', {}, 'Receipt not found.'));
  }
  document.body.hidden = false;
}
