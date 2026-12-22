import { requireUser, currentSession, redirectToLogin } from '../auth.js';
import { saveData, nextNumber } from '../store.js';
import { el, renderLayout } from '../ui.js';
import { checkRecipient, normaliseIban, setError } from '../validate.js';

const session = await requireUser();
if (session) {
  renderLayout();
  const field = id => document.getElementById(id);
  const form = field('payee-form');
  const dialog = field('remove-dialog');
  const userId = session.user.id;
  let toRemove;

  const render = data => {
    const payees = data.payees.filter(p => p.userId === userId);
    if (!payees.length) {
      field('list').replaceChildren(el('p', {}, 'You have no saved payees.'));
      return;
    }
    const rows = payees.map(payee => {
      const remove = el('button', { type: 'button', class: 'secondary', 'aria-label': `Remove ${payee.name}` }, 'Remove');
      remove.addEventListener('click', () => {
        toRemove = payee;
        field('remove-text').textContent = `${payee.name} will be removed from your saved payees.`;
        dialog.showModal();
      });
      return el('tr', { 'data-payee-id': payee.id },
        el('td', {}, payee.name),
        el('td', {}, payee.iban),
        el('td', { class: 'actions' },
          el('a', { href: `transfer.html?payee=${payee.id}`, 'aria-label': `Pay ${payee.name}` }, 'Pay'),
          remove));
    });
    field('list').replaceChildren(el('div', { class: 'table-wrap' }, el('table', {},
      el('caption', { class: 'visually-hidden' }, 'Saved payees'),
      el('thead', {}, el('tr', {}, ...['Name', 'IBAN', 'Actions'].map(h => el('th', { scope: 'col' }, h)))),
      el('tbody', {}, ...rows))));
  };

  form.addEventListener('submit', async event => {
    event.preventDefault();
    field('status').textContent = '';
    const current = await currentSession();
    if (!current) return redirectToLogin();
    const { data } = current;
    const { errors, account, holder } = checkRecipient(data, userId, field('name').value, field('iban').value);
    if (!errors.iban && data.payees.some(p => p.userId === userId && normaliseIban(p.iban) === normaliseIban(account.iban))) {
      errors.iban = 'This payee is already saved.';
    }
    if (account?.userId === userId) errors.iban = 'This is your own account. Payees must be other people.';
    setError('name', errors.name?.replace('recipient', 'payee'));
    setError('iban', errors.iban?.replace('recipient', 'payee'));
    if (errors.name || errors.iban) {
      form.querySelector('[aria-invalid="true"]').focus();
      return;
    }
    const id = `payee-${String(nextNumber(data.payees, 'payee-')).padStart(3, '0')}`;
    data.payees.push({ id, userId, name: holder.fullName, iban: account.iban });
    saveData(data);
    form.reset();
    render(data);
    field('status').textContent = 'Payee added.';
  });

  field('remove-cancel').addEventListener('click', () => dialog.close());
  field('remove-confirm').addEventListener('click', async () => {
    dialog.close();
    const current = await currentSession();
    if (!current) return redirectToLogin();
    const { data } = current;
    data.payees = data.payees.filter(p => p.id !== toRemove.id);
    saveData(data);
    render(data);
    field('status').textContent = 'Payee removed.';
  });

  render(session.data);
  document.body.hidden = false;
}
