import { requireUser, currentSession, redirectToLogin } from '../auth.js';
import { saveData } from '../store.js';
import { el, formatMoney, renderLayout, detailRows, transactionTable, newestFirst, confirmDialog, TYPES } from '../ui.js';
import { setError, checkAccountName, cleanName } from '../validate.js';

function downloadStatement(account, history) {
  const quote = value => (/[",\n]/.test(value) ? `"${value.replaceAll('"', '""')}"` : value);
  const rows = [['Date', 'Description', 'Type', 'Amount (EUR)', 'Reference'],
    ...history.map(t => [t.date, t.description, TYPES[t.type], (t.amountCents / 100).toFixed(2), t.reference ?? ''])];
  const csv = rows.map(row => row.map(quote).join(',')).join('\r\n') + '\r\n';
  const url = URL.createObjectURL(new Blob([csv], { type: 'text/csv;charset=utf-8' }));
  el('a', { href: url, download: `statement-${account.id}.csv` }).click();
  setTimeout(() => URL.revokeObjectURL(url), 0);
}

function cardPanel(account) {
  const toggle = el('input', { type: 'checkbox', role: 'switch', id: 'freeze' });
  const status = el('p', { role: 'status', 'data-field': 'card-status' });
  const show = frozen => {
    toggle.checked = frozen;
    status.textContent = frozen ? 'Card is frozen.' : 'Card is active.';
  };
  show(account.card.frozen);
  toggle.addEventListener('change', async () => {
    const frozen = toggle.checked;
    const confirmed = await confirmDialog({
      title: frozen ? 'Freeze this card?' : 'Unfreeze this card?',
      confirmLabel: frozen ? 'Confirm freeze' : 'Confirm unfreeze',
      content: el('p', {}, `Debit card ending ${account.card.last4} will be ${frozen ? 'frozen' : 'unfrozen'}.`),
    });
    if (!confirmed) {
      toggle.checked = !frozen;
      return;
    }
    const current = await currentSession();
    if (!current) return redirectToLogin();
    const target = current.data.accounts.find(a => a.id === account.id);
    if (target.closed) return location.reload(); // Closed in another tab.
    target.card.frozen = frozen;
    saveData(current.data);
    show(frozen);
  });
  return el('section', { class: 'card', 'aria-labelledby': 'card-heading' },
    el('h2', { id: 'card-heading' }, `Debit card ending ${account.card.last4}`),
    el('label', { class: 'choice' }, toggle, 'Freeze card'),
    status);
}

function renamePanel(account, userId) {
  const input = el('input', { id: 'new-name', 'aria-describedby': 'new-name-error' });
  const status = el('p', { role: 'status', 'data-field': 'rename-status' });
  const form = el('form', { class: 'card narrow', novalidate: '', autocomplete: 'off', 'aria-label': 'Rename account' },
    el('label', { for: 'new-name' }, 'New account name'),
    input,
    el('p', { id: 'new-name-error', class: 'error' }),
    el('button', { type: 'submit' }, 'Rename account'),
    status);
  let busy = false;

  // Checks the new name against the latest data. Returns null if it cannot be used.
  async function check() {
    const current = await currentSession();
    if (!current) {
      redirectToLogin();
      return null;
    }
    const target = current.data.accounts.find(a => a.id === account.id && a.userId === userId);
    if (target.closed) {
      location.reload(); // Closed in another tab.
      return null;
    }
    const name = cleanName(input.value);
    let error = checkAccountName(current.data, userId, name, account.id);
    if (!error && name === target.name) error = 'Enter a different name.';
    setError('new-name', error);
    if (error) {
      input.focus();
      return null;
    }
    return { data: current.data, target, name };
  }

  async function rename() {
    const entry = await check();
    if (!entry) return;
    const confirmed = await confirmDialog({
      title: 'Rename this account?',
      confirmLabel: 'Confirm rename',
      content: el('dl', {}, ...detailRows([
        ['Current name', entry.target.name, 'old-name'],
        ['New name', entry.name, 'new-name']])),
    });
    if (!confirmed) return;
    const latest = await check();
    if (!latest) return;
    latest.target.name = latest.name;
    saveData(latest.data);

    account.name = latest.name;
    document.querySelector('h1').textContent = latest.name;
    document.title = `${latest.name} | Harbourfield Bank`;
    const caption = document.querySelector('caption');
    if (caption) caption.textContent = `Transactions for ${latest.name}`;
    input.value = '';
    status.textContent = 'Account renamed.';
  }

  input.addEventListener('input', () => { status.textContent = ''; });
  form.addEventListener('submit', async event => {
    event.preventDefault();
    if (busy) return;
    busy = true;
    status.textContent = '';
    await rename();
    busy = false;
  });
  return form;
}

function closePanel(account, userId) {
  const button = el('button', { type: 'button', class: 'secondary', 'aria-describedby': 'close-note' }, 'Close account');
  const blocked = account.balanceCents !== 0;
  button.disabled = blocked;

  button.addEventListener('click', async () => {
    const confirmed = await confirmDialog({
      title: 'Close this account?',
      confirmLabel: 'Confirm closure',
      content: el('p', {}, `${account.name} will be closed. You cannot reopen it.`),
    });
    if (!confirmed) return;
    const current = await currentSession();
    if (!current) return redirectToLogin();
    const target = current.data.accounts.find(a => a.id === account.id && a.userId === userId);
    // Money may have arrived while the dialog was open.
    if (target.balanceCents !== 0) return location.reload();
    target.closed = true;
    saveData(current.data);
    location.assign(`accounts.html?closed=${account.id}`);
  });

  return el('section', { class: 'card narrow', 'aria-labelledby': 'close-heading' },
    el('h2', { id: 'close-heading' }, 'Close this account'),
    el('p', { id: 'close-note' }, blocked
      ? 'You can close this account once its balance is €0.00.'
      : 'The balance is €0.00, so this account can be closed.'),
    button);
}

const session = await requireUser();
if (session) {
  const { user, data } = session;
  renderLayout();
  const id = new URLSearchParams(location.search).get('id');
  // Another user's account is treated the same as a missing one.
  const account = data.accounts.find(a => a.id === id && a.userId === user.id);
  const title = account ? account.name : 'Account not found';
  document.querySelector('h1').textContent = title;
  document.title = `${title} | Harbourfield Bank`;

  const content = document.querySelector('#content');
  if (account) {
    const history = data.transactions.filter(t => t.accountId === account.id).sort(newestFirst);
    const download = el('button', { type: 'button', class: 'secondary' }, 'Download statement (CSV)');
    download.addEventListener('click', () => downloadStatement(account, history));
    content.append(
      el('dl', { class: 'card' }, ...detailRows([
        ['Account type', account.type, 'type'],
        ['Status', account.closed ? 'Closed' : 'Open', 'status'],
        ['IBAN', account.iban, 'iban'],
        ['Available balance', formatMoney(account.balanceCents), 'balance']])),
      ...(account.card && !account.closed ? [cardPanel(account)] : []),
      ...(account.closed ? [] : [el('h2', {}, 'Rename account'), renamePanel(account, user.id)]),
      el('h2', {}, 'Transactions'),
      el('p', {}, download),
      transactionTable(history, `Transactions for ${account.name}`),
      ...(account.closed ? [] : [closePanel(account, user.id)]));
  } else {
    content.append(el('p', {}, el('a', { href: 'accounts.html' }, 'View your accounts')));
  }
  document.body.hidden = false;
}
