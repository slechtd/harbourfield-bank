import { requireUser, currentSession, redirectToLogin } from '../auth.js';
import { addTransfer, openAccountsOf, paidToOthersToday } from '../store.js';
import { el, formatMoney, formatDate, renderLayout, detailRows } from '../ui.js';
import { checkRecipient, setError } from '../validate.js';

const FIELDS = ['from', 'to', 'recipient', 'iban', 'amount', 'description'];

const session = await requireUser();
if (session) {
  renderLayout();
  const field = id => document.getElementById(id);
  const form = field('transfer-form');
  const review = field('review');
  const confirmation = field('confirmation');
  const userId = session.user.id;
  const ownAccounts = data => openAccountsOf(data, userId);
  const payees = session.data.payees.filter(p => p.userId === userId);
  let data = session.data;
  let pending = false; // True while the review dialog is waiting for an answer.

  for (const select of [field('from'), field('to')]) {
    select.append(el('option', { value: '' }, 'Choose an account'),
      ...ownAccounts(data).map(a => el('option', { value: a.id }, a.name)));
  }
  field('payee').append(el('option', { value: '' }, 'New recipient'),
    ...payees.map(p => el('option', { value: p.id }, p.name)));

  const showAmounts = () => {
    const account = ownAccounts(data).find(a => a.id === field('from').value);
    field('from-balance').textContent =
      account ? `Available balance: ${formatMoney(account.balanceCents)}` : '';
    const limit = data.users.find(u => u.id === userId).dailyLimitCents;
    const left = Math.max(0, limit - paidToOthersToday(data, userId));
    field('limit').textContent =
      `Daily limit for payments to other people: ${formatMoney(limit)}. Remaining today: ${formatMoney(left)}.`;
  };

  const showMode = () => {
    const toPerson = form.elements.mode.value === 'person';
    field('person-fields').hidden = !toPerson;
    field('own-fields').hidden = toPerson;
    FIELDS.forEach(id => setError(id));
  };

  const usePayee = () => {
    const payee = payees.find(p => p.id === field('payee').value);
    field('recipient').value = payee?.name ?? '';
    field('iban').value = payee?.iban ?? '';
  };

  // Checks the form against the latest data. Returns null if anything is wrong.
  async function check() {
    const current = await currentSession();
    if (!current) {
      redirectToLogin();
      return null;
    }
    data = current.data;
    const { user } = current;
    const errors = {};
    const toPerson = form.elements.mode.value === 'person';
    const from = ownAccounts(data).find(a => a.id === field('from').value);
    if (!from) errors.from = 'Choose the account to pay from.';

    let to, holder;
    if (toPerson) {
      const result = checkRecipient(data, userId, field('recipient').value, field('iban').value);
      to = result.account;
      holder = result.holder;
      errors.recipient = result.errors.name;
      errors.iban = result.errors.iban;
    } else {
      to = ownAccounts(data).find(a => a.id === field('to').value);
      if (!to) errors.to = 'Choose the destination account.';
      else if (to === from) errors.to = 'Choose two different accounts.';
    }

    const amount = field('amount').value.trim();
    const [euros, cents = ''] = amount.split('.');
    const total = Number(euros) * 100 + Number(cents.padEnd(2, '0'));
    if (!amount) errors.amount = 'Enter an amount.';
    else if (!/^\d+(\.\d{1,2})?$/.test(amount)) errors.amount = 'Enter a valid amount, such as 25 or 25.50.';
    else if (total === 0) errors.amount = 'Enter an amount greater than zero.';
    else if (from && total > from.balanceCents) errors.amount = 'The amount is more than the available balance.';
    else if (toPerson && total > user.dailyLimitCents - paidToOthersToday(data, userId)) {
      errors.amount = 'The amount is more than your remaining daily limit.';
    }

    const description = field('description').value.trim();
    if (!description) errors.description = 'Enter a description.';
    else if (description.length > 35) errors.description = 'Use 35 characters or fewer.';

    FIELDS.forEach(id => setError(id, errors[id]));
    showAmounts();
    if (Object.values(errors).some(Boolean)) {
      form.querySelector('[aria-invalid="true"]').focus();
      return null;
    }
    return {
      from, to, cents: total, description, toPerson,
      sender: toPerson ? user.fullName : from.name,
      receiver: toPerson ? holder.fullName : to.name,
    };
  }

  const summaryRows = (transfer, extra = []) => detailRows([
    ['From', transfer.from.name, 'from'],
    ['To', transfer.toPerson ? `${transfer.receiver}, ${transfer.to.iban}` : transfer.receiver, 'to'],
    ['Amount', formatMoney(transfer.cents), 'amount'],
    ['Description', transfer.description, 'description'],
    ...extra]);

  field('from').addEventListener('change', showAmounts);
  field('payee').addEventListener('change', usePayee);
  for (const radio of form.elements.mode) radio.addEventListener('change', showMode);

  form.addEventListener('submit', async event => {
    event.preventDefault();
    const transfer = await check();
    if (!transfer || review.open) return;
    field('review-list').replaceChildren(...summaryRows(transfer));
    pending = true;
    review.showModal();
  });

  // Emptied on close, so its data-field values never duplicate the confirmation's.
  const clearReview = () => field('review-list').replaceChildren();
  // The close event fires later, so the buttons also empty it straight away.
  field('back').addEventListener('click', () => { review.close(); clearReview(); });
  review.addEventListener('close', () => { pending = false; clearReview(); });

  field('confirm').addEventListener('click', async () => {
    if (!pending) return; // Ignore a second click.
    pending = false;
    review.close();
    clearReview();
    const transfer = await check(); // Balances may have changed while reviewing.
    if (!transfer) return;
    const { reference, date, id } = addTransfer(data, transfer);
    field('summary').replaceChildren(...summaryRows(transfer, [
      ['Date', formatDate(date), 'date'],
      ['Reference', reference, 'reference']]));
    field('view').href = `transaction.html?id=${id}`;
    field('receipt').href = `receipt.html?id=${id}`;
    form.hidden = true;
    confirmation.hidden = false;
    field('confirmation-heading').focus();
  });

  field('again').addEventListener('click', () => {
    form.reset();
    showMode();
    showAmounts();
    confirmation.hidden = true;
    form.hidden = false;
    field('from').focus();
  });

  // "Pay" on the Payees page opens this page with the payee filled in.
  const chosen = new URLSearchParams(location.search).get('payee');
  if (payees.some(p => p.id === chosen)) {
    form.elements.mode.value = 'person';
    field('payee').value = chosen;
    usePayee();
  }
  showMode();
  showAmounts();
  document.body.hidden = false;
}
